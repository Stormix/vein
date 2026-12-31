<div align="center">
  <img src="apps/web/public/favicon.svg" alt="" width="68" height="68">
  <h1>Vein</h1>
  <p>A code graph for Claude Code and Codex.<br>See what's attached before you pull.</p>

[![Check](https://github.com/stormixlabs/vein/actions/workflows/check.yml/badge.svg)](https://github.com/stormixlabs/vein/actions/workflows/check.yml)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-df1f3a)](LICENSE)
[![MCP server](https://img.shields.io/badge/MCP-34_tools-f4f0ee)](docs/tools.md)

[Website](https://vein.stormix.dev) · [Install Vein](#install-vein) · [Try it](#try-it-with-an-agent) · [What works](tests/e2e/coverage.md) · [Documentation](#documentation)

</div>

<a href="docs/media/vein.mp4"><img src="docs/media/vein.gif" alt="A knitted swatch reading LGTM unravels when one thread is pulled. The text says: See what's attached before you pull." width="100%"></a>

<p align="center"><a href="docs/media/vein.mp4">Watch the film with sound</a> (65 seconds)</p>

> [!WARNING]
> Vein is a work in progress. Expect bugs, and breaking changes between releases. If something goes wrong, [open an issue](https://github.com/stormixlabs/vein/issues).

## Install Vein

On **Windows x64**, in PowerShell:

```powershell
irm https://vein.stormix.dev/install.ps1 | iex
```

On **Linux x86-64** (glibc 2.35 or later) and **macOS on Apple silicon**:

```sh
curl -fsSL https://vein.stormix.dev/install.sh | sh
```

The installer downloads the latest release, checks its hash, lists what would change in Claude Code and Codex, and asks before it changes anything there. Then start a new session.

- Windows needs the Microsoft Visual C++ Redistributable (x64). Windows 11 24H2 or later is recommended, because older versions may flash a console window.
- Linux and macOS are new, and the macOS installer has never been run on a user's Mac. See [what was tested](docs/agents.md#what-was-tested).
- The programs are unsigned.

You can also [build Vein from source](#build-from-source).

**Claude Code** asks before it uses Vein's tools, as it does for any MCP server. **Codex** needs two approvals, once each: the hooks, in `/hooks`, and the tools, when it first asks. [Setup](docs/agents.md#setup) covers other home folders and setting it up by hand.

`vein uninstall --yes` takes everything out again. [Uninstall](docs/troubleshooting.md#uninstall) says where to find `vein` on each system. A settings file that nothing else changed gets its old bytes back.

## Try it with an agent

Open a project in Claude Code or Codex and paste this prompt. Replace `applyDiscount` with one of your functions.

```text
Use Vein's callers tool to find everything that calls applyDiscount.
Tell me which callers are confirmed and which are guesses.
```

Vein's reply looks like this.

```text
callers of applyDiscount at src/price.ts:1
src/cart.ts:4 confirmed
src/checkout.ts:4 confirmed
test/price.test.mjs:5 guess (matched by name)
```

**Confirmed** means a language server checked it. **Guess** means only the name matches.

Next, tell one agent “Remember in Vein that discounts are applied before tax.” Open the same project in the other agent and ask what Vein knows about discounts. Both read the same notes.

## How it works

- **Ask before you change.** Vein indexes your project in the background. Your agent can ask who calls a function, and your first message comes with a ranked map of the code.
- **One call, not twenty.** Agents pack several searches and file reads into each shell command. `look` takes the same list of steps in one call, and `explore_code` runs a script when one step needs what another found. On one read-only question about a Rust project, Claude Code went from about 20 shell commands to none, and Codex from 16 to 1. [How that was counted](docs/measuring.md#tool-use).
- **Hear about mistakes early.** New errors go back to the agent with the edit that caused them. `undo` takes the edit back.
- **Read less.** Vein keeps the start and end of long output and saves the full text for 7 days. In a [replay](docs/measuring.md) of 14 days of one developer's Claude Code sessions, that cut tool output by 16.6%.
- **Pick up where you left off.** Notes are shared between Claude Code and Codex, and a running log of each chat survives compaction.
- **Get a second opinion.** The `vein-goal` skill has a fresh agent review the work before it counts as done. Goals are saved, so you can pick one up after a restart.

Vein also works when you run them in [T3 Code](https://t3.codes).

Vein works on both agents, but not equally. Most Codex calls run from a script, and Vein can't shorten those results. See [what differs](docs/agents.md) and [what works in real use](tests/e2e/coverage.md).

Vein can't block your agent. If the service is stopped or slow, the agent gets its normal result, after at most 1.5 seconds, or 1.9 after an edit. Most hooks take well under 50 ms. Vein never approves or rewrites a command. The service listens on `127.0.0.1` only and keeps its data in [one folder of yours](docs/settings.md#data-folder). Saved output can contain secrets, as agent transcripts can. Set `VEIN=0` to turn the hooks and tools off.

## Build from source

You need [Blood](https://github.com/anomalyco/blood) 0.0.22 and Clang 16 or newer. Windows also needs `lld-link` and the Visual Studio Build Tools with the C++ workload and a Windows SDK. From the repository root, run this in PowerShell:

```powershell
blood run veindev.main -- build
Copy-Item skills dist -Recurse -Force
```

Or on Linux and macOS:

```sh
blood run veindev.main -- build
cp -R skills dist/
```

The first build downloads pinned source for the grammars. Both programs and `skills` are then in `dist`. Move that folder somewhere permanent. From there, `vein install` lists what would change, and `vein install --yes` makes the changes.

## Documentation

| I want to… | Guides |
| --- | --- |
| Set up Claude Code or Codex | [Setup and differences](docs/agents.md) · [Settings](docs/settings.md) |
| Fix a problem | [Troubleshooting](docs/troubleshooting.md) |
| Use another MCP client | [Tools without the hooks](docs/tools.md#other-mcp-clients) · [Examples](examples) |
| See what an agent can ask for | [Tools](docs/tools.md) |
| Know what happens on each tool call | [Hooks](docs/hooks.md) |
| Find out what breaks your prompt cache | [Plugin for CLIProxyAPI](docs/cache-plugin.md) |
| Check what works | [Real use, on both agents](tests/e2e/coverage.md) · [Measuring](docs/measuring.md) |
| Understand the code | [Architecture](docs/architecture.md) |

## Development

Run these from the repository root.

| Command | What it does |
| --- | --- |
| `blood run veindev.main -- build` | Build both programs into `dist`. |
| `blood run veindev.main -- check` | Run the tests, types and lint. |
| `blood run veindev.main -- e2e` | Run both programs, install and uninstall against temporary folders. |
| `blood run veindev.main -- release` | Write the archive and its hash to `dist/release`. |

### Source map

Vein is two programs and a set of libraries in one [Blood workspace](workspace.blood). The [website](apps/web/README.md) has its own packages and doesn't need Blood.

<details>
<summary>Explore the packages</summary>

| Package | What it does |
| --- | --- |
| [cli](apps/cli) | `vein.exe`, the small program that runs on every hook |
| [service](apps/service) | `vein-service.exe`, which runs in the background and holds everything heavy |
| [protocol](packages/protocol) | Messages between the two programs |
| [harness](packages/harness) | The only code that knows Claude's or Codex's JSON |
| [hooks](packages/hooks) | What to do at each hook, the same for both agents |
| [output](packages/output) | Caps on tool output, noise removal and saved full output |
| [context](packages/context) | The project map, prompt lookup, hints and changed files |
| [graph](packages/graph) | Symbols, links, ranking, duplicates and dead code |
| [history](packages/history) | Git history and past sessions |
| [grammars](packages/grammars) | Tree-sitter bindings and queries for each language |
| [lsp](packages/lsp) | Language servers |
| [edit](packages/edit) | Edits by name, patterns, rename, undo and new errors |
| [checks](packages/checks) | Finding and running a project's tests, lint and build |
| [script](packages/script) | The JavaScript sandbox |
| [memory](packages/memory) | Notes, recall and the running log |
| [review](packages/review) | Goal loop rules and verdicts |
| [decide](packages/decide) | Questions to the optional small model |
| [tools](packages/tools) | The MCP tools, built from the packages above |
| [store](packages/store) | SQLite and the data folder's layout |

</details>

### Releases

Add a [changeset](docs/releasing.md#write-a-changeset) with each change a user will notice. [Releasing](docs/releasing.md#prepare-a-release) explains how to prepare a version and publish it.

## Contributing

Read the [contribution guide](CONTRIBUTING.md) and [AI policy](AI_POLICY.md). Report vulnerabilities [privately](SECURITY.md).

## License

Copyright © 2026 [Stormix](https://github.com/Stormix) and Vein contributors. Vein is licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`). See [third-party notices](THIRD-PARTY-NOTICES.md) for dependencies.
