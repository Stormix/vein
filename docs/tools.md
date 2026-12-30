# Tools

Vein has 33 tools. `vein mcp` is an MCP server on stdin and stdout that offers them. The service lists and runs the tools, so start it with `vein service start`.

The definition, references and refactoring tools need a language server. `vein install` adds the one for TypeScript. For Rust, Go, C and Python Vein uses `rust-analyzer`, `gopls`, `clangd` and `basedpyright` or `pyright` when they are on `PATH`. A server that is not used for about 10 minutes stops, and the next call starts it again.

On a large Rust project `rust-analyzer` can use several GB of memory. Reading a file starts a server only while fewer than three are running; an edit always starts the one it needs.

## Common rules

- A tool works on the Git top level of the folder `vein mcp` runs in, or on that folder when it is not in Git. `search` and `list_folder` need Git.
- Paths must stay inside the project, also after links and junctions are followed.
- Unknown arguments, wrong types and missing required arguments are refused.
- Numbers must be 1 or more.
- A result over its cap keeps the start and says how much was removed. Caps are in characters.
- Two calls run at once. Another call waits up to 60 s, then reports that Vein is busy. An edit may take up to 1 minute, `run_check` up to 10, and other calls up to 2.

In the tables, **bold** arguments are required.

## Find and read

| Tool | Arguments | Cap | What it does |
| --- | --- | --- | --- |
| `search` | **`pattern`** string, `path` string, `regex` bool, `ignore_case` bool | 10,000 | Search text. |
| `list_folder` | `path` string | 6,000 | List files in a folder. |
| `find_symbol` | **`name`** string, `partial` bool | 8,000 | Where a symbol is defined |
| `callers` | **`name`** string, `file` string, `callees` bool | 8,000 | What uses a function, without the import lines, or what it calls |
| `definition` | **`file`** string, **`line`** int, **`name`** string | 8,000 | Go from a use to its definition |
| `references` | **`file`** string, **`line`** int, **`name`** string | 8,000 | Every use of a symbol |
| `map` | `folder` string, `query` string | 8,000 | Ranked map of files and symbols. With `query`, files that define its words come first |
| `outline` | **`file`** string | 8,000 | Symbols in a file with line ranges |
| `graph_query` | **`query`** `importers`, `dependents` or `cochanged`, **`file`** string | 12,000 | Links of one file |
| `duplicates` | `folder` string | 8,000 | Repeated blocks of code |
| `dead_code` | `folder` string | 8,000 | Functions and types nothing uses |

`search` prints `file:line: text`. It takes plain text, or an extended regular expression with `regex`. It includes untracked files, skips ignored and binary files, stops at 50 matches per file, shows 300 bytes of a line, and gives up after 20 s. Files with more matches come first.

## Edit

| Tool | Arguments |
| --- | --- |
| `edit_symbol` | **`file`** string, **`name`** string, **`source`** string |
| `edit_pattern` | **`pattern`** string, **`rewrite`** string, **`language`** string, `path` string |
| `rename` | **`file`** string, **`line`** int, **`name`** string, **`new_name`** string |
| `move_symbol` | **`file`** string, **`name`** string, **`to`** string |
| `extract` | **`file`** string, **`first_line`** int, **`last_line`** int, **`name`** string |
| `safe_delete` | **`file`** string, **`name`** string |
| `organize_imports` | **`file`** string |
| `undo` | `steps` int |

`edit_pattern` uses `ast-grep`, which Vein downloads into the data folder the first time. `undo` also takes back edits made with the agent's own tools. It can go back 7 days, up to 100 edits.

`rename` also lists places in the same folder where the old name is still written, such as in a comment. `extract` refuses a name the file already uses. `edit_symbol` reports the errors the edit added.

Each result is capped at 8,000.

## Checks and memory

| Tool | Arguments |
| --- | --- |
| `detect_checks` | none |
| `run_check` | **`kind`** `test`, `lint` or `build` |
| `remember` | **`text`** string, **`kind`** `preference`, `decision`, `gotcha` or `context`, `files` string list, `pinned` bool |
| `recall` | **`query`** string, `files` string list |
| `list_notes` | none |
| `forget` | **`id`** string |

A `run_check` result is capped at 14,000, the others at 8,000. Notes belong to the project, and both agents see the same ones.

## Small model

Off by default. When it is on, Vein asks a model of yours to:

- put the most useful files first in a `search` result,
- pick the saved note that best fits a `recall`, even when they share no word,
- put likely root causes first when `run_check` fails or `edit_symbol` adds several errors.

Set it in `settings.json` in the data folder:

```json
{ "small_model": true, "small_model_url": "https://api.anthropic.com/v1", "small_model_key_env": "MY_KEY" }
```

| Key | What it is |
| --- | --- |
| `small_model_url` | The address before `/messages` or `/chat/completions`. `https`, or `http` on this machine. Without it nothing is asked |
| `small_model_api` | `anthropic` (default) or `openai` |
| `small_model_name` | The model. By default `claude-haiku-5-5`, or `gpt-6-luna` for `openai` |
| `small_model_key_env` | The environment variable that holds the key. The service must see it, so set it before you start the service |

This sends lines of your code, notes and error messages to that address. Each question may take 3 seconds. If it fails, you get the usual result.

## Script and status

| Tool | Arguments | Cap | What it does |
| --- | --- | --- | --- |
| `run_script` | **`script`** string | 12,000 | Run JavaScript that calls the other tools |
| `status` | none | 8,000 | Say that Vein is running, its version and the project |

The script is the body of an async function. Call a tool with `await vein.<name>({ ... })`. It returns the tool's text, and a failed call throws. Only what you `print` or `return` comes back. Results inside the script are not capped. The script has no files or network of its own.

Limits: 10 s of its own running time, 2 minutes in total, 64 MB of memory, 500 tool calls.

## `vein_hook`

This tool appears in the list. Codex hooks call it, and the model should not. It takes the hook message's fields and returns the hook reply, or `{}`.

## When the service is down

Tool calls answer with an error that says how to start it. The tool list comes from `tools.json`, saved the last time the service answered. If there is none, only `vein_hook` and `status` are listed.

## Other MCP clients

Use the command `vein mcp`, with the full path to `vein.exe` if it is not on `PATH`. Give the client a tool timeout of 600 s.

## Goal loop and scout

The skills call these. You don't need them directly.

![The agent does the work and a fresh reviewer gives a verdict. A pass ends the loop, a fail goes back to fixing, for up to 5 rounds. Round 3 brings a stronger reviewer, round 4 also a stronger coder, and round 5 a new approach. It also stops at the token cap, or when two reviews in a row fail for the same reason or give no clear verdict.](media/goal-loop.svg)

| Tool | Arguments |
| --- | --- |
| `goal_start` | **`goal`** string, **`token_cap`** int |
| `review_brief` | **`goal_id`** string, **`edited_files`** list, **`tests`** list, **`graph`** string, **`objections`** string |
| `review_read` | **`review`** string |
| `goal_record` | **`review`** string, **`reply`** string |
| `goal_status` | `goal_id` string |
| `scout_brief` | **`task`** string, **`graph`** string |

Each result is capped at 12,000.

- Goals belong to the project and are kept in the database, so they outlive a restart and other agents see them. Vein keeps the last 20.
- `review_brief` returns a review id and a short task for the reviewer. The reviewer gets the brief with `review_read` and records its verdict with `goal_record`.
- Once another agent has opened a review, Vein refuses a verdict from the agent that asked for it, and an agent can review a goal only once.
- Vein learns who is calling from the hooks. Without them it only sees the connection, and a Claude Code subagent shares its parent's.
- If no other agent opened the review, the coder's record is accepted and listed without a reviewer. Vein cannot check that a reviewer is strong, unbiased or read-only.
- `token_cap` counts the reviewers' uncached input and output tokens, read from their transcripts. 0 means 500,000. Rounds that cannot be counted are listed as `uncounted_rounds`.
