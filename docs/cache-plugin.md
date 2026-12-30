# Prompt-cache plugin

An optional plugin for [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI). When a request misses the prompt cache, it names what changed since the previous request of the same conversation. It's separate from Vein's two programs: neither needs the other.

![A Claude request is cached from its start: tools, then system, then messages. An edited message loses the cache from that message on. An added tool loses almost all of it.](media/cache-miss.svg)

It covers Claude (`/v1/messages`) and Codex (`/v1/responses`, HTTP and WebSocket) requests. It never changes a request. It keeps hashes, token counts and short labels such as tool and model names, in memory only, and never prompt text.

## Build

You need CLIProxyAPI v8.1.31 or later (tested with v8.1.39), Go 1.26.10 or later, and a C compiler. The proxy must be built with CGO on Linux; its Docker image is.

From `plugins/cliproxy-cache`:

```text
# Windows, in Git Bash
CGO_ENABLED=1 go build -trimpath -ldflags="-s -w" -buildmode=c-shared -o cliproxy-cache.dll .

# Linux
CGO_ENABLED=1 go build -trimpath -ldflags="-s -w" -buildmode=c-shared -o cliproxy-cache.so .
```

Build on the system that runs the proxy, or on one with the same or an older glibc. For the official Docker image, build in `golang:1.26-bookworm`.

## Load

Put the file in the proxy's plugin folder. Its name is the plugin's ID, so keep it. Then add this to the proxy's `config.yaml`:

```yaml
plugins:
  enabled: true
  dir: "plugins"
  configs:
    cliproxy-cache:
      enabled: true
```

A relative `dir` starts from the folder the proxy runs in. The proxy also looks in `<dir>/<os>/<arch>`, for example `plugins/linux/amd64`.

## Read the findings

```text
curl -H "Authorization: Bearer <management key>" http://127.0.0.1:8317/v0/management/plugins/cliproxy-cache/findings
```

The route needs the proxy's management key. It returns the last 40 findings, newest first:

```json
{
  "at": "2026-12-30T00:00:47.1Z",
  "provider": "claude",
  "model": "claude-sonnet-4-5",
  "conversation": "3f0c9a51d2b87e46",
  "changes": [{ "kind": "tool-added", "label": "Grep" }],
  "account": "f8f1b8922558dc70",
  "expected_cached_tokens": 4383,
  "cache_read_tokens": 1110,
  "idle_seconds": 12,
  "expired": false
}
```

| Kind | What changed |
| --- | --- |
| `system-changed` | A system block or the instructions |
| `tool-added`, `tool-removed`, `tool-changed`, `tools-reordered` | The tool list |
| `message-edited` | A message before the latest one |
| `parameters-changed` | `tool_choice` or `thinking`, Claude format only |
| `model-changed` | The model |
| `account-switched` | The proxy used another account. The labels are `auth_index` values |

`expired: true` means the conversation was idle longer than its cache lives, so it would have missed anyway.

Beside the findings, `compared` counts the answered requests, and `misses` counts those that read at least a tenth less from cache than expected. A miss with no change found is counted but not listed. `skipped` counts events dropped because the plugin was behind, and `errors` counts its own failures.

## Limits

- Findings survive a change to the proxy's config. They are lost when the proxy restarts, or when the plugin is turned off or replaced.
- The plugin sees the request as the client sent it, before the proxy adapts it for the provider. A change the proxy makes itself isn't named.
- It isn't in Vein's installer or releases yet.

## License

AGPL-3.0, like the rest of Vein. Private use is fine. If you ship the proxy and the plugin together, for example in one Docker image, read the AGPL's terms for the combination first.
