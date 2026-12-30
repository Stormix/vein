# Set up Codex by hand

`vein install --codex-home DIR` does all of this. Use these steps if you would rather edit the files yourself. The paths below are for Windows. On Linux and macOS use the full path to `vein`, such as `/home/you/.local/lib/vein/vein`.

## Tools, in `<codex home>\config.toml`

```toml
[mcp_servers.vein]
command = 'C:\Tools\vein\vein.exe'
args = ["mcp"]
tool_timeout_sec = 600
```

Codex asks before it first runs one of these tools. To allow them all, add `default_tools_approval_mode = "approve"` to that table.

## Hooks, in `<codex home>\hooks.json`

Copy [plugin/hooks/codex.json](../plugin/hooks/codex.json). The hooks call the `vein_hook` tool of the server above. If you already have a `hooks.json`, add each entry after the hooks the event already has.

## Trust the hooks

Codex skips new and changed hooks until you approve them. Run `codex`, type `/hooks`, and trust Vein's entries.

## Skills

Copy the four folders from `skills` into `<codex home>\skills`.

## The service

```text
C:\Tools\vein\vein.exe service start
```

A service started from inside an agent's shell ends with that shell. Start it from your own terminal.
