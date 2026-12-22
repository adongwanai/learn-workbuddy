"""Build static course inputs using only the checked-out book and npm dependencies."""
import base64
import hashlib
import json
from pathlib import Path
import re
import shutil
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'scripts'))
import book, dispatch, dispatch_local, programs, unit_compute

CONTENT = ROOT/'content'
LAB = ROOT/'lab'
PUBLIC = ROOT/'.tmp/public'
RUNTIME = PUBLIC/'lab'
DATA = ROOT/'.tmp/data'
VERSION = '8f74e678eacc654a9beb69c224ceaa120560680b'


def integrity(data):
    return 'sha256-' + base64.b64encode(hashlib.sha256(data).digest()).decode()


def emit(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False), encoding='utf-8')


def build_book():
    chapters = json.loads((CONTENT/'chapters.json').read_bytes())
    originals = json.loads((CONTENT/'upstream.json').read_bytes())
    pages = {p.parent.name for p in (ROOT/'src/pages/zh').glob('s??/index.astro')}
    expected = {f's{i:02}' for i in range(1,25)}
    if pages != expected or set(chapters) != expected-{'s02'} or len(originals)!=24:
        raise ValueError('Check chapter routes and content manifests')
    catalog = {}
    for folder, digest in originals.items():
        key = folder[:3]
        if not re.fullmatch(r's\d\d_[a-z0-9_]+',folder) or key in catalog or key not in expected:
            raise ValueError(folder)
        upstream = ROOT.parent/folder
        raw = (upstream/'code.py').read_bytes()
        if integrity(raw) != digest:
            raise ValueError(f'{folder}/code.py changed. Check source links and examples before updating content/upstream.json.')
        catalog[key] = book.inspect_source(raw,key)
        target = PUBLIC/key
        target.mkdir()
        (target/'code.py').write_bytes(raw)
        for image in (upstream/'images').glob('*.svg'):
            if key=='s02' and image.name.endswith('-en.svg'):
                continue
            shutil.copyfile(image,target/image.name)
        for sample in (CONTENT/key).glob('*.txt'):
            shutil.copyfile(sample, target/sample.name)
        if key == 's02':
            shutil.copyfile(CONTENT/key/'original.mmd',target/'original.mmd')
            diagram = (CONTENT/key/'dispatch.svg.in').read_text()
            (target/'dispatch.svg').write_text(diagram.replace('{{title}}','单次工具分发 · README 关系图'))
            continue
        body = (CONTENT/key/'lesson.md').read_bytes()
        events = (CONTENT/key/'events.json').read_bytes()
        lines = len(raw.splitlines())
        rows = json.loads(events)
        catalog[key]["entry"] = {"case": next(iter(chapters[key]["steps"])), "line": rows[0][4]}
        for row in rows:
            if not 1 <= row[4] <= row[5] <= lines:
                raise ValueError(f'{key} event outside source')
        ids = ['opening', *re.findall(r'<a id="([^"]+)"></a>',body.decode())]
        if len(ids)!=len(set(ids)):
            raise ValueError(f'{key}: duplicate anchor')
        rules = hashlib.sha256(events)
        rules.update((ROOT/'src/components/pilot'/f'{key}.ts').read_bytes())
        rules.update(json.dumps(chapters[key],sort_keys=True).encode())
        version = dict(body=hashlib.sha256(body).hexdigest(),source=VERSION,format=1,rules=rules.hexdigest())
        chapters[key].update(file=folder+'/code.py',lines=lines,anchors=ids,version=version)
    emit(DATA/'book.json',catalog)
    emit(DATA/'chapters.json',chapters)
    dispatch.generate(ROOT,PUBLIC,DATA)


def browser_loader(files):
    types = {'.js':['application/javascript','text/javascript'],'.py':['text/plain','text/x-python'],
             '.zip':['application/zip'],'.json':['application/json'],'.wasm':['application/wasm']}
    pins = {}
    for path in files:
        raw = path.read_bytes()
        pins['/'+path.relative_to(PUBLIC).as_posix()] = [integrity(raw),len(raw),types[path.suffix]]
    return 'const allowedFiles='+json.dumps(pins)+';\n'+(LAB/'transport.js').read_text()


def build_runtime():
    pyodide = ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json']
    for name in pyodide:
        shutil.copyfile(ROOT/'node_modules/pyodide'/name,RUNTIME/name)
    worker = (LAB/'worker.js').read_bytes()
    (RUNTIME/'worker.js').write_bytes(worker)
    (RUNTIME/'pilot-worker.js').write_bytes((LAB/'pilot/bootstrap.js').read_bytes()+worker)
    code = (PUBLIC/'s02/code.py').read_bytes()
    if hashlib.sha256(code).hexdigest() != dispatch_local.SOURCE:
        raise ValueError('tool dispatch exercise needs review')
    (RUNTIME/'s02.py').write_bytes(programs.program(code))
    with ZipFile(RUNTIME/'s02.zip','w') as z:
        for name, data in [('content/s02/code.py',code),
                           ('scripts/dispatch_local.py',(ROOT/'scripts/dispatch_local.py').read_bytes()),
                           ('LICENSE.txt',(ROOT.parent/'LICENSE').read_bytes()),
                           ('TUTORIAL-LICENSE.txt',(ROOT/'LICENSE').read_bytes())]:
            z.writestr(ZipInfo(name),data,compress_type=ZIP_DEFLATED)
    for key in ('s01','s03'):
        (RUNTIME/f'{key}.py').write_bytes(unit_compute.program(ROOT,key)[0])
    for key in ('s07','s14'):
        (RUNTIME/f'{key}.py').write_text(programs.source(key,(PUBLIC/key/'code.py').read_text()))
    (RUNTIME/'s24.py').write_text(programs.replay_source(ROOT))
    cases = json.loads((LAB/'cases.json').read_bytes())
    if set(cases) != {'s01','s03','s07','s14','s24'}:
        raise ValueError('unexpected exercise')
    for name in ['lesson','engine']:
        if name=='lesson':
            assets = pyodide+['worker.js','s02.py']
            spec = dict(source=dispatch_local.SOURCE,expression=(LAB/'expression.txt').read_text().strip(),
                        cases={c:dispatch_local.inputs(c) for c in dispatch_local.CASES})
        else:
            assets = pyodide+['pilot-worker.js']+[key+'.py' for key in cases]
            spec = dict(cases=cases)
        spec['table'] = dict.fromkeys(assets)
        files = [RUNTIME/n for n in assets]
        if name=='lesson':
            files.append(RUNTIME/'s02.zip')
        script = browser_loader(files)+'const spec='+json.dumps(spec)+';\n'+(LAB/(name+'.js')).read_text()
        (RUNTIME/(name+'.js')).write_text(script)
    pins = sorted(PUBLIC.glob('s??/code.py'))+[RUNTIME/'lesson.js',RUNTIME/'engine.js']
    (DATA/'loader.js').write_text(browser_loader(pins)+(LAB/'reader.js').read_text())
    shutil.copyfile(ROOT/'licenses/runtime.txt',PUBLIC/'runtime-notices.txt')


if __name__ == '__main__':
    for directory in (PUBLIC,DATA):
        if directory.exists():
            shutil.rmtree(directory)
        directory.mkdir(parents=True)
    RUNTIME.mkdir()
    build_book()
    build_runtime()
