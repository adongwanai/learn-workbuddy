"""Offline s02 exercise. Only the pinned teaching definitions are loaded."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from base64 import b64decode
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Event, Lock
from types import ModuleType

SOURCE = b64decode('1PR25upTYi5TTlU1jkBMw9plxepmLp8LUFb4ECjmglE=').hex()
CASES = ('reverse', 'normal', 'missing-read', 'missing-write', 'unknown', 'handler')
ROOT = Path(__file__).resolve().parents[1]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def definitions():
    raw = (ROOT/'content/s02/code.py').read_bytes()
    require(sha256(raw).hexdigest() == SOURCE, '教材版本不符，未运行。')
    lines = raw.decode('utf-8').splitlines(keepends=True)
    parts = [(23,23),(25,25),(29,32),(34,34),(99,313)]
    code = ''.join(''.join(lines[a-1:b]) for a,b in parts)
    module = ModuleType('_lesson_s02')
    sys.modules[module.__name__] = module
    exec(compile(code, 'pinned-s02', 'exec', dont_inherit=True), module.__dict__)
    return module


def observe(m, root, case):
    sizes, handlers, completed = [], [], []
    ready = Event()
    lock = Lock()
    class ObservedPool(ThreadPoolExecutor):
        def __init__(self, max_workers):
            sizes.append(max_workers)
            super().__init__(max_workers=max_workers)

    m.ThreadPoolExecutor = ObservedPool
    files = {'README.md':root/'README.md', 's01_agent_loop/README.md':root/'s01_agent_loop/README.md'}
    def read(path):
        who = 'A' if path=='README.md' else 'B'
        with lock:
            handlers.append(who)
        if (case,who) in [('reverse','A'), ('normal','B')]:
            require(ready.wait(2), '两次读取未按预期交叠。')
        if path not in files:
            raise FileNotFoundError(path)
        contents = files[path].read_text(encoding='utf-8')
        return contents

    def write(path, content):
        with lock:
            handlers.append('write')
        raise AssertionError('本实验不允许进入写入函数。')

    class ObservedRegistry(m.ToolRegistry):
        def dispatch(self, call):
            result = super().dispatch(call)
            with lock:
                completed.append(call.tool_use_id)
            if (case,call.tool_use_id) in [('reverse','B'), ('normal','A')]:
                ready.set()
            return result

    registry = ObservedRegistry()
    string = {'type':'string'}
    read_schema=m.object_schema({'path':string,'limit':{'type':'integer','minimum':1}},['path'])
    write_schema=m.object_schema({'path':string,'content':string},['path','content'])
    registry.register(m.ToolSpec('read_file','Synthetic read',read_schema,read,True))
    registry.register(m.ToolSpec('write_file','Count unexpected writes',write_schema,write))
    calls=[m.ToolCall(*row) for row in inputs(case)]
    results=registry.dispatch_many(calls)
    blocks=[r.to_protocol_block() for r in results]
    return dict(case=case, workers=sizes, entered=[handlers.count('A'),handlers.count('B')],
                writes=handlers.count('write'), finished=completed,
                order=[r['tool_use_id'] for r in blocks],
                errors=[r.error_code.value if r.error_code else None for r in results],
                flagged=[r.get('is_error') for r in blocks],contents=[r['content'] for r in blocks])


def inputs(case):
    require(case in CASES, '案例不在清单中。')
    tool, args = {
        'missing-read': ('read_file',{}), 'missing-write': ('write_file',{'content':'hello'}),
        'handler': ('read_file',{'path':'missing.md'}), 'unknown': ('read_notes',{}),
    }.get(case, ('read_file',{'path':'s01_agent_loop/README.md'}))
    return [['A','read_file',{'path':'README.md'}],['B',tool,args]]


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',',':')).encode('utf-8')


def envelope(data):
    return canonical(dict(data=data, sha256=sha256(canonical(data)).hexdigest()))


def exchange():
    # Fixed names in the working directory. Never evaluate data from the packet.
    with Path('input.json').open('rb') as f:
        raw=f.read(4097)
    require(len(raw)<=4096,'输入过大。')
    for case in CASES:
        expected=dict(version=1,source=SOURCE,origin='lesson',case=case,calls=inputs(case))
        if raw==envelope(expected):
            result=run((case,))[0]
            output=dict(version=1,source=SOURCE,origin='local',observation=result)
            with Path('result.json').open('xb') as f:
                f.write(envelope(output))
            print('已生成 result.json。请回到模拟器导回并核对。')
            return
    raise ValueError('输入版本、内容或摘要不符，未运行。')


def run(cases=CASES):
    m=definitions()
    with TemporaryDirectory(prefix='s02-') as folder:
        root=Path(folder)
        (root/'s01_agent_loop').mkdir()
        (root/'README.md').write_text('仓库介绍',encoding='utf-8')
        (root/'s01_agent_loop/README.md').write_text('第一章',encoding='utf-8')
        return [observe(m,root,case) for case in cases]


if __name__=='__main__':
    if sys.argv[1:]==['--exchange']:
        exchange()
        sys.exit(0)
    require(len(sys.argv)==1, '只支持固定的六组输入。')
    print(json.dumps(dict(version=1,source=SOURCE,origin='local',observations=run()),
                     ensure_ascii=False,indent=2))
