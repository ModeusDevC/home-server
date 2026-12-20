from contextlib import asynccontextmanager
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import scripts
import sites
import storage

BASE_DIR = Path(__file__).resolve().parent
WEB_DIR = BASE_DIR / "web"


def get_data_dir() -> Path:
    return Path(os.environ.get("DATA_DIR", "./data")).resolve()


@asynccontextmanager
async def lifespan(app: FastAPI):
    data_dir = get_data_dir()
    for subdir in ("storage", "sites", "scripts"):
        (data_dir / subdir).mkdir(parents=True, exist_ok=True)
    yield
    await scripts.stop_all_scripts()


app = FastAPI(title="Home Server", lifespan=lifespan)

app.include_router(storage.router)
app.include_router(sites.router)
app.include_router(scripts.router)


@app.get("/", include_in_schema=False)
async def index():
    return FileResponse(WEB_DIR / "index.html")


app.mount("/static", StaticFiles(directory=WEB_DIR, check_dir=False), name="static")
