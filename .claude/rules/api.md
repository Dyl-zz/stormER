---
paths:
  - "app/api/**"
  - "app/main.py"
---

# API conventions

The frontend is a thin client; the API is the product surface.

- **Shape:** resource-oriented REST under `/api/v1`. Plural nouns
  (`/documents/{id}/branches`, `/nodes/{id}/executions`). JSON bodies validated by
  the same Pydantic models the rest of the codebase uses — no hand-rolled dicts.
- **Async job pattern (the important one):** running a node is
  `POST /nodes/{id}/executions` → `202 Accepted` + the new execution row
  (`status = queued`). Document re-run is `POST /documents/{id}/run` → `202` +
  created execution ids + skipped list. The client **polls** `GET /executions/{id}`.
  Polling is locked for the MVP — no websockets, no SSE. Executions take
  seconds-to-minutes and a 2s poll is fine. Do not build a push channel without
  flagging it first.
- **Diff has no endpoint:** the client fetches two execution rows and renders the
  comparison itself.
- **Errors:** one envelope everywhere —
  `{ "error": { "code": "<machine_code>", "message": "<human text>", "detail": {} } }`.
  `409` for the in-flight-execution conflict, `422` for parameter validation
  (return the Pydantic error detail), `404` for missing resources.
- **Pagination:** keyset (`?after=<created_at,id>&limit=`) on execution history;
  default 20, max 100. Offset pagination is forbidden on `node_execution` — the
  table grows forever by design.
- **Immutability:** no `PUT`/`PATCH` on `node_execution` except the single
  label-promotion endpoint `POST /executions/{id}/promote`. Recipes (`node`) are
  freely editable; editing a recipe never touches its executions.

## Auth and tenancy

Single analyst, local deployment. One seeded user row; no signup, no roles, no
sharing. **Do not build login flows.** Every query path still goes through the
`get_current_user()` dependency even though it returns the seeded user — adding real
auth later is swapping one dependency, not auditing every endpoint.
`template.org_id` / `framework.org_id` are reserved and nullable; nothing reads them.
