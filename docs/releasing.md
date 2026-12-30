# Releasing Vein

Vein ships both programs together under one version. `vein version` prints it, from [protocol.blood](../packages/protocol/protocol.blood). Each `package.blood` carries the same number.

## Write a changeset

For each change a user will notice, add a short Markdown file with the code, such as `.changeset/search-finds-methods.md`. Say what the user can do or what now works.

```markdown
---
default: patch
---

Search now finds methods by name.
```

Use the key `default`. While Vein is on 0.x:

| Type | When to use it | From 0.1.0 |
| --- | --- | --- |
| `patch` | A fix or a speed-up | 0.1.1 |
| `minor` | A new feature | 0.1.1 |
| `major` | Something the user has to change. Say how. | 0.2.0 |

Skip docs, tests, build tooling and refactors with no user impact. Commit titles don't affect release notes.

## What a release holds

| Asset | For |
| --- | --- |
| `vein-<version>-windows-x86_64.zip` | Windows x64 |
| `vein-<version>-linux-x86_64.tar.gz` | Linux x86-64, glibc 2.35 or later |
| `vein-<version>-macos-arm64.tar.gz` | macOS on Apple silicon |
| `cliproxy-cache-<version>-windows-x86_64.zip` | The [cache plugin](cache-plugin.md), as `cliproxy-cache.dll` |
| `cliproxy-cache-<version>-linux-x86_64.tar.gz` | The same, as `cliproxy-cache.so` |
| `cliproxy-cache-<version>-macos-arm64.tar.gz` | The same, as `cliproxy-cache.dylib` |
| `SHA256SUMS.txt` | One line per archive, `<sha256>  <file name>`, with LF line endings |

`install.ps1` and `install.sh` on the site find their archive through `SHA256SUMS.txt`, so keep these names. CLIProxyAPI takes a plugin's ID from its file name, so the library keeps its name too.

`blood run veindev.main -- release` builds the Vein archive of the system it runs on, in `dist/release`. Each archive holds its license, third-party notices and `licenses/`. The plugin's version is in `plugins/cliproxy-cache/main.go`.

To try the whole build without publishing, run the Release workflow by hand in Actions.

## Prepare a release

Install [Knope 0.24.0](https://github.com/knope-dev/knope/releases/tag/knope/v0.24.0). Start on `main` with a clean working tree.

1. Run `knope prepare --dry-run` and compare the notes with the changes since the last tag.
2. Run `knope prepare`. It updates the versions listed in [knope.toml](../knope.toml), writes `CHANGELOG.md`, deletes the used changesets and stages the result. It creates no commit or tag.
3. Run `blood run veindev.main -- check` and `blood run veindev.main -- e2e`.
4. Commit, for example `chore(release): prepare Vein 0.2.0`.
5. Tag that commit `vX.Y.Z`, then push `main` and the tag. The tag starts the release.

The first release keeps the version already in the files. Use `knope prepare --override-version 0.1.0` for it.

When you add a package, add its `package.blood` to `knope.toml`, or its version is left behind.

## What happens after the push

[Release](../.github/workflows/release.yml) runs for tags starting with `v`. It checks that the tag is on `main`, runs the checks and the end-to-end run on Windows, Linux and macOS, builds the packages and the cache plugin, and checks that the names match the tag. It then publishes the archives and `SHA256SUMS.txt` with that version's section of `CHANGELOG.md` as notes.

The programs are unsigned.

## If a release fails

- For a temporary build or upload failure, rerun the failed jobs in Actions.
- If an upload left a draft or half a release, delete that release in GitHub and rerun the publish job.
- If the code or notes need a fix, prepare a higher version. Don't move a published tag.

## Refresh third-party notices

When a pinned version changes, or something new is built into the programs, copy its license text from the new pinned revision into `licenses/` and update [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md). This covers Blood and its packages, tree-sitter, each grammar and the script engine.
