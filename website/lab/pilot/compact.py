def plain(n, count=5):
    return [dict(role="user" if i % 2 == 0 else "assistant",
                 content=str(i) if i else "x" * (4 * (n - 4*count))) for i in range(count)]


def pair(key, size):
    return [{"role":"assistant","content":[{"type":"tool_use","name":"read_file","id":key,"input":{"path":"a"}}]},
            {"role":"user","content":[{"type":"tool_result","tool_use_id":key,"content":"a"*size,"_read_path":"a"}]}]


def evaluate(messages, kind):
    before = copy.deepcopy(messages)
    state = DurableContextState()
    calls = 0

    def summarize(_):
        nonlocal calls
        calls += 1
        if kind == "error":
            raise RuntimeError("offline")
        if kind == "tie":
            return "x" * (4 * (80000 - 24 - 5) - 10)
        return {"blank":" ", "short":"短", "empty":""}[kind]

    try:
        result = compact_context(messages, state, summarizer=summarize, verbose=False)
        size = len(result.messages)
        if result.durable_state is not state or result.messages is messages:
            raise ValueError("identity")
    except MessageViewLimitExceeded as exc:
        result, size = exc, None
    if messages != before or state != DurableContextState():
        raise ValueError("input mutated")
    return dict(before=result.tokens_before, after=result.tokens_after, calls=calls,
                layers=list(result.applied_layers), returned=size, untouched=True)


def combined(packet):
    case = packet["case"]
    if case == "empty":
        return [evaluate([dict(role="user",content="a"*(4*(n-24)))] +
            [dict(role="assistant" if i%2==0 else "user",content="text") for i in range(4)], "empty")
            for n in [79999,80000,119999,120000]]
    if case == "O":
        return evaluate(plain(81000,1)+pair("a",24000)+pair("b",100)+plain(80,7),"short")
    n, mode = {"A":(79999,"short"),"B":(80000,"short"),"C":(80000,"blank"),
               "D":(119999,"error"),"E":(120000,"error"),"F":(120000,"short"),"J":(80000,"tie")}[case]
    return evaluate(plain(n), mode)
