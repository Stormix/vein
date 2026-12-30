# Troubleshooting

Run the commands here in the folder that holds `vein.exe`. In PowerShell, write `.\vein.exe` where this page says `vein`.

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

If you installed without the scheduled task, run this in your own terminal. A service started from inside an agent's shell ends with that shell. The task that `vein install` makes avoids this and also starts the service when you log on.

If it stops again, look at the end of `logs/service.log` in the [data folder](settings.md#data-folder):

| The log says | What to do |
| --- | --- |
| `the database is in use; is another service running on this folder?` | Run `vein service stop`, which also ends service processes left over from earlier, then start it again |
| `the database comes from a newer Vein` | You started an older version. Use the newer one |
| `crashed 5 times in a minute, not starting it again` | [Report it](https://github.com/Stormix/vein/issues), with the lines above it |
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
- **Definitions, references or renames fail:** those need a [language server](tools.md). For TypeScript, install needs `node` and `npm` on `PATH`.
- **`This edit was not checked for new errors`:** the language server was still starting. Later edits are checked. On a large Rust project the first start can take two minutes, because the dependencies are built first.

## Long results aren't cut on Codex

Most Codex calls run from a script, and a hook can't change those results. Vein adds context there but doesn't trim. [Claude Code and Codex](agents.md) has the details.

## Turn Vein off for a while

Set `VEIN=0` in the environment before you start the agent. Hooks then do nothing and no tools are listed. In PowerShell:

```powershell
$env:VEIN = '0'
```

This lasts until you close that terminal.

## Where things are kept

Everything is in `%LOCALAPPDATA%\vein`, or in `VEIN_HOME` if you set it.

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

This takes Vein's hooks, tools and skills out of Claude Code and Codex, and removes the scheduled task. A settings file that nothing else changed gets its old bytes back. In Codex, the trust entries it saved for the hooks stay in `config.toml`.

Your notes and the rest of the data folder stay. To remove those too, delete `%LOCALAPPDATA%\vein` and the folder with `vein.exe`.

If uninstall can't read its manifest, name the homes yourself:

```text
vein uninstall --claude-home DIR --codex-home DIR
```

This one makes the changes without `--yes`, because you named the folders. Add `--dry-run` to see them first.
