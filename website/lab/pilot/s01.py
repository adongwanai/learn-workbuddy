# A fresh worker gets one fixed case. No shell, provider or filesystem.
MODEL = SYSTEM = 'offline'
def print(*args, **kwargs):
    pass


def run_bash(command):
    seen.append(command)
    return {'cat README.md':'# 星桥', 'cat s01_agent_loop/README.md':'# 第一章'}[command]


def combined(packet):
    global client, seen
    case = packet['case']
    if packet != {'case':case} or case not in tuple('ABCDE'):
        raise ValueError('case')
    seen = []
    blocks = [Block(type='text', text='我先查一下。')]
    if case in 'ACE':
        blocks.append(Block(type='tool_use', id='A', name='bash', input={'command':'cat README.md'}))
    if case == 'E':
        blocks.append(Block(type='tool_use', id='B', name='bash', input={'command':'cat s01_agent_loop/README.md'}))
    answer = '项目叫星桥，另一份介绍第一章。' if case == 'E' else '项目叫星桥。'
    replies = iter([Block(content=blocks, stop_reason='max_tokens' if case == 'D' else 'end_turn'),
                    Block(content=[Block(type='text', text=answer)], stop_reason='end_turn')])
    client = Block(messages=Block(create=lambda **kw: next(replies)))
    history = [dict(role='user', content='读根目录的 README.md，告诉我项目名。')]
    result = agent_loop(history, max_turns=1 if case == 'C' else 2)
    groups = [''.join(b['tool_use_id'] for b in msg['content']) for msg in history[1:] if msg['role']=='user']
    if len(seen) != result.tool_calls:
        raise ValueError('count')
    return dict(stop=result.stop_reason.value, turns=result.turns, calls=len(seen),
                history=len(history), groups=groups, text=result.final_text)
