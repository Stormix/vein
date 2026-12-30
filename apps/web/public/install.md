# Install Vein

Instructions for a coding agent that sets up Vein for its user. Vein gives Claude Code and Codex a code graph, tools, shared notes and a review loop. It runs on the user's machine.

## Before you start

- Vein only runs on Windows x64. On macOS, Linux or Windows on Arm, tell the user it isn't supported yet and stop.
- Tell the user what you are about to do. Vein changes the settings of Claude Code and Codex, so they have to agree to step 2.

## 1. Download and preview

Run this in PowerShell:

```powershell
irm https://vein.stormix.dev/install.ps1 | iex
```

It downloads the latest release, checks its hash and unpacks it to `%LOCALAPPDATA%\Programs\Vein`. Then it lists what Vein would change. Run by an agent, it stops there.

If it says there is no release yet, or that something is missing, tell the user what it said and stop. Don't look for another download.

## 2. Ask, then install

Show the user the list and ask if they want these changes. Only if they agree, run:

```powershell
& "$env:LOCALAPPDATA\Programs\Vein\vein.exe" install --yes
```

## 3. Hand over

Tell the user:

- To start a new session. The one you are in doesn't have Vein yet.
- In Codex, to type `/hooks` and trust Vein's hooks. Codex skips them until then. It also asks once before it uses Vein's tools.
- That this takes everything out again: `& "$env:LOCALAPPDATA\Programs\Vein\vein.exe" uninstall --yes`

Don't approve hooks or tools for the user, and don't edit Vein's entries in the settings files by hand.

More: https://vein.stormix.dev/docs/agents/
