# Research Canvas

Build repeatable research from connected modules. Small orange retrieval nodes
provide data to larger green calculation nodes. Arrows point from each source
to the formula that consumes it. Equity research is the first niche for expansion. The platform is designed for researchers across disciplines.

## Run the visual prototype

Use Node 22. Run `npm ci` inside `web` on first setup if dependencies are missing.

```bash
cd web
npm run dev
```

Open http://localhost:5173. The canvas works without the Python services.

1. Inspect an orange node to see its sample source and period.
2. Click EBITDA to edit sample inputs, jot down session notes or connect rent expense. A fourth input changes the formula
   and the fictional result from $120M to $138M. Disconnect it to undo.
3. Choose Current ratio in the library to switch to a division example.
4. Drag modules or pan the background. Use the fit button to reset the layout.
5. Refresh all reloads `web/public/sample.json` and recomputes the result.
   Inspect Run history before reloading the page.

This is a local demonstration with preset connections and in-memory state.
There are no live filings, arbitrary formulas, saved layouts or server-side
dependency runs on this screen yet. The earlier text upload exercise is at
`/trial.html` and requires the API and worker.

## Product direction

The first two module categories are automated data retrieval and calculations.
Start with a single SEC EDGAR metric with a value, units, period, source and
retrieval time. Then connect metrics to formulas. A refresh should run all
upstream dependencies and preserve previous results with their source records.
Reusable templates should describe the work so researchers can eventually share
it across teams and disciplines.

See [engineering guidance](CLAUDE.md) and the [code index](CODEMAP.md).

## Run the backend

FastAPI accepts requests and records executions in PostgreSQL. ARQ places job
messages in Redis. A separate worker reads the queue, runs the selected module
and stores the result. Redis alone does not run jobs. Use separate terminals for
the API and worker, with the Python environment activated in both.

Requires PostgreSQL (with the `pgvector` extension available) and Redis.

```bash
pip install -e ".[dev]"

# configure (all settings prefixed RC_, see app/config.py)
export RC_DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/research_canvas
export RC_REDIS_URL=redis://localhost:6379/0
export RC_ANTHROPIC_API_KEY=...   # only needed for the web-search node

alembic upgrade head      # schema
python -m app.seed        # the single MVP user
arq app.worker.tasks.WorkerSettings   # worker (terminal 1)
uvicorn app.main:app                  # API    (terminal 2)
```

## Test

```bash
pytest
```

Tests run on in-memory SQLite via SQLAlchemy type variants — same models, no
Postgres needed. The export renderer is locked by `tests/golden/export_basic.txt`;
intentional format changes regenerate it in the same commit.

## Frontend

The frontend is a same-origin Vite application under `web/`. Use Node 22 LTS:

```bash
cd web
npm ci
npm run dev             # Vite development server; /api proxies to FastAPI
npm run build           # writes web/dist for FastAPI static serving
npm run api:types       # regenerate openapi.json and schema.d.ts
```

The committed `web/openapi.json` is the readable API contract. CI regenerates it
and the OpenAPI TypeScript declarations, then fails if either file drifts.
