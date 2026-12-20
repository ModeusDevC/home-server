import os
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, RedirectResponse

router = APIRouter(tags=["sites"])


def get_sites_dir() -> Path:
    return Path(os.environ.get("DATA_DIR", "./data")).resolve() / "sites"


def _safe_site_dir(site_name: str) -> Path:
    sites_dir = get_sites_dir()
    if not site_name or site_name in {".", ".."} or "/" in site_name or "\\" in site_name:
        raise HTTPException(status_code=400, detail="Invalid site name")
    site_dir = (sites_dir / site_name).resolve()
    if not site_dir.is_relative_to(sites_dir) or site_dir == sites_dir:
        raise HTTPException(status_code=400, detail="Invalid site name")
    return site_dir


@router.get("/api/sites")
async def list_sites():
    sites_dir = get_sites_dir()
    if not sites_dir.exists() or not sites_dir.is_dir():
        return {"sites": []}

    found = [
        entry
        for entry in sites_dir.iterdir()
        if entry.is_dir() and (entry / "index.html").is_file()
    ]
    found.sort(key=lambda entry: entry.name.lower())

    return {
        "sites": [
            {"name": entry.name, "url": f"/sites/{entry.name}/"}
            for entry in found
        ]
    }


@router.get("/sites/{site_name}")
async def redirect_site_root(site_name: str):
    _safe_site_dir(site_name)
    return RedirectResponse(url=f"/sites/{site_name}/", status_code=307)


@router.get("/sites/{site_name}/{file_path:path}")
async def serve_site_file(site_name: str, file_path: str = ""):
    site_dir = _safe_site_dir(site_name)
    if not site_dir.exists() or not site_dir.is_dir():
        raise HTTPException(status_code=404, detail="Site not found")

    rel = file_path if file_path else "index.html"
    target = (site_dir / rel).resolve()
    if not target.is_relative_to(site_dir):
        raise HTTPException(status_code=400, detail="Invalid path")

    if target.is_dir():
        target = (target / "index.html").resolve()
        if not target.is_relative_to(site_dir):
            raise HTTPException(status_code=400, detail="Invalid path")

    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found")

    return FileResponse(path=target)
