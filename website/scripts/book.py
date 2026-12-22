import ast, json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]



REVIEWED = json.loads((ROOT/"scripts/book-facts.json").read_bytes())


def inspect_source(raw, key):
    tree = ast.parse(raw)
    definitions = [node for node in tree.body if isinstance(
        node, (ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef))]
    data = {"loc": len(raw.splitlines()), "symbols": [], "tools": []}
    for item in definitions:
        data["symbols"].append({"name": item.name, "line": item.lineno,
                                "kind": "类" if isinstance(item, ast.ClassDef) else "函数"})
    facts = REVIEWED[key]
    constants = {(node.lineno, node.value) for node in ast.walk(tree) if isinstance(node, ast.Constant)}
    for name,line in facts["declarations"].items():
        if (line,name) not in constants:
            raise ValueError(f"{key} missing reviewed declaration {name} at {line}")
    data["tools"] = sorted(facts["declarations"])
    data["declarations"] = facts["declarations"]
    progression = next(node for node in tree.body if isinstance(node, ast.Assign)
                       and getattr(node.targets[0],"id",None) == "PROGRESSION")
    changes = ast.literal_eval(progression.value)["adds"]
    if changes != list(facts["changes"]):
        raise ValueError("untranslated change in " + key)
    data["changes"] = [facts["changes"][item] for item in changes]
    return data
