---
name: extend-vein
description: Add a language grammar or a hook to Vein. Use when adding a tree-sitter language, or when Vein should act on a new agent event or field.
---

# Extend Vein

Read `AGENTS.md`, `docs/architecture.md` and the `blood` skill first. Verify with the `verify-vein` skill.

## Add a grammar

1. Add a pinned source to `tools/veindev/grammars.blood`: repo, tag or commit, and the SHA-256 of the archive. Then run `blood run veindev.main -- grammars`.
2. Add its C files to `packages/grammars/package.blood`.
3. Register it in `packages/grammars/c/shim.c`.
4. In `packages/grammars`, add its query set to `queries.blood` and wire the language in `grammars.blood` and `treesitter.blood`.
5. Test it in `grammars_tests.blood` with made-up source.
6. Copy the license from the pinned revision into `licenses/grammars/` and add a row to `THIRD-PARTY-NOTICES.md`.

## Add a hook

1. Add a made-up hook message to `tests/fixtures/hooks/`.
2. Parse it and write the reply in `packages/harness`. Nothing else knows Claude's or Codex's JSON.
3. If the shared types need a field, add it in `packages/protocol`. Never remove or rename one.
4. Decide what to do in `packages/hooks`, the same way for both agents.
5. Test the parse, the reply and the decision.

A hook never blocks and never approves a command. On any error it prints nothing and exits 0. Keep `apps/cli` depending on `protocol` and `harness` only.
