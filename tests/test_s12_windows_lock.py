"""Cross-platform file-lock coverage for the s12 memory store."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import pytest

from test_remote_memory import s12  # noqa: F401


def test_windows_store_lock_uses_msvcrt(
    s12, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[tuple[int, int]] = []
    fake_msvcrt = SimpleNamespace(
        LK_LOCK=1,
        LK_UNLCK=2,
        locking=lambda _fd, mode, size: calls.append((mode, size)),
    )
    monkeypatch.setattr(s12.os, "name", "nt")
    monkeypatch.setattr(s12, "msvcrt", fake_msvcrt, raising=False)

    with s12._exclusive_store_lock(tmp_path / "records.jsonl"):
        assert calls == [(fake_msvcrt.LK_LOCK, 1)]

    assert calls == [
        (fake_msvcrt.LK_LOCK, 1),
        (fake_msvcrt.LK_UNLCK, 1),
    ]
