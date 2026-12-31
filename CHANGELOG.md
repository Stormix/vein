# Changelog

## 0.1.1 (2026-12-31)

### Features

- The `cliproxy-cache` plugin, now 0.1.1, tells compactions and expired caches apart from cache misses it can't explain.
- `explore_code` replaces `run_script`, whose name still works. A script can search, read around each match and look up callers. It can only read, so use the edit tools for changes.
- The new `look` tool runs up to 20 searches, file reads, folder listings and Git questions in one call.
- When an agent searches for a name in the shell or with `Grep`, Vein says where it is defined. This works inside longer command lines, in searches of some folders only, and for `a|b`.
- Matches from an agent's own search come back with the most relevant files first, along with the call to Vein that does the same.
- `look`, `search`, `outline` and `explore_code` can read the source of the Rust and Go packages a project depends on, with paths such as `dep:serde/src/lib.rs`.
- New conversations are told to save decisions, corrections and traps as notes for later sessions.
- `search` takes several files, folders and globs in `paths`.
- Claude Code gets Vein's most useful tools up front, so it no longer has to look them up first.

### Fixes

- `\d` in a search pattern matches digits. It used to match the letter d.
- A new conversation no longer starts with the log of another one.
- Git worktrees share notes with their main checkout, and the notes stay when a worktree is deleted. Notes saved in a worktree with 0.1.0 stay with that worktree.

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
