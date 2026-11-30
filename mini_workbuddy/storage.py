from __future__ import annotations

import hashlib
import json
import os
import re
import stat
import threading
import time
import unicodedata
import uuid
from contextlib import contextmanager
from copy import deepcopy
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from .config import HarnessConfig, workspace_id

if os.name == "nt":  # pragma: no cover - Windows only
    import msvcrt
else:
    import fcntl


TRANSCRIPT_SCHEMA_VERSION = 1
_NOFOLLOW = getattr(os, "O_NOFOLLOW", 0)
_RESERVED_TRANSCRIPT_FIELDS = frozenset(
    {
        "schema_version",
        "sequence",
        "recorded_at",
        "timestamp",
        "session_id",
        "event_id",
    }
)
_TRANSCRIPT_LOCKS: dict[Path, threading.Lock] = {}
_TRANSCRIPT_LOCKS_GUARD = threading.Lock()
_MEMORY_LOCK = threading.Lock()
_MEMORY_SCOPE_SAFE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}\Z")
_WINDOWS_RESERVED_MEMORY_SCOPE = re.compile(
    r"(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?\Z",
    re.IGNORECASE,
)


class TranscriptCorruptionError(RuntimeError):
    """Raised when complete transcript evidence cannot be replayed safely."""


class TranscriptValidationError(ValueError):
    """Raised when a caller tries to spoof the transcript envelope."""


@dataclass
class SessionRecord:
    id: str
    cwd: str
    title: str
    created_at: int
    updated_at: int


def _transcript_lock(path: Path) -> threading.Lock:
    """Return one lock for each transcript path in this Python process.

    ``SafeThreadingHTTPServer`` may handle two prompts for the same session at
    once.  Sharing the lock across ``Storage`` instances keeps the
    read-sequence-append operation linear inside that runtime process.
    """

    key = path.resolve()
    with _TRANSCRIPT_LOCKS_GUARD:
        return _TRANSCRIPT_LOCKS.setdefault(key, threading.Lock())


def _memory_scope_filename(scope: str) -> str:
    """Map a scope to one stable file name without aliasing other scopes.

    Replacing separators with underscores made ``team/a`` and ``team_a``
    share one file.  Keep the readable legacy form only for lowercase,
    case-insensitive-filesystem-safe scopes.  Every other spelling gets an
    underscore prefix that the canonical form cannot produce plus a digest,
    so distinct scopes cannot read one another's memory.
    """

    if type(scope) is not str:
        raise TypeError("memory scope must be a built-in str")
    normalized = scope or "workspace"
    try:
        encoded = normalized.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise ValueError("memory scope must be valid UTF-8") from exc
    if (
        normalized == normalized.lower()
        and _MEMORY_SCOPE_SAFE.fullmatch(normalized)
        and _WINDOWS_RESERVED_MEMORY_SCOPE.fullmatch(normalized) is None
    ):
        return f"{normalized}.md"
    slug = re.sub(r"[^A-Za-z0-9._-]+", "_", normalized).strip("._-")[:32]
    digest = hashlib.sha256(encoded).hexdigest()[:16]
    return f"_scope-{slug or 'scope'}-{digest}.md"


class Storage:
    def __init__(self, config: HarnessConfig) -> None:
        self.config = config
        self.config.ensure_dirs()

    def create_session(self, cwd: str, title: str = "Untitled") -> SessionRecord:
        now = int(time.time() * 1000)
        record = SessionRecord(id=str(uuid.uuid4()), cwd=cwd, title=title, created_at=now, updated_at=now)
        self.write_session_record(record)
        return record

    def write_session_record(self, record: SessionRecord) -> None:
        self.config.sessions_dir.mkdir(parents=True, exist_ok=True)
        (self.config.sessions_dir / f"{record.id}.json").write_text(
            json.dumps(asdict(record), indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )

    def load_session(self, session_id: str) -> SessionRecord:
        path = self.config.sessions_dir / f"{session_id}.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        return SessionRecord(**data)

    def list_sessions(self) -> list[SessionRecord]:
        records: list[SessionRecord] = []
        for path in sorted(self.config.sessions_dir.glob("*.json")):
            try:
                records.append(SessionRecord(**json.loads(path.read_text(encoding="utf-8"))))
            except (OSError, json.JSONDecodeError, TypeError):
                continue
        return records

    def transcript_path(self, record: SessionRecord) -> Path:
        project_dir = self.config.projects_dir / workspace_id(record.cwd)
        project_dir.mkdir(parents=True, exist_ok=True)
        return project_dir / f"{record.id}.jsonl"

    def append_event(
        self,
        record: SessionRecord,
        event: dict[str, Any],
    ) -> dict[str, Any]:
        """Persist one event and return the exact versioned envelope written.

        Returning the Storage-owned identity lets Audit and live event
        projections point back to durable transcript evidence.  Callers still
        cannot supply those reserved fields themselves.
        """

        path = self.transcript_path(record)
        reserved = sorted(_RESERVED_TRANSCRIPT_FIELDS.intersection(event))
        if reserved:
            raise TranscriptValidationError(
                "event payload contains reserved envelope fields: "
                + ", ".join(reserved)
            )

        # The sequence is derived and persisted under one lock.  This makes
        # transcript order evidence rather than a timestamp-based guess when
        # concurrent HTTP handlers append to the same session.
        with _transcript_lock(path):
            events, partial_tail_offset = self._read_transcript_unlocked(
                path,
                record,
            )
            if partial_tail_offset is not None:
                # A final record without a newline never crossed the complete
                # JSONL-record boundary.  Remove only those uncommitted bytes
                # before continuing; complete malformed records fail closed.
                self._truncate_partial_tail_unlocked(path, partial_tail_offset)

            sequence = len(events) + 1
            now = datetime.now(timezone.utc)
            envelope = {
                **deepcopy(event),
                "schema_version": TRANSCRIPT_SCHEMA_VERSION,
                "sequence": sequence,
                "recorded_at": now.isoformat(),
                "timestamp": int(now.timestamp() * 1000),
                "session_id": record.id,
                "event_id": f"transcript:{record.id}:{sequence}",
            }
            payload = (
                json.dumps(envelope, ensure_ascii=False, sort_keys=True) + "\n"
            ).encode("utf-8")
            self._append_transcript_unlocked(path, payload)
            return envelope

    def read_transcript(self, record: SessionRecord, limit: int = 1000) -> list[dict[str, Any]]:
        path = self.transcript_path(record)
        with _transcript_lock(path):
            events, _ = self._read_transcript_unlocked(path, record)
        return events[-limit:]

    def _read_transcript_unlocked(
        self,
        path: Path,
        record: SessionRecord,
    ) -> tuple[list[dict[str, Any]], int | None]:
        """Validate complete records and locate one uncommitted tail.

        Legacy runtime records without an evidence envelope remain readable;
        derived fields are filled in memory.  Once a new record is appended,
        it uses the versioned envelope.  A malformed line ending in ``\n`` is
        durable evidence corruption and must never be silently skipped.
        """

        if not path.exists():
            return [], None

        raw = self._read_bytes(path)
        lines = raw.splitlines(keepends=True)
        events: list[dict[str, Any]] = []
        byte_offset = 0

        for line_number, line in enumerate(lines, start=1):
            line_start = byte_offset
            byte_offset += len(line)

            # The newline is the JSONL commit boundary.  Our writer emits the
            # object and newline in one payload, so an unterminated final line
            # is the only crash fragment that can be discarded automatically.
            if line_number == len(lines) and not line.endswith(b"\n"):
                return events, line_start
            if not line.strip():
                continue

            try:
                event = json.loads(line.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                raise TranscriptCorruptionError(
                    f"{path.name}:{line_number}: invalid complete JSON record"
                ) from exc
            if not isinstance(event, dict):
                raise TranscriptCorruptionError(
                    f"{path.name}:{line_number}: record must be a JSON object"
                )

            expected_sequence = len(events) + 1
            sequence = event.get("sequence", expected_sequence)
            if type(sequence) is not int or sequence != expected_sequence:
                raise TranscriptCorruptionError(
                    f"{path.name}:{line_number}: expected sequence "
                    f"{expected_sequence}, got {sequence!r}"
                )

            session_id = event.get("session_id", record.id)
            if session_id != record.id:
                raise TranscriptCorruptionError(
                    f"{path.name}:{line_number}: expected session_id "
                    f"{record.id!r}, got {session_id!r}"
                )

            expected_event_id = f"transcript:{record.id}:{expected_sequence}"
            event_id = event.get("event_id", expected_event_id)
            if event_id != expected_event_id:
                raise TranscriptCorruptionError(
                    f"{path.name}:{line_number}: expected event_id "
                    f"{expected_event_id!r}, got {event_id!r}"
                )

            schema_version = event.get(
                "schema_version",
                TRANSCRIPT_SCHEMA_VERSION,
            )
            if schema_version != TRANSCRIPT_SCHEMA_VERSION:
                raise TranscriptCorruptionError(
                    f"{path.name}:{line_number}: unsupported schema_version "
                    f"{schema_version!r}"
                )

            # Compatibility defaults let sessions written by the original
            # mini runtime replay without rewriting their historical lines.
            event.setdefault("schema_version", TRANSCRIPT_SCHEMA_VERSION)
            event.setdefault("sequence", expected_sequence)
            event.setdefault("session_id", record.id)
            event.setdefault("event_id", expected_event_id)
            events.append(event)

        return events, None

    @staticmethod
    def _read_bytes(path: Path) -> bytes:
        descriptor = os.open(path, os.O_RDONLY | _NOFOLLOW)
        try:
            Storage._require_regular_file(descriptor, path)
            chunks: list[bytes] = []
            while chunk := os.read(descriptor, 64 * 1024):
                chunks.append(chunk)
            return b"".join(chunks)
        finally:
            os.close(descriptor)

    @staticmethod
    def _append_transcript_unlocked(path: Path, payload: bytes) -> None:
        created = not path.exists()
        descriptor = os.open(
            path,
            os.O_APPEND | os.O_CREAT | os.O_WRONLY | _NOFOLLOW,
            0o600,
        )
        try:
            Storage._require_regular_file(descriptor, path)
            Storage._write_all(descriptor, payload)
            os.fsync(descriptor)
        finally:
            os.close(descriptor)
        if created:
            # ``fsync(file)`` persists bytes; syncing the parent also persists
            # the first directory entry so a newly created transcript survives
            # a crash at the same documented durability boundary.
            Storage._fsync_directory(path.parent)

    @staticmethod
    def _truncate_partial_tail_unlocked(path: Path, offset: int) -> None:
        descriptor = os.open(path, os.O_WRONLY | _NOFOLLOW)
        try:
            Storage._require_regular_file(descriptor, path)
            os.ftruncate(descriptor, offset)
            os.fsync(descriptor)
        finally:
            os.close(descriptor)

    @staticmethod
    def _write_all(descriptor: int, payload: bytes) -> None:
        view = memoryview(payload)
        while view:
            written = os.write(descriptor, view)
            if written == 0:
                raise OSError("short write while persisting transcript")
            view = view[written:]

    @staticmethod
    def _require_regular_file(descriptor: int, path: Path) -> None:
        if not stat.S_ISREG(os.fstat(descriptor).st_mode):
            raise OSError(f"transcript path is not a regular file: {path}")

    @staticmethod
    def _fsync_directory(path: Path) -> None:
        if os.name == "nt":  # pragma: no cover - directory fsync is POSIX-only
            return
        descriptor = os.open(path, os.O_RDONLY)
        try:
            os.fsync(descriptor)
        finally:
            os.close(descriptor)

    def tool_result_path(self, record: SessionRecord, tool_call_id: str) -> Path:
        base = self.transcript_path(record).with_suffix("")
        path = base / "tool-results"
        path.mkdir(parents=True, exist_ok=True)
        return path / f"{tool_call_id}.txt"

    def append_memory(self, scope: str, content: str) -> Path:
        path = self.config.memory_dir / _memory_scope_filename(scope)
        with self._memory_guard():
            self._recover_memory_for_scope(scope)
            self._check_memory_file(path)
            self._append_transcript_unlocked(
                path, (content.rstrip() + "\n").encode("utf-8"),
            )
        return path

    def read_memory(self, scope: str) -> str:
        path = self.config.memory_dir / _memory_scope_filename(scope)
        with self._memory_guard():
            self._recover_memory_for_scope(scope)
            try:
                # Match Path.read_text's historical universal-newline behavior.
                content = self._read_memory_bytes(path).decode("utf-8")
                return content.replace("\r\n", "\n").replace("\r", "\n")
            except FileNotFoundError:
                return ""

    def migrate_legacy_memory(
        self, scope: str, *, expected_sha256: str, confirm_ownership: bool = False,
    ) -> Path:
        """Archive and copy an operator-verified legacy file to its new path.

        Flattened names cannot prove ownership. The operator must verify that
        the entire file belongs to ``scope`` and supply its reviewed checksum.
        See docs/legacy-memory-migration.md for collision and retry behavior.
        """
        destination = self.config.memory_dir / _memory_scope_filename(scope)
        if confirm_ownership is not True:
            raise ValueError("explicit ownership confirmation is required")
        legacy_name = self._legacy_memory_name(scope)
        # Historical backslashes/drive syntax were unsafe on Windows. Operators
        # must recover those path-like names separately, not through this API.
        if any(char in legacy_name for char in ("\\", ":", "\0")):
            raise ValueError("legacy memory name is not a portable direct child")
        source = self.config.memory_dir / legacy_name
        with self._memory_guard():
            receipt_path = self._memory_receipt_path(source.name)
            claim = {
                "scope": scope, "source": source.name,
                "destination": destination.name, "sha256": expected_sha256,
            }
            previous = self._read_memory_receipt(receipt_path)
            if previous is not None:
                if {key: previous[key] for key in claim} != claim:
                    raise ValueError("legacy memory file already has a different migration claim")
                self._finish_memory_migration(receipt_path, previous)
                return destination

            payload = self._read_memory_bytes(source)
            if hashlib.sha256(payload).hexdigest() != expected_sha256:
                raise ValueError("legacy memory checksum does not match operator review")
            payload.decode("utf-8")
            if source == destination:
                return destination  # Includes the historical empty/workspace alias.
            try:
                existing = self._read_memory_bytes(destination)
            except FileNotFoundError:
                existing = None
            if existing is not None and existing != payload:
                raise FileExistsError("memory migration destination contains different data")

            receipt_path.parent.mkdir(mode=0o700, exist_ok=True)
            self._fsync_directory(receipt_path.parent.parent)
            archive = receipt_path.with_suffix(".md")
            try:
                archived = self._read_memory_bytes(archive)
            except FileNotFoundError:
                self._publish_memory_file(archive, payload)
            else:
                if archived != payload:
                    raise FileExistsError("memory migration archive contains different data")
            receipt = {**claim, "state": "pending"}
            self._publish_memory_file(receipt_path, self._encode_memory_receipt(receipt))
            self._finish_memory_migration(receipt_path, receipt)
            return destination

    @staticmethod
    def _legacy_memory_name(scope: str) -> str:
        return (scope.replace("/", "_").replace(" ", "_") or "workspace") + ".md"

    @staticmethod
    def _encode_memory_receipt(receipt: dict[str, str]) -> bytes:
        return (json.dumps(receipt, ensure_ascii=False, sort_keys=True) + "\n").encode("utf-8")

    def _read_memory_receipt(self, path: Path) -> dict[str, str] | None:
        try:
            receipt = json.loads(self._read_memory_bytes(path))
        except FileNotFoundError:
            return None
        # A malformed record must never turn into permission to read an alias
        # or to operate on a path outside the store.
        if not isinstance(receipt, dict) or set(receipt) != {
            "scope", "source", "destination", "sha256", "state",
        } or any(type(value) is not str for value in receipt.values()):
            raise ValueError("invalid memory migration receipt")
        if (
            receipt["state"] not in {"pending", "complete"}
            or receipt["source"] != self._legacy_memory_name(receipt["scope"])
            or any(char in receipt["source"] for char in ("/", "\\", ":", "\0"))
            or receipt["destination"] != _memory_scope_filename(receipt["scope"])
            or receipt["source"] == receipt["destination"]
            or self._memory_receipt_path(receipt["source"]) != path
            or re.fullmatch(r"[0-9a-f]{64}", receipt["sha256"]) is None
        ):
            raise ValueError("invalid memory migration receipt")
        return receipt

    def _recover_memory_for_scope(self, scope: str) -> None:
        receipt_path = self._memory_receipt_path(self._legacy_memory_name(scope))
        receipt = self._read_memory_receipt(receipt_path)
        if receipt is not None and receipt["state"] == "pending":
            self._finish_memory_migration(receipt_path, receipt)

    def _finish_memory_migration(self, receipt_path: Path, receipt: dict[str, str]) -> None:
        payload = self._read_memory_bytes(receipt_path.with_suffix(".md"))
        if hashlib.sha256(payload).hexdigest() != receipt["sha256"]:
            raise ValueError("memory migration archive checksum mismatch")
        source = self.config.memory_dir / receipt["source"]
        destination = self.config.memory_dir / receipt["destination"]
        pending = receipt["state"] == "pending"
        source_exists = False
        if pending:
            try:
                original = self._read_memory_bytes(source)
            except FileNotFoundError:
                pass  # A previous attempt may have unlinked it before crashing.
            else:
                source_exists = True
                if original != payload:
                    raise ValueError("legacy memory changed during migration")
        try:
            existing = self._read_memory_bytes(destination)
        except FileNotFoundError:
            self._publish_memory_file(destination, payload)
        else:
            # A completed migration may have been followed by normal appends.
            if not (existing == payload or (not pending and existing.startswith(payload))):
                raise FileExistsError("memory migration destination contains different data")
        if pending:
            if source_exists:
                source.unlink()
            # Also sync on retry after an unlink whose directory fsync failed.
            self._fsync_directory(source.parent)
            self._publish_memory_file(
                receipt_path,
                self._encode_memory_receipt({**receipt, "state": "complete"}),
                replace=True,
            )

    def _memory_receipt_path(self, filename: str) -> Path:
        directory = self.config.memory_dir / ".legacy-migrations"
        if directory.is_symlink():
            raise OSError("memory migration directory must not be a symlink")
        # Conservative keying also reserves case/Unicode aliases on filesystems
        # that normalize names. No claim is inferred from unreviewed old files.
        key = unicodedata.normalize("NFC", filename).casefold().encode("utf-8")
        return directory / (hashlib.sha256(key).hexdigest() + ".json")

    @staticmethod
    def _check_memory_file(path: Path) -> None:
        try:
            mode = path.lstat().st_mode
        except FileNotFoundError:
            return
        if not stat.S_ISREG(mode):
            raise OSError("memory path must be a regular file, not a symlink")

    @staticmethod
    def _read_memory_bytes(path: Path) -> bytes:
        Storage._check_memory_file(path)
        return Storage._read_bytes(path)

    @staticmethod
    def _publish_memory_file(path: Path, payload: bytes, *, replace: bool = False) -> None:
        """Publish complete bytes; replacement is only for our state receipt."""
        temporary = path.parent / (".memory-" + uuid.uuid4().hex + ".tmp")
        fd = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL | _NOFOLLOW, 0o600)
        try:
            try:
                Storage._write_all(fd, payload)
                os.fsync(fd)
            finally:
                os.close(fd)
            if replace:
                os.replace(temporary, path)
            else:
                os.link(temporary, path)
            Storage._fsync_directory(path.parent)
        finally:
            temporary.unlink(missing_ok=True)

    @contextmanager
    def _memory_guard(self) -> Iterator[None]:
        """Serialize migration, reads and appends across cooperating processes."""
        with _MEMORY_LOCK:
            path = self.config.memory_dir / ".memory.lock"
            self._check_memory_file(path)
            fd = os.open(path, os.O_CREAT | os.O_RDWR | _NOFOLLOW, 0o600)
            try:
                self._require_regular_file(fd, path)
                if os.name == "nt":  # pragma: no cover - Windows only
                    if os.fstat(fd).st_size == 0:
                        os.write(fd, b"\0")
                    os.lseek(fd, 0, os.SEEK_SET)
                    msvcrt.locking(fd, msvcrt.LK_LOCK, 1)
                else:
                    fcntl.flock(fd, fcntl.LOCK_EX)
                try:
                    yield
                finally:
                    if os.name == "nt":  # pragma: no cover - Windows only
                        os.lseek(fd, 0, os.SEEK_SET)
                        msvcrt.locking(fd, msvcrt.LK_UNLCK, 1)
                    else:
                        fcntl.flock(fd, fcntl.LOCK_UN)
            finally:
                os.close(fd)
