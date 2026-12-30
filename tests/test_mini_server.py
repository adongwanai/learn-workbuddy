from __future__ import annotations

import http.client
import json
import threading
from pathlib import Path
from typing import Any

import pytest

from mini_workbuddy.config import HarnessConfig
from mini_workbuddy.server import HarnessRuntime, SafeThreadingHTTPServer, make_handler
from mini_workbuddy.storage import SessionRecord, Storage


@pytest.fixture()
def server_endpoint(tmp_path: Path):
    config = HarnessConfig(root_dir=tmp_path / "home")
    runtime = HarnessRuntime(config)
    httpd = SafeThreadingHTTPServer(("127.0.0.1", 0), make_handler(runtime))
    host, port = httpd.server_address
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    try:
        yield host, port, runtime, tmp_path
    finally:
        httpd.shutdown()
        httpd.server_close()
        thread.join(timeout=5)


def request_raw(
    host: str,
    port: int,
    method: str,
    path: str,
    *,
    body: bytes | None = None,
    headers: dict[str, str] | None = None,
) -> tuple[int, dict[str, Any]]:
    req_headers = {"X-Mini-WorkBuddy-Request": "1"}
    if headers is not None:
        req_headers.update(headers)
    conn = http.client.HTTPConnection(host, port, timeout=5)
    try:
        conn.putrequest(method, path)
        for key, value in req_headers.items():
            conn.putheader(key, value)
        if body is not None and "Content-Length" not in req_headers:
            conn.putheader("Content-Length", str(len(body)))
        conn.endheaders()
        if body is not None:
            conn.send(body)
        resp = conn.getresponse()
        payload = json.loads(resp.read().decode("utf-8"))
        return resp.status, payload
    finally:
        conn.close()


def request_json(
    host: str,
    port: int,
    method: str,
    path: str,
    payload: Any | None = None,
    *,
    headers: dict[str, str] | None = None,
) -> tuple[int, dict[str, Any]]:
    raw = None
    merged = dict(headers or {})
    if payload is not None:
        raw = json.dumps(payload).encode("utf-8")
        merged.setdefault("Content-Type", "application/json")
    return request_raw(host, port, method, path, body=raw, headers=merged)


@pytest.mark.parametrize(
    "bad_id",
    [
        "",
        ".",
        "..",
        "../outside",
        r"..\outside",
        "/tmp/outside",
        "nested/session",
        "session.json",
        "-leading-dash",
        "CON",
        "nul",
        "a\x00b",
    ],
)
def test_storage_rejects_unsafe_session_ids(tmp_path: Path, bad_id: str) -> None:
    storage = Storage(HarnessConfig(root_dir=tmp_path / "home"))
    outside = storage.config.root_dir / "outside.json"
    outside.write_text(
        json.dumps(
            {
                "id": "../outside",
                "cwd": str(tmp_path),
                "title": "outside",
                "created_at": 1,
                "updated_at": 1,
            }
        ),
        encoding="utf-8",
    )

    with pytest.raises(ValueError, match="path-safe"):
        storage.load_session(bad_id)

    record = SessionRecord(id=bad_id, cwd=str(tmp_path), title="bad", created_at=1, updated_at=1)
    with pytest.raises(ValueError, match="path-safe"):
        storage.write_session_record(record)
    with pytest.raises(ValueError, match="path-safe"):
        storage.transcript_path(record)


def test_storage_load_session_rejects_mismatched_record_id(tmp_path: Path) -> None:
    storage = Storage(HarnessConfig(root_dir=tmp_path / "home"))
    tampered = storage.config.sessions_dir / "valid-id.json"
    tampered.write_text(
        json.dumps(
            {
                "id": "other-id",
                "cwd": str(tmp_path),
                "title": "tampered",
                "created_at": 1,
                "updated_at": 1,
            }
        ),
        encoding="utf-8",
    )

    with pytest.raises(ValueError, match="mismatch"):
        storage.load_session("valid-id")


def test_storage_list_sessions_skips_invalid_records(tmp_path: Path) -> None:
    storage = Storage(HarnessConfig(root_dir=tmp_path / "home"))
    valid = storage.create_session(str(tmp_path), "good")
    (storage.config.sessions_dir / "bad-list.json").write_text("[]", encoding="utf-8")
    (storage.config.sessions_dir / "bad-id.json").write_text(
        json.dumps(
            {
                "id": "../escape",
                "cwd": str(tmp_path),
                "title": "bad",
                "created_at": 1,
                "updated_at": 1,
            }
        ),
        encoding="utf-8",
    )

    sessions = storage.list_sessions()
    assert [record.id for record in sessions] == [valid.id]


def test_server_session_history_validates_route_and_session_id(server_endpoint) -> None:
    host, port, runtime, tmp_path = server_endpoint
    outside = runtime.config.root_dir / "outside.json"
    outside.write_text(
        json.dumps(
            {
                "id": "../outside",
                "cwd": str(tmp_path),
                "title": "outside",
                "created_at": 1,
                "updated_at": 1,
            }
        ),
        encoding="utf-8",
    )

    status, created = request_json(
        host,
        port,
        "POST",
        "/api/v1/sessions",
        {"cwd": str(tmp_path), "title": "demo"},
    )
    assert status == 200
    session_id = created["data"]["id"]

    status, history = request_json(host, port, "GET", f"/api/v1/sessions/{session_id}/history")
    assert status == 200
    assert history["data"] == []

    status, missing = request_json(host, port, "GET", "/api/v1/sessions/missing-session-1/history")
    assert status == 404
    assert "session not found" in missing["error"]["message"]

    status, traversal = request_json(host, port, "GET", "/api/v1/sessions/..%2Foutside/history")
    assert status == 400
    assert "path-safe" in traversal["error"]["message"]

    status, extra_segment = request_json(
        host,
        port,
        "GET",
        f"/api/v1/sessions/{session_id}/extra/history",
    )
    assert status == 404
    assert extra_segment["error"]["message"] == "not found"


def test_server_rest_endpoints_reject_malformed_payloads(server_endpoint) -> None:
    host, port, _, _ = server_endpoint

    status, bad_json = request_raw(host, port, "POST", "/api/v1/sessions", body=b"{broken")
    assert status == 400
    assert "invalid JSON" in bad_json["error"]["message"]

    status, bad_utf8 = request_raw(host, port, "POST", "/api/v1/sessions", body=b"\xff\xfe")
    assert status == 400
    assert "invalid JSON" in bad_utf8["error"]["message"]

    status, non_object = request_json(host, port, "POST", "/api/v1/sessions", ["not", "an", "object"])
    assert status == 400
    assert "JSON object" in non_object["error"]["message"] or "must be an object" in non_object["error"]["message"]

    status, bad_length = request_raw(
        host,
        port,
        "POST",
        "/api/v1/sessions",
        body=b"",
        headers={"Content-Length": "-5"},
    )
    assert status == 400
    assert "Content-Length" in bad_length["error"]["message"]

    status, bad_prompt_type = request_json(host, port, "POST", "/api/v1/runs", {"cwd": ".", "prompt": 123})
    assert status == 400
    assert "prompt" in bad_prompt_type["error"]["message"]


def test_server_acp_validates_envelopes_params_and_session_ids(server_endpoint) -> None:
    host, port, runtime, tmp_path = server_endpoint
    outside = runtime.config.root_dir / "outside.json"
    outside.write_text(
        json.dumps(
            {
                "id": "../outside",
                "cwd": str(tmp_path),
                "title": "outside",
                "created_at": 1,
                "updated_at": 1,
            }
        ),
        encoding="utf-8",
    )

    status, parse_err = request_raw(host, port, "POST", "/api/v1/acp", body=b"{not-json")
    assert status == 200
    assert parse_err["error"]["code"] == -32700

    status, invalid_req = request_json(host, port, "POST", "/api/v1/acp", [1, 2, 3])
    assert status == 200
    assert invalid_req["error"]["code"] == -32600

    status, bad_params = request_json(
        host,
        port,
        "POST",
        "/api/v1/acp",
        {"jsonrpc": "2.0", "id": 1, "method": "session/new", "params": ["bad"]},
    )
    assert status == 200
    assert bad_params["id"] == 1
    assert bad_params["error"]["code"] == -32602

    status, traversal = request_json(
        host,
        port,
        "POST",
        "/api/v1/acp",
        {"jsonrpc": "2.0", "id": 2, "method": "session/load", "params": {"sessionId": "../outside"}},
    )
    assert status == 200
    assert traversal["id"] == 2
    assert traversal["error"]["code"] == -32602

    status, missing_id = request_json(
        host,
        port,
        "POST",
        "/api/v1/acp",
        {"jsonrpc": "2.0", "id": 3, "method": "session/prompt", "params": {"prompt": "pwd"}},
    )
    assert status == 200
    assert missing_id["id"] == 3
    assert missing_id["error"]["code"] == -32602

    status, created = request_json(
        host,
        port,
        "POST",
        "/api/v1/acp",
        {"jsonrpc": "2.0", "id": 4, "method": "session/new", "params": {"cwd": str(tmp_path)}},
    )
    assert status == 200
    session_id = created["result"]["sessionId"]

    status, prompted = request_json(
        host,
        port,
        "POST",
        "/api/v1/acp",
        {
            "jsonrpc": "2.0",
            "id": 5,
            "method": "session/prompt",
            "params": {"sessionId": session_id, "prompt": "tools"},
        },
    )
    assert status == 200
    assert prompted["result"]["toolResults"][0]["name"] == "tool_search"

    status, loaded = request_json(
        host,
        port,
        "POST",
        "/api/v1/acp",
        {"jsonrpc": "2.0", "id": 6, "method": "session/load", "params": {"sessionId": session_id}},
    )
    assert status == 200
    assert loaded["result"]["sessionId"] == session_id
    assert len(loaded["result"]["history"]) == 4
