"""s14-s20 file tools must read and write workspace files as UTF-8.

s02/s04/s10-s12 and s24 ``read_file`` (#92) pass ``encoding="utf-8"``, but
s14, s15, s16, s18, s19 and s20 still called bare ``read_text()`` /
``write_text()``, which use the locale codec. Under a non-UTF-8 locale
(Python 3.10-3.14 on Chinese Windows uses GBK/cp936; a C locale uses ASCII):

* ``run_write`` of Chinese text fails, or writes GBK bytes that the UTF-8
  chapters (and editors) then cannot read;
* ``run_read`` of a UTF-8 file fails or returns mojibake;
* s15 drops UTF-8 persona files (core.md / identity.md / user.md);
* s19 saves the widget preview with ``<meta charset="utf-8">`` but non-UTF-8
  bytes, so the browser shows mojibake.

The child processes force a non-UTF-8 locale; the behaviour test is skipped
when the platform cannot simulate one.
"""

from __future__ import annotations

import ast
import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
CHAPTERS = [
    "s14_context_compact",
    "s15_prompt_assembly",
    "s16_skills_system",
    "s18_experts_system",
    "s19_visualizer",
    "s20_result_presentation",
]
TEXT = "会议纪要：周五发布 ✅"


def _text_calls_without_encoding(path: Path) -> list[int]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    bad = []
    for node in ast.walk(tree):
        if (
            isinstance(node, ast.Call)
            and getattr(node.func, "attr", None) in {"read_text", "write_text"}
            and not any(kw.arg == "encoding" for kw in node.keywords)
        ):
            bad.append(node.lineno)
    return bad


@pytest.mark.parametrize("chapter", CHAPTERS)
def test_file_tools_pass_explicit_encoding(chapter):
    assert _text_calls_without_encoding(ROOT / chapter / "code.py") == []


_CHILD = r"""
import importlib.util, locale, sys, webbrowser
from pathlib import Path
sys.path.insert(0, ROOT + "/tests/stubs")
sys.path.insert(1, ROOT)
webbrowser.open = lambda *a, **k: True

def load(chapter):
    spec = importlib.util.spec_from_file_location(chapter + "_utf8", ROOT + "/" + chapter + "/code.py")
    m = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = m
    spec.loader.exec_module(m)
    return m

print("ENC", locale.getpreferredencoding(False))
ws = Path.cwd()
(ws / "note.md").write_bytes(TEXT.encode("utf-8"))

for chapter in ["s14_context_compact", "s18_experts_system", "s20_result_presentation"]:
    m = load(chapter)
    name = chapter[:3] + "-out.md"
    m.run_write(name, TEXT)
    target = (m.OUTPUT_DIR if chapter.startswith("s20") else ws) / name
    print("RES", chapter, "bytes", target.read_bytes() == TEXT.encode("utf-8"))
    print("RES", chapter, "readback", m.run_read(name) == TEXT)

for chapter in ["s14_context_compact", "s15_prompt_assembly", "s16_skills_system", "s18_experts_system"]:
    m = load(chapter)
    print("RES", chapter, "read", m.run_read("note.md") == TEXT)

m = load("s15_prompt_assembly")
home = Path(m.tutorial_workbuddy_home()) / "persona"
home.mkdir(parents=True)
(home / "user.md").write_bytes(("用户偏好：" + TEXT).encode("utf-8"))
print("RES", "s15", "persona", "用户偏好：" + TEXT in (m.build_identity() or ""))

m = load("s16_skills_system")
skill = ws / "SKILL.md"
skill.write_bytes(("---\ntitle: 周报\nsummary: " + TEXT + "\n---\n正文").encode("utf-8"))
parsed = m.parse_skill_md(skill)
print("RES", "s16", "skill", parsed is not None and parsed.summary == TEXT)

m = load("s19_visualizer")
renderer = m.WidgetRenderer(m.DesignGuide())
renderer.show_widget("chart", "<div>" + TEXT + "</div>")
saved = (m.WIDGET_DIR / "chart.html").read_bytes()
print("RES", "s19", "widget", ("<div>" + TEXT + "</div>").encode("utf-8") in saved)
"""


def test_file_tools_round_trip_utf8_under_non_utf8_locale(tmp_path):
    ws = tmp_path / "ws"
    ws.mkdir()
    env = dict(
        os.environ,
        LC_ALL="C",
        LANG="C",
        PYTHONUTF8="0",
        PYTHONCOERCECLOCALE="0",
        PYTHONIOENCODING="utf-8",
        MODEL_ID="offline-test-model",
        WORKBUDDY_HOME=str(tmp_path / "home"),
    )
    # Run the child from a file, not ``-c``: under a C locale on Linux the
    # command line is decoded as ASCII, so a ``-c`` script containing Chinese
    # fails before it starts. Source files are always read as UTF-8.
    child = tmp_path / "child.py"
    child.write_text(f"ROOT = {str(ROOT)!r}\nTEXT = {TEXT!r}\n" + _CHILD, encoding="utf-8")
    proc = subprocess.run(
        [sys.executable, str(child)],
        cwd=ws,
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=120,
    )
    lines = proc.stdout.splitlines()
    enc = next((line.split(" ", 1)[1] for line in lines if line.startswith("ENC ")), "")
    if enc.replace("-", "").lower() in {"utf8", "cp65001"}:
        pytest.skip(f"cannot simulate a non-UTF-8 locale here (got {enc})")
    assert proc.returncode == 0, proc.stdout + proc.stderr

    results = [line for line in lines if line.startswith("RES ")]
    failed = [line for line in results if not line.endswith(" True")]
    assert len(results) == 13, proc.stdout + proc.stderr
    assert failed == [], proc.stdout + proc.stderr
