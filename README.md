# Modular Research Canvas — MVP backend

Node-based equity research tool. Architecture and locked decisions: `CLAUDE.md`.
Symbol index: `CODEMAP.md`.

## Run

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
# stormER
# stormER
# stormER
# stormER
