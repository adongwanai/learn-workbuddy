# Preserve Python's argument binding. A missing prompt never enters the function.
original_image = mock_image_gen
def mock_image_gen(prompt, size="1024x1024", style="natural", seed=None):
    entries.append(prompt)
    return original_image(prompt, size, style, seed)


def print(*args, **kwargs):
    pass


class Observer(MockLLM):
    def chat(self, messages):
        self.history = messages
        return super().chat(messages)


def combined(packet):
    global entries
    case = packet['case']
    if packet != {'case':case} or case not in tuple('ABCDEF'):
        raise ValueError('case')
    entries = []
    registry = build_registry()
    calls = []
    if case in 'ACDF':
        query = {'tool_names':['image_gen']}
        if case == 'C':
            query = {'queries':['calendar']}
        if case == 'D':
            query = {'tool_names':'image_gen'}
        calls.append(dict(name='ToolSearch', input=query))
    params = {'prompt':'README comparison'}
    if case == 'E':
        calls.append(dict(name='image_gen', input=params))
    elif case != 'D':
        calls.append(dict(name='DeferExecuteTool', input=dict(toolName='image_gen', params={} if case=='F' else params)))
    model = Observer([MockResponse(tool_calls=[call]) for call in calls] + [MockResponse(stop_reason='end_turn')])
    result = agent_loop(registry, model, '给对读笔记配一张图')
    message = model.history[-1]
    return dict(turns=result['turns'], search=result['toolsearch_calls'], via=result['deferexec_calls'],
                loaded=list(registry.get_loaded_names()), entries=len(entries), role=message['role'],
                output=message['content'][0]['content'])
