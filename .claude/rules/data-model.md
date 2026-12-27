---
paths:
  - "app/spine/models/**"
  - "app/spine/executions.py"
  - "app/spine/sweep.py"
  - "app/worker/**"
  - "alembic/**"
---

# Data model: recipe / execution / blob

Three layers, deliberately separated. This is the core of the product.

**`node` — the recipe.** Type, `parameters` (JSONB), `declared_inputs` (JSONB),
branch membership and display ordinal. Use explicit dependencies for execution order. Never stores results.

**`node_execution` — immutable result record. Small, kept forever.**
- `id`, `node_id`, `status`, `created_at`, `started_at`, `finished_at`
- `generated_text` — the summary/finding (small)
- `input_keys` (JSONB) — the durable, re-fetchable identity of the inputs used
  (EDGAR: CIK + accession no.). Stored structurally on the row, not buried in the
  blob — it survives the sweep. Has a per-node-type Pydantic model the runner must
  populate and validate before the row is written. Empty/unvalidated `input_keys`
  is a bug.
- `error` (JSONB, nullable) — `code`, `message`, `retryable`. Never a bare traceback.
- `raw_data_uri` — blob pointer; null once swept
- `raw_data_state` — `present` | `swept` | `unrecoverable`
- `raw_data_meta` (JSONB) — content hash, byte size, MIME type
- `label` — `draft` (default) | `milestone`

**Blob storage — the heavy bytes.** Raw 10-K text, uploaded files, search result
pages. Keyed by execution id (or content hash for dedup). Never a Postgres column.

**Write ordering (worker rule):** blob FIRST, then the row with the pointer. An
orphan blob is recoverable by a sweep; a row pointing at a missing blob is the bad
case and must not happen.

**"Latest execution" is a defined term:** most recent by `created_at` with
`status = succeeded`. Node-copy, canvas display, AI summarization, diff defaults,
and export all use this. Never treat a `failed` or in-flight execution as latest.

## Tables

- `user` — seeded single row in MVP.
- `document` — one radial canvas; exactly one center node; `owner_id`.
- `branch` — groups nodes within a document. Retain legacy color for storage compatibility. Category controls outlines.
- `node` — belongs to a branch; `type`, ordinal, `parameters`, `declared_inputs`.
- `node_execution` — belongs to a node; immutable; small.
- `rag_chunk` — belongs to a `node_execution` (an indexing run); chunk text +
  pgvector embedding; deleted when its execution's raw data becomes `unrecoverable`.
- `center_node` — its own table (NOT a node type); markdown + reference chips.
- `reference_chip` — structured; references node + `node_execution`.
- `template` — serialized recipe (`type` + `parameters` + `declared_inputs` + color
  tag); NO execution FK, NO node FK; `owner_id`, reserved `org_id`.
- `framework` — serialized document structure (branches + recipes, JSONB); NO FKs to
  live rows; `owner_id`, reserved `org_id`.

Deliberately **no export table** and **no diff table**.

## Execution lifecycle and concurrency

```
queued ──► running ──► succeeded
                  └──► failed
```

- The API writes the row at `status = queued` with `raw_data_uri` null. This is the
  ONE permitted mutation window: the worker transitions `status`, sets
  `started_at`/`finished_at`, and fills results exactly once. After `succeeded` or
  `failed` the row is frozen — except the blob sweep updating
  `raw_data_uri`/`raw_data_state`, and a save gesture promoting `label`.
- **Failures write rows**, with the structured `error`. A timeout is a failure with
  `code = timeout`.
- **Timeouts:** every runner declares a per-type timeout (EDGAR generous, web-search
  tighter). The worker enforces it; no global default runners silently inherit.
- **Retries:** none automatic in the MVP. `error.retryable` exists so the UI can
  offer a one-click re-run, which is just a new execution.
- **Concurrency:** one in-flight (`queued` or `running`) execution per node,
  enforced with a partial unique index, not application checks alone. A second run
  request returns `409` with the in-flight execution's id.
- **Document-level re-run** (`POST /documents/{id}/run`, a core MVP feature):
  enqueues one execution per runnable node, returns `202` with created ids **plus a
  skipped list with reasons** — `snapshot` (Upload/RAG, surfaced as "snapshot — not
  refreshed," never silently omitted) and `in_flight` (a busy node is skipped, it
  does not 409 the batch). The canvas polls the returned executions individually.
- **Stuck runs:** a periodic sweep marks **in-flight** executions older than
  (timeout × 2) as `failed` — `running` too long with `code = worker_lost`,
  `queued` too long with `code = never_dispatched`. Both states must be reaped:
  a row left `queued` holds the partial unique index and would lock its node out
  of every future run. For the same reason a batch re-run never lets one node's
  enqueue failure abort the dispatch of the rest.

## Labels, retention, and the minimal diff

**Labels.** The user's "save" gesture does not create an execution — it *promotes*
one. `label` is `draft` by default; save sets `milestone`. Diff UI defaults to
comparing milestones, drafts only on request. (Consider auto-promoting a draft when
a reference chip cites it.)

**Minimal diff — IN the MVP, strictly this small:** side-by-side `generated_text`
between two executions of one node, defaulting to latest `milestone` vs. latest
succeeded run. Client-side rendering of two rows from the existing API — no diff
endpoint, no new tables, no raw-input diffing, no highlighting, no staleness
detection. This is the "what changed in 3 years?" payoff; it must not grow.

**Retention drives the blob sweep, not the rows.** `generated_text` + `input_keys`
are kept forever for every execution — they are the audit trail and diff history.
Raw blobs are swept **per node type**, because re-fetchability differs:
- **EDGAR:** swept aggressively for old drafts — fully re-fetchable from CIK +
  accession in `input_keys`. Set `raw_data_state = swept`.
- **Web-search:** kept longer — must stay inspectable, not cleanly re-fetchable.
- **Upload/RAG:** NOT re-fetchable (a user's file cannot be reconstructed). Keep
  longer; when finally dropped set `raw_data_state = unrecoverable` (chunks die
  with it).
- **`milestone`** executions keep blobs longer than drafts regardless of type.

**Diff degradation must be explicit:** `generated_text` diffs always work; raw-input
diffs only when both executions are `present`. Never fail silently — say so.
