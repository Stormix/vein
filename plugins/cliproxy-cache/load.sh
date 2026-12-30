#!/usr/bin/env bash
# Loads a built plugin in the official CLIProxyAPI release for this system and reads its findings.
#   load.sh FOLDER_WITH_THE_LIBRARY
set -euo pipefail

files=$(cd "$1" && pwd)
version=8.1.39
case "$(uname -s)" in
  Linux) name=linux_amd64.tar.gz ;;
  Darwin) name=darwin_aarch64.tar.gz ;;
  *) name=windows_amd64.zip ;;
esac
releases=https://github.com/router-for-me/CLIProxyAPI/releases/download/v$version
work=$(mktemp -d)
cd "$work"
curl -fsSL --retry 3 -O "$releases/CLIProxyAPI_${version}_$name"
curl -fsSL --retry 3 -O "$releases/checksums.txt"
grep " \*\{0,1\}CLIProxyAPI_${version}_$name\$" checksums.txt > sum
if command -v sha256sum > /dev/null; then sha256sum -c sum; else shasum -a 256 -c sum; fi
mkdir proxy
case "$name" in
  *.zip) 7z x -oproxy "CLIProxyAPI_${version}_$name" > /dev/null ;;
  *) tar -xzf "CLIProxyAPI_${version}_$name" -C proxy ;;
esac
cd proxy
mkdir -p plugins auth
cp "$files"/cliproxy-cache.* plugins/
cat > config.yaml <<'YAML'
host: "127.0.0.1"
port: 18317
auth-dir: "./auth"
api-keys: ["trial"]
remote-management:
  secret-key: "trial"
  disable-control-panel: true
plugins:
  enabled: true
  dir: "plugins"
  configs:
    cliproxy-cache:
      enabled: true
YAML
./cli-proxy-api --config config.yaml > log.txt 2>&1 &
proxy=$!
trap 'kill $proxy' EXIT
for _ in $(seq 30); do
  if curl -fsS -H 'Authorization: Bearer trial' http://127.0.0.1:18317/v0/management/plugins/cliproxy-cache/findings 2> /dev/null; then
    echo
    echo 'The proxy loaded the plugin.'
    exit 0
  fi
  sleep 1
done
echo 'The proxy did not load the plugin.' >&2
cat log.txt >&2
exit 1
