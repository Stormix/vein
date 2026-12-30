---
name: verify-vein
description: Check a change to Vein before reporting it. Use after editing any code in this repo, and before running either program by hand.
---

# Verify a Vein change

Run from the repo root. Read the `blood` skill first.

1. While working: `blood test packages/<name>` for the package you changed. Use `-k "<text>"` for one test.
2. Before reporting: `blood run veindev.main -- check`. It runs tests, types and lint on `apps`, `packages` and `tools`.
3. `blood run veindev.main -- e2e`. It builds both programs and drives them against a temporary data folder.
4. For a change on the hook path: `blood run veindev.main -- bench 200`.

A pipe hides the exit code. Redirect output to a file and read `$?`.

## Stay away from live setups

- Never install into, or write to, an agent home that a real session is using. Use a new, throwaway home.
- Never start a service on the real data folder. Set `VEIN_HOME` to a new temporary folder first.
- Stop every service you started with `dist/vein.exe service stop`, using the same `VEIN_HOME`.
- Stop your service before building again, because a running `.exe` can't be replaced.

## Report

Say what you ran, what passed and what you could not check.
