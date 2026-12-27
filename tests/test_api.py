"""API conventions (api rules): async job pattern, 409/404/422 in the one
envelope, keyset pagination, promote as the only execution mutation."""

import uuid
from datetime import datetime, timedelta, timezone

import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.spine.models import (
    CenterNode,
    Document,
    ExecutionLabel,
    ExecutionStatus,
    Node,
    NodeExecution,
    Template,
    User,
)

from app.api.deps import get_blobstore, get_current_user
from app.db import get_session
from app.main import create_app
from app.worker.queue import get_enqueuer


@pytest_asyncio.fixture
async def client(session, user, blobstore, enqueuer):
    app = create_app()
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_blobstore] = lambda: blobstore
    app.dependency_overrides[get_enqueuer] = lambda: enqueuer
    app.dependency_overrides[get_current_user] = lambda: user
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test/api/v1") as c:
        yield c


async def test_document_branch_node_flow(client):
    doc = (await client.post("/documents", json={"title": "Test Co"})).json()
    branch = (
        await client.post(
            f"/documents/{doc['id']}/branches", json={"name": "Filings", "color": "#123456"}
        )
    ).json()
    node_response = await client.post(
        f"/branches/{branch['id']}/nodes",
        json={"type": "fake", "title": "Risk", "parameters": {"topic": "risk"}},
    )
    assert node_response.status_code == 201

    full = (await client.get(f"/documents/{doc['id']}")).json()
    assert full["branches"][0]["color"] == "#123456"
    assert full["branches"][0]["nodes"][0]["title"] == "Risk"


async def test_run_node_202_then_409(client, node):
    first = await client.post(f"/nodes/{node.id}/executions")
    assert first.status_code == 202
    assert first.json()["status"] == "queued"

    second = await client.post(f"/nodes/{node.id}/executions")
    assert second.status_code == 409
    body = second.json()
    assert body["error"]["code"] == "execution_in_flight"
    assert body["error"]["detail"]["execution_id"] == first.json()["id"]


async def test_unknown_node_type_rejected(client, branch):
    response = await client.post(
        f"/branches/{branch.id}/nodes", json={"type": "nonsense", "title": "X"}
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "unknown_node_type"


async def test_404_envelope(client):
    response = await client.get("/documents/00000000-0000-0000-0000-00000000beef")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


async def test_document_run_returns_created_and_skipped(client, document, branch, node):
    response = await client.post(f"/documents/{document.id}/run")
    assert response.status_code == 202
    body = response.json()
    assert len(body["created"]) == 1 and body["skipped"] == []


async def test_execution_history_keyset_pagination(client, session, node, enqueuer, blobstore):
    from app.spine.executions import enqueue_run
    from app.worker.tasks import execute_node

    for _ in range(3):
        execution = await enqueue_run(session, node.id, enqueuer)
        await execute_node(session, blobstore, execution.id)

    page_one = (await client.get(f"/nodes/{node.id}/executions?limit=2")).json()
    assert len(page_one["items"]) == 2 and page_one["next"]
    page_two = (
        await client.get(f"/nodes/{node.id}/executions?limit=2&after={page_one['next']}")
    ).json()
    assert len(page_two["items"]) == 1
    ids = [e["id"] for e in page_one["items"] + page_two["items"]]
    assert len(set(ids)) == 3  # no overlap, no gaps


async def test_promote_endpoint(client, session, node, enqueuer, blobstore):
    from app.spine.executions import enqueue_run
    from app.worker.tasks import execute_node

    execution = await enqueue_run(session, node.id, enqueuer)
    blocked = await client.post(f"/executions/{execution.id}/promote")
    assert blocked.status_code == 422  # in-flight: not promotable

    await execute_node(session, blobstore, execution.id)
    promoted = await client.post(f"/executions/{execution.id}/promote")
    assert promoted.status_code == 200
    assert promoted.json()["label"] == "milestone"


async def test_export_endpoint_txt_only(client, document):
    ok = await client.get(f"/documents/{document.id}/export?format=txt")
    assert ok.status_code == 200
    assert "RESEARCH REPORT:" in ok.text

    bad = await client.get(f"/documents/{document.id}/export?format=pdf")
    assert bad.status_code == 422  # §16: plain text only in the MVP


async def test_upload_stages_blob_and_enqueues(client, session, branch, enqueuer, blobstore):
    from app.spine.models import Node

    upload_node = Node(
        branch_id=branch.id, type="fake_snapshot", title="Upload", ordinal=1,
        parameters={}, declared_inputs={},
    )
    session.add(upload_node)
    await session.commit()

    response = await client.post(
        f"/nodes/{upload_node.id}/upload",
        files={"file": ("notes.txt", b"some research notes", "text/plain")},
    )
    assert response.status_code == 202
    (execution_id, resolved) = enqueuer.jobs[-1]
    assert resolved["filename"] == "notes.txt"
    assert await blobstore.get(resolved["staging_uri"]) == b"some research notes"


# ── B1: run state on the canvas payload ──────────────────────────────────


def _execution(node_id, status, *, minutes_ago=0, text=None, label=ExecutionLabel.draft):
    return NodeExecution(
        node_id=node_id,
        status=status,
        label=label,
        created_at=datetime.now(timezone.utc) - timedelta(minutes=minutes_ago),
        generated_text=text,
        input_keys={"topic": "risk", "fetched": "2026-01-01"} if text else None,
    )


def _only_node(document_json):
    return document_json["branches"][0]["nodes"][0]


async def test_document_carries_null_run_state_for_a_never_run_node(client, document, node):
    body = _only_node((await client.get(f"/documents/{document.id}")).json())
    assert body["latest_execution"] is None
    assert body["in_flight"] is None


async def test_document_carries_latest_succeeded_execution(client, session, document, node):
    session.add(_execution(node.id, ExecutionStatus.succeeded, minutes_ago=30, text="older"))
    session.add(_execution(node.id, ExecutionStatus.succeeded, minutes_ago=5, text="newest"))
    await session.commit()

    body = _only_node((await client.get(f"/documents/{document.id}")).json())
    assert body["latest_execution"]["generated_text"] == "newest"
    assert body["in_flight"] is None


async def test_latest_execution_ignores_failed_and_in_flight(client, session, document, node):
    """The defined term is succeeded-only — a later failure must not read as the
    node's finding, and a queued run must not erase it."""
    session.add(_execution(node.id, ExecutionStatus.succeeded, minutes_ago=30, text="the finding"))
    session.add(_execution(node.id, ExecutionStatus.failed, minutes_ago=10))
    queued = _execution(node.id, ExecutionStatus.queued, minutes_ago=1)
    session.add(queued)
    await session.commit()

    body = _only_node((await client.get(f"/documents/{document.id}")).json())
    assert body["latest_execution"]["generated_text"] == "the finding"
    assert body["in_flight"] == {"id": str(queued.id), "status": "queued"}


async def test_run_state_is_per_node(client, session, document, branch, node):
    """One node's run must not leak onto its neighbour in the batch lookup."""
    sibling = Node(
        branch_id=branch.id,
        type="fake",
        title="MD&A",
        ordinal=1,
        parameters={"topic": "mdna"},
        declared_inputs={},
    )
    session.add(sibling)
    await session.flush()
    session.add(_execution(node.id, ExecutionStatus.succeeded, minutes_ago=5, text="only mine"))
    await session.commit()

    nodes = (await client.get(f"/documents/{document.id}")).json()["branches"][0]["nodes"]
    by_title = {n["title"]: n for n in nodes}
    assert by_title["Risk factors"]["latest_execution"]["generated_text"] == "only mine"
    assert by_title["MD&A"]["latest_execution"] is None


async def test_empty_document_has_no_branches(client, document):
    body = (await client.get(f"/documents/{document.id}")).json()
    assert body["branches"] == []
    assert body["center"]["markdown"] is not None or body["center"]["markdown"] is None


# ── B2: document list ────────────────────────────────────────────────────


async def test_list_documents_is_newest_first_and_owner_scoped(client, session, user, document):
    other_owner = uuid.uuid4()
    session.add(Document(owner_id=other_owner, title="Someone else's"))
    session.add(
        Document(
            owner_id=user.id,
            title="Newer",
            created_at=datetime.now(timezone.utc) + timedelta(minutes=5),
        )
    )
    await session.commit()

    body = (await client.get("/documents")).json()
    titles = [d["title"] for d in body["items"]]
    assert titles == ["Newer", "Test Co — Initiation"]
    assert body["next"] is None


async def test_list_documents_keyset_cursor_walks_pages(client, session, user):
    for offset in range(3):
        session.add(
            Document(
                owner_id=user.id,
                title=f"Doc {offset}",
                created_at=datetime.now(timezone.utc) + timedelta(minutes=offset),
            )
        )
    await session.commit()

    first = (await client.get("/documents", params={"limit": 2})).json()
    assert [d["title"] for d in first["items"]] == ["Doc 2", "Doc 1"]
    assert first["next"] is not None

    second = (await client.get("/documents", params={"limit": 2, "after": first["next"]})).json()
    assert "Doc 2" not in [d["title"] for d in second["items"]]


async def test_list_documents_rejects_a_malformed_cursor(client):
    response = await client.get("/documents", params={"after": "not-a-cursor"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "bad_cursor"


# ── B6: node-type catalogue ──────────────────────────────────────────────


async def test_node_types_expose_schema_and_bindings(client):
    items = (await client.get("/node-types")).json()["items"]
    by_type = {item["type"]: item for item in items}
    assert set(by_type) == {"fake", "fake_snapshot"}

    fake = by_type["fake"]
    assert fake["binding_fields"] == ["company_ref"]
    assert "topic" in fake["parameters_schema"]["properties"]
    assert fake["trust_label"] == "test research"
    assert fake["refreshable"] is True
    assert by_type["fake_snapshot"]["refreshable"] is False


# ── B3: chips travel with the center content ─────────────────────────────


async def _cited_execution(session, node):
    execution = _execution(node.id, ExecutionStatus.succeeded, text="finding")
    session.add(execution)
    await session.commit()
    return execution


async def test_center_carries_its_chips(client, session, document, node):
    """Without chips on the payload the editor renders raw `{{chip:...}}` tokens
    where citations belong."""
    execution = await _cited_execution(session, node)
    created = (
        await client.post(
            f"/documents/{document.id}/chips",
            json={"node_id": str(node.id), "execution_id": str(execution.id)},
        )
    ).json()

    center = (await client.get(f"/documents/{document.id}")).json()["center"]
    assert [c["id"] for c in center["chips"]] == [created["id"]]
    chip = center["chips"][0]
    # Pinned to node AND execution, and carrying the token the markdown embeds.
    assert chip["node_id"] == str(node.id)
    assert chip["execution_id"] == str(execution.id)
    assert chip["token"] in f"{{{{chip:{chip['marker']}}}}}"


async def test_document_with_no_chips_reports_an_empty_list(client, document, node):
    center = (await client.get(f"/documents/{document.id}")).json()["center"]
    assert center["chips"] == []


async def test_chip_cannot_cite_a_node_from_another_document(
    client, session, user, document, node
):
    """Regression: chips were validated against the execution's node only, so a
    canvas could cite evidence that lives on a different canvas — a reference the
    reader of the exported report can never find."""
    execution = await _cited_execution(session, node)
    other = Document(owner_id=user.id, title="Unrelated Co")
    session.add(other)
    await session.flush()
    session.add(CenterNode(document_id=other.id))
    await session.commit()

    response = await client.post(
        f"/documents/{other.id}/chips",
        json={"node_id": str(node.id), "execution_id": str(execution.id)},
    )
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


async def test_list_templates(client, session, user):
    assert (await client.get("/templates")).json() == {"items": []}
    other = User(display_name="Other", email="other@test.local")
    session.add(other)
    await session.flush()
    z = Template(owner_id=user.id, name="Zero", type="fake")
    a = Template(owner_id=user.id, name="Assets", type="fake", color_tag="#123456")
    session.add_all([z, a, Template(owner_id=other.id, name="Hidden", type="fake")])
    await session.commit()

    response = await client.get("/templates")
    assert response.status_code == 200
    assert response.json() == {"items": [
        {"name": "Assets", "id": str(a.id), "type": "fake", "color_tag": "#123456"},
        {"name": "Zero", "id": str(z.id), "type": "fake", "color_tag": None},
    ]}
