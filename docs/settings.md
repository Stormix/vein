# Settings

## Switches

Each feature has one switch. The order is:

1. `VEIN_<NAME>=0` or `=1` in the environment. Other values are ignored.
2. `settings.json` in the data folder.
3. The default.

```json
{ "trim": true, "hints": false }
```

The file is read at every hook, so changes apply at once. A file or value that can't be read counts as not set.

A hook brings the variables of the agent it runs in, so setting one before you start the agent changes that agent only. The service also reads its own, once, when it starts; they apply where the agent sets nothing.

| Name | Variable | Default | What it does | State |
| --- | --- | --- | --- | --- |
| `trim` | `VEIN_TRIM` | on | Cut long results | works |
| `noise` | `VEIN_NOISE` | on | Remove noise from shell output. Needs `trim` | works |
| `note` | `VEIN_NOTE` | on | Tell Claude that results are cut. Needs `trim` | works |
| `outline` | `VEIN_OUTLINE` | on | Long files return their start and an outline. Beside a shell read, only the outline is added | works; Codex gets the shell part |
| `ranges` | `VEIN_RANGES` | on | Grow a read range to whole definitions | works, Claude |
| `dedupe` | `VEIN_DEDUPE` | on | Leave out lines already read | works, Claude |
| `search` | `VEIN_SEARCH` | on | Add the graph's answer beside a search for names, and put the matches of a search made by hand in the graph's order | works |
| `search_deny` | `VEIN_SEARCH_DENY` | off | Answer by denying the search before it runs. Needs `search` | not tried in real use |
| `hints` | `VEIN_HINTS` | on | Name related files after reads and edits | works |
| `map` | `VEIN_MAP` | on | Ranked project map | works |
| `lookup` | `VEIN_LOOKUP` | on | Look up files and names in your message | works |
| `changed` | `VEIN_CHANGED` | on | List files changed since your last message, without those only Git wrote | works |
| `recall` | `VEIN_RECALL` | on | Add saved notes, and tell a new conversation when to save one | works |
| `bugfix_ranking` | `VEIN_BUGFIX_RANKING` | off | Files that often needed fixes rank higher in the map | works |
| `small_model` | `VEIN_SMALL_MODEL` | off | Ask a small model to sort search results, notes and errors. Needs an address, see [tools.md](tools.md#small-model) | tried with a stand-in model |
| `auto_scout` | `VEIN_AUTO_SCOUT` | off | Ask the agent to run the `vein-scout` skill before its first task | the note reaches the agent |
| `deps` | `VEIN_DEPS` | on | Let `look`, `search`, `outline` and `explore_code` read the packages the project depends on, and nothing else outside it | works |

[hooks.md](hooks.md) says what each one does at which moment.

Switches control hooks. They don't remove MCP tools. `deps` also counts for the tools; the service reads it from its own environment and from `settings.json`.

## Other variables

| Variable | Read by | What it does |
| --- | --- | --- |
| `VEIN=0` | `vein` | Hooks do nothing, and `vein mcp` lists no tools. `vein service` still works |
| `VEIN_HOME` | both programs | Data folder to use. `vein` and the service must see the same value |
| `VEIN_DEBUG=1` | `vein` | Print a few problems to stderr, such as a file it could not remove. It does not explain why a hook stayed silent |
| `VEIN_SERVICE` | `vein service start` | Path of the service program. By default `vein-service` beside `vein` |
| `VEIN_SKILLS` | `vein install`, `vein uninstall` | Folder holding the four skills. By default `skills` beside the programs, or one folder up |
| `LOCALAPPDATA`, `XDG_DATA_HOME`, `HOME` | both programs | Used to find the data folder |
| `USERPROFILE`, `HOME` | service | Your home folder is never indexed as a project |

## Data folder

`VEIN_HOME` if set, else:

| System | Folder |
| --- | --- |
| Windows | `%LOCALAPPDATA%\vein` |
| Linux | `$XDG_DATA_HOME/vein`, else `~/.local/share/vein` |
| macOS | `~/Library/Application Support/vein` |

If the variables for these are missing, it is a `vein` folder in the temp folder. On Linux and macOS only you can open the data folder.

[architecture.md](architecture.md#data-folder) lists what is in it.

Saved outputs can contain secrets, as agent transcripts can. They are deleted after 7 days.
