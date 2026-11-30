# Upgrading mini_workbuddy memory filenames

Canonical lowercase scope files such as `workspace.md` and `team_a.md` keep
their filenames and remain readable. The empty scope still means `workspace`.
Other scopes now use isolated `_scope-<slug>-<digest>.md` filenames.

The old writer replaced `/` and spaces with `_`: `team/a`, `team a`, and
`team_a` all wrote `team_a.md`. Old files contain no scope provenance.
Normal reads **never fall back** from a noncanonical scope to that old alias.
Existing canonical files retain their historical interpretation until an
operator explicitly assigns them; the software cannot detect mixed ownership.

## Operator-confirmed migration

Stop old runtime versions and external writers, and back up the memory store.
Review the old file privately and establish that **all** its contents belong to
the requested scope. Do not migrate a mixed or uncertain file wholesale; recover
its entries manually from the backup into the appropriate scopes instead.

From the repository root, use the local Python API (it is not an agent tool or
HTTP endpoint):

```python
import hashlib
from mini_workbuddy.config import HarnessConfig
from mini_workbuddy.storage import Storage

storage = Storage(HarnessConfig.from_env())  # Or supply an explicit root_dir.
scope = "team/a"
legacy_file = storage.config.memory_dir / "team_a.md"

# Inspect this exact file and establish exclusive ownership before continuing.
reviewed_sha256 = hashlib.sha256(legacy_file.read_bytes()).hexdigest()
destination = storage.migrate_legacy_memory(
    scope,
    expected_sha256=reviewed_sha256,
    confirm_ownership=True,
)
print(destination)  # Prints only a path, not memory contents.
```

Keep the reviewed checksum for retries. Confirmation is a deliberate operator
assertion, not something the runtime can infer. A changed source checksum is
rejected. Source files must be regular UTF-8 files directly inside the memory
directory; historical backslashes, drive syntax, or NUL names need manual
recovery. Symlink files and a symlinked archive directory are rejected. The
configured store and its parent directories must be trusted.

## Preservation, collisions, and retries

- The destination is the same deterministic filename used by normal scope
  reads and writes. Migration never merges with or overwrites a different
  destination, including an existing empty destination for a nonempty source.
  An identical destination can be adopted without duplication.
- The exact source bytes are archived under
  `memory/.legacy-migrations/<legacy-name-digest>.md`. Its adjacent JSON receipt
  records the confirmed scope, source and destination names, checksum, and
  transaction state. Archive keys conservatively fold case and Unicode aliases;
  a different claim for the same key is rejected even on a case-sensitive disk.
- Only after the archive, claim, and destination are durable is the old source
  removed. The former canonical alias (for example `team_a`) then reads empty
  and can receive fresh memory independently. The archived bytes remain intact.
- Repeat the same call with the **original reviewed checksum** after an error
  or restart. A completed retry preserves later appends to the destination and
  fresh writes to the former alias; it never reimports those fresh alias bytes.
- After a claim is persisted, normal reads and appends involving that legacy
  name finish a pending migration under the same lock before proceeding. An
  append to `team/a` therefore follows the recovered old bytes; it cannot create
  a conflicting target during interrupted-copy recovery. The former alias is
  likewise cleared before a new append can start its independent file.
- An interruption before the claim is durable leaves the source in place and
  may leave an identical reusable archive. No ownership is assumed yet: retry
  the explicit call before resuming writes. Uncoordinated edits, conflicting
  targets, corrupt receipts, or changed archive checksums fail closed and need
  operator inspection; no conflicting bytes are overwritten.

The archive and receipt are recovery data: retain them together. Upgraded
`Storage` instances serialize memory operations across threads and processes;
older code and direct filesystem edits do not participate in that lock. Atomic
publication requires a local filesystem supporting hard links and file locks
(as on the tested macOS filesystem); there is no unsafe overwrite fallback.
Windows lock handling exists but is not verified by the macOS test run. Memory
reads continue to translate CRLF and CR to LF, while archived and copied bytes
retain their original line endings.
