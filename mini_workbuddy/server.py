from __future__ import annotations

import argparse
import json
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import unquote, urlparse

from .audit import AuditLog
from .agent import MiniAgent
from .config import HarnessConfig
from .events import EventBus
from .storage import Storage
from .tools import ToolRegistry


class HarnessRuntime:
    def __init__(self, config: HarnessConfig) -> None:
        self.config = config
        self.storage = Storage(config)
        self.events = EventBus()
        self.tools = ToolRegistry(config, self.storage)
        self.audit = AuditLog(config)
        # A previous process may have stopped after the durable JSONL append
        # but before publishing audit.head.  Recover only that one provable
        # state; ambiguous or tampered histories prevent runtime startup.
        self.audit_recovered = self.audit.recover_interrupted_append()
        self.agent = MiniAgent(self.storage, self.tools, self.events, self.audit)


class _BadRequestError(ValueError):
    """Raised when an HTTP request payload or parameter is malformed."""

    def __init__(self, message: str, *, rpc_code: int = -32600) -> None:
        super().__init__(message)
        self.rpc_code = rpc_code


def make_handler(runtime: HarnessRuntime) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        server_version = "MiniWorkBuddy/0.1"

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            parts = parsed.path.split("/")
            if parsed.path == "/api/v1/health":
                self.json({"data": {"status": "ok"}})
            elif parsed.path == "/api/v1/sessions":
                if not self.require_header():
                    return
                self.json({"data": [record.__dict__ for record in runtime.storage.list_sessions()]})
            elif (
                len(parts) == 6
                and parts[:4] == ["", "api", "v1", "sessions"]
                and parts[5] == "history"
            ):
                if not self.require_header():
                    return
                session_id = unquote(parts[4])
                try:
                    record = runtime.storage.load_session(session_id)
                except FileNotFoundError:
                    self.error(HTTPStatus.NOT_FOUND, f"session not found: {session_id}")
                    return
                except ValueError as exc:
                    self.error(HTTPStatus.BAD_REQUEST, str(exc))
                    return
                self.json({"data": runtime.storage.read_transcript(record)})
            elif parsed.path == "/api/v1/acp/events":
                if not self.require_header():
                    return
                self.sse()
            else:
                self.error(HTTPStatus.NOT_FOUND, "not found")

        def do_POST(self) -> None:
            parsed = urlparse(self.path)
            if parsed.path == "/api/v1/sessions":
                if not self.require_header():
                    return
                try:
                    body = self.body()
                    cwd = self._optional_str(body, "cwd", ".")
                    title = self._optional_str(body, "title", "Untitled")
                except _BadRequestError as exc:
                    self.error(HTTPStatus.BAD_REQUEST, str(exc))
                    return
                record = runtime.storage.create_session(cwd, title)
                self.json({"data": record.__dict__})
            elif parsed.path == "/api/v1/runs":
                if not self.require_header():
                    return
                try:
                    body = self.body()
                    cwd = self._optional_str(body, "cwd", ".")
                    prompt = self._optional_str(body, "prompt", "")
                except _BadRequestError as exc:
                    self.error(HTTPStatus.BAD_REQUEST, str(exc))
                    return
                record = runtime.storage.create_session(cwd, prompt[:60] or "Run")
                result = runtime.agent.prompt(record, prompt)
                self.json({"data": {"session": record.__dict__, **result}})
            elif parsed.path == "/api/v1/acp":
                if not self.require_header():
                    return
                self.handle_acp()
            else:
                self.error(HTTPStatus.NOT_FOUND, "not found")

        def handle_acp(self) -> None:
            try:
                message = self.body()
            except _BadRequestError as exc:
                self.json({"jsonrpc": "2.0", "id": None, "error": {"code": exc.rpc_code, "message": str(exc)}})
                return
            method = message.get("method")
            request_id = message.get("id")
            raw_params = message.get("params")
            if raw_params is None:
                params: dict[str, Any] = {}
            elif isinstance(raw_params, dict):
                params = raw_params
            else:
                self.json({"jsonrpc": "2.0", "id": request_id, "error": {"code": -32602, "message": "params must be an object"}})
                return
            try:
                if method == "initialize":
                    result: Any = {"protocolVersion": 1, "serverInfo": {"name": "mini-workbuddy", "version": "0.1"}}
                elif method == "session/new":
                    cwd = self._optional_str(params, "cwd", ".")
                    title = self._optional_str(params, "title", "ACP Session")
                    record = runtime.storage.create_session(cwd, title)
                    result = {"sessionId": record.id}
                elif method == "session/load":
                    session_id = self._required_str(params, "sessionId")
                    record = runtime.storage.load_session(session_id)
                    result = {"sessionId": record.id, "history": runtime.storage.read_transcript(record)}
                elif method == "session/prompt":
                    session_id = self._required_str(params, "sessionId")
                    prompt = self._optional_str(params, "prompt", "")
                    record = runtime.storage.load_session(session_id)
                    result = runtime.agent.prompt(record, prompt)
                else:
                    self.json({"jsonrpc": "2.0", "id": request_id, "error": {"code": -32601, "message": "method not found"}})
                    return
                self.json({"jsonrpc": "2.0", "id": request_id, "result": result})
            except json.JSONDecodeError as exc:
                self.json({"jsonrpc": "2.0", "id": request_id, "error": {"code": -32603, "message": str(exc)}})
            except (_BadRequestError, ValueError) as exc:
                self.json({"jsonrpc": "2.0", "id": request_id, "error": {"code": -32602, "message": str(exc)}})
            except Exception as exc:  # Teaching server: surface errors plainly.
                self.json({"jsonrpc": "2.0", "id": request_id, "error": {"code": -32603, "message": str(exc)}})

        def sse(self) -> None:
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            for event in runtime.events.subscribe():
                try:
                    self.wfile.write(event.to_sse())
                    self.wfile.flush()
                except OSError:
                    break

        def require_header(self) -> bool:
            if self.headers.get(runtime.config.request_header) != runtime.config.request_header_value:
                self.error(
                    HTTPStatus.FORBIDDEN,
                    f"missing {runtime.config.request_header}: {runtime.config.request_header_value}",
                )
                return False
            return True

        def body(self) -> dict[str, Any]:
            raw_length = self.headers.get("Content-Length", "0") or "0"
            try:
                length = int(raw_length)
            except ValueError as exc:
                raise _BadRequestError("invalid Content-Length header") from exc
            if length < 0:
                raise _BadRequestError("Content-Length must be non-negative")
            if length == 0:
                return {}
            raw = self.rfile.read(length)
            try:
                payload = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                raise _BadRequestError(f"invalid JSON body: {exc}", rpc_code=-32700) from exc
            if not isinstance(payload, dict):
                raise _BadRequestError("JSON body must be an object", rpc_code=-32600)
            return payload

        @staticmethod
        def _optional_str(payload: dict[str, Any], key: str, default: str) -> str:
            value = payload.get(key)
            if value is None or value == "":
                return default
            if not isinstance(value, str):
                raise _BadRequestError(f"field {key!r} must be a string", rpc_code=-32602)
            return value

        @staticmethod
        def _required_str(payload: dict[str, Any], key: str) -> str:
            value = payload.get(key)
            if not isinstance(value, str) or not value:
                raise _BadRequestError(f"field {key!r} must be a non-empty string", rpc_code=-32602)
            return value

        def json(self, payload: dict[str, Any], status: HTTPStatus = HTTPStatus.OK) -> None:
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def error(self, status: HTTPStatus, message: str) -> None:
            self.json({"error": {"message": message}}, status)

        def log_message(self, format: str, *args: Any) -> None:
            return

    return Handler


class SafeThreadingHTTPServer(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request: Any, client_address: Any) -> None:
        return


def run_server(port: int, host: str = "127.0.0.1") -> None:
    runtime = HarnessRuntime(HarnessConfig.from_env())
    handler = make_handler(runtime)
    httpd = SafeThreadingHTTPServer((host, port), handler)
    print(f"Mini WorkBuddy listening on http://{host}:{port}")
    httpd.serve_forever()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    run_server(args.port, args.host)


if __name__ == "__main__":
    main()
