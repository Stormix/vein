# Other MCP clients

These get Vein's tools. Vein has no hooks for them. Start the service first with `vein service start`. Each client runs `vein mcp` over stdin and stdout.

## Grok Build

`~/.grok/config.toml`, or `grok mcp add vein -- C:\Tools\vein\vein.exe mcp`. Checked against Grok's documentation, not run here.

```toml
[mcp_servers.vein]
command = 'C:\Tools\vein\vein.exe'
args = ["mcp"]
```

## OpenCode

`opencode.json` in the project. [opencode.md](opencode.md) shows the version that was tested.

```json
{ "mcp": { "servers": { "vein": { "type": "local", "command": ["C:\\Tools\\vein\\vein.exe", "mcp"] } } } }
```

## Antigravity

`~/.gemini/config/mcp_config.json`, or `.agents/mcp_config.json` in a project. Checked against Antigravity's documentation, not run here.

```json
{ "mcpServers": { "vein": { "command": "C:\\Tools\\vein\\vein.exe", "args": ["mcp"] } } }
```
