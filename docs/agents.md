# Claude Code and Codex

One set of rules serves both. The differences come from what each agent lets a hook do.

![Vein cuts long results on Claude Code and for Codex's direct calls. In Codex's code mode the script gets the whole result, and Vein only adds context.](media/replace-results.svg)

| | Claude Code | Codex |
| --- | --- | --- |
| How a hook runs | Starts `vein`, no shell | Calls the `vein_hook` MCP tool |
| Replace a tool result | Yes, built-in and MCP tools | Direct calls only |
| Code mode | Not applicable | Adds context only, never trims |
| Read rules (outline, ranges, unchanged lines) | Yes | No, there is no read tool. A long file read in the shell gets its outline added |
| Map, lookup, notes, changed files, hints, running log | Yes | Yes, also in code mode |
| Answer to a bare-name search | Added beside the result | Added beside the result |
| New errors after an edit | Yes | Yes |
| Added context limit | 10,000 characters | 9,500 bytes |
| Note that results are cut | Yes | No |
| Hook approval | None | Once, in `/hooks` |
| Tool approval | As for any MCP server | Once, when Codex first asks |
| MCP tools and skills | Yes | Yes |

## Why they differ

- **Shell instead of a command on Codex.** Codex starts hook commands through PowerShell, which adds a few hundred milliseconds to each call. An `mcp_tool` hook does not.
- **Code mode.** The model runs tools from a script, and the script gets the real result. Replacement text from a hook is dropped. The other way of replying makes the script's call fail, so Vein never uses it.
- **Size.** Codex cuts hook text over 10,000 bytes and writes it to a file outside Vein's folder. Vein stays under that.
- **Reads.** Codex reads files through the shell. Vein counts such a command as a read for hints and changed files, but does not cut its result in code mode.
- **The note.** Most Codex calls run in code mode, where nothing is cut.

In code mode Codex gets the added context and the MCP tools, and nothing is trimmed. [What works in real use](../tests/e2e/coverage.md) lists each feature on both agents, with what the model received.

## What you approve on Codex

Two things, once each:

1. The hooks. Run `codex`, type `/hooks` and trust Vein's six entries. Until then Codex skips them without a message. Approve them again when an entry changes; a new version of the program needs no new approval.
2. The tools. Codex asks the first time it wants to run one. To allow them all, add `default_tools_approval_mode = "approve"` under `[mcp_servers.vein]` in `config.toml`. `codex exec` cannot ask, so there the tools are refused without that line.

`vein install` does neither for you. After an uninstall, the trust entries Codex saved stay in `config.toml`.

## Setup

### Windows

On Windows x64, in PowerShell:

```powershell
irm https://vein.stormix.dev/install.ps1 | iex
```

You need the Microsoft Visual C++ Redistributable (x64) for `VCRUNTIME140.dll`. Install stops with a message when it is missing.

Windows 11 24H2 or later is recommended. The service runs without a window and needs a feature of 24H2 to give `git`, `npm` and the language servers a hidden console. On older Windows it writes a line to `logs/service.log`, and those programs may flash a window.

### Linux and macOS

On Linux x86-64 with glibc 2.35 or later, and on macOS on Apple silicon:

```sh
curl -fsSL https://vein.stormix.dev/install.sh | sh
```

`~/.local/bin` may not be on your `PATH`. The agents don't need it, because they use the full path.

The service keeps the `PATH` from the moment you install. It doesn't find a language server in a folder you add to `PATH` later, and installing again doesn't refresh it. Uninstall Vein and install it again.

### Where things go

| | Windows | Linux | macOS |
| --- | --- | --- | --- |
| Programs | `%LOCALAPPDATA%\Programs\Vein` | `~/.local/lib/vein`, linked as `~/.local/bin/vein` | The same as on Linux |
| Data | `%LOCALAPPDATA%\vein` | `$XDG_DATA_HOME/vein`, else `~/.local/share/vein` | `~/Library/Application Support/vein` |
| What starts the service | The scheduled task `\Vein\service-<number>` | The systemd user unit `~/.config/systemd/user/vein-<number>.service` | The launchd agent `~/Library/LaunchAgents/dev.stormix.vein.<number>.plist` |

`VEIN_HOME` overrides the data folder on all three.

On Linux the service runs while your session lasts. To keep it after you log out, run `loginctl enable-linger`. Where there is no systemd user session, as in most containers, `vein mcp` starts the service when an agent opens.

### After you install

1. In Codex, type `/hooks` and [trust Vein's hooks](#what-you-approve-on-codex).
2. Start a new session in each agent.

### What was tested

On GitHub's machines, the checks and the whole end-to-end run pass on Windows, Linux and macOS. The Windows and Linux installers were also run from the live site: preview, install, one hook, one tool call and uninstall. The Linux run was in WSL.

These were not tested:

- The installer on a Mac. macOS has only run on GitHub's machines, and Gatekeeper on a user's Mac is untested. The programs are unsigned.
- Whether the service starts after a real login or reboot, on Linux and macOS.
- Real Claude Code or Codex sessions on Linux and macOS. Scripts sent the hook messages and tool calls.
- Answering the installer's y/N question in a real terminal, on any system.
- TypeScript references on Linux and macOS. The language server installs, but no result was obtained.

### The install command

The installer runs `vein install` for you. If it has no terminal to ask in, it stops and prints the `vein install --yes` command to run. You can also [build Vein](../README.md#build-from-source) and run it yourself. Keep both programs and the `skills` folder together in a folder you keep.

```text
vein install [--claude-home DIR] [--codex-home DIR] [--yes] [--dry-run] [--no-service]
vein uninstall [--claude-home DIR] [--codex-home DIR] [--yes] [--dry-run]
```

Without a home flag it looks at `CLAUDE_CONFIG_DIR` or `~/.claude`, and `CODEX_HOME` or `~/.codex`, lists what it would change and changes nothing. Add `--yes` to go ahead. Inside an agent's shell those are the homes that agent is using.

It refuses any path with a folder whose name ends in `-work`.

`vein uninstall` works the same way: it lists what it would remove, and `--yes` removes it. It leaves the [data folder](settings.md#data-folder) and Vein's programs, which you can delete.

Install adds, and uninstall removes:

- Claude Code: hooks in `settings.json`, the `vein` server in `.claude.json`, and the skills.
- Codex: hooks in `hooks.json`, the `vein` server in `config.toml`, and the skills.
- TypeScript: `typescript` and `typescript-language-server`, installed with npm into `servers` in the data folder, never globally. Go to definition, references and rename need them. A copy in your project wins. They need node and npm on `PATH` when you install. Without them, install prints the command to run later.
- The scheduled task, systemd user unit or launchd agent that runs the service at login and on demand. On Windows, a service started from inside an agent's shell ends with that shell; the task avoids that.

Other entries stay as they are. A file nobody else changed since gets its old bytes back.

Before its first change to a file, install puts a copy beside it, named `<file>.vein-backup`, that only you can read. Uninstall deletes the copy once the file is restored.

Install is all or nothing: if the system refuses the task, unit or agent, or the service does not answer, the files go back to what they were. If `manifest.json` is lost, name the homes and uninstall still removes what it recognises as Vein's. For manual setup see [examples](../examples). If something doesn't work, see [Troubleshooting](troubleshooting.md).

### T3 Code

[T3 Code](https://t3.codes) runs your own Claude Code and Codex, so Vein works there too. If you gave an agent its own home folder in T3 Code, name that folder when you install, with `--claude-home` or `--codex-home`.

### Claude Code

Add this under `hooks` in Claude Code's settings for each of `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `SubagentStart` and `PreCompact`:

```json
"PostToolUse": [{ "hooks": [{
  "type": "command",
  "command": "C:/path/to/vein.exe",
  "args": ["hook", "claude"],
  "timeout": 2
}] }]
```

Keep Vein the only hook that replaces tool results. When two do, the last to finish wins.

Add an MCP server named `vein` with the full path to `vein` as its command and the argument `mcp`. On Linux and macOS the program has no `.exe`.

### Codex

In `config.toml` in the Codex home:

```toml
[mcp_servers.vein]
command = "C:/path/to/vein.exe"
args = ["mcp"]
tool_timeout_sec = 600
```

In `hooks.json` in the same folder, one entry per event:

```json
{ "hooks": {
  "PostToolUse": [{ "hooks": [{
    "type": "mcp_tool",
    "server": "vein",
    "tool": "vein_hook",
    "input": {
      "hook_event_name": "${hook_event_name}",
      "session_id": "${session_id}",
      "cwd": "${cwd}",
      "transcript_path": "${transcript_path}",
      "tool_name": "${tool_name}",
      "tool_use_id": "${tool_use_id}",
      "tool_input": "${tool_input}",
      "tool_response": "${tool_response}"
    },
    "timeout": 2
  }] }]
} }
```

A field that an event doesn't have makes the whole call fail. Every event takes `hook_event_name`, `session_id`, `cwd` and `transcript_path`, plus:

| Event | More fields |
| --- | --- |
| `SessionStart` | `source` |
| `UserPromptSubmit` | `prompt` |
| `SubagentStart` | `agent_id` |
| `PreToolUse` | `tool_name`, `tool_use_id`, `tool_input` |
| `PostToolUse` | `tool_name`, `tool_use_id`, `tool_input`, `tool_response` |
| `PreCompact` | none |

Then [approve the hooks and tools](#what-you-approve-on-codex).

## What Vein saved

`vein stats` prints the characters trimmed per tool, searches answered, hints given and followed, and notes recalled, since counting started. The counts cover both agents together and are kept in `stats.json` in the data folder.

## Skills

Four skills come with Vein: `vein`, `vein-goal`, `vein-review` and `vein-scout`. Copy the folders from `skills/` into the agent's skills folder.

## Other MCP clients

They get the tools, not the hooks. See [tools.md](tools.md#other-mcp-clients).
