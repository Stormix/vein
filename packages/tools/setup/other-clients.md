# Using Vein's tools from other clients

Vein is a stdio MCP server: the command is `vein mcp`. Start the service once with `vein service start`.
Use the full path to `vein.exe` when it is not on `PATH`.

## OpenCode (tested with 2.2.5)

`opencode.json` in the project, or in `~/.config/opencode/` for every project:

```json
{ "mcp": { "servers": { "vein": { "type": "local", "command": ["vein", "mcp"] } } } }
```

Or run `opencode mcp add vein -- vein mcp`. `opencode mcp list` should show `vein connected`.

## Grok Build (not tested)

`~/.grok/config.toml`:

```toml
[mcp_servers.vein]
command = "vein"
args = ["mcp"]
```

## Antigravity (not tested)

`~/.gemini/config/mcp_config.json`, or `.agents/mcp_config.json` in the project:

```json
{ "mcpServers": { "vein": { "command": "vein", "args": ["mcp"] } } }
```

## Timeouts

A script may run for 2 minutes and a check run for 10. A client with a shorter tool timeout needs it
raised; in Codex that is `tool_timeout_sec = 600` on the server.
