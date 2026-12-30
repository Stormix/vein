---
name: vein-goal
description: Work towards a goal in rounds, each judged by a fresh reviewer, until it passes or a stop rule ends the loop. Use when the user asks for a goal loop, or to keep working until a review passes.
---

# Vein goal loop

Work, have it reviewed by `vein-review`, fix, repeat. The stop rules decide when it ends, not you.

## Start

If the `vein` server lists `goal_start`, call it with the goal in the user's words; the goal does not change later. Keep the `goal_id` and follow each step's `instruction`. Read the `goal_files` it names before working.

```text
goal_start {"goal":"what the user wants done","token_cap":0}
```

`token_cap` limits what the reviewers use together, in uncached input and output tokens; 0 means 500,000. Set it only when the user names a limit.

If the tool is not listed, follow [BY-HAND.md](BY-HAND.md) for the same rules. To pick up a goal after a restart, call `goal_status`: without an id it lists this project's goals.

## Each round

1. Do the work, or fix the confirmed findings of the last verdict.
2. Run one round of the `vein-review` skill. A finding you believe is wrong still counts: put your reason in the next brief's `objections` and let the next reviewer judge.
3. Call `goal_status` with the `goal_id`. It has the verdict Vein recorded and the next `step`: do what its `instruction` says. When `step.stop` is set, the loop is over.

Escalation, as the steps will say:

- **Stronger reviewer** (from review 3): the provider's strongest model at high effort.
- **Stronger coder** (from round 4): hand the fix to a subagent on the strongest model, with the goal, the findings and the graph block.
- **Rethink** (round 5): write down a different approach and why the last one kept failing, before you edit.

## End

Report: passed or the stop reason, rounds used, the last verdict's open findings, any round without a `reviewer` in `goal_status` (its verdict went through you), and whether any review stayed on your own provider.

## What the tools do not enforce

Vein hands the brief to the reviewer itself, and once another agent has opened a review it refuses a verdict from you. It cannot see whether you chose a strong or cheap reviewer, what else you told it, or whether it stayed read-only. If no other agent opens the review, a verdict you record is accepted, but listed without a reviewer. Rounds it cannot count are listed as `uncounted_rounds` and do not use up the token cap.
