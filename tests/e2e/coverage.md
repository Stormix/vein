# What works in real use

Written by `node tests/e2e/tour.mjs` at `7670495`. It installs Vein into throwaway homes, runs real sessions of each agent, seven at a time on a small made-up shop (Claude Code on `claude-haiku-5-5`, Codex on `gpt-6-luna` in script mode), and quotes what the model received.

Works: 34 of 35 on Claude Code, 31 of 35 on Codex.

On Codex you approve two things once: Vein's hooks, in `/hooks`, and Vein's tools when Codex first asks (or set `default_tools_approval_mode = "approve"` under `[mcp_servers.vein]`). `vein install` does neither for you. The tour approves both in its throwaway home.

## Code graph

| Feature | Claude Code | Codex |
| --- | --- | --- |
| Tree-sitter graph: find a TypeScript and a Rust symbol | works: src/price.ts:1 function applyDiscount, exported | works: src/price.ts:1 function applyDiscount, exported |
| Callers, with confirmed ones told from guesses | works: .ts:1 src/cart.ts:1 confirmed src/cart.ts:5 confirmed src/checkout.ts:1 confirmed src/checkout.ts:4 confirmed | works: .ts:1 src/cart.ts:1 confirmed src/cart.ts:5 confirmed src/checkout.ts:1 confirmed src/checkout.ts:4 confirmed |
| Go to a definition | works: src/price.ts:1: export function applyDiscount(total: number, percent: number): number { | works: src/price.ts:1: export function applyDiscount(total: number, percent: number): number { |
| Ranking by imports, change frequency and git history (`map` tool) | works: id: number): string src/price.ts 1 export function applyDiscount(total: number, percent: number): number 5 export function formatPrice(value: number): string src/invoice.ts 3 export function inv | works: id: number): string src/price.ts 1 export function applyDiscount(total: number, percent: number): number 5 export function formatPrice(value: number): string src/invoice.ts 3 export function inv |
| Learns from past sessions | not shown: it needs several earlier sessions in the project | not shown: it needs several earlier sessions in the project |
| Duplicate and dead code | works: chive.ts:1 function neverCalled src/cart.ts:3 function cartTotal, exported src/catalog.ts:1 function product0, exported src/catalog.ts:7 function product1, exported src/catalog.ts:13 function product2 | works: chive.ts:1 function neverCalled src/cart.ts:3 function cartTotal, exported src/catalog.ts:1 function product0, exported src/catalog.ts:7 function product1, exported src/catalog.ts:13 function product2 |

## Context added for the agent

| Feature | Claude Code | Codex |
| --- | --- | --- |
| Ranked map with the first message | works: additional context: [vein] Map of this project, most relevant files first. Line numbers and callers are computed from the code. src/price.ts (3 dependents) [changed] 1: export function applyDiscount | works: [vein] Map of this project, most relevant files first. Line numbers and callers are computed from the code. src/price.ts (3 dependents) [changed] 1: export function applyDiscount |
| Files and names in a message are looked up | works: test.mjs [changed] [vein] Already looked up from the code for this message, so there is no need to search for these: - src/price.ts; imported by src/cart.ts, src/checkout.ts, test/price.test.mjs; usu | works: test.mjs [changed] [vein] Already looked up from the code for this message, so there is no need to search for these: - src/price.ts; imported by src/cart.ts, src/checkout.ts, test/price.test.mjs; usu |
| Notes are recalled into a message | works: ng <- src/cart.ts [vein] Notes from earlier work on this project: - decision: The refund ledger is owned by the PELICAN team. | works: ng <- src/cart.ts [vein] Notes from earlier work on this project: - decision: The refund ledger is owned by the WALRUS team. |
| Files changed since the last message | works: additional context: [vein] Changed since the project map above: src/price.ts (3 dependents) [changed] 1: export function applyDiscount(total: number, percent: number): number <- src/cart.ts, src/ch | works: [vein] Changed since the project map above: src/price.ts (3 dependents) [changed] 1: export function applyDiscount(total: number, percent: number): number <- src/cart.ts, src/ch |
| Scout skill found and read | works: cout # Vein scout One cheap, read-only look before you start. If you are the scout, explore and report: do not scout again. ## 1. Brief If the `vein` server lists `scout_brief`, call it and send i | works: --- # Vein scout One cheap, read-only look before you start. If you are the scout, explore and report: do not scout again. ## 1. Brief If the `vein` server lists `scout_brief`, call it and send i |

## Searching and reading

| Feature | Claude Code | Codex |
| --- | --- | --- |
| Long shell output trimmed, full copy saved | works: y needs to read in [vein: 9889 characters left out. Full output: <tour>\data/outputs/1798567745213-5679730138715933947.txt. To see less, filter the output or na | not applicable on Codex in script mode |
| Bare-name search answered from the graph | works: [vein] Answered from the code graph, under <tour>\shop. applyDiscount is a function in <tour>\shop\src\price. | works: added beside the result: [vein] Answered from the code graph, under <tour>\shop. applyDiscount is a function in <tour>\shop\src\price. |
| Large file returns an outline | works: ct148 889-893 251 product149 895-899] | not applicable on Codex in script mode |
| Unchanged lines are not sent again | works: 59 of this file are unchanged since you read them. Read them again to get the text.] | not applicable on Codex in script mode |
| Hint after a read | works: ur\shop\src\cart.ts usually changes with this file [vein] <tour>\shop\src\checkout.ts imports this file [vein] <tour>\shop | works: ur\shop\src\cart.ts usually changes with this file [vein] <tour>\shop\src\checkout.ts imports this file [vein] <tour>\shop |

## Editing

| Feature | Claude Code | Codex |
| --- | --- | --- |
| Edit by symbol name | works: changed src/greeting.ts from line 2 (15 lines to 15): return "Good day " + name; | works: "text":"changed src/greeting.ts from line 2 (15 lines to 15): return \"Good day \" + name;"}],"isError":false} |
| Pattern edit | works: changed src/greeting.ts from line 6 (15 lines to 15): console.info("shouting"); | works: "text":"changed src/greeting.ts from line 6 (15 lines to 15): console.info(\"shouting\");"}],"isError":false} |
| Rename across files | works: changed src/price.ts from line 5 (14 lines to 14): export function showPrice(value: number): string { changed src/cart.ts from line 1 (13 lines to 13): import { applyDiscount, showPrice } from | works: "text":"changed src/price.ts from line 5 (14 lines to 14): export function showPrice(value: number): string {\nchanged src/cart.ts from line 1 (13 lines to 13): import { applyDiscount, showPrice } fro |
| New errors after a built-in edit | works: of type 'string' is not assignable to parameter of type 'number'. <total_tokens>14999361 tokens left</total_tokens> | works: of type 'string' is not assignable to parameter of type 'number'. |
| Hint about the partner file after an edit | works: tin\src\shipping.ts usually changes with this file and is not open yet [vein] This edit was not checked for new errors: the language server was not ready. <total_tokens>14978588 tokens left</total_t | works: ltin\src\invoice.ts usually changes with this file and is not open yet [vein] <tour>\shop-codex-builtin\src\packing.ts usually changes with this file and is not |
| Undo Vein's own edit | works: undone: changed src/greeting.ts from line 2 (15 lines to 15): return "Hello " + name; | works: ype":"text","text":"undone:\nchanged src/greeting.ts from line 2 (15 lines to 15): return \"Hello \" + name;"}],"isError":false} |
| Undo a built-in edit | works: undone: changed src/order.ts from line 2 (10 lines to 10): return "order-" + id; | works: ype":"text","text":"undone:\nchanged src/order.ts from line 2 (10 lines to 10): return \"order-\" + id;"}],"isError":false} |
| Detects how to test | works: test: npm run test build: npx --no-install tsc --noEmit | works: test: npm run test build: npx --no-install tsc --noEmit |
| Runs the project's tests | works: $ npm run test passed after 0 s > test > node --test ✔ a discount lowers the price (0.3583ms) ℹ tests 1 ℹ suites 0 ℹ pass 1 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 93.2655 | works: $ npm run test passed after 0 s > test > node --test ✔ a discount lowers the price (0.327ms) ℹ tests 1 ℹ suites 0 ℹ pass 1 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 81.6192 |
| One script instead of many calls | works: SCRIPT-DONE 1 7 src/price.ts:1 function applyDiscount, exported | works: SCRIPT-DONE 1 7 src/price.ts:1 function applyDiscount, exported |

## Finishing and long chats

| Feature | Claude Code | Codex |
| --- | --- | --- |
| Goal skill found and read | works: # Vein goal loop Work, have it reviewed by `vein-review`, fix, repeat. The stop rules decide when it ends, not you. A fresh reviewer narrows, not removes, the chance of a coder faking a review. # | works: # Vein goal loop Work, have it reviewed by `vein-review`, fix, repeat. The stop rules decide when it ends, not you. A fresh reviewer narrows, not removes, the chance of a coder faking a review. # |
| Review skill found and read | works: One clean review. You collect the facts, a fresh agent judges them. You do not review your own work. These checks narrow, not remove, the chance of a coder faking a review: you still carry the brie | works: One clean review. You collect the facts, a fresh agent judges them. You do not review your own work. These checks narrow, not remove, the chance of a coder faking a review: you still carry the brie |
| Remember a note | works: saved as note #1 | works: saved as note #2 |
| Recall the other agent's note | works: #2 [decision] The refund ledger is owned by the WALRUS team. | works: #1 [decision] The refund ledger is owned by the PELICAN team. |
| Running log comes back after compaction | works: er): number Vein's running log of this work, kept so that it survives compaction. Task: - Use the Read tool on src/price.ts, once. Then say OK. Later requests: - Call the tool `remember` of the MCP s | works: er): number Vein's running log of this work, kept so that it survives compaction. Task: - Run this shell command: Get-Content -Raw src/price.ts Then say OK. Later requests: - Call the tool `remember` |
| Running log carries over to the other agent | works: his project. Vein's running log of this work, kept so that it survives compaction. From the session before this one, which may be unrelated: - task: Run this shell command: Get-Content -Raw src/price. | works: his project. Vein's running log of this work, kept so that it survives compaction. From the session before this one, which may be unrelated: - task: Use the Read tool on src/price.ts, once. Then say O |

## Install and safety

| Feature | Claude Code | Codex |
| --- | --- | --- |
| Service stopped mid-session, the agent carries on | works: with the service down the command ran: STILL-HERE | works: with the service down the command ran: STILL-HERE |
| `vein stats` shows what was saved | works: since 2026-12-29T18:08:39.8367188Z Grep: 141 characters trimmed from 1 results Read: 15933 characters trimmed from 2 results Bash: 9689 characters trimmed from 1 results characters trimmed: 25763 searches answered: 1 hin | works: since 2026-12-29T18:08:39.8367188Z Grep: 141 characters trimmed from 1 results Read: 15933 characters trimmed from 2 results Bash: 9689 characters trimmed from 1 results characters trimmed: 25763 searches answered: 1 hin |
| Uninstall leaves the home byte-identical | works: <tour>\claude\settings.json has its old bytes, and no Vein file is left | works: <tour>\codex\config.toml has its old bytes apart from the hook trust Codex itself saved, and no Vein file is left |

## Not part of the tour

- Off by default: the check that an answer covers the request, and small-model decisions.
- In the model proxy, not in this repo: naming what broke the prompt cache, keeping it warm, and dropping old results.
