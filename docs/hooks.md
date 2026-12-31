# Hooks

A hook runs when something happens in the agent. `vein.exe` reads the agent's message, asks the service what to do, and prints the reply. No reply means "carry on".

![One chat from start to compaction, with what Vein adds at each hook: the notes on its tools at the start, the map and lookups with a message, a shorter result and hints after a tool call, the map for a subagent, and the map and running log after compaction.](media/one-chat.svg)

## Claude Code

Vein registers seven events. There is no matcher, so tool events fire for every tool.

| Event | What Vein does |
| --- | --- |
| `SessionStart` | Adds the note that long results are cut and the note on when to save a lesson with `remember` (not on `resume`). On `compact` and `clear` it forgets what was read. After `compact` it adds the map and the running log. A new session gets nothing from an earlier one. |
| `UserPromptSubmit` | Adds the map with the first message, then only what changed in it. Adds the files and names your message mentions, files changed since your last message, and matching notes. With `auto_scout` on, asks once for the `vein-scout` skill. Ignores background task notices. |
| `PreToolUse` | Nothing by default. With `search_deny` on, denies a bare-name search and gives the answer as the reason. |
| `PostToolUse` | Trims the result. Applies the [read rules](#reads). Adds the graph's answer beside a [search for names](#searches), whose own matches stay. [Orders the matches](#searches) of a search made by hand. Names related files after a read or an edit. Reports [new errors](#new-errors-after-an-edit) after an edit. |
| `PostToolUseFailure` | A failed result can't be replaced. May add a search answer. |
| `SubagentStart` | Adds the note and the map. |
| `PreCompact` | Forgets what was read. Adds nothing. |

`Stop`, `SubagentStop` and `SessionEnd` are not registered.

| Claude tool | Treated as | Result can be replaced |
| --- | --- | --- |
| `Bash`, `PowerShell` | shell | yes, except image output |
| `Read` | read | text files only |
| `Grep` | search | yes |
| `Glob`, `LS` | folder listing | yes |
| `mcp__…` | MCP | when the result is text only |
| `Edit`, `MultiEdit`, `NotebookEdit`, `Write` | edit | never cut |

## Codex

Vein registers six events: `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `SubagentStart`, `PreCompact`. They call the `vein_hook` tool of the `vein` MCP server, not a command.

| Event | What Vein does |
| --- | --- |
| `SessionStart` | Adds the note on when to save a lesson with `remember` (not on `resume`). Forgets what was read on `compact` and `clear`. After `compact` it adds the map and the running log. |
| `UserPromptSubmit` | The same as on Claude Code. |
| `PreToolUse` | Nothing by default. `search_deny` applies here too. |
| `PostToolUse` | Trims `Bash` and MCP results for direct calls only. [Orders the matches](#searches) of a search made by hand, for direct calls only. Adds search answers, hints and new errors, also in code mode. |
| `SubagentStart` | Adds the map. |
| `PreCompact` | Forgets what was read. |

A call whose `tool_use_id` starts with `exec-` was made from a script in code mode. A hook can't change its result, so Vein never tries. `apply_patch` results are never cut. Codex has no read tool, so the read rules don't apply. A shell command that reads a file counts as a read for hints and changed files.

Codex sends no exit code. A result that starts with `Exit code: ` or `Process exited with code ` and a number other than 0 counts as failed.

## Searches

When a search looks for one name, or for a choice of names such as `a|b`, Vein adds where each is defined. This also works for searches inside a longer command line, and for ones limited to some files. It covers up to 6 names for each call and 3 definitions for each name, and tells each name once in a conversation. A name is left out while the graph is not sure it has every definition.

When `Grep`, `rg`, `grep -r` or `git grep` prints `file:line:text` for more than one file, Vein puts the files the graph ranks highest first, as its own `search` does. Every match stays, and a long result is cut after it is put in order. The last line gives the call to Vein's `search` that does the same. Where the result can't be replaced, only that line is added.

Paths, globs, `-t` for a few languages, a `grep -v` after the search, and `cut -c1-N` or `head` are understood. When a command line does other things too, its output stays as it is, and one line gives a single call to Vein's [`look`](tools.md#find-and-read) that does what the line does. It covers searches with context lines, counts or names only; `cat`, `sed -n`, `head`, `tail -n +N` and `awk` that pick lines by number; `ls`, `fd`, `wc -l` and `git ls-files`; and `git status --short`, `git log`, `git diff` and `git show`.

When the reads depend on the search, one line gives a script for Vein's [`explore_code`](tools.md#scripts) instead: for `rg -l x | xargs sed`, for a loop over `$(rg -l x)`, for a lone search with context lines, and once after a search when two of the files it found are read.

A path into Cargo's or Go's package cache becomes `dep:NAME/path`, also when a variable or a loop holds it.

A command is left out of that call when `look` has no equal for it: a path outside the project and its packages, a shell variable, a loop, or a pattern that an extended regular expression can't express. So are steps past about 2,000 characters. The line then says how many it covers. `look` leaves out files that Git ignores, which `rg -g` can bring back.

## Trimming

Sizes are in characters. A long result keeps its start, its end, or both, and one line says how much was left out and where the full text is.

![A shell command prints 40,000 characters. The agent gets the first 5,000, the last 9,000 and one line about the cut. The full text is saved in outputs for 7 days.](media/trimming.svg)

| Result | Cap | Keeps |
| --- | --- | --- |
| Read | 24,000 | start |
| Search | 10,000 | start |
| Git command | 10,000 | first 4,000 and last 6,000 |
| Other shell command | 14,000 | first 5,000 and last 9,000 |
| Folder listing | 6,000 | start |
| Vein's `graph_query` | 12,000 | start |
| Vein's `explore_code` | 36,000 | start of each long print |
| Vein's `search` | 10,000 | start |
| Vein's `look` | 36,000 | start of each long step |
| Vein's `find_symbol` | 8,000 | start |
| Vein's `list_folder`, `list_notes` | 6,000 | start |
| Any other MCP result | 12,000 | start |

A shell command that only searches, lists files or reads one is cut like a search, a folder listing or a read.

- On Claude Code, lists of files are cut at whole entries.
- On Codex, at most 9,000 bytes of a replaced result are kept, plus the line about the cut.
- A cut is only used when it is shorter than the original.
- If the full text can't be saved, nothing is cut.

### Noise removal

This applies to shell output of 20 lines or more (not git), and only when it saves more than 10%. Text a program redrew as a progress bar is reduced to what was left on screen. For test and build commands Vein also removes progress bars, keeps the first 5 stack frames and the first 3 passing tests, and collapses lines that differ only in numbers.

## Reads

Claude Code only, except the last point.

![Three reads. A long file returns its first 100 lines and an outline. A range inside a function grows to the whole function. A file read again leaves out long unchanged runs at its start and end.](media/reads.svg)

- A whole-file read of more than 400 lines returns the first 100 lines and an outline with line ranges, at most 200 entries.
- A requested range grows so it doesn't cut a definition in half. Definitions over 400 lines don't pull a range open.
- A run of 20 or more unchanged lines at the start or end of a read is left out. When the whole read is unchanged, a one-line note replaces it. Asking again returns the text.
- Compaction and `/clear` reset this. Each subagent is tracked on its own.
- When a shell command reads a file of more than 400 lines, its outline is added beside the result, once for each file. This works on both agents.

Outlines and grown ranges work in every language Vein has a grammar for. The [notices](../THIRD-PARTY-NOTICES.md#grammars) list them.

## New errors after an edit

After an edit, by the agent's own tool or by Vein, the language server checks the file and the new errors are added to the conversation. The first read of a file it knows starts the server, so it is usually ready by the first edit. A server nobody uses stops after about 10 minutes. An edit made before that gets a line saying it was not checked; a file in a language without a server gets none. For Rust the errors come from `rust-analyzer` itself. `cargo check` adds its own, such as borrow errors, only on projects where it takes a few seconds or less.

Edits by the agent's own tools also go in the undo journal, so the `undo` tool can take them back. There is one journal per project, shared by both agents. It keeps edits for 7 days.

## Caps on added context

| Agent | Added context and deny reasons |
| --- | --- |
| Claude Code | 10,000 characters |
| Codex | 9,500 bytes |

Each part has its own limit: 3 notes in 2,400 characters, 6 lookup items, 15 changed files, 14 hints per session, and a map of about 2,500 tokens that must also fit the cap above. After compaction the conversation's own running log gets its room first and the map what is left.

The list of changed files leaves out what Git itself wrote since your last message, in a checkout, merge, pull, rebase, reset or stash. Edits stay in it, committed or not, by any thread. Vein asks Git in the background after such a move. A message waits at most 0.12 s for the answer; without it, one line says that Git changed many files, and the edits among them come with a later message.

## How long hooks take

Most hooks take well under 50 ms. Two are slower: the first message of a conversation, which brings the map, and a message sent right after Git moved files, which waits for the answer above. An edit waits for the language server, for up to 1.5 s.

## When something goes wrong

A hook never blocks your work and never approves or rewrites a command.

- `vein hook` exits 0. With `VEIN=0` or no `service.json` it prints nothing and doesn't connect.
- The whole exchange gets 1.5 s, or 1.9 s after an edit. The agent stops waiting at 2 s.
- A bad message, an unknown event, a missing service or a slow one all mean no reply. The `vein_hook` tool answers `{}`.
- If a connection is refused, `vein` removes the stale `service.json`.
- Hooks don't start the service. The scheduled task, systemd unit or launchd agent does, at login, or run `vein service start`.

## Files hooks write

All are in the [data folder](settings.md#data-folder): `outputs/` for full results, `sessions/` for what each session has seen, `undo/` for edits, `vein.sqlite` for notes and the running log, `stats.json`, and `hints-claude.json` or `hints-codex.json`. Outputs, sessions and undo entries older than 7 days are deleted when the service starts and every 6 hours.
