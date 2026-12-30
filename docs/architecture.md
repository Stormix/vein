# Architecture

Vein runs on Windows, Linux and macOS. On Linux and macOS the programs have no `.exe`. It is two programs and a set of libraries, all in one Blood workspace pinned to Blood 0.0.22.

## The two programs

- `vein.exe` (`apps/cli`) runs on every hook, so it stays small. It reads the agent's hook message, asks the service what to do, and prints the agent's reply. It never parses code, starts a language server or opens the database.
- `vein-service.exe` (`apps/service`) runs in the background and holds everything heavy. On Windows it has no window. It runs the real service as a child process and starts it again after a crash, but gives up after 5 crashes in a minute.

![Claude Code runs vein hook for its hooks and vein mcp for the tools. Codex uses vein mcp for both. vein.exe asks vein-service.exe on 127.0.0.1, one line each way. The service holds the hook rules, MCP tools, code graphs, language servers and the database.](media/two-programs.svg)

If the service is missing, slow or wrong, `vein hook` prints nothing and exits 0, and the agent behaves as if Vein weren't installed. With no `service.json` it returns without connecting. The longest it can wait is 1.5 s, or 1.9 s after an edit. `VEIN=0` turns hooks and tools off.

```text
vein hook <claude|codex>          read stdin, print the agent's reply or nothing, exit 0
vein service start|stop|status    start goes through what install set up to run the service;
                                  stop also ends service processes left over from earlier
vein mcp                          MCP server on stdin and stdout
vein install | uninstall          add Vein to Claude Code and Codex, or take it out again
vein stats                        what Vein saved, for both agents together
vein version
```

## Packages

| Package | What it holds |
| --- | --- |
| `protocol` | Messages between `vein.exe` and the service, the agent-neutral hook types, and where the data folder is |
| `harness` | The only code that knows Claude's or Codex's JSON: `harness/claude`, `harness/codex` |
| `hooks` | What to do at each hook, the same for both agents |
| `output` | Caps on tool output, noise removal, saved full output |
| `context` | The session map, prompt lookup, hints, changed files |
| `graph` | Symbols, links, ranking, duplicates, dead code |
| `history` | Git history and past sessions |
| `grammars` | tree-sitter bindings and one query set per language |
| `lsp` | Starts and talks to language servers |
| `edit` | Edit by name, patterns, rename, undo, new errors |
| `checks` | Finds and runs a project's tests, lint and build |
| `script` | The JavaScript sandbox |
| `memory` | Notes, recall and the running log |
| `review` | Goal loop rules and verdicts |
| `decide` | Questions to the optional [small model](tools.md#small-model) |
| `tools` | The MCP tools, built from the packages above |
| `store` | SQLite and the data folder's layout |

`apps/cli` depends on `protocol` and `harness` only. `store` brings in SQLite, so only the service and `tools` depend on it.

A part that isn't built yet fails with `vein.protocol.NotReady`. It never traps.

`plugins/cliproxy-cache` is separate from both programs: an optional Go plugin for CLIProxyAPI, described in [cache-plugin.md](cache-plugin.md).

See [hooks.md](hooks.md), [tools.md](tools.md), [settings.md](settings.md) and [agents.md](agents.md).

## What is connected

The service runs the hook rules, the MCP tools and the graph indexer. It holds one database, one set of language servers and one graph per project, which hooks and tools share.

After a hook, the service indexes that Git project in the background, up to 10,000 files, and watches it. A home folder or drive root is skipped.

Two more things happen in the background:

- **Language servers** start when a file needs one, and stop after about 10 minutes without use. The next use starts them again.
- **Lessons from past sessions.** The service reads the finished Claude Code and Codex transcripts in the homes Vein is installed in. It keeps which files were used together and which files a search or a word in a message led to, not the conversation itself. These lessons order the map, lookups and hints. They are forgotten after 90 days.

## Data folder

Everything Vein writes goes in its [data folder](settings.md#data-folder), or in `VEIN_HOME` when that is set. Tests always set `VEIN_HOME` to a temporary folder.

| Path | What |
| --- | --- |
| `service.json` | The running service's port, pid, version and token. Removed on a clean stop |
| `settings.json` | Your [switches](settings.md). Vein only reads it |
| `vein.sqlite` | Notes, goals, lessons from past sessions (90 days) and the running log (30 days). Only the service opens it |
| `stats.json` | Counters for `vein stats` |
| `undo/` | What edits replaced, kept 7 days |
| `tools/` | `ast-grep`, downloaded the first time `edit_pattern` runs |
| `graph/` | Saved graph records, one file per project |
| `sessions/` | What each agent session has seen, kept 7 days |
| `hints-claude.json`, `hints-codex.json` | How often hints were followed |
| `tools.json` | The last tool list, for when the service is down |
| `outputs/` | Full tool output that was trimmed, kept 7 days |
| `logs/service.log` | The service's stderr |
| `servers/` | The TypeScript language server that install adds |
| `cargo-target/`, `blood/` | What `rust-analyzer` and the Blood compiler build while they check your code. Worktrees of one repository share a `cargo-target` folder |
| `pids/` | Which service processes belong to this folder |
| `install/` | `manifest.json`, what install changed, and on Windows `task.xml`, the scheduled task. Copies of the changed files sit beside them in the agents' homes, not here |

## Wire format

The service listens on `127.0.0.1` on a port the system picks. A request is one line of JSON, and so is the response. One connection carries one exchange.

```json
{"token":"…","id":1,"method":"hook","params":"<JSON text>"}
{"id":1,"ok":true,"result":"<JSON text>","error":null}
```

- `token` must match the one in `service.json`. Anything else gets `"bad token"`.
- Methods: `ping` returns version, pid, uptime and the number of hooks seen. `hook` takes a `HookEvent` and returns a `HookDecision`. `shutdown` stops the service. `tools.list`, `tools.call` and `tools.cancel` serve MCP. `stats` returns the counters. The `graph.*` methods (`status`, `find`, `search`, `symbols`, `top`, `at`, `importers`, `callers`, `call_count`, `rank`, `pairs`, `duplicates`, `dead`) read the graph.
- A `HookDecision` with every field empty means "do nothing", and `vein.exe` then prints nothing.

## Developer tool

Run from the repo root:

```text
blood run veindev.main -- build      both programs into dist/
blood run veindev.main -- check      blood test, blood check, blood lint on our folders
blood run veindev.main -- e2e        build, then drive both programs against a temporary data folder
blood run veindev.main -- bench 200  wall time of `vein hook claude`, service up and down
```
