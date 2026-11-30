"""Exercise Atlas Cloud CLI routing without SDK clients or network calls."""

from __future__ import annotations

import io
import json
import socket
import sys

import dotenv
import pytest

from examples.mini_workbuddy_demo import code as demo
from mini_workbuddy import providers as P


@pytest.fixture(autouse=True)
def isolated_provider_env(monkeypatch, tmp_path):
    for key in (
        "PROVIDER", "ANTHROPIC_API_KEY", "MODEL_ID", "DEEPSEEK_API_KEY",
        "OPENAI_API_KEY", "OPENAI_CHAT_API_KEY", "ATLAS_CLOUD_API_KEY",
        "ATLAS_CLOUD_BASE_URL", "ATLAS_CLOUD_MODEL",
    ):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("MINI_WORKBUDDY_HOME", str(tmp_path / "mini"))
    monkeypatch.setattr(dotenv, "load_dotenv", lambda *args, **kwargs: False)
    monkeypatch.setattr(demo, "load_dotenv", dotenv.load_dotenv)

    def no_network(*args, **kwargs):
        pytest.fail("CLI regression tests must not open network connections")

    monkeypatch.setattr(socket.socket, "connect", no_network)


@pytest.mark.parametrize("args", [
    ["--mode", "real", "--provider", "atlas-cloud"],
    ["--mode", "real"],
    ["--mode", "auto"],
    [],  # The documented default is auto.
])
def test_demo_uses_atlas_transport(monkeypatch, capsys, args):
    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    monkeypatch.setattr(sys, "argv", ["code.py", *args])
    requests = []

    def fake_urlopen(request, timeout):
        requests.append(request)
        if len(requests) == 1:
            message = {
                "role": "assistant", "content": None,
                "tool_calls": [{"id": "call_1", "type": "function", "function": {
                    "name": "tool_search", "arguments": '{"query": "read_file"}',
                }}],
            }
        else:
            message = {"role": "assistant", "content": "Atlas CLI stub completed"}
        return io.BytesIO(json.dumps({"choices": [{"message": message}]}).encode())

    monkeypatch.setattr(P.urllib.request, "urlopen", fake_urlopen)
    demo.main()

    output = capsys.readouterr().out
    assert "Mode: real (atlas-cloud)" in output
    assert "Atlas CLI stub completed" in output
    assert "Audit verified: True" in output
    assert len(requests) == 2
    for request in requests:
        assert request.full_url == "https://api.atlascloud.ai/v1/chat/completions"
        assert request.get_header("User-agent") == "learn-workbuddy/atlas-cloud"
        assert request.get_header("Authorization") == "Bearer atlas-test"
        assert json.loads(request.data)["model"] == "deepseek-ai/deepseek-v4-flash"
    messages = json.loads(requests[1].data)["messages"]
    assert any(m.get("role") == "tool" and m["tool_call_id"] == "call_1" for m in messages)


@pytest.mark.parametrize("provider,key,cls", [
    ("anthropic", "ANTHROPIC_API_KEY", P.AnthropicProvider),
    ("deepseek", "DEEPSEEK_API_KEY", P.DeepSeekProvider),
    ("openai", "OPENAI_API_KEY", P.OpenAIResponsesProvider),
    ("openai-chat", "OPENAI_CHAT_API_KEY", P.OpenAIChatProvider),
])
def test_atlas_preserves_existing_auto_precedence(monkeypatch, provider, key, cls):
    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    monkeypatch.setenv(key, "existing-provider-test")
    monkeypatch.setenv("MODEL_ID", "test-model")
    monkeypatch.setattr(cls, "__init__", lambda self: None)
    assert demo.api_env_ready()
    assert P.select_provider().name == provider


def test_demo_respects_explicit_and_environment_choices(monkeypatch):
    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    monkeypatch.setenv("PROVIDER", "offline")
    assert not demo.api_env_ready()
    assert P.select_provider().name == "offline"
    assert demo.api_env_ready("atlas-cloud")
    assert P.select_provider("atlas-cloud").name == "atlas-cloud"
    monkeypatch.setenv("PROVIDER", "atlas-cloud")
    assert demo.api_env_ready()
    assert P.select_provider().name == "atlas-cloud"
    assert not demo.api_env_ready("offline")
    assert P.select_provider("offline").name == "offline"


def test_demo_auto_without_keys_still_falls_back(monkeypatch, capsys):
    calls = []
    monkeypatch.setattr(demo, "run_offline_demo", lambda: calls.append("offline"))
    monkeypatch.setattr(sys, "argv", ["code.py", "--mode", "auto"])
    demo.main()
    assert calls == ["offline"]
    assert "no provider key found" in capsys.readouterr().out


def test_modern_smoke_targets_accept_atlas(monkeypatch, tmp_path):
    from examples.full_tour import code as tour
    from mini_workbuddy.chapter_demo import _eval_parser

    monkeypatch.setattr(sys, "argv", ["code.py", "--eval", "--provider", "atlas-cloud"])
    assert _eval_parser().provider == "atlas-cloud"

    calls = []
    monkeypatch.setattr(tour, "run_tour", lambda home, provider: (
        calls.append((home, provider)) or {"ok": True, "manifest_path": "stub.json"}
    ))
    monkeypatch.setattr(sys, "argv", ["code.py", "--provider", "atlas-cloud", "--home", str(tmp_path)])
    with pytest.raises(SystemExit) as exc:
        tour.main()
    assert exc.value.code == 0
    assert calls == [(tmp_path, "atlas-cloud")]


def test_real_smoke_checks_atlas_key_and_dispatches(monkeypatch, capsys):
    from scripts import run_real_smoke as smoke

    monkeypatch.setattr(sys, "argv", [
        "run_real_smoke.py", "--provider", "atlas-cloud", "--targets", "mini", "full", "s01", "s24",
    ])
    calls = []
    monkeypatch.setattr(smoke, "_run", lambda cmd, **kwargs: calls.append(cmd) or 0)
    with pytest.raises(SystemExit, match="requires ATLAS_CLOUD_API_KEY"):
        smoke.main()
    assert not calls

    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    smoke.main()
    assert len(calls) == 4
    assert all(cmd[cmd.index("--provider") + 1] == "atlas-cloud" for cmd in calls)
    assert "All real-API smokes passed." in capsys.readouterr().out
