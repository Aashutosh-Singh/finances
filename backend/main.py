"""FastAPI main app entry point."""
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(
    title="StockMind — Stock Analysis Platform",
    description="Multi-phase systematic stock analysis for NSE, BSE, and global markets.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
from backend.routers import markets, analysis, watchlist
app.include_router(markets.router)
app.include_router(analysis.router)
app.include_router(watchlist.router)

# Health check
@app.get("/api/health")
def health():
    return {"status": "ok", "app": "StockMind"}


# Serve frontend static files
frontend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")

if os.path.exists(frontend_dir):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dir, "assets")), name="assets")
    app.mount("/css", StaticFiles(directory=os.path.join(frontend_dir, "css")), name="css")
    app.mount("/js", StaticFiles(directory=os.path.join(frontend_dir, "js")), name="js")

    @app.get("/")
    def serve_frontend():
        return FileResponse(os.path.join(frontend_dir, "index.html"))

    @app.get("/{path:path}")
    def serve_spa(path: str):
        static_file = os.path.join(frontend_dir, path)
        if os.path.exists(static_file) and os.path.isfile(static_file):
            return FileResponse(static_file)
        return FileResponse(os.path.join(frontend_dir, "index.html"))


# Init DB on startup
@app.on_event("startup")
def startup():
    from backend.database import init_db
    init_db()
    logger.info("✅ StockMind backend started. Database initialised.")
