"""Chapter bash tools: non-UTF-8 command output must come back as text.

s01 (#103), s05 (#106) and mini_workbuddy (#93) already decode bash output as
UTF-8 with ``errors="replace"``. The other chapters still used bare
``text=True``, so on a UTF-8 locale ``cat`` of a GBK file or a binary file
raised UnicodeDecodeError: s17-s20 let it escape the agent loop (the
assistant tool_use is left without a tool_result), the rest turned the whole
output into an "Error: 'utf-8' codec can't decode ..." string.
"""

from __future__ import annotations

import ast
import importlib.util
import sys
from pathlib import Path

import pytest


ROOT = Path(__file__).resolve().parents[1]
SOURCES = sorted(
    [*ROOT.glob("s[0-9][0-9]_*/code.py"), *ROOT.glob("mini_workbuddy/*.py")]
)

# Chapters whose bash tool is a module-level ``run_bash(command)``.
MODULE_RUN_BASH = [
    "s02_tool_dispatch",
    "s04_permission_hooks",
    "s12_cloud_memory",
    "s14_context_compact",
    "s15_prompt_assembly",
    "s16_skills_system",
    "s17_mcp_connectors",
    "s18_experts_system",
    "s19_visualizer",
    "s20_result_presentation",
    "s21_sqlite_database",
    "s24_comprehensive",
]


def _shell_runs_without_utf8(path: Path) -> list[int]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    bad = []
    for node in ast.walk(tree):
        if not (isinstance(node, ast.Call) and getattr(node.func, "attr", None) == "run"):
            continue
        kwargs = {kw.arg: kw.value for kw in node.keywords if kw.arg}
        shell = kwargs.get("shell")
        if not (isinstance(shell, ast.Constant) and shell.value is True):
            continue
        if "text" not in kwargs:
            continue
        encoding = kwargs.get("encoding")
        errors = kwargs.get("errors")
        if not (
            isinstance(encoding, ast.Constant)
            and encoding.value == "utf-8"
            and isinstance(errors, ast.Constant)
            and errors.value == "replace"
        ):
            bad.append(node.lineno)
    return bad


def test_every_shell_tool_decodes_utf8_with_replace() -> None:
    offenders = {
        str(path.relative_to(ROOT)): lines
        for path in SOURCES
        if (lines := _shell_runs_without_utf8(path))
    }
    assert offenders == {}


def _load_chapter(monkeypatch, name: str):
    monkeypatch.syspath_prepend(str(ROOT / "tests" / "stubs"))
    monkeypatch.delitem(sys.modules, "anthropic", raising=False)
    monkeypatch.setenv("MODEL_ID", "offline-test-model")
    module_name = f"{name}_non_utf8"
    spec = importlib.util.spec_from_file_location(module_name, ROOT / name / "code.py")
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    monkeypatch.setitem(sys.modules, module_name, module)
    spec.loader.exec_module(module)
    return module


@pytest.mark.parametrize("chapter", MODULE_RUN_BASH)
@pytest.mark.parametrize(
    ("name", "data", "expected"),
    [
        ("notes_gbk.txt", "中文笔记\n".encode("gbk"), "�"),
        ("logo.bin", b"\x89PNG\r\n\x1a\n\xff\xfe\x00\x80", "PNG"),
        ("notes.txt", "中文笔记\n".encode("utf-8"), "中文笔记"),
    ],
    ids=["gbk-text", "binary", "utf8-control"],
)
def test_run_bash_returns_non_utf8_output(
    monkeypatch, tmp_path, chapter, name, data, expected
) -> None:
    monkeypatch.setenv("WORKBUDDY_HOME", str(tmp_path / "home"))
    monkeypatch.chdir(tmp_path)
    module = _load_chapter(monkeypatch, chapter)
    if hasattr(module, "WORKDIR"):
        monkeypatch.setattr(module, "WORKDIR", tmp_path)
    (tmp_path / name).write_bytes(data)

    output = module.run_bash(f"cat {name}")

    assert expected in output
    assert "codec" not in output
