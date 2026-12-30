# Vein

Vein gives Claude Code and Codex a code graph, tools, hints, memory and a review loop. It is a Blood workspace, pinned to Blood 0.0.22.

- Read the `blood` skill before you write or run Blood.
- `packages/harness` is the only place that knows about Claude or Codex. Everything else works for both.
- `vein.exe` runs on every tool call, so keep it small. Grammars, language servers and SQLite live only in the service.
- A hook never blocks the user's work. On an error, a timeout or a missing service, the agent gets its normal behavior.
- A hook never approves a command.
- Write only to `%LOCALAPPDATA%\vein`, apart from edits an agent asks for.
- Keep transcripts, private code, plans, research and comparisons with other products out of the repo. The published comparison pages, in `apps/web/src/data/compare.ts`, are the one exception. They use only public sources.
- Write original code. Don't copy code from other products.
- Get explicit permission before you push or publish.
