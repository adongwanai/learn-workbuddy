from __future__ import annotations

import json
import os
import socket
import stat
import subprocess
import sys
import tempfile
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable


_MAX_REQUEST_BYTES = 65536
_MIN_PORT = 1
_MAX_PORT = 65535
_TERMINATE_TIMEOUT_SECONDS = 5.0
_CLIENT_TIMEOUT_SECONDS = 5.0
_DRAIN_TIMEOUT_SECONDS = 0.2
_DRAIN_MAX_BYTES = 262144


class _SidecarRPCError(ValueError):
    """Structured JSON-RPC error raised for invalid sidecar requests."""

    def __init__(self, message: str, *, code: int = -32602) -> None:
        super().__init__(message)
        self.code = code


@dataclass
class SidecarSession:
    id: str
    port: int
    process: subprocess.Popen[str]


class SidecarManager:
    """Tiny sidecar manager inspired by WorkBuddy's control socket pattern."""

    def __init__(
        self,
        socket_path: Path | None = None,
        *,
        process_factory: Callable[..., subprocess.Popen[str]] | None = None,
        terminate_timeout: float = _TERMINATE_TIMEOUT_SECONDS,
    ) -> None:
        self.socket_path = (
            Path(socket_path)
            if socket_path is not None
            else Path(tempfile.gettempdir()) / "mini-workbuddy-sidecar.sock"
        )
        self.sessions: dict[str, SidecarSession] = {}
        self._server: socket.socket | None = None
        self._owns_socket = False
        self._lock = threading.Lock()
        self._stop_event = threading.Event()
        self._ready = threading.Event()
        self._process_factory = process_factory or subprocess.Popen
        self._terminate_timeout = terminate_timeout

    def __enter__(self) -> SidecarManager:
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.stop()

    def wait_ready(self, timeout: float = 5.0) -> bool:
        """Wait until the control socket is bound and accepting connections."""

        return self._ready.wait(timeout)

    def start(self) -> None:
        self._stop_event.clear()
        server = self._prepare_socket()
        with self._lock:
            self._server = server
            self._owns_socket = True
        self._ready.set()
        print(f"sidecar control socket: {self.socket_path}")
        try:
            while not self._stop_event.is_set():
                try:
                    client, _ = server.accept()
                except socket.timeout:
                    continue
                except OSError:
                    if self._stop_event.is_set():
                        break
                    raise
                threading.Thread(
                    target=self._handle_client,
                    args=(client,),
                    daemon=True,
                ).start()
        except KeyboardInterrupt:
            pass
        finally:
            self.stop()

    def stop(self) -> None:
        """Close the control socket, remove the socket file, and reap sessions."""

        self._stop_event.set()
        self._ready.clear()
        with self._lock:
            server = self._server
            self._server = None
            owns_socket = self._owns_socket
            self._owns_socket = False
            sessions = list(self.sessions.values())
            self.sessions.clear()

        if server is not None:
            try:
                server.close()
            except OSError:
                pass
        if owns_socket:
            self._unlink_socket_path()
        if sessions:
            self._terminate_processes([session.process for session in sessions])

    def _prepare_socket(self) -> socket.socket:
        self.socket_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            existing = os.lstat(self.socket_path)
        except FileNotFoundError:
            existing = None
        if existing is not None:
            if not stat.S_ISSOCK(existing.st_mode):
                raise OSError(f"refusing to overwrite non-socket path: {self.socket_path}")
            self.socket_path.unlink()

        bound = False
        server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        try:
            server.bind(str(self.socket_path))
            bound = True
            if os.name != "nt":
                os.chmod(self.socket_path, 0o600)
            server.listen(8)
            server.settimeout(0.2)
        except Exception:
            server.close()
            if bound:
                self._unlink_socket_path()
            raise
        return server

    def _unlink_socket_path(self) -> None:
        try:
            existing = os.lstat(self.socket_path)
        except FileNotFoundError:
            return
        if stat.S_ISSOCK(existing.st_mode):
            try:
                self.socket_path.unlink()
            except FileNotFoundError:
                pass

    def _read_request(self, client: socket.socket) -> bytes:
        chunks: list[bytes] = []
        total = 0
        while total <= _MAX_REQUEST_BYTES:
            chunk = client.recv(min(16384, _MAX_REQUEST_BYTES + 1 - total))
            if not chunk:
                break
            chunks.append(chunk)
            total += len(chunk)
            if total > _MAX_REQUEST_BYTES:
                break
            data = b"".join(chunks)
            try:
                text = data.decode("utf-8")
            except UnicodeDecodeError as exc:
                if exc.reason != "unexpected end of data":
                    break
                continue
            stripped = text.strip()
            if not stripped:
                continue
            try:
                json.loads(stripped)
                break
            except json.JSONDecodeError as exc:
                if not self._is_incomplete_json(stripped, exc):
                    break
        return b"".join(chunks)

    @staticmethod
    def _is_incomplete_json(text: str, exc: json.JSONDecodeError) -> bool:
        if exc.pos >= len(text):
            return True
        if "Unterminated string" in exc.msg:
            return True
        if "Invalid \\uXXXX escape" in exc.msg and len(text) - exc.pos <= 5:
            return True
        tail = text[exc.pos:]
        if tail in {"-", ".", "e", "E", "e+", "e-", "E+", "E-"}:
            return True
        return any(
            literal.startswith(tail) and tail != literal
            for literal in ("true", "false", "null")
        )

    def _handle_client(self, client: socket.socket) -> None:
        with client:
            client.settimeout(_CLIENT_TIMEOUT_SECONDS)
            try:
                raw_bytes = self._read_request(client)
            except OSError:
                return
            if not raw_bytes:
                return

            request_id: Any = None
            try:
                if len(raw_bytes) > _MAX_REQUEST_BYTES:
                    raise _SidecarRPCError("request exceeds maximum size", code=-32600)
                try:
                    request = json.loads(raw_bytes.decode("utf-8"))
                except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                    raise _SidecarRPCError(f"invalid JSON request: {exc}", code=-32700) from exc
                if not isinstance(request, dict):
                    raise _SidecarRPCError("request must be a JSON object", code=-32600)
                request_id = request.get("id")
                result = self.dispatch(request.get("method"), request.get("params"))
                response: dict[str, Any] = {
                    "jsonrpc": "2.0",
                    "id": request_id,
                    "result": result,
                }
            except _SidecarRPCError as exc:
                response = {
                    "jsonrpc": "2.0",
                    "id": request_id,
                    "error": {"code": exc.code, "message": str(exc)},
                }
            except Exception as exc:
                response = {
                    "jsonrpc": "2.0",
                    "id": request_id,
                    "error": {"code": -32603, "message": str(exc)},
                }

            try:
                client.sendall(json.dumps(response, ensure_ascii=False).encode("utf-8"))
            except OSError:
                return
            self._close_client_gracefully(client)

    @staticmethod
    def _close_client_gracefully(client: socket.socket) -> None:
        try:
            client.shutdown(socket.SHUT_WR)
        except OSError:
            return

        deadline = time.monotonic() + _DRAIN_TIMEOUT_SECONDS
        drained = 0
        while drained < _DRAIN_MAX_BYTES:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            try:
                client.settimeout(remaining)
                chunk = client.recv(min(16384, _DRAIN_MAX_BYTES - drained))
            except OSError:
                break
            if not chunk:
                break
            drained += len(chunk)

    def dispatch(self, method: Any, params: Any = None) -> dict[str, Any]:
        if not isinstance(method, str) or not method:
            raise _SidecarRPCError("method must be a non-empty string", code=-32600)
        if params is None:
            params = {}
        if not isinstance(params, dict):
            raise _SidecarRPCError("params must be an object", code=-32602)
        if method == "session.create":
            return self.create_session(params)
        if method == "session.kill":
            return self.kill_session(self._validate_session_id(params.get("sessionId")))
        if method == "session.list":
            return {"sessions": self.list_sessions()}
        raise _SidecarRPCError(f"unknown method: {method}", code=-32601)

    def list_sessions(self) -> list[dict[str, Any]]:
        with self._lock:
            self._prune_exited_locked()
            return [
                {"id": session.id, "port": session.port, "pid": session.process.pid}
                for session in self.sessions.values()
            ]

    def create_session(self, params: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(params, dict):
            raise _SidecarRPCError("params must be an object", code=-32602)
        session_id = self._validate_session_id(params.get("sessionId"))
        port = self._validate_port(params.get("port"))
        with self._lock:
            self._prune_exited_locked()
            if session_id in self.sessions:
                raise _SidecarRPCError(f"session already exists: {session_id}", code=-32602)
            if any(session.port == port for session in self.sessions.values()):
                raise _SidecarRPCError(
                    f"port already in use by another session: {port}",
                    code=-32602,
                )
            process = self._process_factory(
                [sys.executable, "-m", "mini_workbuddy.server", "--port", str(port)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                text=True,
                env={**os.environ},
            )
            self.sessions[session_id] = SidecarSession(session_id, port, process)
        return {
            "sessionId": session_id,
            "port": port,
            "pid": process.pid,
            "acpEndpoint": f"http://127.0.0.1:{port}/api/v1/acp",
        }

    def kill_session(self, session_id: str) -> dict[str, Any]:
        session_id = self._validate_session_id(session_id)
        with self._lock:
            session = self.sessions.pop(session_id, None)
            self._prune_exited_locked()
        if session is None:
            raise _SidecarRPCError(f"unknown session: {session_id}", code=-32602)
        self._terminate_processes([session.process])
        return {"killed": True}

    def _prune_exited_locked(self) -> None:
        exited = [
            session_id
            for session_id, session in self.sessions.items()
            if session.process.poll() is not None
        ]
        for session_id in exited:
            self.sessions.pop(session_id, None)

    def _terminate_processes(self, processes: list[subprocess.Popen[str]]) -> None:
        live: list[subprocess.Popen[str]] = []
        for process in processes:
            if process.poll() is not None:
                continue
            try:
                process.terminate()
            except OSError:
                continue
            live.append(process)

        if not live:
            return

        deadline = time.monotonic() + self._terminate_timeout
        for process in live:
            remaining = max(0.0, deadline - time.monotonic())
            try:
                process.wait(timeout=remaining)
            except subprocess.TimeoutExpired:
                try:
                    process.kill()
                except OSError:
                    continue
                try:
                    process.wait(timeout=self._terminate_timeout)
                except subprocess.TimeoutExpired:
                    pass

    @staticmethod
    def _validate_session_id(value: Any) -> str:
        if not isinstance(value, str) or not value or value != value.strip():
            raise _SidecarRPCError(
                "sessionId must be a non-empty string without surrounding whitespace",
                code=-32602,
            )
        return value

    @staticmethod
    def _validate_port(value: Any) -> int:
        if isinstance(value, bool) or not isinstance(value, (int, str)):
            raise _SidecarRPCError("port must be an integer between 1 and 65535", code=-32602)
        try:
            port = int(value)
        except ValueError as exc:
            raise _SidecarRPCError("port must be an integer between 1 and 65535", code=-32602) from exc
        if not (_MIN_PORT <= port <= _MAX_PORT):
            raise _SidecarRPCError("port must be an integer between 1 and 65535", code=-32602)
        return port


def main() -> None:
    SidecarManager().start()


if __name__ == "__main__":
    main()

