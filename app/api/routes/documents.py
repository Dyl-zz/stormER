"""Documents, branches, the center node, chips, batch re-run, and export."""

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.api.errors import ApiError
from app.api.serializers import (
    branch_json,
    chip_json,
    document_json,
    execution_json,
    node_json,
)
from app.db import get_session
from app.spine.executions import in_flight_executions, latest_executions, run_document
from app.spine.export import render_txt
from app.spine.frameworks import save_as_framework
from app.spine.models import (
    Branch,
    CenterNode,
    Document,
    ExecutionStatus,
    Node,
    NodeExecution,
    ReferenceChip,
    User,
)
from app.worker.queue import get_enqueuer

router = APIRouter()


async def _document_or_404(session: AsyncSession, document_id: uuid.UUID) -> Document:
    document = await session.get(Document, document_id)
    if document is None:
        raise ApiError(404, "not_found", f"document {document_id} not found")
    return document


async def _center_of(session: AsyncSession, document_id: uuid.UUID) -> CenterNode:
    center = (
        await session.execute(select(CenterNode).where(CenterNode.document_id == document_id))
    ).scalar_one_or_none()
    if center is None:
        raise ApiError(500, "missing_center", "document has no center node")
    return center


class DocumentCreate(BaseModel):
    title: str


@router.post("/documents", status_code=201)
async def create_document(
    body: DocumentCreate,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
) -> dict:
    document = Document(owner_id=user.id, title=body.title)
    session.add(document)
    await session.flush()  # materialize document.id for the FK below
    # Every document has exactly one center node (§15) — created with it.
    session.add(CenterNode(document_id=document.id))
    await session.commit()
    return document_json(document)


@router.get("/documents")
async def list_documents(
    after: str | None = None,
    limit: int = Query(default=20, le=100, ge=1),
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
) -> dict:
    """Keyset pagination on (created_at, id), newest first — the same cursor
    shape as execution history (§13). Owner-scoped via get_current_user (§14)."""
    query = select(Document).where(Document.owner_id == user.id)
    if after is not None:
        try:
            created_raw, _, id_raw = after.partition(",")
            after_created = datetime.fromisoformat(created_raw)
            after_id = uuid.UUID(id_raw)
        except ValueError:
            raise ApiError(422, "bad_cursor", "after must be '<created_at_iso>,<document_id>'")
        query = query.where(
            or_(
                Document.created_at < after_created,
                and_(Document.created_at == after_created, Document.id < after_id),
            )
        )
    rows = (
        (
            await session.execute(
                query.order_by(Document.created_at.desc(), Document.id.desc()).limit(limit)
            )
        )
        .scalars()
        .all()
    )
    next_cursor = (
        f"{rows[-1].created_at.isoformat()},{rows[-1].id}" if len(rows) == limit else None
    )
    return {"items": [document_json(d) for d in rows], "next": next_cursor}


def _node_with_run_state(
    node: Node,
    latest: dict[uuid.UUID, NodeExecution],
    in_flight: dict[uuid.UUID, NodeExecution],
) -> dict:
    """Recipe plus run state. `latest_execution` is the defined term — succeeded
    only, so a failed or queued run never reads as the node's finding (§6).
    `in_flight` is deliberately slim: the canvas needs a status, and the full row
    is one GET /executions/{id} away."""
    entry = node_json(node)
    run = latest.get(node.id)
    entry["latest_execution"] = execution_json(run) if run is not None else None
    pending = in_flight.get(node.id)
    entry["in_flight"] = (
        {"id": str(pending.id), "status": pending.status.value} if pending is not None else None
    )
    return entry


@router.get("/documents/{document_id}")
async def get_document(
    document_id: uuid.UUID, session: AsyncSession = Depends(get_session)
) -> dict:
    """The whole canvas: branches, nodes, each node's run state, and the center.

    This is the 2s poll target while anything is in flight, so the query count is
    flat (branches, nodes, latest, in-flight) and must stay that way — it must not
    grow with node count."""
    document = await _document_or_404(session, document_id)
    center = await _center_of(session, document_id)
    branches = (
        (
            await session.execute(
                select(Branch).where(Branch.document_id == document_id).order_by(Branch.ordinal)
            )
        )
        .scalars()
        .all()
    )
    nodes: list[Node] = []
    if branches:
        nodes = list(
            (
                await session.execute(
                    select(Node)
                    .where(Node.branch_id.in_([b.id for b in branches]))
                    .order_by(Node.ordinal)
                )
            )
            .scalars()
            .all()
        )
    node_ids = [n.id for n in nodes]
    latest = await latest_executions(session, node_ids)
    in_flight = await in_flight_executions(session, node_ids)

    by_branch: dict[uuid.UUID, list[Node]] = {b.id: [] for b in branches}
    for node in nodes:
        by_branch[node.branch_id].append(node)

    # Chips ride with the center content, not as a separate fetch: the editor
    # cannot render `{{chip:...}}` tokens as citations without them, and a token
    # whose chip is missing renders as a visible `[?]` rather than silently.
    chips = (
        (
            await session.execute(
                select(ReferenceChip)
                .where(ReferenceChip.center_node_id == center.id)
                .order_by(ReferenceChip.id)
            )
        )
        .scalars()
        .all()
    )

    payload = document_json(document)
    payload["center"] = {
        "id": str(center.id),
        "markdown": center.markdown,
        "chips": [chip_json(c) for c in chips],
    }
    payload["branches"] = []
    for branch in branches:
        entry = branch_json(branch)
        entry["nodes"] = [
            _node_with_run_state(n, latest, in_flight) for n in by_branch[branch.id]
        ]
        payload["branches"].append(entry)
    return payload


class BranchCreate(BaseModel):
    name: str
    color: str


@router.post("/documents/{document_id}/branches", status_code=201)
async def create_branch(
    document_id: uuid.UUID,
    body: BranchCreate,
    session: AsyncSession = Depends(get_session),
) -> dict:
    await _document_or_404(session, document_id)
    current = (
        await session.execute(
            select(func.max(Branch.ordinal)).where(Branch.document_id == document_id)
        )
    ).scalar_one_or_none()
    branch = Branch(
        document_id=document_id,
        name=body.name,
        color=body.color,
        ordinal=0 if current is None else current + 1,
    )
    session.add(branch)
    await session.commit()
    return branch_json(branch)


class CenterUpdate(BaseModel):
    markdown: str


@router.put("/documents/{document_id}/center")
async def update_center(
    document_id: uuid.UUID,
    body: CenterUpdate,
    session: AsyncSession = Depends(get_session),
) -> dict:
    center = await _center_of(session, document_id)
    center.markdown = body.markdown
    await session.commit()
    return {"id": str(center.id), "markdown": center.markdown}


class ChipCreate(BaseModel):
    node_id: uuid.UUID
    execution_id: uuid.UUID


@router.post("/documents/{document_id}/chips", status_code=201)
async def create_chip(
    document_id: uuid.UUID,
    body: ChipCreate,
    session: AsyncSession = Depends(get_session),
) -> dict:
    """Mint a structured reference chip (§8.1). The client embeds the returned
    token in the center markdown — references are never plain prose."""
    center = await _center_of(session, document_id)
    # The cited node must live in THIS document. Without this check a chip could
    # pin a node from another canvas, and export would then render a reference
    # the analyst cannot see or verify anywhere in the report they are reading.
    node_here = (
        await session.execute(
            select(Node.id)
            .join(Branch, Node.branch_id == Branch.id)
            .where(Node.id == body.node_id, Branch.document_id == document_id)
        )
    ).scalar_one_or_none()
    if node_here is None:
        raise ApiError(404, "not_found", "node not found in this document")
    execution = await session.get(NodeExecution, body.execution_id)
    if execution is None or execution.node_id != body.node_id:
        raise ApiError(404, "not_found", "execution not found on that node")
    if execution.status != ExecutionStatus.succeeded:
        raise ApiError(422, "not_citable", "only succeeded executions can be cited")
    chip = ReferenceChip(
        center_node_id=center.id,
        node_id=body.node_id,
        execution_id=body.execution_id,
        marker=uuid.uuid4().hex,
    )
    session.add(chip)
    await session.commit()
    return chip_json(chip)


@router.post("/documents/{document_id}/run", status_code=202)
async def run_whole_document(
    document_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
    enqueuer=Depends(get_enqueuer),
) -> dict:
    """The refresh button (§10): 202 + created execution ids + skipped list
    with reasons. The client polls each execution individually."""
    await _document_or_404(session, document_id)
    report = await run_document(session, document_id, enqueuer)
    return report.model_dump(mode="json")


@router.get("/documents/{document_id}/export")
async def export_document(
    document_id: uuid.UUID,
    format: str = "txt",
    session: AsyncSession = Depends(get_session),
) -> PlainTextResponse:
    if format != "txt":
        raise ApiError(422, "unsupported_format", "the MVP exports plain text only (§12)")
    await _document_or_404(session, document_id)
    return PlainTextResponse(await render_txt(session, document_id))


class FrameworkSave(BaseModel):
    name: str


@router.post("/documents/{document_id}/save-framework", status_code=201)
async def save_framework(
    document_id: uuid.UUID,
    body: FrameworkSave,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
) -> dict:
    await _document_or_404(session, document_id)
    framework = await save_as_framework(session, document_id, user.id, body.name)
    return {"id": str(framework.id), "name": framework.name, "structure": framework.structure}
