# Security policy

## Report a vulnerability privately

Email [hello@stormix.co](mailto:hello@stormix.co) with “Vein security” in the subject. If the [Security tab](https://github.com/stormixlabs/vein/security) shows **Report a vulnerability**, you can use that form instead.

Keep the details out of public issues and pull requests until you and the maintainer have agreed on disclosure. Include what you can of the following.

- The output of `vein version`, or the commit you built.
- Your operating system and its version, and the agent and its version.
- What an attacker needs and what they gain.
- Steps to reproduce with made-up data, and logs with private data removed.

Don't send live credentials or private code. If a secret leaked, revoke it before you report.

## Supported versions

Fixes go into the latest release and `main`. Older releases do not get separate updates.

## What Vein trusts

These are the boundaries Vein keeps. A way around one of them is worth reporting.

- **Local service.** The background service listens on `127.0.0.1` only. Every request needs the token in `service.json`, which is new each time the service starts. Any program that can read your files can read that token, so it does not protect you from software already running as you.
- **Commands.** A hook never approves a command. If a hook fails, times out or finds no service, the agent behaves as it would without Vein.
- **Saved output.** Vein can save the full text of output it cut. That text can contain secrets, just as agent transcripts can. It is deleted after 7 days.
- **Where it writes.** Data stays in the [data folder](docs/settings.md#data-folder), or in `VEIN_HOME` when set. Vein writes elsewhere only for edits an agent asks for, and when you run `vein install` or `vein uninstall`: the agents' settings files, Vein's skills and one scheduled task, systemd user unit or launchd agent. The site's installer also puts the programs in `%LOCALAPPDATA%\Programs\Vein`, or in `~/.local/lib/vein` with a link in `~/.local/bin`.
- **What it reads.** To learn which files belong together, the service reads the transcripts of finished sessions in the Claude Code and Codex homes Vein is installed in. It keeps file names and single words from searches and messages, on your machine only.
- **Copies of your settings.** `vein install` keeps a copy of each file it changes, beside that file, as `<file>.vein-backup`. A settings file can hold tokens, so the copy is readable only by you, and `vein uninstall` deletes it.
- **Downloads.** `vein install` fetches fixed versions of `typescript` and `typescript-language-server` with npm into the data folder, without running their install scripts.
- **The manifest.** `vein uninstall` does not trust `manifest.json`: it only touches files and the task that install could have made.
- **Your code.** Files, comments and tool output can contain text written to steer an agent. Review what your agent does after reading something from another person.

## Downloads

Get Vein from [GitHub Releases](https://github.com/stormixlabs/vein/releases) and compare the file with `SHA256SUMS.txt`. The programs are unsigned, so your system may warn you. The checksum detects a damaged or altered download, but it does not prove who built it.
