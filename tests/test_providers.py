"""Tests for the dual-provider adapter (mini_workbuddy/providers.py).

Coverage:
- select_provider resolves explicit > env > auto correctly, and fails
  loudly (SystemExit, not a raw KeyError) when a named provider's keys
  are missing.
- The offline mock provider drives a full tool-using loop through the
  real harness (permissions, audit, transcript) with no network.
- Normalized ToolSpec translates into each provider's native schema shape.

The real Anthropic/OpenAI providers are import-guarded and network-bound,
so they are exercised only by the opt-in real smoke script, never in CI.
"""

from __future__ import annotations

import os
import json
from types import SimpleNamespace
from pathlib import Path

import pytest

from mini_workbuddy import providers as P
from mini_workbuddy.audit import AuditLog
from mini_workbuddy.config import HarnessConfig
from mini_workbuddy.events import EventBus
from mini_workbuddy.storage import Storage
from mini_workbuddy.tools import ToolRegistry


# -- selection logic ---------------------------------------------------------

@pytest.fixture(autouse=True)
def clean_provider_env(monkeypatch):
    for key in [
        "PROVIDER",
        "ANTHROPIC_API_KEY",
        "MODEL_ID",
        "DEEPSEEK_API_KEY",
        "DEEPSEEK_MODEL",
        "DEEPSEEK_BASE_URL",
        "OPENAI_API_KEY",
        "OPENAI_MODEL",
        "OPENAI_CHAT_API_KEY",
        "OPENAI_CHAT_BASE_URL",
        "OPENAI_CHAT_MODEL",
        "ATLAS_CLOUD_API_KEY",
        "ATLAS_CLOUD_BASE_URL",
        "ATLAS_CLOUD_MODEL",
        "AIAPI_NETWORK_API_KEY",
        "AIAPI_NETWORK_BASE_URL",
        "AIAPI_NETWORK_MODEL",
    ]:
        monkeypatch.delenv(key, raising=False)
    yield


def test_auto_falls_back_to_offline_without_keys():
    provider = P.select_provider()
    assert provider.name == "offline"


def test_explicit_offline_always_works():
    assert P.select_provider("offline").name == "offline"


def test_auto_prefers_anthropic_when_keys_present(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "x")
    monkeypatch.setenv("MODEL_ID", "claude-test")
    # Don't actually construct the SDK client; just check the routing decision.
    assert P.provider_env_ready("anthropic") is True
    monkeypatch.setattr(P.AnthropicProvider, "__init__", lambda self: setattr(self, "model", "claude-test"))
    assert P.select_provider().name == "anthropic"


def test_auto_uses_openai_when_only_openai_key(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "x")
    monkeypatch.setattr(P.OpenAIResponsesProvider, "__init__", lambda self: setattr(self, "model", "gpt-test"))
    assert P.select_provider().name == "openai"


def test_explicit_openai_chat_uses_gateway_env(monkeypatch):
    monkeypatch.setenv("OPENAI_CHAT_API_KEY", "gw-test")
    monkeypatch.setenv("OPENAI_CHAT_BASE_URL", "http://127.0.0.1:8080/v1")
    monkeypatch.setenv("OPENAI_CHAT_MODEL", "gateway-model")
    provider = P.OpenAIChatProvider()
    assert provider.name == "openai-chat"
    assert provider.base_url == "http://127.0.0.1:8080/v1"
    assert provider.model == "gateway-model"


def test_atlas_cloud_provider_uses_named_defaults(monkeypatch):
    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    provider = P.AtlasCloudProvider()
    assert provider.name == "atlas-cloud"
    assert provider.base_url == "https://api.atlascloud.ai/v1"
    assert provider.model == "deepseek-ai/deepseek-v4-flash"
    assert provider.api_key == "atlas-test"


def test_atlas_cloud_transport_sets_user_agent(monkeypatch):
    captured = {}

    class FakeResponse:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def read(self):
            return b'{"choices": [{"message": {"content": "OK"}}]}'

    def fake_urlopen(request, timeout):
        captured.update({"request": request, "timeout": timeout})
        return FakeResponse()

    monkeypatch.setattr(P.urllib.request, "urlopen", fake_urlopen)
    provider = P.AtlasCloudProvider(api_key="atlas-test")
    provider._post_json("/chat/completions", {"model": provider.model})

    assert captured["request"].get_header("User-agent") == "learn-workbuddy/atlas-cloud"
    assert captured["timeout"] == 60


def test_select_provider_accepts_atlas_cloud(monkeypatch):
    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    provider = P.select_provider("atlas-cloud")
    assert provider.name == "atlas-cloud"


def test_auto_prefers_deepseek_before_openai_when_deepseek_key_present(monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "ds-test")
    monkeypatch.setenv("OPENAI_API_KEY", "openai-test")
    monkeypatch.setattr(P.DeepSeekProvider, "__init__", lambda self: setattr(self, "model", "deepseek-v4-pro"))
    assert P.select_provider().name == "deepseek"


def test_deepseek_provider_maps_to_anthropic_compatible_endpoint(monkeypatch):
    captured = {}

    def fake_init(self, model=None, base_url=None, api_key=None):
        captured.update({"model": model, "base_url": base_url, "api_key": api_key})
        self.model = model

    monkeypatch.setenv("DEEPSEEK_API_KEY", "ds-test")
    monkeypatch.setattr(P.AnthropicProvider, "__init__", fake_init)
    provider = P.DeepSeekProvider()
    assert provider.name == "deepseek"
    assert captured == {
        "model": "deepseek-v4-pro",
        "base_url": "https://api.deepseek.com/anthropic",
        "api_key": "ds-test",
    }


def test_named_provider_without_keys_exits_cleanly(monkeypatch):
    with pytest.raises(SystemExit) as exc:
        P.select_provider("anthropic")
    assert "ANTHROPIC_API_KEY" in str(exc.value)
    with pytest.raises(SystemExit) as exc2:
        P.select_provider("openai")
    assert "OPENAI_API_KEY" in str(exc2.value)
    with pytest.raises(SystemExit) as exc3:
        P.select_provider("deepseek")
    assert "DEEPSEEK_API_KEY" in str(exc3.value)
    with pytest.raises(SystemExit) as exc4:
        P.select_provider("openai-chat")
    assert "OPENAI_CHAT_API_KEY" in str(exc4.value) or "OPENAI_API_KEY" in str(exc4.value)
    with pytest.raises(SystemExit) as exc5:
        P.select_provider("atlas-cloud")
    assert "ATLAS_CLOUD_API_KEY" in str(exc5.value)


def test_unknown_provider_exits():
    with pytest.raises(SystemExit):
        P.select_provider("llama-at-home")


# -- normalized tool translation --------------------------------------------

def test_anthropic_tool_schema_shape(monkeypatch):
    monkeypatch.setattr(P.AnthropicProvider, "__init__", lambda self: None)
    prov = P.AnthropicProvider.__new__(P.AnthropicProvider)
    tools = prov._tools(P.normalized_tools())
    assert tools[0].keys() == {"name", "description", "input_schema"}
    assert tools[1]["name"] == "bash"


def test_openai_tool_schema_shape(monkeypatch):
    prov = P.OpenAIResponsesProvider.__new__(P.OpenAIResponsesProvider)
    tools = prov._tools(P.normalized_tools())
    assert tools[0]["type"] == "function"
    assert tools[0].keys() == {"type", "name", "description", "parameters"}


def test_openai_chat_tool_schema_shape():
    prov = P.OpenAIChatProvider.__new__(P.OpenAIChatProvider)
    tools = prov._tools(P.normalized_tools())
    assert tools[0]["type"] == "function"
    assert tools[0]["function"].keys() == {"name", "description", "parameters"}


def test_result_formatting_differs_by_provider(monkeypatch):
    call = P.ToolCall(id="c1", name="bash", arguments={"command": "pwd"})
    anth = P.AnthropicProvider.__new__(P.AnthropicProvider)
    a_out = anth.format_tool_results([(call, "/tmp")])
    assert a_out["content"][0]["type"] == "tool_result"
    assert a_out["content"][0]["tool_use_id"] == "c1"

    oai = P.OpenAIResponsesProvider.__new__(P.OpenAIResponsesProvider)
    o_out = oai.format_tool_results([(call, "/tmp")])
    assert o_out[0]["type"] == "function_call_output"
    assert o_out[0]["call_id"] == "c1"

    chat = P.OpenAIChatProvider.__new__(P.OpenAIChatProvider)
    c_out = chat.format_tool_results([(call, "/tmp")])
    assert c_out[0]["role"] == "tool"
    assert c_out[0]["tool_call_id"] == "c1"


def test_anthropic_provider_parses_text_and_tool_use_blocks():
    captured = {}

    class FakeMessages:
        def create(self, **kwargs):
            captured.update(kwargs)
            return SimpleNamespace(content=[
                SimpleNamespace(type="text", text="I will inspect."),
                SimpleNamespace(
                    type="tool_use",
                    id="toolu_1",
                    name="bash",
                    input={"command": "pwd"},
                ),
            ])

    prov = P.AnthropicProvider.__new__(P.AnthropicProvider)
    prov.model = "claude-test"
    prov._client = SimpleNamespace(messages=FakeMessages())

    turn = prov.create(
        P.ProviderRequest(
            system="sys",
            messages=[],
            tools=P.normalized_tools(),
            required_tool="bash",
        )
    )
    assert turn.text == "I will inspect."
    assert turn.tool_calls == [
        P.ToolCall(id="toolu_1", name="bash", arguments={"command": "pwd"})
    ]
    assert turn.raw_assistant["role"] == "assistant"
    assert captured["tool_choice"] == {"type": "tool", "name": "bash"}


def test_openai_provider_parses_message_reasoning_and_function_call_items():
    captured = {}

    class FakeResponses:
        def create(self, **kwargs):
            captured.update(kwargs)
            return SimpleNamespace(output=[
                SimpleNamespace(type="reasoning", summary=[]),
                SimpleNamespace(
                    type="message",
                    content=[
                        SimpleNamespace(type="output_text", text="Checking."),
                    ],
                ),
                SimpleNamespace(
                    type="function_call",
                    call_id="call_1",
                    name="read_file",
                    arguments=json.dumps({"path": "README.md"}),
                ),
            ])

    prov = P.OpenAIResponsesProvider.__new__(P.OpenAIResponsesProvider)
    prov.model = "gpt-test"
    prov._client = SimpleNamespace(responses=FakeResponses())

    turn = prov.create(
        P.ProviderRequest(
            system="sys",
            messages=[],
            tools=P.normalized_tools(),
            required_tool="read_file",
        )
    )
    assert turn.text == "Checking."
    assert turn.tool_calls == [
        P.ToolCall(id="call_1", name="read_file", arguments={"path": "README.md"})
    ]
    assert len(turn.raw_assistant) == 3
    assert captured["tool_choice"] == {"type": "function", "name": "read_file"}


def test_openai_provider_handles_empty_output_without_crashing():
    class FakeResponses:
        def create(self, **kwargs):
            return SimpleNamespace(output=[])

    prov = P.OpenAIResponsesProvider.__new__(P.OpenAIResponsesProvider)
    prov.model = "gpt-test"
    prov._client = SimpleNamespace(responses=FakeResponses())

    turn = prov.create(P.ProviderRequest(system="sys", messages=[], tools=P.normalized_tools()))
    assert turn.text == ""
    assert turn.tool_calls == []


def test_openai_chat_provider_parses_tool_calls(monkeypatch):
    prov = P.OpenAIChatProvider.__new__(P.OpenAIChatProvider)
    prov.model = "gateway-model"
    prov.base_url = "http://example.test/v1"
    prov.api_key = "secret"
    captured = {}

    def fake_post(path, payload):
        captured.update({"path": path, "payload": payload})
        return {
            "choices": [{
                "message": {
                    "role": "assistant",
                    "content": "I will inspect.",
                    "tool_calls": [{
                        "id": "call_1",
                        "type": "function",
                        "function": {
                            "name": "bash",
                            "arguments": json.dumps({"command": "pwd"}),
                        },
                    }],
                }
            }]
        }

    monkeypatch.setattr(prov, "_post_json", fake_post)

    turn = prov.create(
        P.ProviderRequest(
            system="sys",
            messages=[],
            tools=P.normalized_tools(),
            required_tool="bash",
        )
    )
    assert turn.text == "I will inspect."
    assert turn.tool_calls == [
        P.ToolCall(id="call_1", name="bash", arguments={"command": "pwd"})
    ]
    assert captured["payload"]["tool_choice"] == {
        "type": "function",
        "function": {"name": "bash"},
    }


# -- offline provider drives a full loop through the real harness -----------

def _run_offline_loop(tmp_path: Path, max_turns: int = 6):
    config = HarnessConfig(root_dir=tmp_path / "home")
    config.ensure_dirs()
    storage = Storage(config)
    tools = ToolRegistry(config, storage)
    audit = AuditLog(config)
    session = storage.create_session(cwd=str(tmp_path))
    (Path(tmp_path) / "README.md").write_text("# demo\nhello\n", encoding="utf-8")

    provider = P.OfflineMockProvider()
    spec = P.normalized_tools()
    messages = [provider.initial_user_message("inspect this project")]
    executed: list[str] = []

    for _ in range(max_turns):
        turn = provider.create(P.ProviderRequest(system="sys", messages=messages, tools=spec))
        messages.append(turn.raw_assistant)
        if not turn.wants_tools:
            return turn.text, executed, audit
        results = []
        for call in turn.tool_calls:
            audit.append("tool_call", {"tool": call.name})
            out = tools.run(call.name, _arg_for(call), session)
            executed.append(call.name)
            results.append((call, out.content))
        messages.append(provider.format_tool_results(results))
    raise AssertionError("offline loop did not terminate")


def _arg_for(call: P.ToolCall) -> str:
    # Map normalized args to the mini ToolRegistry's single-string argument.
    if call.name == "bash":
        return call.arguments.get("command", "")
    if call.name == "read_file":
        return call.arguments.get("path", "")
    return call.arguments.get("query", "")


def test_offline_provider_runs_full_loop_through_harness(tmp_path):
    final_text, executed, audit = _run_offline_loop(tmp_path)
    assert executed == ["tool_search", "bash", "read_file"]
    assert "no real model" in final_text.lower()
    assert audit.verify() is True


def test_offline_provider_only_calls_offered_tools(tmp_path):
    # If a tool isn't offered, the mock must not invent a call for it.
    provider = P.OfflineMockProvider()
    only_bash = [P.normalized_tools()[1]]  # bash only
    turn = provider.create(P.ProviderRequest(system="s", messages=[], tools=only_bash))
    # First planned step is tool_search, which isn't offered -> no tool call.
    assert turn.tool_calls == [] or turn.tool_calls[0].name in {"bash"}


def test_provider_constants_and_alias_readiness(monkeypatch):
    assert "atlas-cloud" in P.REAL_PROVIDERS
    assert "offline" not in P.REAL_PROVIDERS
    assert P.ALL_PROVIDERS == (*P.REAL_PROVIDERS, "offline")

    assert P.normalize_provider_name(" Atlas ") == "atlas-cloud"
    assert P.normalize_provider_name("atlas_cloud") == "atlas-cloud"
    assert P.normalize_provider_name("OPENAI_COMPATIBLE") == "openai-chat"

    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    assert P.provider_env_ready("atlas") is True
    assert P.provider_env_ready("atlas_cloud") is True
    assert P.select_provider().name == "atlas-cloud"

    monkeypatch.delenv("ATLAS_CLOUD_API_KEY")
    monkeypatch.setenv("OPENAI_CHAT_API_KEY", "gw-test")
    assert P.provider_env_ready("openai_compatible") is True


def test_chapter_eval_parser_accepts_atlas_cloud(monkeypatch):
    import sys
    from mini_workbuddy import chapter_demo

    monkeypatch.setattr(sys, "argv", ["code.py", "--eval", "--provider", "atlas-cloud"])
    args = chapter_demo._eval_parser()
    assert args.eval is True
    assert args.provider == "atlas-cloud"


def test_mini_demo_and_full_tour_accept_atlas_cloud_cli(root: Path, tmp_path: Path, monkeypatch):
    import importlib.util
    import subprocess
    import sys

    spec = importlib.util.spec_from_file_location(
        "mini_workbuddy_demo_code",
        root / "examples" / "mini_workbuddy_demo" / "code.py",
    )
    assert spec is not None and spec.loader is not None
    demo_mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(demo_mod)

    monkeypatch.setattr(demo_mod, "load_dotenv", lambda **_kwargs: False)
    assert demo_mod.api_env_ready() is False
    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    assert demo_mod.api_env_ready() is True
    assert demo_mod.api_env_ready("atlas-cloud") is True
    assert demo_mod.api_env_ready("atlas") is True

    clean_env = {
        k: v
        for k, v in os.environ.items()
        if k
        not in {
            "PROVIDER",
            "ANTHROPIC_API_KEY",
            "MODEL_ID",
            "DEEPSEEK_API_KEY",
            "OPENAI_API_KEY",
            "OPENAI_CHAT_API_KEY",
            "ATLAS_CLOUD_API_KEY",
            "AIAPI_NETWORK_API_KEY",
        }
    }
    clean_env["PYTHONPATH"] = str(root)

    mini_proc = subprocess.run(
        [
            sys.executable,
            str(root / "examples" / "mini_workbuddy_demo" / "code.py"),
            "--mode",
            "real",
            "--provider",
            "atlas-cloud",
        ],
        cwd=tmp_path,
        env=clean_env,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        timeout=20,
    )
    assert mini_proc.returncode != 0
    assert "invalid choice" not in mini_proc.stdout
    assert "ATLAS_CLOUD_API_KEY" in mini_proc.stdout

    tour_proc = subprocess.run(
        [
            sys.executable,
            str(root / "examples" / "full_tour" / "code.py"),
            "--home",
            str(tmp_path / "tour"),
            "--provider",
            "atlas-cloud",
        ],
        cwd=tmp_path,
        env=clean_env,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        timeout=20,
    )
    assert tour_proc.returncode != 0
    assert "invalid choice" not in tour_proc.stdout
    assert "ATLAS_CLOUD_API_KEY" in tour_proc.stdout


def test_aiapi_network_defaults_and_overrides(monkeypatch):
    # Settings of the generic gateway must not leak into the named provider.
    monkeypatch.setenv("OPENAI_CHAT_API_KEY", "gw-test")
    monkeypatch.setenv("OPENAI_CHAT_BASE_URL", "https://gateway.example/v1")
    monkeypatch.setenv("OPENAI_CHAT_MODEL", "gateway-model")
    monkeypatch.setenv("AIAPI_NETWORK_API_KEY", "aiapi-test")
    provider = P.select_provider("aiapi_network")
    assert provider.name == "aiapi-network"
    assert provider.base_url == "https://api.aiapi.network/v1"
    assert provider.model == "deepseek-v4.1-flash"
    assert provider.api_key == "aiapi-test"

    monkeypatch.setenv("AIAPI_NETWORK_MODEL", "gpt-6.1-terra")
    monkeypatch.setenv("AIAPI_NETWORK_BASE_URL", "https://proxy.example/v1/")
    provider = P.select_provider("aiapi-network")
    assert (provider.model, provider.base_url) == ("gpt-6.1-terra", "https://proxy.example/v1")


def test_aiapi_network_never_uses_another_key(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "openai-test")
    monkeypatch.setenv("OPENAI_CHAT_API_KEY", "gw-test")
    assert P.provider_env_ready("aiapi-network") is False
    with pytest.raises(SystemExit) as exc:
        P.select_provider("aiapi-network")
    assert "AIAPI_NETWORK_API_KEY" in str(exc.value)
    with pytest.raises(SystemExit):
        P.AIAPINetworkProvider()


def test_aiapi_network_is_last_in_auto_detection(monkeypatch):
    monkeypatch.setenv("AIAPI_NETWORK_API_KEY", "aiapi-test")
    assert P.select_provider().name == "aiapi-network"
    monkeypatch.setenv("ATLAS_CLOUD_API_KEY", "atlas-test")
    assert P.select_provider().name == "atlas-cloud"


def test_aiapi_network_request_and_tool_call(monkeypatch):
    captured = {}
    reply = {
        "choices": [{"message": {"content": None, "tool_calls": [
            {"id": "c1", "function": {"name": "read_file", "arguments": '{"path": "README.md"}'}}
        ]}}]
    }

    class Response:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def read(self):
            return json.dumps(reply).encode("utf-8")

    def fake_urlopen(request, timeout):
        captured["request"] = request
        return Response()

    monkeypatch.setattr(P.urllib.request, "urlopen", fake_urlopen)
    provider = P.AIAPINetworkProvider(api_key="aiapi-test")
    turn = provider.create(P.ProviderRequest(system="s", messages=[], tools=P.normalized_tools()))

    request = captured["request"]
    assert request.full_url == "https://api.aiapi.network/v1/chat/completions"
    assert request.get_header("Authorization") == "Bearer aiapi-test"
    assert request.get_header("User-agent") == "learn-workbuddy/aiapi-network"
    assert json.loads(request.data)["model"] == "deepseek-v4.1-flash"
    assert [(call.name, call.arguments) for call in turn.tool_calls] == [("read_file", {"path": "README.md"})]
