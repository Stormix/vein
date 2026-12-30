# Measuring

Three tools say whether Vein helps. The pass bar and the formulas below were written before any live run.

## The pass bar

- **Live comparison:** on each provider, Vein solves at least as many tasks as without it, and uses no more plan per solved task. Failed attempts count in the cost. Time is reported beside it. Lower plan use on Claude is the goal.
- **Hooks:** 95% of hook runs on the t3code repo finish within 50 ms. The new-errors check finishes within 2 s.
- **Replay:** tool output is cut by at least 15% on Claude. Codex is reported without a target.

With 12 tasks, two providers and one run each way, only large differences show. A result that does not pass, or passes by little, is "not shown", not "no effect". Single features are judged by replay and by how often they are used, not by the live runs.

## Plan use

Claude, in units of one new input token, within one model:

    new input + 1.25 x cache writes + 0.025 x cached reads + 5 x output

Codex, in plan credits, from OpenAI's [Codex rate card](https://help.openai.com/en/articles/20001106-codex-rate-card) as read on 2026-12-29. The rates are in `tools/planuse`. A model that is not listed there is left out and counted.

## Replay

    blood run veindev.main -- replay --claude-home DIR --codex-home DIR [--days 14]

Reads the transcripts under `projects/` and `sessions/` changed in the last days, and passes each recorded result through the same rules the hooks use. It opens nothing else and writes nothing. The report holds counts and percentages only, under labels of its own: no path, command, prompt, tool name or model name from a session.

For each agent and kind of tool it gives calls, characters before and after, the share cut, how many calls changed, and the estimated plan use saved. Images are not counted.

The saving is an estimate. A removed token saves one cache write on the next request and one cached read on each request after that, until the conversation is compacted or ends. Tokens are taken as 4 characters.

**Harm estimate:** of the results that were replaced, how often the agent's next message repeated a removed line (20 characters or more, compared by hash), and how often it ran the same call again or read the same file. A real agent might have behaved differently with the shorter result, so this shows risk, not proof.

**Codex:** results of calls the model makes directly are trimmed. What a script prints is counted as "script mode" and left alone. The calls made inside scripts are replayed too, to show what direct mode would save; each is first cut to 40,000 bytes, as Codex would have. It is an upper bound.

**With the graph** (`--graph DIR`, the folder holding `vein.exe`; never run yet): Claude's searches by name and typed prompts are also sent to the real service, which indexes each session's repository as it is today. Work folders are skipped, and trimming and recall are off so that no session text is saved. The temporary data folder is deleted afterwards.

**Not replayed:** search answers, lookups and hints (they need the code graph), growing a partial read to whole definitions (that needs the file on disk), and anything added at session start or with a prompt.

## Tool use

Whether an agent picks Vein's tools over the shell is counted from its own transcript: calls to Vein against shell commands, with turns and time beside them.

One read-only question was asked in new sessions in a Rust workspace on 30 December 2026: where export is implemented, what calls it, and what adding a format would change.

| Agent | Before `look` | With `look` |
|---|---|---|
| Claude Code, Opus 5.6 | 20 to 22 shell commands, 22 to 23 turns, 89 to 98 s (3 runs) | 0 shell commands, 9 to 14 turns, 57 to 80 s (2 runs) |
| Codex, GPT 6.3 Astra | 16 shell commands, 260 s (1 run) | 1 shell command, 230 s (1 run) |

Each shell command in the "before" runs held about six searches and file reads. A tool that does one thing per call costs an agent six times the turns, so it stays in the shell. `look` takes the whole list in one call.

Cost for each Claude run was the same either way, between $1.62 and $1.85. The answers were not graded. This is one question in one project and a handful of runs: it shows that agents switch, not how much that saves.

## Speed

    blood run veindev.main -- speed --repo DIR [--runs 100] [--force]

Builds both programs, then sends a mix of hook messages about the repo's largest TypeScript or Rust file: Claude's through `vein hook claude`, one process each, and Codex's through the `vein_hook` tool of a running `vein mcp`. It reports the median and 95th percentile of each kind with the service up, then stops the service and sends the mix again. Stopped, Vein must answer nothing.

It refuses to run while a build is running or the processor is over 40% busy. `--force` times anyway. The load before and after is printed with the numbers, and numbers from a loaded machine are not comparable. Then it times the new-errors check on 5 edits, with 2 s as the limit. `--no-build` times the programs already in `dist`.

The repo is only read. Vein writes to a temporary data folder.

## Live comparison

![One task, from before its fix, runs twice in a new copy and a new home: once with Vein and once without. The fix's own tests judge both. Then tasks solved and plan use for each solved task are compared.](media/live-comparison.svg)

    blood run veindev.main -- live verify --tasks FILE --out DIR
    blood run veindev.main -- live run --tasks FILE --out DIR --claude-from HOME --codex-from HOME --vein PATH --allow-real-runs
    blood run veindev.main -- live report --out DIR
    blood run veindev.main -- live home claude|codex FROM TO

The task file is a JSON list and stays outside the repo. Each entry has `id`, `repo`, `parent`, `fix`, `prompt`, `setup`, `command` (the tests), `tests` (the fix's test files) and `agent_minutes`.

`verify` costs no quota: a task is sound when the fix's tests fail at the parent and pass at the fix.

Each run gets a new copy holding the parent commit and its history, not the fix, and a new home:

- **Claude:** `settings.json` without `env` and `apiKeyHelper`.
- **Codex:** from `config.toml`, the table headers and `command`, `args`, `model`, `model_reasoning_effort`, `model_provider`, `base_url`, `wire_api`. Providers get a `name` and an `env_key` (`--env-key`, default `ANTHROPIC_AUTH_TOKEN`). MCP servers reached by `url` are left out.

The side with Vein runs `vein install` on that home with `--no-service` and starts the service with its own data folder. Skills, plugins and memory files of the real home are not copied, so the baseline is its settings, not everything in it. Agents run headless with permissions bypassed, so a task copy is not a sandbox. A run that names the source repository is marked.

The two sides of a pair run back to back and the side that goes first alternates. The tool cannot choose the account a request uses; the proxy does.

Per run it records new input, cache writes, cached reads, output, plan units, wall time, turns, tool calls, whether the tests passed, results Vein cut, calls that went back for cut text, and graph build time. Crashes, rate limits and timeouts are tried again twice and listed.

`--toy` runs a made-up task on the cheapest models, for building the tool. It stops after 6 runs that reached a model. Real runs stop after 48 judged ones and refuse to start without `--allow-real-runs`.
