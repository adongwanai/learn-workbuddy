from __future__ import annotations

import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest


def _load_verify(root: Path):
    spec = importlib.util.spec_from_file_location(
        "verify_script", root / "scripts" / "verify.py"
    )
    module = importlib.util.module_from_spec(spec)
    assert spec is not None and spec.loader is not None
    spec.loader.exec_module(module)
    return module


def test_verify_list_flag_prints_checks_without_running_cleanup(
    root: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    mod = _load_verify(root)
    cleanup_called = False

    def fail_cleanup() -> None:
        nonlocal cleanup_called
        cleanup_called = True
        raise AssertionError("cleanup should not run for --list")

    monkeypatch.setattr(mod, "cleanup_generated_files", fail_cleanup)

    mod.main(["--list"])

    assert cleanup_called is False
    assert capsys.readouterr().out.splitlines() == list(mod.CHECK_NAMES)


def test_verify_cli_list_subprocess(root: Path) -> None:
    result = subprocess.run(
        [sys.executable, "scripts/verify.py", "--list"],
        cwd=root,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        timeout=15,
    )

    assert result.returncode == 0, result.stdout
    names = result.stdout.splitlines()
    assert names[0] == "syntax"
    assert "pytest" in names
    assert "chapter-demos" in names
    assert "clean-room" in names
    assert names[-1] == "image-specificity"


def test_select_checks_handles_default_only_and_skip_pytest(root: Path) -> None:
    mod = _load_verify(root)

    all_names = [name for name, _ in mod.select_checks()]
    assert all_names == list(mod.CHECK_NAMES)

    without_pytest = [name for name, _ in mod.select_checks(skip_pytest=True)]
    assert "pytest" not in without_pytest
    assert len(without_pytest) == len(mod.CHECK_NAMES) - 1

    subset = [
        name
        for name, _ in mod.select_checks(only=["clean-room", "syntax", "syntax"])
    ]
    assert subset == ["syntax", "clean-room"]

    with pytest.raises(ValueError, match="Unknown verification check"):
        mod.select_checks(only=["syntax", "typo"])

    with pytest.raises(SystemExit, match="No checks selected"):
        mod.select_checks(only=["pytest"], skip_pytest=True)


def test_verify_main_executes_selected_checks_in_canonical_order(
    root: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    mod = _load_verify(root)
    ran: list[str] = []
    cleanups = 0

    def make_check(label: str):
        def _run() -> None:
            ran.append(label)

        return _run

    monkeypatch.setattr(
        mod,
        "CHECKS",
        tuple((name, make_check(name)) for name in mod.CHECK_NAMES),
    )

    def record_cleanup() -> None:
        nonlocal cleanups
        cleanups += 1

    monkeypatch.setattr(mod, "cleanup_generated_files", record_cleanup)

    mod.main(["--only", "clean-room", "syntax"])
    assert ran == ["syntax", "clean-room"]
    assert cleanups == 1
    assert "all checks passed" in capsys.readouterr().out

    ran.clear()
    mod.main(["--skip-pytest"])
    assert "pytest" not in ran
    assert len(ran) == len(mod.CHECK_NAMES) - 1
    assert cleanups == 2


def test_verify_parser_rejects_unknown_check_name(root: Path) -> None:
    mod = _load_verify(root)

    with pytest.raises(SystemExit) as exc_info:
        mod.build_parser().parse_args(["--only", "does-not-exist"])

    assert exc_info.value.code == 2


def test_run_chapter_demo_smokes_isolates_and_cleans_temp_homes(
    root: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    mod = _load_verify(root)
    for chapter in ("s01_alpha", "s02_beta"):
        chapter_dir = tmp_path / chapter
        chapter_dir.mkdir()
        (chapter_dir / "code.py").write_text("print('demo')\n", encoding="utf-8")

    seen_homes: list[Path] = []

    def fake_run_capture(cmd, *, env=None, input_text=None, timeout=30):
        assert cmd[-1] == "--demo"
        assert env is not None and "WORKBUDDY_HOME" in env
        home = Path(env["WORKBUDDY_HOME"])
        assert home.is_dir()
        (home / "marker.txt").write_text("ok", encoding="utf-8")
        seen_homes.append(home)
        return "本章 demo 完成\n"

    monkeypatch.setattr(mod, "ROOT", tmp_path)
    monkeypatch.setattr(mod, "run_capture", fake_run_capture)

    mod.run_chapter_demo_smokes()

    assert len(seen_homes) == 2
    assert seen_homes[0] != seen_homes[1]
    assert seen_homes[0].parent == seen_homes[1].parent
    assert [path.name for path in seen_homes] == ["s01_alpha", "s02_beta"]
    assert not seen_homes[0].exists()
    assert not seen_homes[1].exists()
    assert not seen_homes[0].parent.exists()


def test_run_chapter_demo_smokes_cleans_temp_homes_on_failure(
    root: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    mod = _load_verify(root)
    chapter_dir = tmp_path / "s01_alpha"
    chapter_dir.mkdir()
    (chapter_dir / "code.py").write_text("print('demo')\n", encoding="utf-8")

    seen_homes: list[Path] = []

    def fake_run_capture(cmd, *, env=None, input_text=None, timeout=30):
        assert env is not None
        seen_homes.append(Path(env["WORKBUDDY_HOME"]))
        return "incomplete output\n"

    monkeypatch.setattr(mod, "ROOT", tmp_path)
    monkeypatch.setattr(mod, "run_capture", fake_run_capture)

    with pytest.raises(SystemExit, match="missing completion marker"):
        mod.run_chapter_demo_smokes()

    assert len(seen_homes) == 1
    assert not seen_homes[0].exists()
    assert not seen_homes[0].parent.exists()


def test_check_python_syntax_walks_once_and_reports_errors(
    root: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    mod = _load_verify(root)
    valid_a = tmp_path / "a.py"
    valid_b = tmp_path / "b.py"
    valid_a.write_text("x = 1\n", encoding="utf-8")
    valid_b.write_text("y = 2\n", encoding="utf-8")

    calls = 0

    def fake_iter_files(suffixes=None):
        nonlocal calls
        calls += 1
        return [valid_a, valid_b]

    monkeypatch.setattr(mod, "ROOT", tmp_path)
    monkeypatch.setattr(mod, "iter_files", fake_iter_files)

    mod.check_python_syntax()

    assert calls == 1
    assert "ok syntax: 2 Python files" in capsys.readouterr().out

    broken = tmp_path / "broken.py"
    broken.write_text("def nope(:\n    pass\n", encoding="utf-8")
    monkeypatch.setattr(mod, "iter_files", lambda suffixes=None: [broken])

    with pytest.raises(SystemExit, match=r"broken\.py:1:"):
        mod.check_python_syntax()


def test_is_skipped_honors_parts_and_nested_prefixes(root: Path) -> None:
    mod = _load_verify(root)

    assert mod.is_skipped(root / ".git" / "HEAD")
    assert mod.is_skipped(root / "scripts" / "__pycache__" / "verify.pyc")
    assert mod.is_skipped(root / "docs" / "plans" / "draft.md")
    assert not mod.is_skipped(root / "scripts" / "verify.py")
    assert not mod.is_skipped(root / "docs" / "evidence" / "workbuddy-5.2.3.md")


def test_ci_workflow_avoids_duplicate_pytest_in_verify_step(root: Path) -> None:
    workflow = (root / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")

    assert "run: python -m pytest -q" in workflow
    assert "run: python scripts/verify.py --skip-pytest" in workflow
