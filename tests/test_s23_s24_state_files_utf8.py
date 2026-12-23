"""Reproduce: s23/s24 state files are written as UTF-8 but read with the locale codec.

The audit log (s23 ``append_audit_entry``, s24 ``AuditLog``), the s24
transcript and workspace memory all write UTF-8 bytes (``encoding="utf-8"``
or ``json.dumps(...).encode()``), then read them back with a bare
``read_text()``. Under a non-UTF-8 locale (Python 3.10-3.14 on Chinese
Windows uses GBK/cp936; a C locale uses ASCII) the first Chinese entry makes
every later read raise ``UnicodeDecodeError``: the second audit append, the
chain verify, transcript replay and workspace memory recall all crash.
s24 user memory and ``write_file`` use the locale codec for writing too, so
the files are not UTF-8 while ``read_file`` decodes UTF-8.

The child processes below force a non-UTF-8 locale; the test is skipped when
the platform cannot simulate one.
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]

_LOAD = (
    "import importlib.util, locale, sys\n"
    f"sys.path.insert(0, {str(ROOT / 'tests' / 'stubs')!r})\n"
    f"sys.path.insert(1, {str(ROOT)!r})\n"
    "def load(name, rel):\n"
    f"    spec = importlib.util.spec_from_file_location(name, {str(ROOT)!r} + '/' + rel)\n"
    "    m = importlib.util.module_from_spec(spec); sys.modules[name] = m\n"
    "    spec.loader.exec_module(m); return m\n"
    "print(locale.getpreferredencoding(False))\n"
)


def _run_non_utf8(tmp_path: Path, body: str) -> list[str]:
    ws = tmp_path / "ws"
    ws.mkdir()
    env = dict(
        os.environ,
        LC_ALL="C",
        LANG="C",
        PYTHONUTF8="0",
        PYTHONCOERCECLOCALE="0",
        MODEL_ID="offline-test-model",
        WORKBUDDY_HOME=str(tmp_path / "home"),
    )
    # Run the child from a file, not ``-c``: under a C locale on Linux the
    # command line is decoded as ASCII, so a ``-c`` script containing Chinese
    # fails before it starts. Source files are always read as UTF-8.
    script = tmp_path / "child.py"
    script.write_text(_LOAD + body, encoding="utf-8")
    proc = subprocess.run(
        [sys.executable, str(script)],
        cwd=ws,
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    lines = proc.stdout.splitlines()
    if lines and lines[0].lower().replace("-", "") == "utf8":
        pytest.skip("platform C locale is UTF-8; cannot simulate a non-UTF-8 locale")
    assert proc.returncode == 0, proc.stderr[-2000:]
    return lines[1:]


def test_s24_state_round_trips_chinese_under_non_utf8_locale(tmp_path):
    lines = _run_non_utf8(
        tmp_path,
        "m = load('s24_state', 's24_comprehensive/code.py')\n"
        "audit = m.AuditLog()\n"
        "audit.append('write_file', {'path': '周报.md'}, '已写入')\n"
        "audit.append('read_file', {'path': '周报.md'}, '已读取')\n"
        "print(ascii(audit.verify()))\n"
        "print(ascii([e['result'] for e in audit.entries()]))\n"
        "t = m.Transcript('s')\n"
        "t.append({'type': 'user', 'content': '整理会议纪要'})\n"
        "t.append({'type': 'assistant', 'content': '好的'})\n"
        "print(ascii([(r['sequence'], r['content']) for r in t.read()]))\n"
        "mem = m.Memory()\n"
        "mem.append_workspace('用户偏好中文回复')\n"
        "print(ascii(mem.get_workspace()))\n"
        "mem.update_user_memory('喜欢简洁')\n"
        "print(ascii(mem.get_user_memory().splitlines()[-1]))\n"
        "print(ascii(m.USER_MEMORY.read_bytes().decode('utf-8').splitlines()[-1]))\n"
        "m._write_file({'path': 'note.md', 'content': '提交前运行 ruff'})\n"
        "print(ascii(m._read_file({'path': 'note.md'})))\n",
    )
    assert lines == [
        ascii((True, 2)),
        ascii(["已写入", "已读取"]),
        ascii([(1, "整理会议纪要"), (2, "好的")]),
        ascii("- 用户偏好中文回复"),
        ascii("- 喜欢简洁"),
        ascii("- 喜欢简洁"),
        ascii("提交前运行 ruff"),
    ]


def test_s23_audit_appends_after_chinese_entry_under_non_utf8_locale(tmp_path):
    lines = _run_non_utf8(
        tmp_path,
        "m = load('s23_state', 's23_audit_sandbox/code.py')\n"
        "m.append_audit_entry('bash', {'command': 'echo 你好'}, '你好')\n"
        "m.append_audit_entry('bash', {'command': 'ls'}, 'ok')\n"
        "print(ascii(m.verify_chain()))\n",
    )
    assert lines == [ascii((True, 2))]
