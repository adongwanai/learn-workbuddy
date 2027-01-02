#!/usr/bin/env python3
from __future__ import annotations

import argparse
import ast
from collections.abc import Callable
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET
import urllib.error
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TEXT_SUFFIXES = {".md", ".py", ".txt", ".yml", ".yaml", ".json", ".example", ".svg"}
SKIP_PARTS = {".git", ".venv", "venv", "__pycache__", ".pytest_cache", ".tmp", ".workbuddy_eval", "benchmark-runs"}
SKIP_PREFIXES = {("docs", "plans")}
NO_PROXY_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

FORBIDDEN_PATTERNS = [
    "/Users/" + "mac",
    "wxid" + "_",
    "WorkBuddy" + "-darwin",
    "app." + "asar",
    "main/" + "ac" + "p.js",
    "195" + "KB",
    "conversation" + "_search",
    "SOUL" + ".md",
    "IDENTITY" + ".md",
    "USER" + ".md",
    "BOOTSTRAP" + ".md",
    "sk-ant" + "-",
    "43.153." + "155.15",
    "110" + ".md",
    "上传" + "分析稿",
    "本地" + "样本",
    "local-" + "observations",
    "逆" + "向",
    "反" + "编译",
    "破" + "解",
]

FORBIDDEN_REGEXES = [
    re.compile(r"\b[0-9a-f]{64}\b", re.IGNORECASE),
    re.compile(r"\bsk-[A-Za-z0-9_-]{16,}\b"),
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
]

PUBLIC_OVERSPECIFIED_REGEXES = [
    (re.compile(r"16\s*(个|种)\s*内置\s*Agent"), "exact internal agent count"),
    (re.compile(r"35\+\s*(个\s*)?(RPC|领域|domains?)", re.IGNORECASE), "exact-ish RPC domain count"),
    (re.compile(r"40\+\s*(个\s*)?(内置工具|MCP|连接器)", re.IGNORECASE), "exact-ish tool or connector count"),
    (re.compile(r"10\+\s*(个\s*)?(内置技能|Skills?|技能)", re.IGNORECASE), "exact-ish skill count"),
    (re.compile(r"\b(132" + r"KB|28" + r"KB|195" + r"KB)\b", re.IGNORECASE), "private bundle file size"),
    (re.compile(r"\bmain/(index|sidecar-entry)\.js\b"), "private bundle path"),
    (re.compile(r"\bsidecar-entry\.js\b"), "private sidecar filename"),
    (re.compile(r"\b8\s*MB\b", re.IGNORECASE), "private-ish runtime buffer size"),
    (re.compile(r"\b43\.153\.155\.15\b"), "hard-coded private gateway IP"),
    (re.compile("conversation" + "_search"), "unverified memory endpoint name"),
    (re.compile(r"云端画像\s*v\d+", re.IGNORECASE), "unverified cloud profile version"),
]

IMAGE_OVERSPECIFIED_REGEXES = PUBLIC_OVERSPECIFIED_REGEXES + [
    (re.compile(r"\b35\+\b"), "exact-ish count in image"),
    (re.compile(r"\b40\+\b"), "exact-ish count in image"),
    (re.compile(r"16\s*个"), "exact-ish count in image"),
]


def is_skipped(path: Path) -> bool:
    try:
        parts = path.relative_to(ROOT).parts
    except ValueError:
        parts = path.parts
    if any(part in SKIP_PARTS for part in parts):
        return True
    return any(
        tuple(parts[index:index + len(prefix)]) == prefix
        for prefix in SKIP_PREFIXES
        for index in range(max(len(parts) - len(prefix) + 1, 0))
    )


def iter_files(suffixes: set[str] | None = None) -> list[Path]:
    files: list[Path] = []
    for path in ROOT.rglob("*"):
        if path.is_dir():
            continue
        if is_skipped(path):
            continue
        if suffixes is not None and path.suffix not in suffixes:
            continue
        files.append(path)
    return sorted(files)


def iter_public_docs() -> list[Path]:
    docs: set[Path] = {
        ROOT / "README.md",
        ROOT / "NOTICE.md",
        ROOT / "SECURITY.md",
        ROOT / "THIRD_PARTY_NOTICES.md",
        ROOT / "CONTRIBUTING.md",
        ROOT / ".github" / "PULL_REQUEST_TEMPLATE.md",
    }
    docs.update(ROOT.glob("s[0-9][0-9]_*/README.md"))
    docs.update(ROOT.glob("examples/**/*.md"))
    docs.update(path for path in ROOT.glob("docs/**/*.md") if not is_skipped(path))
    return sorted(path for path in docs if path.exists() and not is_skipped(path))


def check_python_syntax() -> None:
    python_files = iter_files({".py"})
    failures: list[str] = []
    for path in python_files:
        try:
            ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        except SyntaxError as exc:
            failures.append(f"{path.relative_to(ROOT)}:{exc.lineno}: {exc.msg}")
    if failures:
        raise SystemExit("Python syntax failed:\n" + "\n".join(failures))
    print(f"ok syntax: {len(python_files)} Python files")


def run(cmd: list[str], *, env: dict[str, str] | None = None, timeout: int = 30) -> None:
    merged_env = os.environ.copy()
    merged_env["PYTHONPATH"] = str(ROOT)
    if env:
        merged_env.update(env)
    result = subprocess.run(
        cmd,
        cwd=ROOT,
        env=merged_env,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        timeout=timeout,
    )
    if result.returncode != 0:
        raise SystemExit(
            "Command failed: "
            + " ".join(cmd)
            + "\n"
            + result.stdout[-4000:]
        )
    print("ok run:", " ".join(cmd))


def run_capture(
    cmd: list[str],
    *,
    env: dict[str, str] | None = None,
    input_text: str | None = None,
    timeout: int = 30,
) -> str:
    merged_env = os.environ.copy()
    merged_env["PYTHONPATH"] = str(ROOT)
    if env:
        merged_env.update(env)
    result = subprocess.run(
        cmd,
        cwd=ROOT,
        env=merged_env,
        input=input_text,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        timeout=timeout,
    )
    if result.returncode != 0:
        raise SystemExit(
            "Command failed: "
            + " ".join(cmd)
            + "\n"
            + result.stdout[-4000:]
        )
    print("ok run:", " ".join(cmd))
    return result.stdout


def run_pytest() -> None:
    run([sys.executable, "-m", "pytest", "-q"], timeout=120)


def run_offline_demos() -> None:
    with tempfile.TemporaryDirectory(prefix="learn-workbuddy-") as tmp:
        env = {
            "MINI_WORKBUDDY_HOME": str(Path(tmp) / "mini"),
            "WORKBUDDY_DEMO_SLEEP_SCALE": "0",
        }
        run([sys.executable, "s03_deferred_loading/code.py"], timeout=30)
        run([sys.executable, "s08_model_routing/code.py"], timeout=30)
        run([sys.executable, "s09_jsonl_transcript/code.py"], timeout=30)
        run([sys.executable, "s13_output_externalization/code.py"], timeout=30)
        demo_output = run_capture(
            [sys.executable, "examples/mini_workbuddy_demo/code.py", "--mode", "offline"],
            env=env,
            timeout=30,
        )
        run(
            [
                sys.executable,
                "examples/retrieval_routing_eval/code.py",
                "--output-dir",
                str(Path(tmp) / "retrieval-routing-eval"),
            ],
            timeout=30,
        )
        run(
            [
                sys.executable,
                "examples/source_grounded_rag/code.py",
                "--output-dir",
                str(Path(tmp) / "source-grounded-rag"),
            ],
            timeout=30,
        )
        run(
            [
                sys.executable,
                "examples/context_pipeline_walkthrough/code.py",
                "--output-dir",
                str(Path(tmp) / "context-pipeline-walkthrough"),
            ],
            timeout=30,
        )
        run(
            [
                sys.executable,
                "examples/answer_grounding_eval/code.py",
                "--output-dir",
                str(Path(tmp) / "answer-grounding-eval"),
            ],
            timeout=30,
        )
        run(
            [
                sys.executable,
                "examples/memory_resilience_eval/code.py",
                "--output-dir",
                str(Path(tmp) / "memory-resilience-eval"),
            ],
            timeout=30,
        )
        layered_output = run_capture(
            [
                sys.executable,
                "examples/layered_memory_walkthrough/code.py",
                "--home",
                str(Path(tmp) / "layered-memory"),
            ],
            env=env,
            timeout=30,
        )
        layered_required = [
            "Transcript evidence",
            "User preference dedup and isolation",
            "Compaction boundary",
            "RESULT: OK",
        ]
        layered_missing = [
            item for item in layered_required if item not in layered_output
        ]
        if layered_missing:
            raise SystemExit(
                "Layered memory walkthrough missing markers: "
                + ", ".join(layered_missing)
            )
        required = [
            "tool directory:",
            "permission denial:",
            "Externalized:",
            "Transcript events:",
            "Audit verified: True",
        ]
        missing = [item for item in required if item not in demo_output]
        if missing:
            raise SystemExit("Mini demo output missing markers: " + ", ".join(missing))


def run_chapter_demo_smokes() -> None:
    with tempfile.TemporaryDirectory(prefix="learn-workbuddy-demo-home-") as tmp:
        base = Path(tmp)
        for script in sorted(ROOT.glob("s[0-9][0-9]_*/code.py")):
            demo_home = base / script.parent.name
            demo_home.mkdir(parents=True, exist_ok=True)
            out = run_capture(
                [sys.executable, script.relative_to(ROOT).as_posix(), "--demo"],
                env={"WORKBUDDY_HOME": str(demo_home)},
                timeout=10,
            )
            if "本章 demo 完成" not in out:
                raise SystemExit(
                    f"Chapter demo missing completion marker: {script.relative_to(ROOT)}"
                )


def run_chapter_eval_smokes() -> None:
    with tempfile.TemporaryDirectory(prefix="learn-workbuddy-eval-") as tmp:
        base = Path(tmp)
        for script in sorted(ROOT.glob("s[0-9][0-9]_*/code.py")):
            trace = base / "traces" / f"{script.parent.name}.jsonl"
            out = run_capture(
                [
                    sys.executable,
                    script.relative_to(ROOT).as_posix(),
                    "--eval",
                    "--provider",
                    "offline",
                    "--trace",
                    str(trace),
                ],
                env={"MINI_WORKBUDDY_HOME": str(base / "mini" / script.parent.name)},
                timeout=15,
            )
            if "RESULT: OK" not in out:
                raise SystemExit(f"Chapter eval did not pass: {script.relative_to(ROOT)}")
            if not trace.exists() or trace.read_text(encoding="utf-8").count("\n") < 5:
                raise SystemExit(f"Chapter eval trace missing/empty: {script.relative_to(ROOT)}")


def run_interactive_smokes() -> None:
    scripts = [
        "s03_deferred_loading/code.py",
        "s08_model_routing/code.py",
        "s09_jsonl_transcript/code.py",
        "s13_output_externalization/code.py",
    ]
    for script in scripts:
        run_capture([sys.executable, script, "--interactive"], input_text="q\n", timeout=10)


def check_project_shape() -> None:
    chapters = sorted(path for path in ROOT.glob("s[0-9][0-9]_*") if path.is_dir())
    if len(chapters) != 24:
        raise SystemExit(f"expected 24 root chapters, found {len(chapters)}")
    missing: list[str] = []
    bad_readmes: list[str] = []
    required = [
        "README.md",
        "NOTICE.md",
        "LICENSE",
        "SECURITY.md",
        "THIRD_PARTY_NOTICES.md",
        "CONTRIBUTING.md",
        ".env.example",
        ".github/workflows/ci.yml",
        ".github/PULL_REQUEST_TEMPLATE.md",
        "docs/legal/clean-room.md",
        "scripts/verify.py",
        "examples/mini_workbuddy_demo/code.py",
    ]
    missing.extend(path for path in required if not (ROOT / path).exists())
    for chapter in chapters:
        for name in ["README.md", "code.py"]:
            if not (chapter / name).exists():
                missing.append(str((chapter / name).relative_to(ROOT)))
        readme = chapter / "README.md"
        if readme.exists():
            text = readme.read_text(encoding="utf-8")
            expected = chapter.name[:3]
            first_line = text.splitlines()[0] if text.splitlines() else ""
            if not first_line.startswith(f"# {expected}:"):
                bad_readmes.append(
                    f"{readme.relative_to(ROOT)} title should start with '# {expected}:'"
                )
            if "## 代码架构图" not in text or "```mermaid" not in text:
                bad_readmes.append(
                    f"{readme.relative_to(ROOT)} missing code architecture diagram"
                )
    images = sorted(
        path for path in ROOT.rglob("*")
        if path.suffix.lower() in {".svg", ".png", ".jpg", ".jpeg", ".gif"}
        and not is_skipped(path)
    )
    markdown = "\n".join(
        path.read_text(encoding="utf-8", errors="ignore")
        for path in ROOT.rglob("*.md")
        if not is_skipped(path)
    )
    missing_images = [path.relative_to(ROOT).as_posix() for path in images if path.name not in markdown]
    source_images = [path for path in images if not path.stem.endswith("-en")]
    english_variants = [path for path in images if path.stem.endswith("-en")]
    readme_diagram_missing: list[str] = []
    for readme in sorted(ROOT.rglob("README.md")):
        if is_skipped(readme):
            continue
        text = readme.read_text(encoding="utf-8")
        if "## 代码架构图" not in text or "```mermaid" not in text:
            readme_diagram_missing.append(readme.relative_to(ROOT).as_posix())
    if (
        missing
        or missing_images
        or bad_readmes
        or readme_diagram_missing
        or len(source_images) != 31
        or len(english_variants) != 27
    ):
        raise SystemExit(
            "Project shape failed:\n"
            + "\n".join(missing)
            + ("\n" if missing and (missing_images or bad_readmes or readme_diagram_missing) else "")
            + "\n".join(bad_readmes)
            + ("\n" if bad_readmes and (missing_images or readme_diagram_missing) else "")
            + "\n".join(
                f"README missing code architecture diagram: {item}"
                for item in readme_diagram_missing
            )
            + ("\n" if readme_diagram_missing and missing_images else "")
            + "\n".join(f"unreferenced image: {item}" for item in missing_images)
            + f"\nsource image count: {len(source_images)}"
            + f"\nEnglish image count: {len(english_variants)}"
        )
    print("ok project shape")


def check_lesson_interactivity() -> None:
    missing: list[str] = []
    for path in sorted(ROOT.glob("s[0-9][0-9]_*/code.py")):
        text = path.read_text(encoding="utf-8")
        if "input(" not in text:
            missing.append(path.relative_to(ROOT).as_posix())
    if missing:
        raise SystemExit("Lesson scripts without interactive entrypoints:\n" + "\n".join(missing))
    print("ok lesson interactivity")


def check_svg_integrity() -> None:
    svgs = sorted(path for path in ROOT.rglob("*.svg") if not is_skipped(path))
    failures: list[str] = []
    for path in svgs:
        try:
            ET.parse(path)
        except ET.ParseError as exc:
            failures.append(f"{path.relative_to(ROOT)}: {exc}")
    if failures:
        raise SystemExit("SVG XML parse failed:\n" + "\n".join(failures))

    converter = shutil.which("rsvg-convert")
    if converter:
        with tempfile.TemporaryDirectory(prefix="learn-workbuddy-svg-") as tmp:
            for path in svgs:
                out = Path(tmp) / (path.stem + ".png")
                result = subprocess.run(
                    [converter, "-w", "800", "-h", "500", "-o", str(out), str(path)],
                    cwd=ROOT,
                    text=True,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    timeout=20,
                )
                if result.returncode != 0:
                    failures.append(
                        f"{path.relative_to(ROOT)} render failed:\n{result.stdout[-1000:]}"
                    )
        if failures:
            raise SystemExit("SVG rasterization smoke failed:\n" + "\n".join(failures[:20]))
        print(f"ok svg format+rasterization smoke: {len(svgs)} files")
    else:
        print(f"ok svg XML format: {len(svgs)} files (rsvg-convert not installed, rasterization skipped)")


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def request_json(url: str, payload: dict | None = None) -> dict:
    headers = {"X-Mini-WorkBuddy-Request": "1"}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers)
    with NO_PROXY_OPENER.open(req, timeout=2) as response:
        return json.loads(response.read().decode("utf-8"))


def run_http_smoke() -> None:
    with tempfile.TemporaryDirectory(prefix="mini-workbuddy-server-") as tmp:
        port = free_port()
        env = os.environ.copy()
        env["PYTHONPATH"] = str(ROOT)
        env["MINI_WORKBUDDY_HOME"] = str(Path(tmp) / "mini")
        proc = subprocess.Popen(
            [sys.executable, "-m", "mini_workbuddy.server", "--port", str(port)],
            cwd=ROOT,
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        try:
            base = f"http://127.0.0.1:{port}"
            deadline = time.time() + 8
            while True:
                try:
                    request_json(base + "/api/v1/health")
                    break
                except (urllib.error.URLError, TimeoutError, ConnectionError):
                    if time.time() > deadline:
                        proc.terminate()
                        try:
                            output, _ = proc.communicate(timeout=3)
                        except subprocess.TimeoutExpired:
                            proc.kill()
                            output, _ = proc.communicate(timeout=3)
                        raise SystemExit("server did not start\n" + output)
                    time.sleep(0.1)

            result = request_json(
                base + "/api/v1/runs",
                {"cwd": ".", "prompt": "list files"},
            )
            answer = result.get("data", {}).get("answer", "")
            if "README.md" not in answer:
                raise SystemExit("unexpected server answer: " + json.dumps(result)[:1000])
            print("ok smoke: mini_workbuddy HTTP run")
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()


def check_clean_room_scan() -> None:
    hits: list[str] = []
    for path in iter_files(TEXT_SUFFIXES):
        text = path.read_text(encoding="utf-8", errors="ignore")
        for pattern in FORBIDDEN_PATTERNS:
            if pattern in text:
                hits.append(f"{path.relative_to(ROOT)} contains {pattern!r}")
        for regex in FORBIDDEN_REGEXES:
            if regex.search(text):
                hits.append(f"{path.relative_to(ROOT)} matches {regex.pattern!r}")
    if hits:
        raise SystemExit("Clean-room scan failed:\n" + "\n".join(hits[:80]))
    print("ok clean-room scan")


def check_public_docs_not_over_specified() -> None:
    hits: list[str] = []
    for path in iter_public_docs():
        text = path.read_text(encoding="utf-8", errors="ignore")
        for regex, reason in PUBLIC_OVERSPECIFIED_REGEXES:
            match = regex.search(text)
            if match:
                hits.append(
                    f"{path.relative_to(ROOT)} has {reason}: {match.group(0)!r}"
                )
    if hits:
        raise SystemExit("Public doc specificity scan failed:\n" + "\n".join(hits[:80]))
    print("ok public doc specificity scan")


def check_images_not_over_specified() -> None:
    hits: list[str] = []
    for path in sorted(path for path in ROOT.rglob("*.svg") if not is_skipped(path)):
        text = path.read_text(encoding="utf-8", errors="ignore")
        for regex, reason in IMAGE_OVERSPECIFIED_REGEXES:
            match = regex.search(text)
            if match:
                hits.append(
                    f"{path.relative_to(ROOT)} has {reason}: {match.group(0)!r}"
                )
    if hits:
        raise SystemExit("Image specificity scan failed:\n" + "\n".join(hits[:80]))
    print("ok image specificity scan")


def cleanup_generated_files() -> None:
    for path in ROOT.rglob("__pycache__"):
        shutil.rmtree(path, ignore_errors=True)
    for path in ROOT.rglob("*.pyc"):
        path.unlink(missing_ok=True)


CHECKS: tuple[tuple[str, Callable[[], None]], ...] = (
    ("syntax", check_python_syntax),
    ("pytest", run_pytest),
    ("project-shape", check_project_shape),
    ("lesson-interactivity", check_lesson_interactivity),
    ("svg", check_svg_integrity),
    ("offline-demos", run_offline_demos),
    ("chapter-demos", run_chapter_demo_smokes),
    ("chapter-evals", run_chapter_eval_smokes),
    ("interactive-smokes", run_interactive_smokes),
    ("http-smoke", run_http_smoke),
    ("clean-room", check_clean_room_scan),
    ("public-docs", check_public_docs_not_over_specified),
    ("image-specificity", check_images_not_over_specified),
)
CHECK_NAMES: tuple[str, ...] = tuple(name for name, _ in CHECKS)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Verify syntax, structure, offline smokes, and clean-room boundaries."
    )
    parser.add_argument(
        "--list",
        action="store_true",
        help="Print available verification check names and exit.",
    )
    parser.add_argument(
        "--only",
        nargs="+",
        choices=CHECK_NAMES,
        metavar="CHECK",
        help="Run only the specified verification checks (in canonical order).",
    )
    parser.add_argument(
        "--skip-pytest",
        action="store_true",
        help="Skip the embedded pytest check (useful when pytest already ran separately).",
    )
    return parser


def select_checks(
    *,
    only: list[str] | None = None,
    skip_pytest: bool = False,
) -> list[tuple[str, Callable[[], None]]]:
    if only is not None:
        known = {name for name, _ in CHECKS}
        unknown = sorted(set(only) - known)
        if unknown:
            raise ValueError(f"Unknown verification check(s): {', '.join(unknown)}")
    only_set = set(only) if only is not None else None
    selected = [
        (name, fn)
        for name, fn in CHECKS
        if (only_set is None or name in only_set)
        and not (skip_pytest and name == "pytest")
    ]
    if not selected:
        raise SystemExit("No checks selected after applying filters.")
    return selected


def main(argv: list[str] | None = None) -> None:
    args = build_parser().parse_args(argv)
    if args.list:
        for name in CHECK_NAMES:
            print(name)
        return

    for _, check_fn in select_checks(only=args.only, skip_pytest=args.skip_pytest):
        check_fn()
    cleanup_generated_files()
    print("all checks passed")


if __name__ == "__main__":
    main()
