# Changelog

## 0.1.0 (2026-12-30)

### Features

#### First release of Vein for Claude Code and Codex, on Windows, Linux and macOS.

**What works.** A code graph with search, callers, edits by name and rename as MCP tools. A map of the project at the start of a session, and hints as the agent works. Notes that later sessions recall, a review loop, and one-step undo. Long tool results are trimmed for Claude Code, with the full text kept on disk.

**Install.** On Windows x64, in PowerShell:

```powershell
irm https://vein.stormix.dev/install.ps1 | iex
```

On Linux x86-64 (glibc 2.35 or later) and macOS on Apple silicon:

```sh
curl -fsSL https://vein.stormix.dev/install.sh | sh
```

Both show what would change in Claude Code and Codex, and ask first. In Codex, type `/hooks` afterwards and trust Vein's hooks.

**Good to know.**

- Windows is where Vein has been used daily. Linux and macOS are new. On both, the automated checks and end-to-end run pass, but macOS has only been run on GitHub's build machines.
- In Codex's code mode, where the model runs tools from a script, nothing is trimmed. Codex still gets the added context and the tools.
- The programs are not signed.
- `cliproxy-cache` is a separate, optional plugin for CLIProxyAPI. The archive holds its guide.

**Fixed late, and included in 0.1.0.** With the service stopped, `vein hook` could quit before the agent had finished writing its message, which gave the agent an error. It now reads the whole message first.
