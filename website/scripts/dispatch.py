import ast, hashlib, json, re
from source import anchors

def generate(root, PUBLIC, target):
    code = (PUBLIC/'s02/code.py').read_text()
    lesson = (root/'content/s02/lesson.md').read_text()
    reviewed = hashlib.sha256(lesson.encode()).hexdigest()
    keys = re.findall(r'<a id="([a-z-]+)"></a>', lesson)
    if len(keys)!=len(set(keys)) or not keys:
        raise ValueError('invalid chapter anchors')
    HERE=root/'scripts'
    index = anchors(code, {
        "ToolRegistry.dispatch_many", "ToolRegistry.dispatch", "ToolRegistry.register",
        "ToolSpec", "ToolCall", "ToolDispatchResult", "agent_loop", "_validate_arguments",
        "run_read", "run_write", "run_edit", "run_glob", "run_bash",
    })
    lines = code.splitlines()
    if len(lines) != 607:
        raise ValueError("unexpected source length")

    def snippet(match):
        first, last = map(int, match.groups())
        if not 1 <= first <= last <= len(lines):
            raise ValueError(match.group())
        sample = "\n".join(lines[first - 1:last])
        fence = chr(96) * 3
        return (f"[code.py · {first}–{last}](/zh/s02/source/#L{first})\n\n"
                f"{fence}python\n{sample}\n{fence}")

    markdown = re.sub(r'(?m)^<!--code (\d+)-(\d+)-->$', snippet, lesson)
    if "<!--code" in markdown:
        raise ValueError("check snippet syntax")
    target.mkdir(exist_ok=True)
    pages = sorted(p.name for p in PUBLIC.glob('s??'))
    if 's03' in pages:
        markdown = markdown.replace('[下一章原文]', '[s03 上游原文]')
    (target / "navigation.json").write_text(json.dumps(pages))
    (target / "s02.md").write_text(markdown)
    # Ship only the digests and valid anchor IDs, never the full source for storage.
    paths = [root/"src/components/s02"/name for name in
             ("trace.ts", "compare.ts", "Dispatch.tsx", "Simulator.tsx", "Explore.tsx")]
    paths += sorted((root/"lab").glob("*.js")) + sorted((root/"lab").glob("*.py"))
    paths.append(root/"lab/expression.txt")
    if (HERE/"dispatch_local.py").is_file():
        paths.append(HERE/"dispatch_local.py")
    rules = b"\0".join(p.name.encode()+b":"+hashlib.sha256(p.read_bytes()).digest() for p in paths)
    version = dict(format=1, body=reviewed, source="8f74e678eacc654a9beb69c224ceaa120560680b",
                   rules=hashlib.sha256(rules).hexdigest())
    (target / "version.json").write_text(json.dumps(dict(version=version, anchors=keys)))
    names = set()
    for node in ast.parse(code).body:
        if isinstance(node, (ast.ClassDef, ast.FunctionDef)):
            names.add(node.name)
            if isinstance(node, ast.ClassDef):
                names.update(node.name+"."+m.name for m in node.body if isinstance(m, ast.FunctionDef))
    directory = [dict(name=name,first=r["first"],last=r["last"]) for name,r in anchors(code,names).items()]
    for symbol in directory:
        selected = "\n".join(lines[symbol["first"]-1:symbol["last"]])
        symbol["fingerprint"] = hashlib.sha256(selected.encode()).hexdigest()
    (target / "directory.json").write_text(json.dumps(directory))
    (target / "source.json").write_text(json.dumps(dict(lines=lines, symbols=index)))
