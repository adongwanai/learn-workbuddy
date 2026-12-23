# Fixed dependencies for the two unmodified SessionManager methods.
class CountingStore(InMemorySessionStore):
    def __init__(self):
        super().__init__()
        self.loads = self.saves = 0

    def load(self, key):
        self.loads += 1
        return super().load(key)

    def save(self, record):
        self.saves += 1
        super().save(record)


class SessionProcess:
    """No real resources. Even the port is a fixed label."""
    attempts = 0
    mode = ""

    def __init__(self, record, save):
        self.record, self.save = record, save
        self.port = None

    def start(self):
        SessionProcess.attempts += 1
        if self.mode == "D2":
            self.record.status, self.record.last_error = STATE_ERROR, "unavailable"
            self.save(self.record)
            raise OSError("unavailable")
        if self.mode != "D1":
            self.port = 31001
        self.record.status = STATE_IDLE
        self.save(self.record)


def combined(packet):
    case = packet["case"]
    if case == "copy":
        db = InMemorySessionStore()
        db.create(SessionRecord(id="s", cwd="/demo", title="sample"))
        read = db.load("s")
        read.title = "modified"
        return dict(changed=read.title, stored=db.load("s").title)
    if case not in ("A","B","C","D1","D2"):
        raise ValueError("unknown case")
    sid = "sess_0001"
    db = CountingStore()
    db.create(SessionRecord(id=sid, cwd="/demo", mode="plan", backend="pty", status=STATE_CLOSED,
               messages=[dict(role="user",content="hello"),dict(role="assistant",content="offline answer")]))
    manager = SessionManager()
    manager._runtimes = {}
    manager._validate_options = lambda *_: None
    manager.store = CountingStore() if case == "C" else db
    SessionProcess.mode = case
    if case == "B":
        manager.resume_session(sid)
    active = manager.store
    active.loads = active.saves = SessionProcess.attempts = 0
    error = None
    try:
        manager.resume_session(sid)
    except (SessionAlreadyRunningError, SessionNotFoundError, OSError) as exc:
        error = type(exc).__name__
    record = next(iter(active.list()), None)
    runtime = manager._runtimes.get(sid)
    return dict(error=error, loads=active.loads, saves=active.saves, attempts=SessionProcess.attempts,
                sid=sid, generation=record.runtime_generation if record else None, status=record.status if record else None,
                count=len(record.messages) if record else 0, active=runtime is not None, port=runtime.port if runtime else None)
