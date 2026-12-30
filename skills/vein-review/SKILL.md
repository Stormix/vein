---
name: vein-review
description: One review of the current changes by a fresh, read-only reviewer with code graph context, preferably on the other provider (Claude reviews Codex's work, and the reverse). Use when the user asks for a Vein review or a second pair of eyes on a change, and for each round of vein-goal.
---

# Vein review

One clean review. You collect the facts, a fresh agent judges them. You do not review your own work.

## 1. Collect

- **Repository**: the absolute path from `git rev-parse --show-toplevel`. A delegated reviewer may start in another checkout.
- **Goal**: what the change is meant to do, in the user's words.
- **Edited files**: from your own edits and `git status --porcelain`.
- **Test results**: run the changed test files, at most 5, each stopped after 4 minutes. Note passed, failed or timed out, and keep the end of a failing output.
- **Graph context**: the block from the `vein` skill's "Graph context for another agent".
- **Objections**: only if you disagree with an earlier finding. They have their own field; the goal stays the user's words.

## 2. Brief

If the `vein` server lists `goal_start` and `review_brief`, use them. Outside a `vein-goal` loop, start a goal first and keep its `goal_id`:

```text
goal_start {"goal":"what the change is meant to do","token_cap":0}
```

Then open the review. Every field is required; leave a list or text empty when you have nothing.

```text
review_brief {"goal_id":"goal-12345678","edited_files":["src/a.ts"],"tests":[{"file":"src/a.test.ts","status":"failed","output":"end of the output"}],"graph":"the graph block","objections":""}
```

It returns a `task`, which is the whole prompt for the reviewer. The reviewer gets the brief from Vein with the id in it. If `untested` names test files, run them and call `review_brief` again.

Without these tools, fill in [BRIEF.md](BRIEF.md) as the prompt, and note the working tree now: `git status --porcelain` and `git diff HEAD | git hash-object --stdin`.

Send only that prompt. Your reasoning, your summary of the change and your confidence in it stay with you.

## 3. Start the reviewer

The reviewer is a new agent with no history from this conversation, and a new one for every round.

**Other provider, first choice** (needs T3's `delegate_task`):

1. Call `orchestrator_capabilities`. Pick a provider of the other kind (`codex` if you are Claude, `claudeAgent` if you are Codex) with `canRunChildTask` true and no `constraints`, among those the user's instructions allow.
2. Call `delegate_task` with `task` = the prompt, `target` = that `providerInstanceId` and `model`, `role: "review"`, `mode: "async"`. Wait to be woken, then read the answer with `task_status`.

**Otherwise** (no T3, or no such provider, or the delegate fails): start a fresh subagent on your own provider with the prompt as its whole task. In Claude Code that is the `Agent` tool with a type other than `fork`; in Codex, `spawn_agent` with `fork_turns: "none"`. Tell the user the review stayed on your provider and why.

Leave every file alone until the reply is recorded: a change during the review makes the round a fail.

## 4. Verdict

The reviewer records its own verdict. When it has finished, read what Vein recorded:

```text
goal_status {"goal_id":"goal-12345678"}
```

- `open_review` is still set: the reviewer finished without recording. Ask that same agent to call `goal_record`. If it is gone, call `review_brief` again and use a new reviewer.
- The reviewer answered `NO VEIN TOOLS`: call `review_read` with the review id yourself, give the text it returns to a fresh agent, and pass that agent's whole answer on unchanged with `goal_record {"review":"...","reply":"..."}`. Such a round is listed without a reviewer. Never do this for an agent that can record.

By hand, the reply passes only when all of these hold, and is a fail otherwise:

- it ends in one JSON verdict with `"pass": true` and the `review` id you put in the brief,
- no finding names a consequence,
- the working tree is as you noted it before the review.

Check each finding against the code before acting on it. Your report has four parts: the verdict, the findings you confirmed, the ones you rejected with the reason, and which provider reviewed.
