"""FastAPI app factory. Run with: uvicorn app.main:app"""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.deps import get_blobstore
from app.api.errors import error_envelope, install_handlers
from app.api.routes import documents, executions, frameworks, node_types, nodes
from app.config import get_settings
from app.db import get_session_factory
from app.runners import register_all


_FRONTEND_DIST = Path(__file__).resolve().parent.parent / "web" / "dist"


@asynccontextmanager
async def lifespan(app: FastAPI):
    register_all(get_settings(), get_session_factory(), get_blobstore())
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="Modular Research Canvas", lifespan=lifespan)
    install_handlers(app)
    for router in (
        documents.router,
        nodes.router,
        node_types.router,
        executions.router,
        frameworks.router,
    ):
        app.include_router(router, prefix="/api/v1")

    # The built frontend is same-origin with the API. Keep the asset mount
    # ahead of the SPA fallback so hashed files are served directly.
    assets_dir = _FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend-assets")

        @app.get("/{path:path}", include_in_schema=False)
        async def _frontend_fallback(path: str):
            if path == "api/v1" or path.startswith("api/v1/"):
                return JSONResponse(
                    status_code=404,
                    content=error_envelope("not_found", "route not found"),
                )

            requested = (_FRONTEND_DIST / path).resolve()
            if requested.is_file() and _FRONTEND_DIST.resolve() in requested.parents:
                return FileResponse(requested)
            return FileResponse(_FRONTEND_DIST / "index.html")

    return app


app = create_app()
