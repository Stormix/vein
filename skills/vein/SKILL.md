---
name: vein
description: How to use Vein's code graph, search, edit, check and memory tools. Use when exploring, changing or checking code in a repository where the `vein` MCP server's tools are listed, and before you brief a subagent or a council on code.
---

# Vein

The `vein` MCP server answers from a graph of this repository. Reach for it before reading files or searching text.

## Which tool

| You want | Tool |
| --- | --- |
| Where something is defined | `find_symbol` |
| What calls it, or what it calls | `callers` |
| Go to a definition, every use | `definition`, `references` |
| The important files for a task | `map` with `query` |
| The shape of a large file | `outline`, then read only those lines |
| One definition, whole | `look` with `symbol` and `whole` |
| Importers, dependents, files that change together | `graph_query` |
| Text, not a name | `search` |
| Change a definition, rename, move, delete safely | `edit_symbol`, `rename`, `move_symbol`, `safe_delete` |
| Rewrite a pattern, tidy imports, take an edit back | `edit_pattern`, `extract`, `organize_imports`, `undo` |
| How to test, lint, build, and what failed | `detect_checks`, `run_check` |
| Several things at once: searches with context, whole definitions, line ranges, file names, folders, `git log`, `git diff` | `look`, all in one call |
| Steps that need what another found: search, read around each hit, callers of what encloses it | `explore_code`, one script |
| Keep or find a lesson about this project | `remember`, `recall` |

- A caller marked as a guess comes from the name alone. Open it before you rely on it.
- A tool that says it is not available in this build, or that the service is down, leaves you your own tools. Carry on with them.
- Save a note with `remember` when the user decides or corrects something, or when a trap cost you time. Notes only come back if someone saved them.
- Cut output says how to ask for less. Ask narrower rather than reading the saved file whole.

## Graph context for another agent

A subagent or council delegate starts without your context. Before you send its brief:

1. Call `map` with `query` set to the task in one sentence.
2. For each function, class, type or file the task or the user names: call `find_symbol`, then `callers` for the ones it may change.
3. Append to the brief, outputs copied as returned:

```
## Code graph
Computed facts about this repository. Start from them; search only for what they leave out.
<map output>
<find_symbol and callers output, one block per name>
```

This applies to any council or multi-agent review skill (such as `council`) too: every delegate gets the same block. When the tools are not listed, send the brief without it and say so.
