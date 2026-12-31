# Prompt-cache plugin

An optional plugin for [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI). When a request misses the prompt cache, it names what changed since the previous request of the same conversation. It is separate from Vein's two programs, and neither needs the other.

## What it does

A provider caches a request from its start. When something near the start changes, everything after it is read again at full price.

![A Claude request is cached from its start: tools, then system, then messages. An edited message loses the cache from that message on. An added tool loses almost all of it.](media/cache-miss.svg)

The plugin compares each request with the one before it and reads the token counts in the answer. When much less came from the cache than the previous request left there, it lists what changed. It covers Claude (`/v1/messages`) and Codex (`/v1/responses`, over HTTP and WebSocket).

It only reports: it never changes or blocks a request. It never stores prompt text: it keeps hashes, token counts and short labels, such as tool and model names, in memory only. It writes no files and sends nothing anywhere.

## What you need

- **CLIProxyAPI v8.1.31 or later.** The plugin was run on v8.1.39. Downloads with `no-plugin` in their name can't load plugins, and a Linux proxy you build yourself needs CGO.
- **A management key** in the proxy's config. The findings can't be read without one.
- **To build it yourself:** Git, Go 1.26.10 or later, and a C compiler such as GCC.
- **On Linux:** glibc 2.34 or later where the proxy runs.

## 1. Get the plugin

### Download it

Take the archive for your system from the [latest release](https://github.com/stormixlabs/vein/releases/latest). The plugin inside already has the right name.

| Archive | File inside |
| --- | --- |
| `cliproxy-cache-<version>-windows-x86_64.zip` | `cliproxy-cache.dll` |
| `cliproxy-cache-<version>-linux-x86_64.tar.gz` | `cliproxy-cache.so` |
| `cliproxy-cache-<version>-macos-arm64.tar.gz` | `cliproxy-cache.dylib` |

Compare the archive's SHA-256 hash with its line in `SHA256SUMS.txt` on the same release, then unpack it. `Get-FileHash <archive>` prints the hash in PowerShell, `sha256sum <archive>` on Linux and `shasum -a 256 <archive>` on macOS.

### Or build it

```text
git clone https://github.com/stormixlabs/vein
cd vein/plugins/cliproxy-cache
```

On Windows, in PowerShell:

```powershell
$env:CGO_ENABLED = '1'
go build -trimpath -ldflags='-s -w' -buildmode=c-shared -o cliproxy-cache.dll .
```

On Linux:

```bash
CGO_ENABLED=1 go build -trimpath -ldflags="-s -w" -buildmode=c-shared -o cliproxy-cache.so .
```

Build on the system the proxy runs on. Go also writes a `cliproxy-cache.h`, which you don't need.

## 2. Put it in the plugin folder

Copy the file into a folder named `plugins` in the folder the proxy runs in. Keep its name, because the proxy uses it as the plugin's ID. `plugins/<os>/<arch>` works too, for example `plugins/linux/amd64`.

With the proxy's own `docker-compose.yml`, that is the `plugins` folder beside the compose file.

## 3. Turn it on

Add this to the proxy's `config.yaml`. If it already has a `plugins:` section, add the lines to that one.

```yaml
plugins:
  enabled: true
  dir: "plugins"
  configs:
    cliproxy-cache:
      enabled: true
```

A running proxy picks up the change within a few seconds, without a restart. If yours doesn't, restart it.

You also need the management key. If you have none, set one in the same file. The proxy replaces it with a hash, so keep a copy.

```yaml
management:
  secret-key: "<your management key>"
```

Config files from before v8 call that section `remote-management`.

## 4. Check that it loaded

The proxy's log has two lines about it:

```text
pluginhost: plugin loaded plugin_id=cliproxy-cache path=plugins\cliproxy-cache.dll
pluginhost: plugin registered plugin_id=cliproxy-cache plugin_name=cliproxy-cache version=0.1.0 path=plugins\cliproxy-cache.dll
```

Then ask for the findings. In PowerShell, write `curl.exe` instead of `curl`.

```text
curl -H "Authorization: Bearer <management key>" http://127.0.0.1:8317/v0/management/plugins/cliproxy-cache/findings
```

A plugin that has seen no requests yet answers:

```json
{"version":"0.1.0","since":"2026-12-30T00:49:41.7310803Z","compared":0,"misses":0,"skipped":0,"errors":0,"findings":[]}
```

| You get | What to do |
| --- | --- |
| `404` | The plugin isn't loaded, or the proxy has no management key. Look for `pluginhost` in the log, and check the file's name and `enabled: true` in both places |
| `401` | The management key is missing or wrong |
| `compared` stays 0 | No Claude or Codex request was answered through this proxy since it loaded |

## 5. Read the findings

Use your agent through the proxy for a while, then ask again. This answer is from a test of version 0.1.0, which did not yet report `session`, `input_tokens` and the message counts, against a stand-in provider, after the second system block changed in the middle of a conversation:

```json
{
  "version": "0.1.0",
  "since": "2026-12-30T00:54:52.0403116Z",
  "compared": 4,
  "misses": 1,
  "skipped": 0,
  "errors": 0,
  "findings": [
    {
      "at": "2026-12-30T00:54:56.445915Z",
      "provider": "claude",
      "model": "claude-sonnet-5-6",
      "conversation": "a66af017c77de25c",
      "changes": [{ "kind": "system-changed", "label": "system block 2" }],
      "account": "c5878b1479e75ff7",
      "expected_cached_tokens": 1926,
      "cache_read_tokens": 847,
      "idle_seconds": 0,
      "expired": false
    }
  ]
}
```

Here 1,926 tokens should have come from the cache and 847 did.

| Field | Meaning |
| --- | --- |
| `since` | When the plugin was loaded. Everything below counts from then |
| `compared` | Answered requests it has seen |
| `misses` | Requests that read at least a tenth less from the cache than expected |
| `skipped` | Events it dropped because it was behind |
| `errors` | Its own failures |
| `findings` | The last 40 misses it could name, newest first |

In each finding:

| Field | Meaning |
| --- | --- |
| `at` | When the request arrived, in UTC |
| `provider`, `model` | Where it went, and the model the client asked for |
| `session` | A hash. Findings with the same one came from one client session |
| `conversation` | A made-up ID. Findings with the same ID belong to one conversation |
| `changes` | What was different from the previous request, see below |
| `account` | The account that answered, by the `auth_index` the proxy's management API uses. It is not a key |
| `expected_cached_tokens` | What the previous request left in the cache |
| `cache_read_tokens` | What this request read from it |
| `input_tokens` | The whole input of this request |
| `previous_messages`, `messages` | How many messages the previous request and this one had |
| `idle_seconds` | Time since the previous request |
| `expired` | `true` when the conversation was idle longer than its cache lives. It would have missed anyway |

Two things in a finding are measured: the cache read less, and the request changed. That the change caused the loss is a conclusion. With several changes in one finding, any of them can be the cause. When `misses` is higher than the number of findings, the rest had no change the plugin could see and lost fewer than 20,000 tokens, or the client went back to an earlier point.

## 6. Fix the cause

| Kind | What changed | What to do |
| --- | --- | --- |
| `system-changed` | A system block or the instructions. The label counts blocks from 1, without the billing line Claude Code adds | Look for text that changes by itself, such as the time or a Git status, and move it into a message. Edit instruction files between conversations |
| `tool-added`, `tool-removed` | The tool list. The label is the tool's name | Connect MCP servers before you start, and don't switch them during a conversation |
| `tool-changed` | A tool's description or input | Look for changing text in that tool's description |
| `tools-reordered` | The same tools in another order | Make the client or MCP server list its tools in a fixed order |
| `message-edited` | A message before the latest one. The label gives its number and role | Something rewrites old messages, such as a tool that shortens earlier results |
| `compacted` | The client replaced the history with a shorter one. The label counts the messages before and after | Nothing. One miss after compaction is normal |
| `new-history` | A known session sent a long history the plugin had not seen, and at least 100,000 tokens of it were not cached | Expected after some compactions. Otherwise look for a model or setting that changed how the client builds its requests |
| `expired` | Nothing. The conversation was idle longer than its cache lives | Before a long break, finish the task or compact |
| `unexplained` | Nothing the plugin can see | Check whether the proxy rewrites requests. The provider may also have dropped the cache early |
| `parameters-changed` | `tool_choice` or `thinking`. Claude format only | Keep both the same for the whole conversation |
| `account-switched` | The proxy used another account, and each account has its own cache. The label shows both | Set `session-affinity: true` under `routing` in the proxy's config. A switch after a rate limit can't be avoided |
| `model-changed` | The model. Each model has its own cache | Switch models when you start a new task |

If `expired` is `true`, the pause was the reason, and there is nothing to fix in the request.

## Limits

- Findings are kept in memory. A change to another proxy setting keeps them. They are lost when the proxy restarts or the plugin is turned off.
- The plugin sees the request as the client sent it, before the proxy adapts it for the provider. It can't name a change the proxy makes itself.
- A request that differs from the previous one only in its last message counts as a side request, not as an edit.
- It was run on CLIProxyAPI v8.1.39 only. On Windows, every kind above except `compacted`, `new-history`, `expired` and `unexplained` was produced against a stand-in provider that imitates caching. That was with a plugin built from source. The released Windows, Linux and macOS files were loaded in the official proxy and answered with an empty list of findings, but no real cache miss was run through them. The proxy's Docker image was not tried.

## Turn it off or remove it

Set `enabled: false` under `cliproxy-cache`. The running proxy unloads the plugin within a few seconds and forgets its findings.

To remove it, turn it off, delete the file from the plugin folder and take the `cliproxy-cache` lines out of `config.yaml`. Leave `plugins.enabled` on if you use other plugins.

## License

AGPL-3.0, like the rest of Vein. If you ship the plugin together with the proxy, for example in one Docker image, the AGPL's terms apply to what you ship, so read them first.
