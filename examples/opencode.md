# Vein's tools in OpenCode

Tested with OpenCode 2.2.5. `blood run veindev.main -- clients` reruns this in a throwaway home, using the
config, prompt and expected lines below. It needs `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN`,
and makes one short model run per client.

`opencode.json` in the project. A user needs no `environment`.

## Config

```json
{ "mcp": { "servers": { "vein": { "type": "local", "command": ["{{VEIN}}", "mcp"], "environment": { "VEIN_HOME": "{{VEIN_HOME}}" } } } } }
```


## Provider config

`~/.config/opencode/opencode.json` of the throwaway home:

```json
{ "providers": { "anthropic": { "settings": { "baseURL": "{{BASE_URL}}/v1", "apiKey": "{env:ANTHROPIC_AUTH_TOKEN}" } } } }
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
