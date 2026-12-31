# Tools

Vein has 34 tools. `vein mcp` is an MCP server on stdin and stdout that offers them. The service lists and runs the tools, so start it with `vein service start`.

The definition, references and refactoring tools need a language server. `vein install` adds the one for TypeScript. For Rust, Go, C and Python Vein uses `rust-analyzer`, `gopls`, `clangd` and `basedpyright` or `pyright` when they are on `PATH`. A server that is not used for about 10 minutes stops, and the next call starts it again.

On a large Rust project `rust-analyzer` can use several GB of memory. Reading a file starts a server only while fewer than three are running; an edit always starts the one it needs.

## Common rules

- A tool works on the Git top level of the folder `vein mcp` runs in, or on that folder when it is not in Git. `search` and `list_folder` need Git.
- Paths must stay inside the project, also after links and junctions are followed. Reads may also go into [its packages](#packages-the-project-depends-on).
- Unknown arguments, wrong types and missing required arguments are refused.
- Numbers must be 1 or more.
- A result over its cap keeps the start and says how much was removed. Caps are in characters.
- Two calls run at once. Another call waits up to 60 s, then reports that Vein is busy. An edit may take up to 1 minute, `run_check` up to 10, and other calls up to 2.

In the tables, **bold** arguments are required.

## Find and read

| Tool | Arguments | Cap | What it does |
| --- | --- | --- | --- |
| `search` | **`pattern`** string, `path` string, `paths` string list, `regex` bool, `ignore_case` bool | 10,000 | Search text. |
| `look` | **`steps`** list | 36,000 | Searches, lookups, reads, listings and Git questions in one call |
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

`search` prints `file:line: text`. It takes plain text, or an extended regular expression with `regex`, where `\d`, `\w`, `\s`, `\b` and `(?:…)` work too. It includes untracked files, skips ignored and binary files, stops at 50 matches per file, shows 300 bytes of a line, and gives up after 20 s. Files with more matches come first.

`paths` takes files, folders and globs, such as `*.rs` or `*.{ts,tsx}`. A leading `!` leaves something out: `["crates", "!crates/x"]`. `*` also crosses folders, unless the glob has a `**`; then it works as in a `.gitignore`. A path that doesn't exist is named in the result, and is an error only when nothing else was asked for.

`look` takes the place of a shell line of `rg`, `sed`, `cat`, `awk`, `head`, `ls`, `fd`, `git grep`, `git log` and `git diff`. It runs up to 20 steps in order and gives each result under a heading. A step has one of these:

| Step | Also takes | Result |
| --- | --- | --- |
| `search` text | `paths`, `regex`, `ignore_case`, `before`, `after`, `context`, `whole`, `show`, `lines`, `from`, `to`, `limit`, `width` | Matches, best files first |
| `symbol` name | `file`, `whole`, `width` | Where it is defined, or with `whole` the definition |
| `callers` name | `file` | What calls it |
| `outline` file | | Its definitions with their lines |
| `read` file | `lines`, or `from` and `to`; `width` | Those lines with their numbers, or the whole file |
| `files` glob or text | `paths`, `regex`, `ignore_case`, `show`, `limit` | Files with that name, or that text in their path |
| `list` folder | | What is in it |
| `log` file or folder | `text`, `paths`, `limit` | Its latest commits, 10 without `limit`. With `text`, only those that added or removed it |
| `changes` revision or `working` | `paths`, `whole`, `width` | The files a commit or a range changed, or what is not committed. With `whole`, the diff |

- `whole` on a search shows the definition around each match. It works in the languages Vein has a grammar for; elsewhere the matching line is shown.
- `lines` takes several ranges: `40-80,120-140`.
- `show` is `files` for names only, or `count` for the matches in each file. On `files`, `count` gives the lines of each file.
- `and` keeps only results that also match a second expression, and `not` drops those that do. Both see the path too, and ignore case after `(?i)`. They work on every step but `read`.
- `skip` leaves out the first results.
- A search shows 300 bytes of a line unless `width` says otherwise, and takes at most 20,000 matches from one file. It says so when a file has more.

```json
{"steps": [
  {"search": "ImageFormat::", "paths": ["crates/*.rs", "!crates/x"], "not": "tests/", "limit": 40},
  {"search": "fn pixels", "paths": ["src/paint.rs"], "whole": true},
  {"read": "src/export.rs", "lines": "1-60,100-120"},
  {"log": "crates", "text": "WebPEncoder"}
]}
```

A step that fails says why and doesn't stop the others. When the results don't all fit in the cap, the long ones share what the short ones leave. A step that was cut says what is missing and gives the step that asks for it.

### Packages the project depends on

`look`, `search`, `outline` and the helpers of `explore_code` can also read the source of Cargo and Go packages. Write `dep:NAME/path` where a path goes, such as `dep:image/src/lib.rs` or `"paths": ["dep:image"]`. The version is the one in `Cargo.lock` or `go.mod`, and the result says which. When several are locked, Vein takes the one the project itself depends on; if that doesn't settle it, it lists them and you add `@VERSION`.

- A full path into the cache works too: `~/.cargo/registry/src/*/image-0.25.10/src/lib.rs`. For Rust the caches are `registry/src` and `git/checkouts` in `CARGO_HOME`, for Go `GOMODCACHE`. Each is open only when the project has a `Cargo.toml` or a `go.mod`.
- npm and Python packages are inside the project, in `node_modules` or `.venv`. Name their path. A search goes into a folder that Git ignores only when you name it.
- These reads change nothing. Links are followed first, and a path that then leaves the package is refused, like everything else outside the project.
- `symbol`, `callers`, `log` and `changes` cover the project only.
- [`VEIN_DEPS=0`](settings.md#switches) turns this off.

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

A `run_check` result is capped at 14,000, the others at 8,000. Notes belong to the project, and both agents see the same ones. A Git worktree shares the notes of its main checkout, and they stay when the worktree is deleted.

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

## Scripts

| Tool | Arguments | Cap | What it does |
| --- | --- | --- | --- |
| `explore_code` | **`script`** string | 36,000 | Run JavaScript that reads this project's code |

Use it when one step needs what another found. For steps that don't depend on each other, `look` is simpler. The script is the body of an async function. These helpers return data:

| Helper | Returns |
| --- | --- |
| `vein.search({pattern, paths?, regex?, ignore_case?, and?, not?, limit?})` | `[{file, line, text}]`, best files first |
| `vein.read({file, from?, to?})` | `{file, from, to, total, text}` |
| `vein.read_around(hit, radius)` | the same, with `symbol: {name, kind, file, from, to}`, or `null` outside any definition |
| `vein.find({name, file?, partial?})` | `[{name, kind, file, from, to}]` |
| `vein.outline({file})` | `[{name, kind, file, from, to}]` |
| `vein.callers(symbol)` or `vein.callers({name, file?})` | `[{file, line, text, confirmed}]` |

```js
const hits = await vein.search({pattern: "parseConfig", paths: ["src"]});
for (const hit of hits.slice(0, 5)) {
  const near = await vein.read_around(hit, 8);
  print(near);
  if (near.symbol) print("called from", await vein.callers(near.symbol));
}
```

- Lines count from 1, and a range includes both ends. No match is an empty list.
- A search gives at most 500 matches unless `limit` says otherwise. `list.cut` is true when there were more, and `list.total` is how many.
- `text` is the line as it is in the file, up to 2,000 bytes.
- `print` shows these values as `file:line: text` or as numbered lines. What the script returns is printed too.
- When the prints don't all fit in the cap, the long ones share what the short ones leave. A cut one says how to get the rest.
- A helper that fails throws. The message has its name, what it was given and the line of the script. What was printed before stays.

`look`, `map`, `references`, `definition`, `graph_query`, `find_symbol`, `list_folder`, `duplicates`, `dead_code`, `detect_checks`, `recall`, `list_notes` and `status` work in a script too and return text. A script can't edit, run checks or save notes. It reads the project through these helpers only.

Limits: 10 s of its own running time, 2 minutes in total, 64 MB of memory, 500 calls.

The tool was called `run_script` before. That name still works, but it isn't listed.

## Status

| Tool | Arguments | Cap | What it does |
| --- | --- | --- | --- |
| `status` | none | 8,000 | Say that Vein is running, its version and the project |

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
