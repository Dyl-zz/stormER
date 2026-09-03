"""The node-type catalogue — what a client needs to render parameter forms.

Spine-blind (§5): this serves whatever the runner registry holds and learns
nothing about what a CIK is. Adding a node type changes the response without
changing this file, which is the same seam the worker uses to pick a runner.
"""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.spine.models import User
from app.spine.runner import all_runners, binding_fields

router = APIRouter()


@router.get("/node-types")
async def list_node_types(user: User = Depends(get_current_user)) -> dict:
    """Per-type parameter schemas, so the client generates forms instead of
    hardcoding three of them.

    `binding_fields` is surfaced explicitly rather than making the client dig
    through `json_schema_extra` — same generic harvest framework instantiation
    uses. `trust_label` and `refreshable` travel with it because both are
    per-type facts the UI must state plainly: the trust line on every finding,
    and "snapshot — not refreshed" on nodes a document re-run will skip.
    """
    return {
        "items": [
            {
                "type": runner.node_type,
                "trust_label": runner.trust_label,
                "refreshable": runner.refreshable,
                "parameters_schema": runner.params_model.model_json_schema(),
                "binding_fields": binding_fields(runner.params_model),
            }
            for runner in all_runners()
        ]
    }
