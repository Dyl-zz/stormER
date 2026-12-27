# Modular Research Canvas

Researchers build, reuse and refresh connected modules across disciplines.
Equity research is the first niche for product expansion. Keep domain logic in adapters.
The two MVP categories are automated retrieval and configurable calculations.

## MVP acceptance target

Retrieve a dated numeric metric from SEC EDGAR with units and provenance.
Connect two metrics to a configurable calculation, refresh all upstream data,
and verify the result against the source. Preserve earlier executions. Save the
recipe and reuse it with new inputs. The current browser prototype demonstrates
the interaction with local examples. See README for implemented functionality.

## Dependency graph

- A module is a visible node. A directed edge binds a source output to a named
  input of another module in the same document. Branches group nodes visually.
  Edges may cross branches. A source can feed several calculations.
- Reject cycles, missing bindings and incompatible units or reporting periods.
  Validate scope and ownership before resolving an input.
- Refresh traverses every upstream dependency. Schedule independent sources
  concurrently, fetch shared inputs once per run and wait for all prerequisites.
  Record the exact upstream execution IDs, formula and source metadata.
- On failure, block dependent calculations and expose the failed input.
  A previous result may remain visible with a stale label. Never silently mix
  historical and fresh values. Snapshots require explicit treatment.
- Use a restricted formula grammar with named inputs. Avoid arbitrary code execution.
  Formula variations such as EBITDA and EBITDAR should be reusable recipes.
- Use orange outlines for retrieval and green for calculations. Also display
  category icons. Larger calculation nodes receive arrows from smaller sources.

## Commands

`pytest` · `alembic upgrade head` · `uvicorn app.main:app` ·
`arq app.worker.tasks.WorkerSettings`. Full setup and env vars: `README.md`.
Tests run on in-memory SQLite via type variants — same models, no Postgres needed.

## Glossary — use these words precisely

- **Document** — a research canvas with modules, connections and optional written analysis.
- **Recipe** — a node's re-runnable definition: type + parameters + declared inputs.
- **Execution** — one immutable run of a recipe (a `node_execution` row).
- **Framework** — a saved document *structure* (branches + recipes, no executions,
  no center content). NOT the code map — that's `CODEMAP.md`.
- **Template** — one serialized recipe saved to the library.
- **Dictionary** — the user-facing palette of saved templates and frameworks; a view
  over those rows, not separate storage.
- **Export** — read-only plain-text rendering of a document.

## Data integrity

1. **Nodes are recipes, never saved findings.** No results column on `node`, ever.
2. **Executions are separate and immutable.** Every run writes a new
   `node_execution`, failed runs included; the worker's single result-fill pass is
   the only mutation window.
3. **Blob before row.** Never write a `node_execution` pointing at a blob that
   doesn't exist yet. Raw bytes never live in Postgres.
4. **Dependencies are explicit.** Document order and node positions do not define execution order.
5. **Category determines outline.** Keep legacy branch colors compatible with storage.
6. **Written analysis** stays in the existing center record. A calculation in the
   middle of a graph is an ordinary module, separate from that record.
7. **Manual citation only.** No AI auto-composition of the thesis.
8. **Templates and frameworks drop executions, always.** Node-copy is the only path
   by which an execution travels.
9. **One in-flight execution per node**, batch re-run included — enforced by a
   partial unique index, not application checks.
10. **Export is a pure rendering**, not a snapshot table.
11. **Single-analyst MVP, multi-tenant schema.**

## Architecture

Keep documents, graphs, templates, executions, exports and job scheduling
domain-neutral. Runners handle source protocols and calculations. Existing
EDGAR, upload and web search integrations remain supported. Keep routing,
execution planning and runner implementation separate.

FastAPI, PostgreSQL with pgvector, SQLAlchemy, Alembic, ARQ on Redis and a
BlobStore interface power the backend. The React prototype runs independently.
Keep demo state clearly labeled and isolated from persisted execution records.

## Later work

Cross-user sharing, public libraries, additional categories, full version diffs,
and automatic monitoring can follow the two-category MVP. Keep owner and org
fields, structured citations and existing upload history intact.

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
  Register it and test its input/output contract and failure behavior.
- Every schema change gets a migration; every bug fix a regression test; every
  runner a write-ordering test; every export-format change a regenerated golden file
  — in the same commit.
- Finish vertical slices (schema + migration + endpoint + test), not three
  half-built layers.

- Work in small, explainable changes. Explain the route from the UI to the
  responsible function when introducing a concept. Preserve the researcher's
  own exercises and avoid unrelated rewrites.
- Make uncertainty, source identity, freshness and unavailable data visible.
