# Vein's tools in Codex

Tested with Codex 0.180.0. `blood run veindev.main -- clients` reruns this in a throwaway home, using the
config, prompt and expected lines below. It needs `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN`,
and makes one short model run per client.

A user adds only the `[mcp_servers.vein]` table to `~/.codex/config.toml`, without `env`. The rest points the
throwaway home at a model.

## Config

```toml
model = "gpt-6-luna"
model_provider = "vein-test"
model_reasoning_effort = "low"

[model_providers.vein-test]
name = "vein-test"
base_url = "{{BASE_URL}}/v1"
wire_api = "responses"
env_key = "ANTHROPIC_AUTH_TOKEN"

[mcp_servers.vein]
command = "{{VEIN}}"
args = ["mcp"]
env = { VEIN_HOME = "{{VEIN_HOME}}" }
default_tools_approval_mode = "approve"
tool_timeout_sec = 600
```


## Prompt

```text
Use two tools of the MCP server named vein: the tool named exactly `status` with no input, and the tool named exactly `search` with input {"pattern": "zebra_needle"}. Do not use any other tool. Reply with exactly the text each returned.
```

## Expected

The reply holds both lines:

```text
Vein 0.1.0 is running
lib.rs:1: fn zebra_needle() {}
```
