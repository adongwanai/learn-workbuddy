"""Extract source anchors without importing a lesson or running its code."""
from __future__ import annotations

import ast
import hashlib


def anchors(raw: str, wanted: set[str], previous=None):
    """Re-index parent-qualified names. Never use line numbers as identities."""
    root = ast.parse(raw)
    lines = raw.splitlines()
    previous = previous or {}
    current = {}

    def walk(parent, prefix):
        for node in parent.body:
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                continue
            name = prefix + node.name
            if name in wanted:
                if name in current:
                    raise ValueError("ambiguous " + name)
                start = min([node.lineno, *(item.lineno for item in node.decorator_list)])
                block = "\n".join(lines[start - 1:node.end_lineno])
                exact = hashlib.sha256(block.encode()).hexdigest()
                old = previous.get(name)
                if old and old["exact"] == exact:
                    digest = old["digest"]
                else:
                    digest = hashlib.sha256(ast.dump(node).encode()).hexdigest()
                current[name] = dict(first=start, last=node.end_lineno, digest=digest, exact=exact)
            if isinstance(node, ast.ClassDef):
                walk(node, name + ".")

    walk(root, "")
    if missing := wanted - current.keys():
        raise ValueError("missing " + ", ".join(sorted(missing)))
    return current
