import time
from pathlib import Path

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

import main
import scripts


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    with TestClient(main.app) as test_client:
        yield test_client


def _wait_for_script_status(
    client: TestClient, name: str, expected: set[str], timeout: float = 5.0
) -> dict:
    deadline = time.monotonic() + timeout
    last_data = {}
    while time.monotonic() < deadline:
        resp = client.get(f"/api/scripts/{name}/logs")
        assert resp.status_code == 200
        last_data = resp.json()
        if last_data["status"] in expected:
            return last_data
        time.sleep(0.05)
    raise AssertionError(f"Script {name} did not reach {expected}; last={last_data}")


# --- Storage tests ---


def test_storage_crud_and_overwrite(client: TestClient):
    # Create nested directory
    resp = client.post("/api/storage/mkdir", json={"path": "docs/sub"})
    assert resp.status_code == 200
    assert resp.json() == {"ok": True, "path": "docs/sub"}

    # Upload file
    content_v1 = b"hello world " * 100
    resp = client.post(
        "/api/storage/upload",
        params={"path": "docs/sub"},
        files={"file": ("note.txt", content_v1, "text/plain")},
    )
    assert resp.status_code == 200
    assert resp.json() == {
        "ok": True,
        "path": "docs/sub/note.txt",
        "size": len(content_v1),
    }

    # Overwrite existing file
    content_v2 = b"updated content"
    resp = client.post(
        "/api/storage/upload",
        params={"path": "docs/sub"},
        files={"file": ("note.txt", content_v2, "text/plain")},
    )
    assert resp.status_code == 200
    assert resp.json()["size"] == len(content_v2)

    # List root & nested dir
    resp = client.get("/api/storage/list")
    assert resp.status_code == 200
    root_items = resp.json()["items"]
    assert any(i["name"] == "docs" and i["type"] == "dir" for i in root_items)

    resp = client.get("/api/storage/list", params={"path": "docs/sub"})
    assert resp.status_code == 200
    sub_items = resp.json()["items"]
    assert len(sub_items) == 1
    assert sub_items[0]["name"] == "note.txt"
    assert sub_items[0]["type"] == "file"
    assert sub_items[0]["size"] == len(content_v2)

    # Download overwritten file
    resp = client.get("/api/storage/download", params={"path": "docs/sub/note.txt"})
    assert resp.status_code == 200
    assert resp.content == content_v2

    # Recursive delete of non-empty directory
    resp = client.delete("/api/storage/delete", params={"path": "docs"})
    assert resp.status_code == 200
    assert resp.json() == {"ok": True}

    resp = client.get("/api/storage/list")
    assert resp.status_code == 200
    assert resp.json()["items"] == []


def test_storage_path_traversal_and_root_delete_blocked(client: TestClient):
    assert client.get("/api/storage/list", params={"path": "../"}).status_code == 400
    assert client.post("/api/storage/mkdir", json={"path": "../escape"}).status_code == 400
    assert (
        client.post(
            "/api/storage/upload",
            params={"path": "../"},
            files={"file": ("evil.txt", b"x", "text/plain")},
        ).status_code
        == 400
    )
    assert (
        client.get("/api/storage/download", params={"path": "../secret.txt"}).status_code
        == 400
    )
    assert client.delete("/api/storage/delete", params={"path": "../"}).status_code == 400
    assert client.delete("/api/storage/delete", params={"path": ""}).status_code == 400


# --- Sites tests ---


def test_sites_discovery_redirect_and_serving(client: TestClient, tmp_path: Path):
    sites_dir = tmp_path / "sites"
    demo_dir = sites_dir / "demo"
    (demo_dir / "assets").mkdir(parents=True)
    (demo_dir / "index.html").write_text("<h1>Demo Site</h1>", encoding="utf-8")
    (demo_dir / "assets" / "app.css").write_text("body { color: red; }", encoding="utf-8")

    # Directory without index.html should be ignored
    (sites_dir / "no_index").mkdir(parents=True)
    (sites_dir / "no_index" / "readme.txt").write_text("hi", encoding="utf-8")

    resp = client.get("/api/sites")
    assert resp.status_code == 200
    assert resp.json() == {"sites": [{"name": "demo", "url": "/sites/demo/"}]}

    # 307 redirect from /sites/{name} to /sites/{name}/
    resp = client.get("/sites/demo", follow_redirects=False)
    assert resp.status_code == 307
    assert resp.headers["location"] == "/sites/demo/"

    # Serve index.html and nested static file
    resp = client.get("/sites/demo/")
    assert resp.status_code == 200
    assert "<h1>Demo Site</h1>" in resp.text

    resp = client.get("/sites/demo/assets/app.css")
    assert resp.status_code == 200
    assert "color: red" in resp.text


def test_sites_path_traversal_blocked(client: TestClient, tmp_path: Path):
    sites_dir = tmp_path / "sites"
    demo_dir = sites_dir / "demo"
    demo_dir.mkdir(parents=True)
    (demo_dir / "index.html").write_text("ok", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("top-secret", encoding="utf-8")

    resp = client.get("/sites/demo/%2e%2e/%2e%2e/secret.txt", follow_redirects=False)
    assert resp.status_code == 400

    resp = client.get("/sites/%2e%2e", follow_redirects=False)
    assert resp.status_code == 400


# --- Scripts tests ---


def test_scripts_discovery_run_ws_logs_and_buffer_clear(
    client: TestClient, tmp_path: Path
):
    scripts_dir = tmp_path / "scripts"
    marker = tmp_path / "run_count.txt"
    script_file = scripts_dir / "counter.py"
    script_file.write_text(
        f"from pathlib import Path\n"
        f"p = Path({str(marker)!r})\n"
        f"n = int(p.read_text()) + 1 if p.exists() else 1\n"
        f"p.write_text(str(n))\n"
        f"print(f'run-{{n}}-line-1', flush=True)\n"
        f"print(f'run-{{n}}-line-2', flush=True)\n",
        encoding="utf-8",
    )
    # Non-.py file should be ignored
    (scripts_dir / "notes.txt").write_text("ignore me", encoding="utf-8")

    # Auto-discovery
    resp = client.get("/api/scripts")
    assert resp.status_code == 200
    assert resp.json() == {
        "scripts": [{"name": "counter.py", "status": "idle", "returncode": None}]
    }

    # Connect WebSocket, start script, observe live log & exit status
    received_logs = []
    final_status = None
    with client.websocket_connect("/ws/scripts/counter.py/logs") as ws:
        history = ws.receive_json()
        assert history["type"] == "history"
        assert history["status"] == "idle"
        assert history["logs"] == []

        start_resp = client.post("/api/scripts/counter.py/start")
        assert start_resp.status_code == 200
        assert start_resp.json()["status"] == "running"

        for _ in range(20):
            msg = ws.receive_json()
            if msg["type"] == "log":
                received_logs.append(msg["line"])
            elif msg["type"] == "status" and msg["status"] == "exited":
                final_status = msg
                break

    assert received_logs == ["run-1-line-1", "run-1-line-2"]
    assert final_status is not None
    assert final_status["returncode"] == 0

    # REST logs endpoint matches
    rest_logs = client.get("/api/scripts/counter.py/logs")
    assert rest_logs.status_code == 200
    assert rest_logs.json()["logs"] == ["run-1-line-1", "run-1-line-2"]
    assert rest_logs.json()["status"] == "exited"

    # Re-run clears previous log buffer
    resp = client.post("/api/scripts/counter.py/start")
    assert resp.status_code == 200
    data = _wait_for_script_status(client, "counter.py", {"exited"})
    assert data["logs"] == ["run-2-line-1", "run-2-line-2"]
    assert data["returncode"] == 0


def test_scripts_stop_and_conflict(client: TestClient, tmp_path: Path):
    scripts_dir = tmp_path / "scripts"
    sleeper = scripts_dir / "sleeper.py"
    sleeper.write_text(
        "import time\n"
        "print('started', flush=True)\n"
        "while True:\n"
        "    time.sleep(0.2)\n",
        encoding="utf-8",
    )

    resp = client.post("/api/scripts/sleeper.py/start")
    assert resp.status_code == 200
    assert resp.json()["status"] == "running"

    # Starting an already running script returns 409 Conflict
    dup = client.post("/api/scripts/sleeper.py/start")
    assert dup.status_code == 409

    # Stop terminates the running script
    stop_resp = client.post("/api/scripts/sleeper.py/stop")
    assert stop_resp.status_code == 200
    assert stop_resp.json()["status"] == "stopped"

    logs_resp = client.get("/api/scripts/sleeper.py/logs")
    assert logs_resp.status_code == 200
    assert logs_resp.json()["status"] == "stopped"


def test_scripts_path_traversal_blocked(client: TestClient):
    with pytest.raises(HTTPException) as exc_info:
        scripts.safe_script_path("../evil.py")
    assert exc_info.value.status_code == 400

    assert client.post("/api/scripts/..%5cevil.py/start").status_code == 400
    assert client.post("/api/scripts/%2e%2e%2fevil.py/start").status_code in (400, 404)
    assert client.get("/api/scripts/not_a_script.txt/logs").status_code == 400
    assert client.post("/api/scripts/missing.py/start").status_code == 404

    with pytest.raises(WebSocketDisconnect) as ws_exc:
        with client.websocket_connect("/ws/scripts/..%5cevil.py/logs") as ws:
            ws.receive_json()
    assert ws_exc.value.code == 1008

    with pytest.raises(WebSocketDisconnect) as ws_missing:
        with client.websocket_connect("/ws/scripts/missing.py/logs") as ws:
            ws.receive_json()
    assert ws_missing.value.code == 1008


# --- Web frontend tests ---


def test_web_assets_served(client: TestClient):
    resp = client.get("/")
    assert resp.status_code == 200
    assert "text/html" in resp.headers["content-type"]

    css = client.get("/static/style.css")
    assert css.status_code == 200

    js = client.get("/static/app.js")
    assert js.status_code == 200
