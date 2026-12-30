---
name: vein-scout
description: Send a cheap agent to explore the repository before a task and report which files, callers and tests matter. Use when the user asks to scout, when Vein's context says the automatic scout is on, or before a change in code you have not read that spans several files.
---

# Vein scout

One cheap, read-only look before you start. If you are the scout, explore and report: do not scout again.

## 1. Brief

If the `vein` server lists `scout_brief`, call it and send its `brief` unchanged.

```text
scout_brief {"task":"the user's request","graph":"the graph block, or empty"}
```

Otherwise write:

```
Explore the repository for the task below so another agent can start on it. Read only.

## Task
~~~~
<the user's request, in their words>
~~~~

## Code graph
~~~~
<the graph block from the `vein` skill's "Graph context for another agent"; leave out when the tools are missing>
~~~~

## Report, in under 40 lines
1. The files to change, each with the line range and why.
2. What calls or imports them and would be affected.
3. The tests that cover them and the command that runs them.
4. What you could not find. Do not propose a solution.
```

## 2. Start a cheap agent

Use the cheapest model on offer: a Haiku on Claude, a Luna or mini on Codex. Either provider will do.

- On your own provider: your subagent tool with that model (`Agent` with `model: "haiku"` in Claude Code; `spawn_agent` in Codex).
- In T3, for the other provider or when your subagent tool can't set the model: `orchestrator_capabilities`, then `delegate_task` with `role: "research"` and that `target`. Take a provider the user's instructions allow.
- When no cheap model can be picked, use your own subagent's default and say so.

## 3. Use the report

Open the named lines before you edit them: the report is a lead, not a fact.
