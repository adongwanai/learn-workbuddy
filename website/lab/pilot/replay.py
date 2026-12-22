"""Fixed teaching inputs. The build prepends the signed s14 and s24 functions."""


def _load_chapter_module(name):
    if name != "_s24_s14_context_compact":
        raise ValueError("unknown evidence source")
    return SimpleNamespace(RetrievalEvidence=RetrievalEvidence,
                           DurableContextState=DurableContextState,
                           EMPTY_DURABLE_STATE=EMPTY_DURABLE_STATE)


def transcript():
    # Synthetic IDs, independent provenance on the two sides of the comparison.
    when = "2026-01-10T12:00:00+00:00"
    hits = [
        dict(memory_id="U", score=0.9, rank=1,
             provenance=dict(source_id="other", source_type="user_default", title="U", captured_at=when)),
        dict(memory_id="W", score=0.8, rank=2,
             provenance=dict(source_id="project", source_type="workspace_memory", title="W", captured_at=when)),
    ]
    proof = dict(memory_id="W", score=0.8, source_rank=2, source_id="project",
                 source_type="workspace_memory", source_title="W", captured_at=when, conflict_key="demo.rule")
    return [
        dict(type="message"),
        dict(type="recall_result", query_id="old", hits=hits),
        dict(type="memory_context_selected", query_id="old", evidence_schema_version=1,
             retrieval_evidence=[proof], selected_memory_ids=["W"], rejected_memory_ids=["U"]),
        dict(type="function_call_result"),
        dict(type="message"),
    ]


def change(records, field):
    selection, hits = records[2], records[1]["hits"]
    proof = selection["retrieval_evidence"][0]
    if field == "rank":
        proof["source_rank"] += 1
    elif field == "source":
        proof["source_id"] = "other"
    elif field == "selected":
        selection["selected_memory_ids"] = ["U"]
    elif field == "duplicate":
        selection["selected_memory_ids"] *= 2
    elif field == "reject":
        selection["rejected_memory_ids"].append("W")
    elif field == "query":
        selection["query_id"] = "new"
    elif field == "version":
        selection["evidence_schema_version"] = 2
    elif field == "format":
        selection["retrieval_evidence"] = {}
    elif field == "hit list":
        records[1]["hits"] = {}
    elif field == "hit object":
        hits.append(0)
    elif field == "duplicate hit":
        hits.append(hits[0])
    elif field == "no query":
        selection["query_id"] = ""
    elif field == "candidate":
        hits[:] = [x for x in hits if x["memory_id"] != "W"]
    else:
        raise ValueError("unknown change")


def replay():
    read = replay_durable_retrieval_state
    source = transcript()
    legacy = transcript()
    del legacy[2]["evidence_schema_version"]
    new = [dict(type="message"), dict(type="recall_result", query_id="new", hits=[])]
    first = read(source)
    second = read(source)
    rejects = []
    for field in ("rank", "source", "selected", "duplicate", "reject", "query", "version",
                  "format", "hit list", "hit object", "duplicate hit", "no query", "candidate"):
        records = transcript()
        change(records, field)
        try:
            read(records)
        except ValueError:
            rejects.append(field)
    changed = transcript()
    changed[2]["retrieval_evidence"][0]["conflict_key"] = "demo.other"
    return dict(noSelection=len(read(source[:2]).retrieval_evidence),
                legacy=len(read(legacy).retrieval_evidence),
                last=[item.memory_id for item in read(source + new).retrieval_evidence],
                same=first == second, original=[item.memory_id for item in first.retrieval_evidence],
                rejects=rejects, key=read(changed).retrieval_evidence[0].conflict_key)


def approvals():
    calls = []
    def count(data):
        calls.append(data.copy())
        return "counted"

    def interrupt(*_):
        raise KeyboardInterrupt

    def yes(*_):
        return True

    payload = {"path": "example.txt", "content": "x"}
    totals, results = [], []
    TOOL_REGISTRY["write_file"] = ToolDefinition("write_file", "Counter", {}, PermissionDecision.ASK, count)
    for decision in (interrupt, yes, yes, None):
        results.append(execute_tool("write_file", payload, decision) == "counted")
        totals.append(len(calls))
    return dict(totals=totals, entered=results, identical=all(item == payload for item in calls))


TOOL_REGISTRY = {}


def combined(packet):
    if packet == {"case": "C"}:
        return replay()
    if packet == {"case": "E"}:
        return approvals()
    raise ValueError("unknown case")
