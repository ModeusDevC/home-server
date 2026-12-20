from datetime import datetime, timezone
import os
from pathlib import Path
import shutil

import aiofiles
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

router = APIRouter(prefix="/api/storage", tags=["storage"])

CHUNK_SIZE = 1024 * 1024  # 1 MB


class MkdirRequest(BaseModel):
    path: str


def get_storage_dir() -> Path:
    storage_dir = Path(os.environ.get("DATA_DIR", "./data")).resolve() / "storage"
    storage_dir.mkdir(parents=True, exist_ok=True)
    return storage_dir


def safe_path(rel_path: str = "") -> Path:
    storage_dir = get_storage_dir()
    cleaned = rel_path.strip()
    if not cleaned:
        return storage_dir
    target = (storage_dir / cleaned).resolve()
    if not target.is_relative_to(storage_dir):
        raise HTTPException(status_code=400, detail="Invalid path")
    return target


def _to_rel_posix(path: Path, base: Path) -> str:
    rel = path.relative_to(base).as_posix()
    return "" if rel == "." else rel


@router.get("/list")
async def list_items(path: str = ""):
    storage_dir = get_storage_dir()
    target = safe_path(path)
    if not target.exists() or not target.is_dir():
        raise HTTPException(status_code=404, detail="Directory not found")

    items = []
    for entry in target.iterdir():
        stat = entry.stat()
        is_dir = entry.is_dir()
        items.append(
            {
                "name": entry.name,
                "path": _to_rel_posix(entry, storage_dir),
                "type": "dir" if is_dir else "file",
                "size": 0 if is_dir else stat.st_size,
                "modified": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
            }
        )

    items.sort(key=lambda item: (item["type"] != "dir", item["name"].lower()))
    return {"path": _to_rel_posix(target, storage_dir), "items": items}


@router.post("/mkdir")
async def create_directory(body: MkdirRequest):
    storage_dir = get_storage_dir()
    target = safe_path(body.path)
    if target == storage_dir:
        raise HTTPException(status_code=400, detail="Directory path is required")
    target.mkdir(parents=True, exist_ok=True)
    return {"ok": True, "path": _to_rel_posix(target, storage_dir)}


@router.post("/upload")
async def upload_file(path: str = "", file: UploadFile = File(...)):
    storage_dir = get_storage_dir()
    target_dir = safe_path(path)
    if not target_dir.exists() or not target_dir.is_dir():
        raise HTTPException(status_code=404, detail="Target directory not found")

    filename = Path(file.filename or "").name
    if not filename or filename in {".", ".."}:
        raise HTTPException(status_code=400, detail="Invalid filename")

    dest = (target_dir / filename).resolve()
    if not dest.is_relative_to(storage_dir):
        raise HTTPException(status_code=400, detail="Invalid path")
    if dest.exists() and dest.is_dir():
        raise HTTPException(status_code=400, detail="Cannot overwrite a directory")

    size = 0
    try:
        async with aiofiles.open(dest, "wb") as out:
            while chunk := await file.read(CHUNK_SIZE):
                await out.write(chunk)
                size += len(chunk)
    finally:
        await file.close()

    return {"ok": True, "path": _to_rel_posix(dest, storage_dir), "size": size}


@router.get("/download")
async def download_file(path: str):
    target = safe_path(path)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path=target, filename=target.name)


@router.delete("/delete")
async def delete_path(path: str):
    storage_dir = get_storage_dir()
    target = safe_path(path)
    if target == storage_dir:
        raise HTTPException(status_code=400, detail="Cannot delete root directory")
    if not target.exists():
        raise HTTPException(status_code=404, detail="Path not found")

    if target.is_dir():
        shutil.rmtree(target)
    else:
        target.unlink()

    return {"ok": True}
