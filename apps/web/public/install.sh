#!/bin/sh
# Installs Vein for Claude Code and Codex on Linux x86-64 and macOS on Apple silicon.
#   curl -fsSL https://vein.stormix.dev/install.sh | sh
# It downloads the latest release, checks its hash, unpacks it to ~/.local/lib/vein, links
# ~/.local/bin/vein to it, lists what Vein would change in Claude Code and Codex, and asks before it
# changes anything there.
set -eu

fail() { printf '%s Nothing was installed.\n' "$1" >&2; exit 1; }

main() {
  source=${VEIN_INSTALL_FROM:-https://github.com/stormixlabs/vein/releases/latest/download}
  folder=$HOME/.local/lib/vein
  link=$HOME/.local/bin/vein
  vein=$folder/vein

  case "$(uname -sm)" in
    'Linux x86_64') system=linux-x86_64 ;;
    'Darwin arm64') system=macos-arm64 ;;
    *) fail "Vein runs on Linux x86-64, macOS on Apple silicon and Windows x64, not on $(uname -sm)." ;;
  esac
  for tool in curl tar; do command -v "$tool" >/dev/null || fail "This needs $tool."; done

  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  curl -fsSL "$source/SHA256SUMS.txt" -o "$work/SHA256SUMS.txt" || fail 'Unable to download the release. Check your connection and try again.'
  name=$(sed -n "s/^[0-9a-f]\{64\}  \(vein-[0-9A-Za-z.-]*-$system\.tar\.gz\)\$/\1/p" "$work/SHA256SUMS.txt" | head -n 1)
  [ -n "$name" ] || fail "The release has no package for $system."

  echo "Downloading $name"
  curl -fsSL "$source/$name" -o "$work/$name" || fail 'The download failed. Try again.'
  grep "  $name\$" "$work/SHA256SUMS.txt" > "$work/sum"
  if command -v sha256sum >/dev/null; then check='sha256sum -c'; else check='shasum -a 256 -c'; fi
  (cd "$work" && $check sum >/dev/null 2>&1) || fail 'The download does not match its published hash. Try again later.'
  mkdir "$work/new"
  tar -xzf "$work/$name" -C "$work/new"
  for part in vein vein-service skills; do [ -e "$work/new/$part" ] || fail "The package has no $part."; done
  "$work/new/vein" version >/dev/null || fail 'This system cannot run the program.'

  if [ -x "$vein" ]; then "$vein" service stop >/dev/null 2>&1 || true; fi
  mkdir -p "$folder" "$(dirname "$link")"
  # A program that is running keeps its old file this way.
  rm -f "$vein" "$vein-service"
  cp -R "$work/new/." "$folder/"
  if [ -L "$link" ] || [ ! -e "$link" ]; then ln -sf "$vein" "$link"; else echo "Left alone: $link is not Vein's."; fi
  printf 'Unpacked to %s\n\n' "$folder"

  changes=$("$vein" install --dry-run) || { printf '%s\n' "$changes"; exit 1; }
  if [ -z "$changes" ]; then
    "$vein" service start
    echo 'Vein is up to date.'
    return
  fi
  printf '%s\n\n' "$changes"
  later="Nothing in Claude Code or Codex has changed yet. To make these changes, run:
  $vein install --yes"
  # The script itself may be on stdin, so the answer comes from the terminal.
  if ! { [ -t 1 ] && : < /dev/tty; } 2>/dev/null; then echo "$later"; return; fi
  printf 'Make these changes? (y/N) '
  read -r answer < /dev/tty || answer=
  case "$answer" in
    [yY] | [yY][eE][sS]) "$vein" install --yes ;;
    *) echo "$later" ;;
  esac
}

main
