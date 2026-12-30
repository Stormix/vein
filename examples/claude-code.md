# Vein's tools in Claude Code

Tested with Claude Code 2.1.354. `blood run veindev.main -- clients` reruns this in a throwaway home, using the
config, prompt and expected lines below. It needs `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN`,
and makes one short model run per client.

The run passes this file with `--mcp-config`; for everyday use add the server with `claude mcp add vein -- vein mcp`.

## Config

```json
{ "mcpServers": { "vein": { "type": "stdio", "command": "{{VEIN}}", "args": ["mcp"], "env": { "VEIN_HOME": "{{VEIN_HOME}}" } } } }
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
