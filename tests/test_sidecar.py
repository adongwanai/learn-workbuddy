from __future__ import annotations

import json
import os
import socket
import stat
import subprocess
import sys
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import pytest

import mini_workbuddy.sidecar as sidecar_module
from mini_workbuddy.sidecar import SidecarManager


class FakeSocket:
    """Minimal socket double for testing graceful half-close and drain bounds."""

    def __init__(
        self,
        chunks: list[bytes | BaseException] | None = None,
        *,
        shutdown_error: OSError | None = None,
        infinite_chunk_size: int | None = None,
    ) -> None:
        self._chunks = list(chunks or [])
        self._shutdown_error = shutdown_error
        self._infinite_chunk_size = infinite_chunk_size
        self.shutdown_calls: list[int] = []
        self.timeouts: list[float | None] = []
        self.recv_sizes: list[int] = []
        self.drained_bytes = 0

    def shutdown(self, how: int) -> None:
        self.shutdown_calls.append(how)
        if self._shutdown_error is not None:
            raise self._shutdown_error

    def settimeout(self, value: float | None) -> None:
        self.timeouts.append(value)

    def recv(self, bufsize: int) -> bytes:
        self.recv_sizes.append(bufsize)
        if self._infinite_chunk_size is not None:
            chunk = b"x" * min(bufsize, self._infinite_chunk_size)
            self.drained_bytes += len(chunk)
            return chunk
        if not self._chunks:
            return b""
        item = self._chunks.pop(0)
        if isinstance(item, BaseException):
            raise item
        chunk = item[:bufsize]
        self.drained_bytes += len(chunk)
        return chunk


class FakeProcess:
    """Minimal Popen-compatible double for deterministic sidecar lifecycle tests."""

    _next_pid = 40_000

    def __init__(
        self,
        cmd: list[str],
        *,
        ignore_terminate: bool = False,
        **kwargs: Any,
    ) -> None:
        FakeProcess._next_pid += 1
        self.pid = FakeProcess._next_pid
        self.cmd = cmd
        self.kwargs = kwargs
        self.returncode: int | None = None
        self.terminated = False
        self.killed = False
        self.wait_calls = 0
        self._ignore_terminate = ignore_terminate

    def poll(self) -> int | None:
        return self.returncode

    def terminate(self) -> None:
        self.terminated = True
        if not self._ignore_terminate and self.returncode is None:
            self.returncode = -15

    def kill(self) -> None:
        self.killed = True
        if self.returncode is None:
            self.returncode = -9

    def wait(self, timeout: float | None = None) -> int:
        self.wait_calls += 1
        if self.returncode is None:
            raise subprocess.TimeoutExpired(self.cmd, timeout or 0.0)
        return self.returncode


def _send_raw(socket_path: Path, payload: bytes) -> bytes:
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
        client.settimeout(5.0)
        client.connect(str(socket_path))
        if payload:
            client.sendall(payload)
        chunks: list[bytes] = []
        while True:
            chunk = client.recv(65536)
            if not chunk:
                break
            chunks.append(chunk)
        return b"".join(chunks)


def _rpc_call(socket_path: Path, payload: Any) -> dict[str, Any]:
    raw = _send_raw(socket_path, json.dumps(payload).encode("utf-8"))
    return json.loads(raw.decode("utf-8"))


def _short_socket_dir() -> tempfile.TemporaryDirectory[str]:
    # macOS limits AF_UNIX socket paths to 104 bytes; keep paths short.
    return tempfile.TemporaryDirectory(prefix="wbsc-")


def test_create_list_kill_and_reject_conflicts() -> None:
    spawned: list[FakeProcess] = []

    def factory(cmd: list[str], **kwargs: Any) -> FakeProcess:
        proc = FakeProcess(cmd, **kwargs)
        spawned.append(proc)
        return proc

    manager = SidecarManager(process_factory=factory)
    created = manager.dispatch("session.create", {"sessionId": "sess-1", "port": 9101})
    assert created == {
        "sessionId": "sess-1",
        "port": 9101,
        "pid": spawned[0].pid,
        "acpEndpoint": "http://127.0.0.1:9101/api/v1/acp",
    }
    assert manager.dispatch("session.list", {}) == {
        "sessions": [{"id": "sess-1", "port": 9101, "pid": spawned[0].pid}]
    }

    with pytest.raises(ValueError, match="session already exists"):
        manager.dispatch("session.create", {"sessionId": "sess-1", "port": 9102})
    with pytest.raises(ValueError, match="port already in use"):
        manager.dispatch("session.create", {"sessionId": "sess-2", "port": 9101})
    assert len(spawned) == 1

    assert manager.dispatch("session.kill", {"sessionId": "sess-1"}) == {"killed": True}
    assert spawned[0].terminated is True
    assert spawned[0].wait_calls == 1
    assert manager.dispatch("session.list", {}) == {"sessions": []}

    with pytest.raises(ValueError, match="unknown session"):
        manager.dispatch("session.kill", {"sessionId": "sess-1"})


@pytest.mark.parametrize("bad_session_id", [None, "", "   ", " sess-1", "sess-1 ", 123])
def test_rejects_invalid_session_ids(bad_session_id: Any) -> None:
    manager = SidecarManager(process_factory=FakeProcess)
    with pytest.raises(ValueError, match="sessionId"):
        manager.create_session({"sessionId": bad_session_id, "port": 9200})
    with pytest.raises(ValueError, match="sessionId"):
        manager.kill_session(bad_session_id)


@pytest.mark.parametrize("bad_port", [None, True, False, 0, -1, 65536, 8765.5, "abc", ""])
def test_rejects_invalid_ports(bad_port: Any) -> None:
    manager = SidecarManager(process_factory=FakeProcess)
    with pytest.raises(ValueError, match="port"):
        manager.create_session({"sessionId": "sess-1", "port": bad_port})


def test_prunes_exited_sessions_and_allows_reuse() -> None:
    spawned: list[FakeProcess] = []

    def factory(cmd: list[str], **kwargs: Any) -> FakeProcess:
        proc = FakeProcess(cmd, **kwargs)
        spawned.append(proc)
        return proc

    manager = SidecarManager(process_factory=factory)
    manager.create_session({"sessionId": "sess-1", "port": 9301})
    spawned[0].returncode = 0

    assert manager.list_sessions() == []

    recreated = manager.create_session({"sessionId": "sess-1", "port": 9301})
    assert recreated["pid"] == spawned[1].pid

    # Killing a tracked session that already exited succeeds without signaling it.
    spawned[1].returncode = 1
    assert manager.kill_session("sess-1") == {"killed": True}
    assert spawned[1].terminated is False


def test_escalates_to_kill_when_terminate_times_out() -> None:
    spawned: list[FakeProcess] = []

    def factory(cmd: list[str], **kwargs: Any) -> FakeProcess:
        proc = FakeProcess(cmd, ignore_terminate=True, **kwargs)
        spawned.append(proc)
        return proc

    manager = SidecarManager(process_factory=factory, terminate_timeout=0.01)
    manager.create_session({"sessionId": "stubborn", "port": 9401})
    assert manager.kill_session("stubborn") == {"killed": True}

    assert spawned[0].terminated is True
    assert spawned[0].killed is True
    assert spawned[0].wait_calls == 2


def test_context_manager_stops_and_reaps_real_subprocess() -> None:
    spawned: list[subprocess.Popen[str]] = []

    def sleep_factory(cmd: list[str], **kwargs: Any) -> subprocess.Popen[str]:
        proc = subprocess.Popen(
            [sys.executable, "-c", "import time; time.sleep(30)"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            text=True,
        )
        spawned.append(proc)
        return proc

    with SidecarManager(process_factory=sleep_factory, terminate_timeout=2.0) as manager:
        info = manager.create_session({"sessionId": "real-proc", "port": 9501})
        assert info["pid"] == spawned[0].pid
        assert spawned[0].poll() is None

    assert spawned[0].poll() is not None
    assert manager.list_sessions() == []
    # stop() is idempotent.
    manager.stop()


def test_concurrent_session_operations_are_thread_safe() -> None:
    manager = SidecarManager(process_factory=FakeProcess)

    def worker(index: int) -> None:
        session_id = f"sess-{index}"
        port = 10_000 + index
        manager.dispatch("session.create", {"sessionId": session_id, "port": port})
        manager.dispatch("session.list", {})
        manager.dispatch("session.kill", {"sessionId": session_id})

    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(worker, range(40)))

    assert manager.list_sessions() == []


def test_unix_socket_lifecycle_rpc_errors_and_cleanup() -> None:
    if not hasattr(socket, "AF_UNIX"):
        pytest.skip("AF_UNIX sockets are not supported on this platform")

    spawned: list[FakeProcess] = []

    def factory(cmd: list[str], **kwargs: Any) -> FakeProcess:
        proc = FakeProcess(cmd, **kwargs)
        spawned.append(proc)
        return proc

    with _short_socket_dir() as tmp:
        sock_path = Path(tmp) / "sidecar.sock"
        manager = SidecarManager(socket_path=sock_path, process_factory=factory)
        thread = threading.Thread(target=manager.start, daemon=True)
        thread.start()
        try:
            assert manager.wait_ready(timeout=5.0)
            assert sock_path.exists()
            if os.name != "nt":
                mode = stat.S_IMODE(os.lstat(sock_path).st_mode)
                assert mode == 0o600

            # Empty disconnect must not crash or hang the server.
            with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as empty_client:
                empty_client.settimeout(5.0)
                empty_client.connect(str(sock_path))
                empty_client.shutdown(socket.SHUT_WR)
                assert empty_client.recv(1024) == b""

            # Valid create/list flow over the socket.
            created = _rpc_call(
                sock_path,
                {
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "session.create",
                    "params": {"sessionId": "alpha", "port": "9601"},
                },
            )
            assert created["id"] == 1
            assert created["result"]["sessionId"] == "alpha"
            assert created["result"]["port"] == 9601

            # Request ID is preserved on method-not-found and invalid-params errors.
            unknown = _rpc_call(
                sock_path,
                {"jsonrpc": "2.0", "id": "req-42", "method": "session.nope", "params": {}},
            )
            assert unknown["id"] == "req-42"
            assert unknown["error"]["code"] == -32601

            bad_params = _rpc_call(
                sock_path,
                {"jsonrpc": "2.0", "id": 7, "method": "session.create", "params": ["not-obj"]},
            )
            assert bad_params["id"] == 7
            assert bad_params["error"]["code"] == -32602

            # Multi-chunk JSON request (>16KB, exceeds macOS 8KB AF_UNIX buffer).
            chunked_response = _rpc_call(
                sock_path,
                {
                    "jsonrpc": "2.0",
                    "id": "chunked-1",
                    "method": "session.list",
                    "params": {"note": "x" * 20_000},
                },
            )
            assert chunked_response["id"] == "chunked-1"
            assert chunked_response["result"]["sessions"][0]["id"] == "alpha"

            # Invalid JSON, invalid UTF-8, non-object JSON, and oversized payloads.
            bad_json = json.loads(_send_raw(sock_path, b"{broken").decode("utf-8"))
            assert bad_json["id"] is None
            assert bad_json["error"]["code"] == -32700

            bad_json_trailing = json.loads(
                _send_raw(sock_path, b"{broken" + b"x" * 20_000).decode("utf-8")
            )
            assert bad_json_trailing["id"] is None
            assert bad_json_trailing["error"]["code"] == -32700

            bad_utf8 = json.loads(_send_raw(sock_path, b"\xff\xfe").decode("utf-8"))
            assert bad_utf8["id"] is None
            assert bad_utf8["error"]["code"] == -32700

            non_obj = _rpc_call(sock_path, [1, 2, 3])
            assert non_obj["id"] is None
            assert non_obj["error"]["code"] == -32600

            oversized = json.loads(
                _send_raw(sock_path, b"{" + b" " * 65_540 + b"}").decode("utf-8")
            )
            assert oversized["id"] is None
            assert oversized["error"]["code"] == -32600

            # Larger oversized request (~100 KiB, within 256 KiB drain limit) must
            # still return -32600 with a clean EOF on both macOS and Linux buffers.
            oversized_large = json.loads(
                _send_raw(sock_path, b"{" + b" " * 102_400 + b"}").decode("utf-8")
            )
            assert oversized_large["id"] is None
            assert oversized_large["error"]["code"] == -32600
        finally:
            manager.stop()
            thread.join(timeout=5.0)

        assert not thread.is_alive()
        assert not sock_path.exists()
        assert spawned[0].terminated is True


def test_refuses_to_overwrite_non_socket_file_and_cleans_stale_socket() -> None:
    if not hasattr(socket, "AF_UNIX"):
        pytest.skip("AF_UNIX sockets are not supported on this platform")

    with _short_socket_dir() as tmp:
        regular_file = Path(tmp) / "not-a-socket"
        regular_file.write_text("keep me", encoding="utf-8")

        manager = SidecarManager(socket_path=regular_file, process_factory=FakeProcess)
        with pytest.raises(OSError, match="non-socket"):
            manager.start()
        assert regular_file.read_text(encoding="utf-8") == "keep me"

        # Stale socket left on disk can be replaced safely.
        stale_sock_path = Path(tmp) / "stale.sock"
        stale = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        stale.bind(str(stale_sock_path))
        stale.close()
        assert stale_sock_path.exists()

        restarted = SidecarManager(socket_path=stale_sock_path, process_factory=FakeProcess)
        thread = threading.Thread(target=restarted.start, daemon=True)
        thread.start()
        try:
            assert restarted.wait_ready(timeout=5.0)
            listed = _rpc_call(
                stale_sock_path,
                {"jsonrpc": "2.0", "id": 1, "method": "session.list"},
            )
            assert listed == {"jsonrpc": "2.0", "id": 1, "result": {"sessions": []}}
        finally:
            restarted.stop()
            thread.join(timeout=5.0)

        assert not stale_sock_path.exists()


def test_close_client_gracefully_drains_until_eof_and_handles_shutdown_error() -> None:
    fake = FakeSocket([b"a" * 100, b"b" * 250, b""])
    SidecarManager._close_client_gracefully(fake)  # type: ignore[arg-type]

    assert fake.shutdown_calls == [socket.SHUT_WR]
    assert fake.drained_bytes == 350
    assert fake.recv_sizes == [16384, 16384, 16384]
    assert len(fake.timeouts) == 3
    assert all(timeout is not None and timeout > 0 for timeout in fake.timeouts)

    broken = FakeSocket([b"unread"], shutdown_error=OSError("not connected"))
    SidecarManager._close_client_gracefully(broken)  # type: ignore[arg-type]

    assert broken.shutdown_calls == [socket.SHUT_WR]
    assert broken.recv_sizes == []
    assert broken.drained_bytes == 0


def test_close_client_gracefully_stops_at_byte_limit_and_timeout(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Unbounded stream must stop once _DRAIN_MAX_BYTES have been drained.
    infinite_sock = FakeSocket(infinite_chunk_size=10_000)
    SidecarManager._close_client_gracefully(infinite_sock)  # type: ignore[arg-type]

    assert infinite_sock.shutdown_calls == [socket.SHUT_WR]
    assert infinite_sock.drained_bytes == sidecar_module._DRAIN_MAX_BYTES
    assert infinite_sock.recv_sizes[-1] == sidecar_module._DRAIN_MAX_BYTES % 10_000
    assert all(0 < size <= 16384 for size in infinite_sock.recv_sizes)

    # Socket timeout during drain must exit cleanly.
    timeout_sock = FakeSocket([b"partial", socket.timeout("timed out"), b"ignored"])
    SidecarManager._close_client_gracefully(timeout_sock)  # type: ignore[arg-type]

    assert timeout_sock.shutdown_calls == [socket.SHUT_WR]
    assert timeout_sock.drained_bytes == len(b"partial")
    assert len(timeout_sock.recv_sizes) == 2

    # Reaching the monotonic deadline between reads must terminate the loop.
    ticks = [100.0, 100.05, 100.25]
    tick_index = 0

    def fake_monotonic() -> float:
        nonlocal tick_index
        value = ticks[min(tick_index, len(ticks) - 1)]
        tick_index += 1
        return value

    slow_sock = FakeSocket(infinite_chunk_size=16)
    with monkeypatch.context() as mp:
        mp.setattr(sidecar_module.time, "monotonic", fake_monotonic)
        SidecarManager._close_client_gracefully(slow_sock)  # type: ignore[arg-type]

    assert slow_sock.shutdown_calls == [socket.SHUT_WR]
    assert slow_sock.drained_bytes == 16
    assert len(slow_sock.recv_sizes) == 1
    assert slow_sock.timeouts == [pytest.approx(sidecar_module._DRAIN_TIMEOUT_SECONDS - 0.05)]
