# Set up Claude Code by hand

On Windows the programs need the Microsoft Visual C++ Redistributable (x64). The paths below are for Windows. On Linux and macOS use the full path to `vein`, such as `/home/you/.local/lib/vein/vein`.

`vein install --claude-home DIR` does all of this. Use these steps if you would rather edit the files yourself. Replace `C:\\Tools\\vein\\vein.exe` with where you keep Vein.

## Hooks, in `<claude home>\settings.json`

Add this entry to each of `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `SubagentStart` and `PreCompact`. Put it after any hooks the event already has.

```json
{
  "hooks": {
    "SessionStart": [
      { "hooks": [{ "type": "command", "command": "C:\\Tools\\vein\\vein.exe", "args": ["hook", "claude"], "timeout": 2 }] }
    ]
  }
}
```

Claude Code ignores a `settings.json` that has comments or trailing commas.

## Tools

```text
claude mcp add -s user vein -- C:\Tools\vein\vein.exe mcp
```

## Skills

Copy the four folders from `skills` into `<claude home>\skills`.

## The service

```text
C:\Tools\vein\vein.exe service start
```

A service started from inside an agent's shell ends with that shell. Start it from your own terminal. `vein install` sets up a scheduled task, systemd user unit or launchd agent instead, which avoids this.

## As a plugin

The `plugin` folder is a Claude Code plugin with the hooks and the tools. It needs `vein` on your `PATH`. Try it with `claude --plugin-dir <path to plugin>`. Use the plugin or `vein install`, not both.
