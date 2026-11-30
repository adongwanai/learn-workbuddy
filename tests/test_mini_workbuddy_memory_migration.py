from __future__ import annotations

import hashlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest

from mini_workbuddy.config import HarnessConfig
from mini_workbuddy.storage import Storage


def make_storage(tmp_path: Path) -> Storage:
    return Storage(HarnessConfig(root_dir=tmp_path / "home"))


def legacy_file(storage: Storage, scope: str, payload: bytes = b"old memory\r\n") -> Path:
    name = (scope.replace("/", "_").replace(" ", "_") or "workspace") + ".md"
    path = storage.config.memory_dir / name
    path.write_bytes(payload)
    return path


def migrate(storage: Storage, scope: str, payload: bytes = b"old memory\r\n") -> Path:
    return storage.migrate_legacy_memory(
        scope, expected_sha256=hashlib.sha256(payload).hexdigest(), confirm_ownership=True,
    )


@pytest.mark.parametrize("scope", ["workspace", "user", "team_a", ""])
def test_canonical_legacy_memory_stays_readable(tmp_path: Path, scope: str) -> None:
    storage = make_storage(tmp_path)
    payload = b"one\r\ntwo\rthree\n"
    path = legacy_file(storage, scope, payload)
    assert storage.read_memory(scope) == "one\ntwo\nthree\n"
    assert migrate(storage, scope, payload) == path
    assert path.read_bytes() == payload
    storage.append_memory(scope, "new")
    assert storage.read_memory(scope) == "one\ntwo\nthree\nnew\n"
    assert not (storage.config.memory_dir / ".legacy-migrations").exists()


@pytest.mark.parametrize("scope", [
    "team/a", "team a", "Team_a", "CON", "con.txt", "../outside", "研发/agent",
])
def test_confirmed_migration_preserves_bytes_and_isolates_scopes(tmp_path: Path, scope: str) -> None:
    storage = make_storage(tmp_path)
    payload = b"one\r\ntwo\rthree\n"
    source = legacy_file(storage, scope, payload)
    assert storage.read_memory(scope) == ""  # Never guess from a legacy alias.

    destination = migrate(storage, scope, payload)

    assert destination.parent == storage.config.memory_dir
    assert destination.name.startswith("_scope-")
    assert destination.read_bytes() == payload
    assert storage.read_memory(scope) == "one\ntwo\nthree\n"
    assert not source.exists()
    archives = list((storage.config.memory_dir / ".legacy-migrations").glob("*.md"))
    assert len(archives) == 1
    assert archives[0].read_bytes() == payload
    assert storage.read_memory("unrelated") == ""


def test_ambiguous_aliases_and_default_have_no_automatic_fallback(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    source = legacy_file(storage, "team/a")
    default = legacy_file(storage, "", b"default only\n")
    for scope in ["team/a", "team a", "Team_a"]:
        assert storage.read_memory(scope) == ""
    assert storage.read_memory("") == storage.read_memory("workspace") == "default only\n"
    assert storage.read_memory("missing") == ""
    assert source.read_bytes() == b"old memory\r\n"
    assert default.read_bytes() == b"default only\n"


def test_confirmation_and_reviewed_checksum_are_required(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    source = legacy_file(storage, "team/a")
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    for confirmation in [False, 1, "yes"]:
        with pytest.raises(ValueError, match="confirmation"):
            storage.migrate_legacy_memory("team/a", expected_sha256=digest, confirm_ownership=confirmation)
    with pytest.raises(ValueError, match="checksum"):
        storage.migrate_legacy_memory("team/a", expected_sha256="0" * 64, confirm_ownership=True)
    assert source.read_bytes() == b"old memory\r\n"
    assert not (storage.config.memory_dir / ".legacy-migrations").exists()
    assert storage.read_memory("team/a") == ""


def test_former_canonical_alias_can_start_fresh_and_retries_preserve_both(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    source = legacy_file(storage, "team/a")
    destination = migrate(storage, "team/a")
    assert storage.read_memory("team_a") == ""
    assert storage.append_memory("team_a", "fresh alias") == source
    storage.append_memory("team/a", "fresh scoped entry")
    restarted = Storage(storage.config)
    assert migrate(restarted, "team/a") == destination
    assert restarted.read_memory("team/a") == "old memory\nfresh scoped entry\n"
    assert restarted.read_memory("team_a") == "fresh alias\n"
    assert restarted.read_memory("team a") == ""
    with pytest.raises(ValueError, match="different migration claim"):
        migrate(restarted, "team a")
    assert source.read_bytes() == b"fresh alias\n"


@pytest.mark.parametrize("payload", [b"conflict\n", b"", b"old memory\r\nextra\n"])
def test_preexisting_conflicting_destination_is_unchanged(tmp_path: Path, payload: bytes) -> None:
    storage = make_storage(tmp_path)
    source = legacy_file(storage, "team/a")
    destination = storage.append_memory("team/a", "temporary")
    destination.write_bytes(payload)
    with pytest.raises(FileExistsError, match="different data"):
        migrate(storage, "team/a")
    assert source.read_bytes() == b"old memory\r\n"
    assert destination.read_bytes() == payload
    assert not (storage.config.memory_dir / ".legacy-migrations").exists()


def test_identical_destination_is_adopted_without_duplication(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    legacy_file(storage, "team/a")
    destination = storage.append_memory("team/a", "temporary")
    destination.write_bytes(b"old memory\r\n")
    assert migrate(storage, "team/a") == destination
    assert migrate(storage, "team/a") == destination
    assert destination.read_bytes() == b"old memory\r\n"


@pytest.mark.parametrize("failure_point", ["archive", "claim", "destination", "complete"])
def test_interrupted_migration_can_be_retried(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, failure_point: str,
) -> None:
    storage = make_storage(tmp_path)
    source = legacy_file(storage, "team/a")
    publish = storage._publish_memory_file

    def fail(path: Path, payload: bytes, *, replace: bool = False) -> None:
        point = (
            "complete" if replace else "claim" if path.suffix == ".json"
            else "destination" if path.parent == storage.config.memory_dir else "archive"
        )
        if point == failure_point:
            raise OSError("simulated interruption")
        publish(path, payload, replace=replace)

    with monkeypatch.context() as patch:
        patch.setattr(storage, "_publish_memory_file", fail)
        with pytest.raises(OSError, match="simulated interruption"):
            migrate(storage, "team/a")
    restarted = Storage(storage.config)
    destination = migrate(restarted, "team/a")
    assert destination.read_bytes() == b"old memory\r\n"
    assert not source.exists()
    assert restarted.read_memory("team_a") == ""
    assert migrate(restarted, "team/a") == destination


@pytest.mark.parametrize("action", ["read_target", "append_target", "read_alias", "append_alias"])
def test_normal_access_finishes_pending_migration_before_proceeding(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, action: str,
) -> None:
    storage = make_storage(tmp_path)
    legacy_file(storage, "team/a")
    publish = storage._publish_memory_file

    def fail_copy(path: Path, payload: bytes, *, replace: bool = False) -> None:
        if path.parent == storage.config.memory_dir:
            raise OSError("simulated interruption")
        publish(path, payload, replace=replace)

    with monkeypatch.context() as patch:
        patch.setattr(storage, "_publish_memory_file", fail_copy)
        with pytest.raises(OSError, match="simulated interruption"):
            migrate(storage, "team/a")
    restarted = Storage(storage.config)
    if action == "read_target":
        assert restarted.read_memory("team/a") == "old memory\n"
    elif action == "append_target":
        restarted.append_memory("team/a", "new target")
    elif action == "read_alias":
        assert restarted.read_memory("team_a") == ""
    else:
        restarted.append_memory("team_a", "new alias")
    destination = migrate(restarted, "team/a")
    assert destination.read_bytes() == (
        b"old memory\r\nnew target\n" if action == "append_target" else b"old memory\r\n"
    )
    assert restarted.read_memory("team_a") == ("new alias\n" if action == "append_alias" else "")


def test_empty_legacy_file_and_retry_after_append(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    legacy_file(storage, "team/a", b"")
    destination = migrate(storage, "team/a", b"")
    storage.append_memory("team/a", "new")
    assert migrate(storage, "team/a", b"") == destination
    assert destination.read_bytes() == b"new\n"


def test_concurrent_thread_retries_and_appends(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    legacy_file(storage, "team/a")

    def run(index: int) -> None:
        other = Storage(storage.config)
        migrate(other, "team/a")
        other.append_memory("team/a", str(index))

    with ThreadPoolExecutor(max_workers=8) as executor:
        list(executor.map(run, range(30)))
    lines = storage.read_memory("team/a").splitlines()
    assert lines[0] == "old memory"
    assert len(lines) == 31
    assert set(lines[1:]) == {str(index) for index in range(30)}


def test_concurrent_process_retries_and_appends(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    source = legacy_file(storage, "team/a")
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    script = "\n".join([
        "import sys", "from pathlib import Path",
        "from mini_workbuddy.config import HarnessConfig",
        "from mini_workbuddy.storage import Storage",
        "s = Storage(HarnessConfig(root_dir=Path(sys.argv[1])))",
        "for i in range(8):",
        "    s.migrate_legacy_memory('team/a', expected_sha256=sys.argv[2], confirm_ownership=True)",
        "    s.append_memory('team/a', sys.argv[3] + ':' + str(i))",
    ])
    processes = [subprocess.Popen(
        [sys.executable, "-c", script, str(storage.config.root_dir), digest, str(index)],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
    ) for index in range(4)]
    for process in processes:
        stdout, stderr = process.communicate(timeout=30)
        assert process.returncode == 0, stdout + stderr
    lines = storage.read_memory("team/a").splitlines()
    assert lines[0] == "old memory"
    assert len(lines) == 33
    assert set(lines[1:]) == {f"{worker}:{index}" for worker in range(4) for index in range(8)}


@pytest.mark.parametrize("scope", [r"..\outside", r"C:\outside", "bad\0name"])
def test_migration_rejects_unsafe_historical_paths(tmp_path: Path, scope: str) -> None:
    storage = make_storage(tmp_path)
    with pytest.raises(ValueError, match="portable direct child"):
        migrate(storage, scope)
    assert not (storage.config.memory_dir / ".legacy-migrations").exists()


@pytest.mark.parametrize("location", ["source", "destination", "archive_directory"])
def test_migration_refuses_symlinks(tmp_path: Path, location: str) -> None:
    storage = make_storage(tmp_path)
    external = tmp_path / "external"
    external.write_bytes(b"old memory\r\n")
    source = legacy_file(storage, "team/a")
    if location == "source":
        source.unlink()
        source.symlink_to(external)
    elif location == "destination":
        destination = storage.append_memory("team/a", "temporary")
        destination.unlink()
        destination.symlink_to(external)
    else:
        directory = tmp_path / "external-dir"
        directory.mkdir()
        (storage.config.memory_dir / ".legacy-migrations").symlink_to(directory)
    with pytest.raises(OSError):
        migrate(storage, "team/a")
    assert external.read_bytes() == b"old memory\r\n"


def test_changed_pending_source_fails_closed(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    storage = make_storage(tmp_path)
    source = legacy_file(storage, "team/a")
    with monkeypatch.context() as patch:
        def interrupt(*args: object) -> None:
            raise OSError("simulated interruption")
        patch.setattr(storage, "_finish_memory_migration", interrupt)
        with pytest.raises(OSError):
            migrate(storage, "team/a")
    source.write_bytes(b"uncoordinated writer\n")
    with pytest.raises(ValueError, match="changed during migration"):
        storage.read_memory("team_a")
    with pytest.raises(ValueError, match="changed during migration"):
        storage.append_memory("team/a", "new")
    assert source.read_bytes() == b"uncoordinated writer\n"


def test_competing_alias_claims_never_share_migrated_contents(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    legacy_file(storage, "team/a")

    def claim(scope: str) -> bool:
        try:
            migrate(Storage(storage.config), scope)
            return True
        except ValueError as exc:
            assert "different migration claim" in str(exc)
            return False

    scopes = ["team/a", "team a"]
    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(claim, scopes))
    assert sum(results) == 1
    for scope, won in zip(scopes, results):
        assert storage.read_memory(scope) == ("old memory\n" if won else "")
    assert storage.read_memory("team_a") == ""


def test_retry_finishes_directory_sync_after_interrupted_unlink(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch,
) -> None:
    storage = make_storage(tmp_path)
    source = legacy_file(storage, "team/a")
    sync = storage._fsync_directory

    def interrupt(path: Path) -> None:
        if path == storage.config.memory_dir and not source.exists():
            raise OSError("interrupted directory sync")
        sync(path)

    with monkeypatch.context() as patch:
        patch.setattr(storage, "_fsync_directory", interrupt)
        with pytest.raises(OSError, match="interrupted directory sync"):
            migrate(storage, "team/a")
    assert not source.exists()
    with monkeypatch.context() as patch:
        synced = []
        patch.setattr(storage, "_fsync_directory", lambda path: (synced.append(path), sync(path)))
        assert storage.read_memory("team_a") == ""
        assert storage.config.memory_dir in synced
    storage.append_memory("team_a", "fresh")
    assert storage.read_memory("team/a") == "old memory\n"


def test_corrupt_archive_cannot_be_reimported(tmp_path: Path) -> None:
    storage = make_storage(tmp_path)
    legacy_file(storage, "team/a")
    destination = migrate(storage, "team/a")
    archive = next((storage.config.memory_dir / ".legacy-migrations").glob("*.md"))
    archive.write_bytes(b"changed archive\n")
    with pytest.raises(ValueError, match="archive checksum mismatch"):
        migrate(storage, "team/a")
    assert destination.read_bytes() == b"old memory\r\n"


@pytest.mark.parametrize("operation", ["read_memory", "append_memory"])
def test_normal_memory_access_rejects_symlinks(tmp_path: Path, operation: str) -> None:
    storage = make_storage(tmp_path)
    external = tmp_path / "external"
    external.write_bytes(b"other scope\n")
    (storage.config.memory_dir / "workspace.md").symlink_to(external)
    with pytest.raises(OSError):
        if operation == "read_memory":
            storage.read_memory("workspace")
        else:
            storage.append_memory("workspace", "new")
    assert external.read_bytes() == b"other scope\n"
