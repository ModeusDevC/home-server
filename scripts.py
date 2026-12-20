import asyncio
import contextlib
import os
import sys
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect

router = APIRouter(tags=["scripts"])

MAX_LOG_LINES = 1000


@dataclass
class ScriptState:
    status: str = "idle"
    returncode: int | None = None
    logs: deque[str] = field(default_factory=lambda: deque(maxlen=MAX_LOG_LINES))
    process: asyncio.subprocess.Process | None = None
    reader_task: asyncio.Task | None = None
    stop_requested: bool = False
    subscribers: set[asyncio.Queue] = field(default_factory=set)


_states: dict[str, ScriptState] = {}


def get_scripts_dir() -> Path:
    scripts_dir = Path(os.environ.get("DATA_DIR", "./data")).resolve() / "scripts"
    scripts_dir.mkdir(parents=True, exist_ok=True)
    return scripts_dir


def safe_script_path(name: str) -> Path:
    if (
        not name
        or not name.endswith(".py")
        or "/" in name
        or "\\" in name
        or Path(name).name != name
    ):
        raise HTTPException(status_code=400, detail="Invalid script name")

    scripts_dir = get_scripts_dir()
    resolved = (scripts_dir / name).resolve()
    if not resolved.is_relative_to(scripts_dir) or resolved.parent != scripts_dir:
        raise HTTPException(status_code=400, detail="Invalid script path")

    if not resolved.is_file():
        raise HTTPException(status_code=404, detail="Script not found")

    return resolved


def _get_state(path: Path) -> ScriptState:
    key = str(path)
    state = _states.get(key)
    if state is None:
        state = ScriptState()
        _states[key] = state
    return state


def _broadcast(state: ScriptState, message: dict) -> None:
    for queue in list(state.subscribers):
        try:
            queue.put_nowait(message)
        except asyncio.QueueFull:
            with contextlib.suppress(asyncio.QueueEmpty):
                queue.get_nowait()
            with contextlib.suppress(asyncio.QueueFull):
                queue.put_nowait(message)


async def _read_output(state: ScriptState, process: asyncio.subprocess.Process) -> None:
    try:
        if process.stdout is not None:
            while True:
                raw_line = await process.stdout.readline()
                if not raw_line:
                    break
                line = raw_line.decode("utf-8", errors="replace").rstrip("\r\n")
                state.logs.append(line)
                _broadcast(state, {"type": "log", "line": line})
        await process.wait()
    except asyncio.CancelledError:
        raise
    finally:
        returncode = (
            await process.wait() if process.returncode is None else process.returncode
        )
        if state.process is process:
            state.returncode = returncode
            state.status = "stopped" if state.stop_requested else "exited"
            state.process = None
            state.reader_task = None
            _broadcast(
                state,
                {
                    "type": "status",
                    "status": state.status,
                    "returncode": state.returncode,
                },
            )


async def _stop_state(state: ScriptState) -> None:
    process = state.process
    reader_task = state.reader_task
    if process is None or process.returncode is not None:
        if reader_task is not None and not reader_task.done():
            try:
                await asyncio.wait_for(asyncio.shield(reader_task), timeout=1.0)
            except (asyncio.TimeoutError, asyncio.CancelledError):
                reader_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await reader_task
        return

    state.stop_requested = True
    with contextlib.suppress(ProcessLookupError):
        process.terminate()

    try:
        await asyncio.wait_for(process.wait(), timeout=3.0)
    except asyncio.TimeoutError:
        with contextlib.suppress(ProcessLookupError):
            process.kill()
        await process.wait()

    if reader_task is not None and not reader_task.done():
        try:
            await asyncio.wait_for(asyncio.shield(reader_task), timeout=1.0)
        except (asyncio.TimeoutError, asyncio.CancelledError):
            reader_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await reader_task


async def stop_all_scripts() -> None:
    running_states = [
        state
        for state in list(_states.values())
        if state.process is not None and state.process.returncode is None
    ]
    if running_states:
        await asyncio.gather(
            *(_stop_state(state) for state in running_states),
            return_exceptions=True,
        )


@router.get("/api/scripts")
async def list_scripts() -> dict:
    scripts_dir = get_scripts_dir()
    items = []
    for entry in sorted(scripts_dir.iterdir(), key=lambda p: p.name):
        if not entry.is_file() or not entry.name.endswith(".py"):
            continue
        resolved = entry.resolve()
        if not resolved.is_relative_to(scripts_dir) or resolved.parent != scripts_dir:
            continue
        state = _states.get(str(resolved))
        items.append(
            {
                "name": entry.name,
                "status": state.status if state is not None else "idle",
                "returncode": state.returncode if state is not None else None,
            }
        )
    return {"scripts": items}


@router.post("/api/scripts/{name}/start")
async def start_script(name: str) -> dict:
    path = safe_script_path(name)
    state = _get_state(path)

    if state.status == "running" or (
        state.process is not None and state.process.returncode is None
    ):
        raise HTTPException(status_code=409, detail="Script is already running")

    scripts_dir = get_scripts_dir()
    state.logs.clear()
    state.stop_requested = False
    state.returncode = None

    env = os.environ.copy()
    env.setdefault("PYTHONIOENCODING", "utf-8")

    process = await asyncio.create_subprocess_exec(
        sys.executable,
        "-u",
        str(path),
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
        cwd=str(scripts_dir),
        env=env,
    )
    state.process = process
    state.status = "running"
    state.returncode = None
    _broadcast(state, {"type": "status", "status": "running", "returncode": None})
    state.reader_task = asyncio.create_task(_read_output(state, process))

    return {
        "name": path.name,
        "status": state.status,
        "returncode": state.returncode,
    }


@router.post("/api/scripts/{name}/stop")
async def stop_script(name: str) -> dict:
    path = safe_script_path(name)
    state = _get_state(path)
    await _stop_state(state)
    return {
        "name": path.name,
        "status": state.status,
        "returncode": state.returncode,
    }


@router.get("/api/scripts/{name}/logs")
async def get_script_logs(name: str) -> dict:
    path = safe_script_path(name)
    state = _get_state(path)
    return {
        "name": path.name,
        "status": state.status,
        "returncode": state.returncode,
        "logs": list(state.logs),
    }


async def _wait_disconnect(websocket: WebSocket) -> None:
    try:
        while True:
            message = await websocket.receive()
            if message.get("type") == "websocket.disconnect":
                return
    except WebSocketDisconnect:
        return


@router.websocket("/ws/scripts/{name}/logs")
async def ws_script_logs(websocket: WebSocket, name: str) -> None:
    try:
        path = safe_script_path(name)
    except HTTPException:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    state = _get_state(path)
    queue: asyncio.Queue = asyncio.Queue(maxsize=2000)
    state.subscribers.add(queue)
    disconnect_task = asyncio.create_task(_wait_disconnect(websocket))

    try:
        await websocket.send_json(
            {
                "type": "history",
                "status": state.status,
                "returncode": state.returncode,
                "logs": list(state.logs),
            }
        )
        while not disconnect_task.done():
            get_task = asyncio.create_task(queue.get())
            done, _ = await asyncio.wait(
                {disconnect_task, get_task},
                return_when=asyncio.FIRST_COMPLETED,
            )
            if disconnect_task in done:
                get_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await get_task
                break
            payload = get_task.result()
            await websocket.send_json(payload)
    except WebSocketDisconnect:
        pass
    finally:
        disconnect_task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await disconnect_task
        state.subscribers.discard(queue)
