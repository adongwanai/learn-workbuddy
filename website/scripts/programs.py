"""Compose the six fixed programs only after upstream hashes have been checked."""
import ast
from pathlib import Path
LAB = Path(__file__).resolve().parents[1]/'lab'
FIXTURES = LAB/'pilot'
def program(code):
    lines = code.decode().splitlines(keepends=True)
    source = "from __future__ import annotations\n" + "".join(
        "".join(lines[a-1:b]) + "\n" for a, b in [(25, 27), (29, 34), (99, 313)])
    prefix = '''import sys,types,json
from types import SimpleNamespace as N
def load(name,code):
 m=types.ModuleType(name);sys.modules[name]=m;exec(code,m.__dict__);return m
a=load("case2",''' + repr(source) + ")\n"
    return prefix.encode() + (LAB / "grade.py").read_bytes() + (LAB / "dispatch.py").read_bytes()


def source(key, code):
    # Input bytes are checked by prepare.py before slicing. No CLI entry points.
    lines = code.splitlines(keepends=True)
    def part(start, end):
        return "".join(lines[start-1:end])+"\n"
    program = "from __future__ import annotations\nimport sys, json, copy, time, threading\nfrom dataclasses import dataclass, field\nfrom enum import Enum\nfrom typing import Protocol\n"
    if key == "s07":
        program += part(90,230) + "\nclass SessionManager:\n" + part(698,715) + part(770,777)
        driver = "session.py"
    else:
        program += part(140,143) + part(716,738) + part(866,903) + part(1005,1273) + part(1291,1498)
        driver = "compact.py"
    program += "\n"+(FIXTURES/driver).read_text()
    ast.parse(program)
    return program


def replay_source(out):
    # prepare.py checks each complete module against the upstream blob first.
    def extract(key, *ranges):
        lines = (out/".tmp/public"/key/"code.py").read_text().splitlines(keepends=True)
        return "".join("".join(lines[a-1:b])+"\n" for a,b in ranges)

    program = ("from __future__ import annotations\n"
               "import sys, json, math\nfrom dataclasses import dataclass\n"
               "from datetime import datetime\nfrom enum import Enum\nfrom types import SimpleNamespace\n")
    program += extract("s14", (147,163), (605,674), (716,738), (866,866))
    program += extract("s24", (491,505), (554,576), (594,594), (619,703))
    program += (FIXTURES/"replay.py").read_text()
    forbidden = ("subprocess", "sqlite3", "dotenv", "anthropic", "importlib",
                 "_write_file", "_scoped_path", "run_bash", "_read_file", "_list_files")
    if any(word in program for word in forbidden):
        raise ValueError("unexpected s24 dependency")
    modules = {"__future__", "sys", "json", "math", "dataclasses", "datetime", "enum", "types"}
    for node in ast.walk(ast.parse(program)):
        if ((isinstance(node, ast.Import) and any(alias.name not in modules for alias in node.names))
                or (isinstance(node, ast.ImportFrom) and (node.level or node.module not in modules))
                or (isinstance(node, ast.Name) and node.id in {"open","eval","exec","__import__","input","compile"})):
            raise ValueError("unexpected capability in s24")
    return program
