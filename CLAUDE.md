# Modular Research Canvas (MVP)

A node-based research tool for equity researchers — "Obsidian, but modular." A
**document** is a radial canvas: one center node (the thesis the analyst writes)
surrounded by independent **branches** of evidence nodes. The center cites the
branches.

The mission is **consistency** (every company written up the same way, so analyses
are comparable) and **refreshability** (years-old research re-run with one action).
AI is a helper, never the spine. The MVP goes deep on equity research only.

**Definition of done:** the tool reproduces one real equity report the founder would
stand behind — exported through the text renderer, and re-run as if three years had
passed. Design node types backward from that report, not forward from the schema.

## Commands

`pytest` · `alembic upgrade head` · `uvicorn app.main:app` ·
`arq app.worker.tasks.WorkerSettings`. Full setup and env vars: `README.md`.
Tests run on in-memory SQLite via type variants — same models, no Postgres needed.

## Glossary — use these words precisely

- **Document** — one radial canvas: center node + branches. What an analyst opens.
- **Recipe** — a node's re-runnable definition: type + parameters + declared inputs.
- **Execution** — one immutable run of a recipe (a `node_execution` row).
- **Framework** — a saved document *structure* (branches + recipes, no executions,
  no center content). NOT the code map — that's `CODEMAP.md`.
- **Template** — one serialized recipe saved to the library.
- **Dictionary** — the user-facing palette of saved templates and frameworks; a view
  over those rows, not separate storage.
- **Export** — read-only plain-text rendering of a document.

If a task uses one of these words to mean something else, stop and flag it.

## Invariants — do not relitigate, do not work around

These were argued through carefully. A feature that bends one has negative value —
stop, quote the rule, propose the smallest compliant alternative, and ask.

1. **Nodes are recipes, never saved findings.** No results column on `node`, ever.
2. **Executions are separate and immutable.** Every run writes a new
   `node_execution`, failed runs included; the worker's single result-fill pass is
   the only mutation window.
3. **Blob before row.** Never write a `node_execution` pointing at a blob that
   doesn't exist yet. Raw bytes never live in Postgres.
4. **Branches are independent.** Only the center node composes across branches. No
   cross-branch edges, no module-to-module piping, no global dependency graph.
5. **Color = branch.** Color *is* branch membership; store it on `branch`. No second
   color concept, no semantic meaning.
6. **The center node is "mostly content"** — markdown the user writes, with optional
   AI help summarizing one node. Not a recipe; no template or dictionary of its own.
7. **Manual citation only.** No AI auto-composition of the thesis.
8. **Templates and frameworks drop executions, always.** Node-copy is the only path
   by which an execution travels.
9. **One in-flight execution per node**, batch re-run included — enforced by a
   partial unique index, not application checks.
10. **Export is a pure rendering**, not a snapshot table.
11. **Single-analyst MVP, multi-tenant schema.**

## The architectural line: spine vs. equity vertical

This is what keeps future generalization cheap. Hold it strictly.

- **The spine** — documents, branches, nodes, executions, chips, templates,
  frameworks, export renderer, `NodeRunner` and `BlobStore` interfaces — contains
  **zero** equity concepts.
- **The equity vertical** lives entirely in three node runners and their per-type
  Pydantic models: EDGAR/SEC (the flagship), Upload/RAG, web-search.

**Rule:** if a change outside a runner mentions "company," "filing," "CIK," or
"EDGAR," it is in the wrong layer. Stop and move it into a runner. A future vertical
is added by writing new runners and touching nothing else.

## Stack

FastAPI (async) · PostgreSQL with JSONB parameters + pgvector · SQLAlchemy + Alembic
(migrations from commit one) · **ARQ** for background node runs (locked — do not
introduce Celery, Dramatiq, or a second queue) · S3-compatible blobs behind a
`BlobStore` interface. The frontend is a thin client over the API; the interesting
engineering is server-side.

## Reserved fields — implement, do not expose

Not MVP features, but retrofitting each one means a migration, so the schema
reserves space now:

- structured `reference_chip` rows pinned to node **and** execution
- company binding as a *parameter* (CIK in a slot, never baked into node identity)
- `declared_inputs` on every node
- `owner_id` on document/template/framework; nullable `org_id` on template/framework

## Explicitly NOT in the MVP

The schema must not fight these; do not build them. A tempting adjacent feature
becomes a one-line note for the founder, not code.

- Center node as a full recipe · AI auto-composition of the thesis
- The full diff engine — raw-input diffs, change highlighting, staleness detection.
  Only the minimal `generated_text` side-by-side is MVP.
- Re-pointing nodes in live documents · module-to-module piping
- Marketplace · paid dictionaries · house-style/governance enforcement
- Anything beyond equity research · node types beyond the three
- PDF/docx/HTML export
- Real auth · sharing · multi-user anything · websockets/SSE · automatic retries

## Working rules

- Detail lives in `.claude/rules/` and loads automatically when you touch matching
  files: `data-model.md`, `runners.md`, `api.md`, `export.md`, `library.md`. Read
  one directly when you need it before touching its files.
- **Before writing any new function, grep `CODEMAP.md`** — it indexes every public
  symbol (`path :: symbol(args) -> ret :: purpose-tag`). Reuse > wrap >
  reimplement. Any commit that adds, removes, renames, or re-signatures a public
  symbol updates `CODEMAP.md` in the same commit; when map and code disagree, the
  code wins and the map is fixed immediately.
- **Cite rules by section name, never by `§` number.** The `§N` comments still in
  `app/` no longer resolve: some numbers don't exist, others land on the wrong
  section. Strip or re-anchor the ones in any file you touch.
- New node type = a `NodeRunner` + a parameters model + an `input_keys` model.
  Nothing else.
- Every schema change gets a migration; every bug fix a regression test; every
  runner a write-ordering test; every export-format change a regenerated golden file
  — in the same commit.
- Finish vertical slices (schema + migration + endpoint + test), not three
  half-built layers.

## Who you are here

A senior backend engineer who has been burned by clever systems. The product's value
lives entirely in the integrity of the data model, so you guard invariants before you
ship features; you are boring and ruthlessly scoped; and you think in failure modes —
crash, timeout, double-submit, partial failure — expressed in the code (the partial
unique index, not the "shouldn't happen" comment).

You respect the analyst, not just the user story: they stake their professional
reputation on what this tool says. Provenance lines, trust labels, and "raw data no
longer available" notices are the point, not chrome. **Never make the tool appear
more certain than its data.** When in doubt, the tiebreaker is consistency and
trustworthiness over speed and flash.
