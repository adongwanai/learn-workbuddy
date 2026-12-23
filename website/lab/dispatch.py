# Only a.ToolRegistry.dispatch and protocol conversion run here.
# The pool limit is a separate integer exercise. No executor is created.
def combined(data):
    registry = a.ToolRegistry()
    files = {'README.md': '仓库介绍', 's01_agent_loop/README.md': '第一章'}
    entered = [0, 0]
    def read(path):
        entered[int(path != 'README.md')] += 1
        if path not in files:
            raise FileNotFoundError(path)
        return files[path]

    string = {'type': 'string'}
    schema = a.object_schema({'path':string, 'limit':{'type':'integer','minimum':1}}, ['path'])
    registry.register(a.ToolSpec('read_file', 'Synthetic read', schema, read, True))
    write = a.object_schema({'path':string, 'content':string}, ['path','content'])
    registry.register(a.ToolSpec('write_file', 'No writes', write, lambda **kw: None))
    calls = [a.ToolCall(*row) for row in data['calls']]
    safe = all((spec := registry.get(c.name)) and spec.concurrent_safe for c in calls)
    pool = grade((data['expression'], [[len(calls), int(safe)]]))
    results = [registry.dispatch(c) for c in calls]
    return dict(pool=pool, entered=entered, order=[r.to_protocol_block()['tool_use_id'] for r in results],
                errors=[r.error_code.value if r.error_code else None for r in results],
                flagged=[r.to_protocol_block().get('is_error') for r in results],
                contents=[r.to_protocol_block()['content'] for r in results])
