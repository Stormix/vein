# Contributing to Vein

You can help by reproducing a bug, trying a pull request, improving the docs or changing the code. Read the [AI contribution policy](AI_POLICY.md) first.

Vein is at version 0.1, so things will still change.

## Before you start

- **Security problems** go in a [private report](SECURITY.md), never a public issue.
- **Bugs** start with something you saw happen. Search [issues](https://github.com/stormixlabs/vein/issues) first, then use the [bug report form](https://github.com/stormixlabs/vein/issues/new?template=bug-report.yml).
- **New behavior** starts with a [feature request](https://github.com/stormixlabs/vein/issues/new?template=feature-request.yml). Wait for a maintainer to agree before you build a feature, a broad refactor or a new dependency.

## Rules for outside pull requests

These apply if you don't have write access. A [check](.github/workflows/external-pr-gate.yml) enforces them.

1. **Planned issue.** The pull request closes an issue in this repository that a maintainer has labeled `Planned`. Put `Closes #123` in the description.
2. **Three at a time.** You can have three pull requests open.
3. **Review note.** A description drafted by a coding agent starts with a [note](AI_POLICY.md#for-coding-agents) saying the change is unreviewed. Read the whole diff, then delete the note. A pull request that still has it after seven days is closed.

The check runs again when you edit the description or push.

## Setup

You need:

- Windows 10 or 11 on x86-64, Linux on x86-64, or macOS on Apple silicon.
- [Blood](https://github.com/anomalyco/blood) 0.0.22. The workspace is pinned to it.
- Clang 16 or newer. On Windows also `lld-link` and Visual Studio Build Tools with the C++ workload and a Windows SDK.
- Git with LF line endings, which `.gitattributes` sets.

The build downloads pinned source for the grammars, so it needs a network connection the first time.

## Make a change

- Solve one problem in each pull request, along with the docs it affects.
- Read [AGENTS.md](AGENTS.md) and [docs/architecture.md](docs/architecture.md). Only `packages/harness` knows about Claude or Codex. The `vein` program stays small.
- A hook never blocks the user's work and never approves a command.
- Add a [changeset](docs/releasing.md#write-a-changeset) for each change a user will notice.
- Submit code only if you wrote it or its license allows it. Add the notice to [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) and the text to `licenses/`.

## Check your work

From the repository root:

```text
blood test packages/<name>           one package
blood run veindev.main -- check      tests, types and lint
blood run veindev.main -- e2e        both programs against a temporary data folder
```

Don't test against your own agent setup or your real data folder. Set `VEIN_HOME` to a temporary folder.

## Open the pull request

Use a [Conventional Commits](https://www.conventionalcommits.org/) title, such as `fix(output): keep the last lines of a long build log`. Target `main` and fill in the template.

## License

Vein is licensed `AGPL-3.0-only`. By opening a pull request, you agree to license your contribution under the same terms. Third-party code keeps [its own license](THIRD-PARTY-NOTICES.md).
