# Troubleshooting

Where this page says `vein`, run the program from where the installer put it:

| System | Command |
| --- | --- |
| Windows, in PowerShell | `& "$env:LOCALAPPDATA\Programs\Vein\vein.exe"` |
| Linux and macOS | `~/.local/bin/vein` |

Start with this one:

```text
vein service status
```

It prints `stopped`, or a line such as:

```text
running: version 0.1.0, pid 49888, up 5038 s, 3278 hooks seen
```

## The service is not running

Without the service, hooks do nothing and the tools answer that it isn't running. Your agent works as if Vein weren't installed. Start it with:

```text
vein service start
```

Install also sets up a scheduled task on Windows, a systemd user unit on Linux or a launchd agent on macOS, which starts the service when you log in. If you installed with `--no-service`, run the command in your own terminal. On Windows, a service started from inside an agent's shell ends with that shell.

On Linux the service stops when you log out, unless you run `loginctl enable-linger`.

If it stops again, look at the end of `logs/service.log` in the [data folder](settings.md#data-folder):

| The log says | What to do |
| --- | --- |
| `the database is in use; is another service running on this folder?` | Run `vein service stop`, which also ends service processes left over from earlier, then start it again |
| `the database comes from a newer Vein` | You started an older version. Use the newer one |
| `crashed 5 times in a minute, not starting it again` | [Report it](https://github.com/stormixlabs/vein/issues), with the lines above it |
| `this Windows cannot make a console without a window` | Nothing is broken. Before Windows 11 24H2, `git`, `npm` and language servers may flash a window |

If install says `vcruntime140.dll is missing`, install the Microsoft Visual C++ Redistributable (x64) and run it again.

## Hooks do nothing

Send your agent a message and run `vein service status` again. If the number of hooks seen went up, the hooks work. Many calls get no reply from Vein, because there is nothing to cut or add.

If the number stays the same:

1. Start a new session. A session that was open during the install doesn't have the hooks.
2. **On Codex,** type `/hooks` and trust Vein's six entries. Codex skips hooks you haven't trusted, without a message.
3. Check that `VEIN` isn't set to `0` where the agent runs.
4. If your agent uses its own home folder, [name that folder when you install](agents.md#setup).

One feature can be off on its own. See [Switches](settings.md#switches).

## Tools are missing or refused

- **Only `vein_hook` and `status` are listed:** the service was down when the session started. Start it, then start a new session.
- **Codex refuses the tools:** approve them when Codex asks. `codex exec` can't ask, so set [`default_tools_approval_mode`](agents.md#what-you-approve-on-codex).
- **The code graph is still being built:** the first time in a project, wait a few seconds and try again.
- **Definitions, references or renames fail:** those need a [language server](tools.md). For TypeScript, install needs `node` and `npm` on `PATH`. On Linux and macOS the service keeps the `PATH` from when you installed. If you added a language server's folder to `PATH` later, uninstall Vein and install it again.
- **`This edit was not checked for new errors`:** the language server was still starting. Later edits are checked. On a large Rust project the first start can take two minutes, because the dependencies are built first.

## Long results aren't cut on Codex

Most Codex calls run from a script, and a hook can't change those results. Vein adds context there but doesn't trim. [Claude Code and Codex](agents.md) has the details.

## Turn Vein off for a while

Set `VEIN=0` in the environment before you start the agent. Hooks then do nothing and no tools are listed. In PowerShell:

```powershell
$env:VEIN = '0'
```

On Linux and macOS:

```sh
export VEIN=0
```

This lasts until you close that terminal.

## Where things are kept

Everything is in the [data folder](settings.md#data-folder): `%LOCALAPPDATA%\vein` on Windows, `~/.local/share/vein` on Linux and `~/Library/Application Support/vein` on macOS, unless you set `VEIN_HOME`.

| What | Where | Kept for |
| --- | --- | --- |
| The service's log | `logs/service.log` | Until you delete it |
| Full text of results that were cut | `outputs/` | 7 days |
| What edits replaced, for `undo` | `undo/` | 7 days |
| Notes and goals | `vein.sqlite` | Notes until you delete them, the last 20 goals of a project |

Saved output can contain secrets. You can delete anything in `outputs/` yourself. [Architecture](architecture.md#data-folder) lists the whole folder.

## Uninstall

```text
vein uninstall          lists what would be removed
vein uninstall --yes    removes it
```

This takes Vein's hooks, tools and skills out of Claude Code and Codex, and removes the scheduled task, systemd unit or launchd agent. A settings file that nothing else changed gets its old bytes back. In Codex, the trust entries it saved for the hooks stay in `config.toml`.

Your notes and the rest of the data folder stay. To remove those too, delete the data folder and Vein's programs: `%LOCALAPPDATA%\Programs\Vein` on Windows, or `~/.local/lib/vein` and the link `~/.local/bin/vein` on Linux and macOS.

If uninstall can't read its manifest, name the homes yourself:

```text
vein uninstall --claude-home DIR --codex-home DIR
```

This one makes the changes without `--yes`, because you named the folders. Add `--dry-run` to see them first.
