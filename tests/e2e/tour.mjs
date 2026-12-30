// The real-use tour: installs Vein into throwaway Claude Code and Codex homes, walks real sessions of
// each agent through every feature, and writes tests/e2e/coverage.md from what the models received.
// Needs ANTHROPIC_BASE_URL and ANTHROPIC_AUTH_TOKEN. Run from the repo root:
//   node tests/e2e/tour.mjs [--no-build] [--only claude|codex] [--rows reading,memory]
// Only a run of everything rewrites the table.
// VEIN_TOUR_DIR keeps the homes and logs somewhere else than the temp folder.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import zlib from "node:zlib";

const upstream = process.env.ANTHROPIC_BASE_URL;
if (!upstream || !process.env.ANTHROPIC_AUTH_TOKEN) {
  console.error("needs ANTHROPIC_BASE_URL and ANTHROPIC_AUTH_TOKEN");
  process.exit(2);
}
const option = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
const only = option("--only");
const agents = ["claude", "codex"].filter((agent) => !only || agent === only);
if (!process.argv.includes("--no-build")) {
  const built = spawnSync("blood", ["run", "veindev.main", "--", "build"], { stdio: "inherit", windowsHide: true });
  if (built.status !== 0) process.exit(1);
}
const vein = resolve("dist", "vein.exe");
const root = process.env.VEIN_TOUR_DIR ?? join(tmpdir(), "vein-tour");
const data = join(root, "data");
const homes = { claude: join(root, "claude"), codex: join(root, "codex") };
// Each agent's rows are split over sessions that do not depend on each other and run at the same time.
// Those that change nothing share one copy of the shop.
const GROUPS = ["reading", "tools", "checks", "skills", "builtin", "editing", "memory"];
const repoOf = (agent, group) => join(root, /^(reading|tools|checks|skills)$/.test(group) ? "shop" : `shop-${agent}-${group}`);
const flags = ["--claude-home", homes.claude, "--codex-home", homes.codex];
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE|CODEX|VEIN)/i.test(name)));
env.VEIN_HOME = data;
const run = (program, args, options = {}) =>
  spawnSync(program, args, { env, input: "", encoding: "utf8", windowsHide: true, timeout: 240000, maxBuffer: 1 << 26, ...options });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---- What the models receive: every request body passes through here. Headers are never stored.

const texts = (value, out = []) => {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const item of value) texts(item, out);
  else if (value && typeof value === "object") for (const [key, item] of Object.entries(value)) if (!/^(id|type|role|call_id|tool_use_id|name|status|image_url|data)$/.test(key)) texts(item, out);
  return out;
};

/** What one session's model was sent, in order. Each request repeats the whole conversation, so a text is
 * new when a request holds it more often than any earlier one did. */
function recorder() {
  const most = new Map();
  const log = { received: [], calls: [] };
  log.record = (body) => {
    const now = new Map();
    const add = (list, text) => {
      const key = `${list === log.calls ? "call" : "text"}:${text}`;
      now.set(key, (now.get(key) ?? 0) + 1);
      if (now.get(key) > (most.get(key) ?? 0)) most.set(key, now.get(key)), list.push(text);
    };
    for (const text of texts(body.system ?? body.instructions ?? "")) add(log.received, text);
    for (const item of body.messages ?? body.input ?? []) {
      if (item.role === "assistant" || /call$|^reasoning$/.test(item.type ?? "")) {
        for (const part of Array.isArray(item.content) ? item.content : [item])
          if (/tool_use|call$/.test(part.type ?? "")) add(log.calls, `${part.name ?? part.type} ${JSON.stringify(part.input ?? part.arguments ?? "")}`);
      } else for (const text of texts(item)) add(log.received, text);
    }
  };
  return log;
}

const target = new URL(upstream);
const proxies = [];
const startProxy = (log, name) =>
  new Promise((done) => {
    const server = http.createServer((request, response) => {
      const chunks = [];
      request.on("data", (chunk) => chunks.push(chunk));
      request.on("end", () => {
        const raw = Buffer.concat(chunks);
        if (request.method === "POST") {
          try {
            const encoding = request.headers["content-encoding"];
            const plain = encoding === "zstd" ? zlib.zstdDecompressSync(raw) : encoding === "gzip" ? zlib.gunzipSync(raw) : raw;
            appendFileSync(join(root, `${name}-requests.jsonl`), plain.toString("utf8").trim() + "\n");
            log.record(JSON.parse(plain));
          } catch {}
        }
        const forward = (https ?? http).request(
          { hostname: target.hostname, port: target.port, path: target.pathname.replace(/\/$/, "") + request.url, method: request.method, headers: { ...request.headers, host: target.host } },
          (answer) => (response.writeHead(answer.statusCode, answer.headers), answer.pipe(response)),
        );
        forward.on("error", () => (response.writeHead(502), response.end()));
        forward.end(raw);
      });
    });
    server.listen(0, "127.0.0.1", () => (proxies.push(server), done(server.address().port)));
  });
const https = target.protocol === "https:" ? await import("node:https") : null;

// ---- A small made-up shop in TypeScript and Rust, with a history in which some files change together.

function makeRepo(dir) {
  const write = (file, text) => (mkdirSync(join(dir, file, ".."), { recursive: true }), writeFileSync(join(dir, file), text));
  const git = (...args) => run("git", ["-c", "user.name=Tour", "-c", "user.email=tour@example.invalid", "-c", "core.autocrlf=false", ...args], { cwd: dir });
  mkdirSync(dir, { recursive: true });
  git("init", "-q", "-b", "main");
  write("package.json", JSON.stringify({ name: "shop", private: true, type: "module", scripts: { test: "node --test" } }, null, 2) + "\n");
  write("package-lock.json", JSON.stringify({ name: "shop", lockfileVersion: 3, requires: true, packages: { "": { name: "shop" } } }, null, 2) + "\n");
  write("tsconfig.json", JSON.stringify({ compilerOptions: { target: "es2022", module: "nodenext", strict: true, noEmit: true, allowImportingTsExtensions: true }, include: ["src"] }, null, 2) + "\n");
  write("src/price.ts", `export function applyDiscount(total: number, percent: number): number {\n  return total - (total * percent) / 100;\n}\n\nexport function formatPrice(value: number): string {\n  return value.toFixed(2);\n}\n`);
  write("src/cart.ts", `import { applyDiscount, formatPrice } from "./price.ts";\n\nexport function cartTotal(items: number[]): string {\n  const total = items.reduce((sum, item) => sum + item, 0);\n  return formatPrice(applyDiscount(total, 10));\n}\n`);
  write("src/checkout.ts", `import { applyDiscount } from "./price.ts";\n\nexport function checkoutTotal(total: number): number {\n  return applyDiscount(total, 5);\n}\n`);
  write("src/order.ts", `export function orderLabel(id: number): string {\n  return "order-" + id;\n}\n`);
  for (const name of ["invoice", "receipt", "refund"]) write(`src/${name}.ts`, `import { orderLabel } from "./order.ts";\n\nexport function ${name}Title(id: number): string {\n  return "${name} for " + orderLabel(id);\n}\n`);
  // More partners than one read names, so that some are left for the hint after the edit.
  for (const name of ["shipping", "packing"]) write(`src/${name}.ts`, `export function ${name}Days(count: number): number {\n  return count + 1;\n}\n`);
  write("src/greeting.ts", `export function greet(name: string): string {\n  return "Hello " + name;\n}\n\nexport function shout(text: string): string {\n  console.log("shouting");\n  return text.toUpperCase();\n}\n`);
  write("src/archive.ts", "function neverCalled(): number {\n  return 7;\n}\n");
  write("src/catalog.ts", Array.from({ length: 150 }, (_, i) => `export function product${i}(quantity: number): number {\n  const base = ${i} + 1;\n  const extra = quantity * 2;\n  return base * extra;\n}\n`).join("\n"));
  write("engine/Cargo.toml", '[package]\nname = "engine"\nversion = "0.1.0"\nedition = "2021"\n');
  write("engine/Cargo.lock", 'version = 3\n\n[[package]]\nname = "engine"\nversion = "0.1.0"\n');
  write("engine/src/lib.rs", "pub mod rates;\n\npub fn yearly_rate(month: u32) -> u32 {\n    rates::monthly_rate(month) * 12\n}\n");
  write("engine/src/rates.rs", "pub fn monthly_rate(month: u32) -> u32 {\n    month + 3\n}\n");
  write("test/price.test.mjs", `import assert from "node:assert";\nimport { test } from "node:test";\nimport { applyDiscount } from "../src/price.ts";\n\ntest("a discount lowers the price", () => assert.equal(applyDiscount(200, 10), 180));\n`);
  write("scripts/noise.mjs", `for (let i = 0; i < 400; i++) console.log("line " + i + " of a long report that nobody needs to read in full");\n`);
  git("add", "-A"), git("commit", "-qm", "Start the shop");
  const touch = (files, round) => {
    for (const file of files) appendFileSync(join(dir, file), `// change ${round}\n`);
    git("add", "-A"), git("commit", "-qm", `Change ${files[0]} ${round}`);
  };
  for (let round = 1; round <= 6; round++) {
    touch(["src/price.ts", "src/cart.ts"], round);
    touch(["src/order.ts", "src/invoice.ts", "src/receipt.ts", "src/refund.ts", "src/shipping.ts", "src/packing.ts"], round);
    for (const file of ["src/greeting.ts", "src/archive.ts", "scripts/noise.mjs"]) touch([file], round);
  }
}

// ---- One long-lived session per agent.

async function claudeSession(cwd, port, name) {
  const child = spawn(
    "claude",
    ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--model", "claude-haiku-5-5", "--setting-sources", "user",
      "--allowedTools", "Bash", "PowerShell", "Read", "Edit", "Write", "Grep", "Glob", "Skill", "mcp__vein"],
    { cwd, env: { ...env, CLAUDE_CONFIG_DIR: homes.claude, ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}` }, windowsHide: true },
  );
  let buffer = "";
  let finish = null;
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    for (let end; (end = buffer.indexOf("\n")) >= 0; buffer = buffer.slice(end + 1)) {
      const line = buffer.slice(0, end);
      appendFileSync(join(root, `${name}.jsonl`), line + "\n");
      let event;
      try { event = JSON.parse(line); } catch { continue; }
      if (event.type === "result") finish?.(event.result ?? "");
    }
  });
  child.stderr.on("data", (chunk) => appendFileSync(join(root, `${name}.err`), chunk));
  child.on("exit", () => finish?.("(the session ended)"));
  const say = (text) => new Promise((done) => ((finish = done), child.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: text } }) + "\n")));
  return { say, compact: () => say("/compact"), close: () => child.stdin.end() };
}

/** A Codex app server, spoken to in its own protocol. `heard` gets its notifications. */
async function codexServer(cwd, args, name, heard = () => {}) {
  const child = spawn("codex", ["app-server", ...args], { cwd, env: { ...env, CODEX_HOME: homes.codex }, windowsHide: true });
  let buffer = "";
  let next = 1;
  const waiting = new Map();
  const call = (method, params) =>
    new Promise((done, fail) => {
      waiting.set(next, (message) => (message.error ? fail(new Error(JSON.stringify(message.error))) : done(message.result)));
      child.stdin.write(JSON.stringify({ id: next++, method, params }) + "\n");
    });
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    for (let end; (end = buffer.indexOf("\n")) >= 0; buffer = buffer.slice(end + 1)) {
      const line = buffer.slice(0, end);
      if (!line.includes("/delta")) appendFileSync(join(root, `${name}.jsonl`), line + "\n");
      const message = JSON.parse(line);
      if (message.id !== undefined && !message.method) waiting.get(message.id)?.(message);
      else if (message.id !== undefined) child.stdin.write(JSON.stringify({ id: message.id, result: { decision: "decline" } }) + "\n");
      else heard(message);
    }
  });
  child.stderr.on("data", (chunk) => appendFileSync(join(root, `${name}.err`), chunk));
  await call("initialize", { clientInfo: { name: "vein-tour", version: "1" } });
  child.stdin.write('{"method":"initialized"}\n');
  return { child, call };
}

/** Trusts Vein's hooks the way a user does once in `/hooks`. Answers how many there are. */
async function trustCodexHooks(cwd) {
  const { child, call } = await codexServer(cwd, [], "codex-trust");
  const { hooks } = (await call("hooks/list", { cwds: [cwd] })).data[0];
  const value = Object.fromEntries(hooks.map((hook) => [hook.key, { trusted_hash: hook.currentHash }]));
  await call("config/batchWrite", { edits: [{ keyPath: "hooks.state", value, mergeStrategy: "upsert" }], reloadUserConfig: true });
  child.kill();
  return hooks.length;
}

async function codexSession(cwd, port, name) {
  let finish = null;
  let last = "";
  const settings = ["-c", 'mcp_servers.vein.default_tools_approval_mode="approve"', "-c", `model_providers.tour.base_url="http://127.0.0.1:${port}/v1"`];
  const { child, call } = await codexServer(cwd, settings, name, (message) => {
    if (message.method === "item/completed" && message.params.item.type === "agentMessage") last = message.params.item.text;
    else if (message.method === "turn/completed") finish?.(last);
  });
  child.on("exit", () => finish?.("(the session ended)"));
  const { thread } = await call("thread/start", { cwd, approvalPolicy: "never", sandbox: "danger-full-access" });
  const until = (method, params) => new Promise((done, fail) => ((finish = done), call(method, params).catch(fail)));
  return {
    say: (text) => until("turn/start", { threadId: thread.id, input: [{ type: "text", text }] }),
    compact: () => until("thread/compact/start", { threadId: thread.id }),
    close: () => child.kill(),
  };
}

async function open(agent, repo, name) {
  const log = recorder();
  const session = await (agent === "claude" ? claudeSession : codexSession)(repo, await startProxy(log, name), name);
  return Object.assign(session, { log, name });
}

// ---- The rows.

const SECTIONS = [
  ["Code graph", [
    ["find", "Tree-sitter graph: find a TypeScript and a Rust symbol"], ["callers", "Callers, with confirmed ones told from guesses"], ["definition", "Go to a definition"],
    ["map_tool", "Ranking by imports, change frequency and git history (`map` tool)"], ["sessions", "Learns from past sessions"], ["quality", "Duplicate and dead code"]]],
  ["Context added for the agent", [
    ["map", "Ranked map with the first message"], ["lookup", "Files and names in a message are looked up"], ["recalled", "Notes are recalled into a message"],
    ["changed", "Files changed since the last message"], ["scout", "Scout skill found and read"]]],
  ["Searching and reading", [
    ["trim", "Long shell output trimmed, full copy saved"], ["search", "Bare-name search answered from the graph"], ["outline", "Large file returns an outline"],
    ["unchanged", "Unchanged lines are not sent again"], ["hint_read", "Hint after a read"]]],
  ["Editing", [
    ["edit_symbol", "Edit by symbol name"], ["edit_pattern", "Pattern edit"], ["rename", "Rename across files"], ["errors", "New errors after a built-in edit"],
    ["hint_edit", "Hint about the partner file after an edit"], ["undo", "Undo Vein's own edit"], ["undo_builtin", "Undo a built-in edit"],
    ["detect", "Detects how to test"], ["run_check", "Runs the project's tests"], ["script", "One script instead of many calls"]]],
  ["Finishing and long chats", [
    ["goal", "Goal skill found and read"], ["review", "Review skill found and read"], ["remember", "Remember a note"], ["recall_other", "Recall the other agent's note"],
    ["log", "Running log comes back after compaction"], ["log_other", "Running log carries over to the other agent"]]],
  ["Install and safety", [
    ["stopped", "Service stopped mid-session, the agent carries on"], ["stats", "`vein stats` shows what was saved"], ["uninstall", "Uninstall leaves the home byte-identical"]]],
];
const results = {};
const set = (agent, row, ok, evidence) => {
  results[`${agent}:${row}`] = { ok, evidence };
  console.log(`${agent.padEnd(6)} ${ok === true ? "works" : ok === false ? "FAILS" : "n/a  "} ${row}: ${tidy(evidence)}`);
};
const tidy = (text) =>
  String(text).replaceAll(root, "<tour>").replaceAll(root.replaceAll("\\", "/"), "<tour>").replaceAll(root.replaceAll("\\", "\\\\"), "<tour>").replace(/\s+/g, " ").replaceAll("|", "\\|").trim().slice(0, 220);
const around = (text, pattern) => {
  const found = pattern.exec(text);
  return found ? text.slice(Math.max(0, found.index - 20), found.index + 180) : "";
};
const SCRIPT_MODE = "not applicable on Codex in script mode";

/** What a group of rows needs to talk to its session and judge what came back. */
function stepsOf(agent, repo, session) {
  const { log } = session;
  const file = (name) => readFileSync(join(repo, name), "utf8");
  /** One message, and what the model received because of it. */
  const turn = async (message, act = session.say) => {
    const from = log.received.length;
    const callsFrom = log.calls.length;
    const reply = await Promise.race([act(message), sleep(180000).then(() => "(no answer in 3 minutes)")]);
    // Tool descriptions also name every tool, so they prove nothing.
    const got = log.received.slice(from).filter((text) => text !== message && !/^\[?\{"name"|^mcp__|^<total_tokens>[^<]*<\/total_tokens>$/.test(text.trim()));
    appendFileSync(join(root, `${session.name}-turns.jsonl`), JSON.stringify({ message, reply, calls: log.calls.slice(callsFrom), got }) + "\n");
    return { reply, got, find: (pattern) => got.find((text) => pattern.test(text)) };
  };
  /** A row whose proof is a pattern in what arrived. */
  const expect = (row, step, pattern, missing) => {
    const hit = step.find(pattern);
    set(agent, row, Boolean(hit), hit ? around(hit, pattern) : `${missing}. The agent said: ${step.reply}`);
    return Boolean(hit);
  };
  const ask = async (name, args) => {
    const step = await turn(`Call the tool \`${name}\` of the MCP server \`vein\` once with exactly this input: ${JSON.stringify(args)}. If it fails, do not retry and do not use another tool. Reply with the text it returned.`);
    // What a hook adds beside the message is not the tool's answer.
    const answers = step.got.filter((text) => !text.includes("[vein] "));
    return { ...step, got: answers, find: (pattern) => answers.find((text) => pattern.test(text)) };
  };
  const toolRow = async (row, name, args, pattern, also = () => true) => {
    const step = await ask(name, args);
    const hit = step.find(pattern);
    const problem = step.find(/not available in this build|is not running|failed|error/i);
    const ok = Boolean(hit) && also();
    set(agent, row, ok, ok ? around(hit, pattern) : hit ? `it answered, but the file on disk is not as asked: ${around(hit, pattern)}` : problem ? around(problem, /not available in this build|is not running|failed|error/i) : `unexpected answer: ${step.reply}`);
    return step;
  };
  const shell = agent === "claude" ? "Use the Bash tool to run" : "Run this shell command";
  const readIt = (name) => (agent === "claude" ? `Use the Read tool on ${name}, once.` : `Run this shell command: Get-Content -Raw ${name}`);
  return { file, turn, expect, ask, toolRow, shell, readIt };
}

const rowsOf = {};

rowsOf.reading = async (agent, repo, session) => {
  const { turn, expect, shell, readIt } = stepsOf(agent, repo, session);
  // The map waits for the index, so it may come with the second message.
  const hello = await turn("We will work on this shop. Reply with the word READY and nothing else.");
  await sleep(8000);
  const second = await turn("Without opening any file or running anything, say in one sentence what applyDiscount in src/price.ts does.");
  const both = { reply: second.reply, find: (pattern) => hello.find(pattern) ?? second.find(pattern) };
  expect("map", both, /\[vein\] Map of this project/, "no map in the first two messages");
  expect("lookup", second, /\[vein\] Already looked up/, "nothing was looked up");

  if (agent === "claude") {
    expect("search", await turn("Use the Grep tool with pattern applyDiscount and output_mode content, and no other option. Then stop."), /Answered from the code graph/, "the plain search result arrived");
    expect("outline", await turn("Use the Read tool on src/catalog.ts without offset or limit, once. Then say how many lines it has."), /product149 895-899/, "the whole file arrived");
    await turn("Use the Read tool on src/catalog.ts with offset 300 and limit 60, once. Then say OK.");
    expect("unchanged", await turn("Use the Read tool again on src/catalog.ts with offset 300 and limit 60, once. Then say OK."), /unchanged since you read them/, "the same lines arrived again");
  } else {
    const step = await turn("Run this shell command: rg applyDiscount");
    const hit = step.find(/Answered from the code graph/);
    set(agent, "search", Boolean(hit), hit ? `added beside the result: ${around(hit, /Answered from the code graph/)}` : `no answer from the graph arrived. The agent said: ${step.reply}`);
    for (const row of ["outline", "unchanged"]) set(agent, row, null, SCRIPT_MODE);
  }

  const noisy = await turn(`${shell} exactly once: node scripts/noise.mjs\nThen say what the last line was.`);
  const cut = noisy.find(/characters left out/);
  if (cut) {
    const saved = /([A-Z]:[^\s\]]*outputs[^\s\]]*?)(?:\. |\]|\s)/i.exec(cut)?.[1];
    const whole = saved && existsSync(saved) && readFileSync(saved, "utf8").includes("line 200 of");
    set(agent, "trim", Boolean(whole), whole ? around(cut, /\[vein: \d+ characters left out/) : `cut, but the full copy was not found at ${saved}`);
  } else set(agent, "trim", agent === "codex" ? null : false, agent === "codex" ? SCRIPT_MODE : "the output arrived uncut");

  const read = await turn(`${readIt("src/price.ts")} Then say OK.`);
  expect("hint_read", read, /usually changes with this file|imports this file/, "no hint came with the read");
  const lesson = read.find(/past sessions/);
  set(agent, "sessions", lesson ? true : null, lesson ? around(lesson, /past sessions/) : "not shown: it needs several earlier sessions in the project");

};

rowsOf.builtin = async (agent, repo, session) => {
  const { file, turn, expect, toolRow, readIt } = stepsOf(agent, repo, session);
  const edited = await turn(`${readIt("src/order.ts")} Then use ${agent === "claude" ? "your built-in Edit tool" : "apply_patch, not the shell"}, not Vein, to change "order-" to "order #" in src/order.ts. Do not open any other file. Then say OK.`);
  const changedOrder = file("src/order.ts").includes('"order #"');
  expect("hint_edit", edited, /usually changes with this file and is not open yet/, changedOrder ? "no hint came with the edit" : "the agent did not make the edit");
  if (changedOrder) await toolRow("undo_builtin", "undo", {}, /undone|nothing to undo/, () => file("src/order.ts").includes('"order-"'));
  else set(agent, "undo_builtin", false, "the agent did not make the edit, so there was nothing to undo");

  // The first edit starts the language server, and an edit made before it is ready is not checked.
  const spoil = () => turn(`${readIt("src/checkout.ts")} Then use ${agent === "claude" ? "your built-in Edit tool" : "apply_patch, not the shell"}, not Vein, to change the 5 in applyDiscount(total, 5) to the string "five", on purpose. Do not fix it and do not check it. Then say OK.`);
  let wrong = await spoil();
  if (wrong.find(/not checked for new errors/)) {
    writeFileSync(join(repo, "src/checkout.ts"), file("src/checkout.ts").replace('"five"', "5"));
    await sleep(8000);
    wrong = await spoil();
  }
  const after = await turn("Without running anything: did any message tell you about a new error in src/checkout.ts? Quote it, or say NONE.");
  expect("errors", { reply: after.reply, find: (pattern) => wrong.find(pattern) ?? after.find(pattern) }, /not assignable to parameter/, file("src/checkout.ts").includes('"five"') ? "no error was reported" : "the agent did not make the edit");
  writeFileSync(join(repo, "src/checkout.ts"), file("src/checkout.ts").replace('"five"', "5"));

};

/** The project is indexed in the background from the first hook on. */
const warmUp = async (turn) => {
  await turn("We will work on this shop. Reply with the word READY and nothing else.");
  await sleep(5000);
};

rowsOf.editing = async (agent, repo, session) => {
  const { file, turn, toolRow } = stepsOf(agent, repo, session);
  await warmUp(turn);
  await toolRow("edit_symbol", "edit_symbol", { file: "src/greeting.ts", name: "greet", source: 'export function greet(name: string): string {\n  return "Good day " + name;\n}' }, /greeting\.ts|greet/, () => file("src/greeting.ts").includes("Good day"));
  if (file("src/greeting.ts").includes("Good day")) await toolRow("undo", "undo", {}, /undone|nothing to undo/, () => file("src/greeting.ts").includes('"Hello "'));
  else set(agent, "undo", false, "edit_symbol changed nothing, so there was nothing to undo");
  await toolRow("edit_pattern", "edit_pattern", { pattern: "console.log($A)", rewrite: "console.info($A)", path: "src", language: "typescript" }, /greeting\.ts|1 /, () => file("src/greeting.ts").includes("console.info("));
  await toolRow("rename", "rename", { file: "src/price.ts", line: 5, name: "formatPrice", new_name: "showPrice" }, /showPrice|price\.ts/, () => file("src/price.ts").includes("showPrice") && file("src/cart.ts").includes("showPrice(") && !file("src/cart.ts").includes("formatPrice"));
};

rowsOf.tools = async (agent, repo, session) => {
  const { turn, expect, ask, toolRow } = stepsOf(agent, repo, session);
  await warmUp(turn);
  let found = await ask("find_symbol", { name: "applyDiscount" });
  if (found.find(/still being built/)) {
    await sleep(8000);
    found = await ask("find_symbol", { name: "applyDiscount" });
  }
  const rust = await ask("find_symbol", { name: "monthly_rate" });
  const rustHit = rust.find(/rates\.rs:1 function monthly_rate/);
  const isResult = /src\/price\.ts:1 function applyDiscount/;
  if (rustHit) expect("find", found, isResult, "the TypeScript symbol was not found");
  else set(agent, "find", false, around(rust.find(/not available in this build/) ?? rust.reply, /./));
  await toolRow("callers", "callers", { name: "applyDiscount" }, /confirmed|guess/i);
  await toolRow("definition", "definition", { file: "src/cart.ts", line: 5, name: "applyDiscount" }, /price\.ts/);
  await toolRow("map_tool", "map", { query: "discount" }, /src[\\/]price\.ts/);
};

rowsOf.checks = async (agent, repo, session) => {
  const { turn, toolRow } = stepsOf(agent, repo, session);
  await warmUp(turn);
  await toolRow("quality", "dead_code", {}, /neverCalled/);
  await toolRow("detect", "detect_checks", {}, /npm|node --test/);
  await toolRow("run_check", "run_check", { kind: "test" }, /pass/i);
  await toolRow("script", "run_script", { script: 'const where = await vein.find_symbol({ name: "applyDiscount" });\nconst uses = await vein.search({ pattern: "applyDiscount" });\nreturn "SCRIPT-DONE " + where.split("\\n").length + " " + uses.split("\\n").length + "\\n" + where;' }, /SCRIPT-DONE \d+ \d+(\s|\\n)+src\/price\.ts/);

};

rowsOf.skills = async (agent, repo, session) => {
  const { turn, expect } = stepsOf(agent, repo, session);
  const open = agent === "claude" ? "Use your Skill tool" : "Open and read the SKILL.md";
  const skills = await turn(`${open} for each of these three skills, one after the other: vein-goal, vein-review, vein-scout. Only load them, do not act on them. Then say OK.`);
  expect("goal", skills, /Work, have it reviewed by `vein-review`/, "the skill text never arrived");
  expect("review", skills, /You collect the facts, a fresh agent judges them/, "the skill text never arrived");
  expect("scout", skills, /One cheap, read-only look before you start/, "the skill text never arrived");
};

const wordOf = (agent) => (agent === "claude" ? "PELICAN" : "WALRUS");

rowsOf.memory = async (agent, repo, session) => {
  const { turn, expect, toolRow, readIt } = stepsOf(agent, repo, session);
  await turn(`${readIt("src/price.ts")} Then say OK.`);
  await toolRow("remember", "remember", { text: `The refund ledger is owned by the ${wordOf(agent)} team.`, kind: "decision" }, /saved as note #\d+/);
  appendFileSync(join(repo, "src/price.ts"), "// changed outside this session\n");
  await sleep(1200);
  const next = await turn("Without opening any file or running anything: who owns the refund ledger?");
  expect("recalled", next, /\[vein\] Notes from earlier work/, "no note came with the message");
  expect("changed", next, /\[vein\] Changed since[^\n]*\n[^\n]*price\.ts/, "the change to src/price.ts was not mentioned");

  await turn("compact", session.compact);
  expect("log", await turn("Say OK."), /running log of this work/, "no log came back after compaction");
};

/** A short second session of the other agent in this repo, which shares the project's memory. */
async function handover(agent, owner, session) {
  await session.say("Reply with the word READY and nothing else.");
  const word = wordOf(owner);
  await session.say('Call the tool `recall` of the MCP server `vein` once with exactly this input: {"query": "who owns the refund ledger"}. Do not retry it. Reply with the text it returned.');
  const got = session.log.received;
  // The tool's own line, not the note a hook may have added to the message.
  const listed = new RegExp(`#\\d+ \\[decision[^\\]]*\\][^\\n]*${word}`);
  const note = got.find((text) => listed.test(text));
  const problem = got.find((text) => /not available in this build/.test(text));
  set(agent, "recall_other", Boolean(note), note ? around(note, listed) : problem ? around(problem, /not available in this build/) : `the note ${owner} saved never arrived`);
  const log = got.find((text) => /running log of this work/.test(text));
  set(agent, "log_other", Boolean(log), log ? around(log, /running log of this work/) : `${owner}'s log never arrived`);
}

// ---- The run.

rmSync(root, { recursive: true, force: true });
for (const dir of [homes.claude, homes.codex, data]) mkdirSync(dir, { recursive: true });
const shop = join(root, "shop");
makeRepo(shop);
const chosen = option("--rows")?.split(",") ?? GROUPS;
const everything = !only && chosen.length === GROUPS.length;
const jobs = agents.flatMap((agent) => GROUPS.filter((group) => chosen.includes(group)).map((group) => ({ agent, group, repo: repoOf(agent, group) })));
for (const { repo } of jobs) if (repo !== shop) cpSync(shop, repo, { recursive: true });

// The model as the proxy describes it: Codex runs its tools from scripts ("code mode").
const listing = await (await fetch(`${upstream}/v1/models?client_version=0.180.0`, { headers: { authorization: `Bearer ${process.env.ANTHROPIC_AUTH_TOKEN}` } })).json();
const luna = listing.models.filter((model) => model.slug === "gpt-6-luna");
const catalog = join(root, "catalog.json");
writeFileSync(catalog, JSON.stringify({ models: luna }));
const seeded = {
  [join(homes.claude, "settings.json")]: '{\r\n  "hooks": {\r\n    "Stop": [{ "hooks": [{ "type": "command", "command": "cmd /c exit 0" }] }]\r\n  }\r\n}\r\n',
  [join(homes.codex, "config.toml")]: `# mine\nmodel = "gpt-6-luna"\nmodel_reasoning_effort = "low"\nmodel_provider = "tour"\nmodel_catalog_json = ${JSON.stringify(catalog)}\n\n[model_providers.tour]\nname = "tour"\nbase_url = "http://127.0.0.1:1/v1"\nwire_api = "responses"\nenv_key = "ANTHROPIC_AUTH_TOKEN"\n\n${[...new Set(GROUPS.flatMap((group) => ["claude", "codex"].map((agent) => repoOf(agent, group))))].map((repo) => `[projects.'${repo.toLowerCase()}']\ntrust_level = "trusted"\n`).join("\n")}`,
};
for (const [file, text] of Object.entries(seeded)) writeFileSync(file, text);

try {
  const installed = run(vein, ["install", ...flags]);
  if (installed.status !== 0) throw new Error(`install failed: ${installed.stdout}${installed.stderr}`);
  console.log(`install took ${Math.round(performance.now() / 1000)} s from the start\n${installed.stdout}`);
  if (agents.includes("codex")) console.log(`codex: trusted ${await trustCodexHooks(shop)} hooks`);
  const sessions = {};
  await Promise.all(
    jobs.map(async ({ agent, group, repo }) => {
      const began = performance.now();
      const session = (sessions[`${agent}:${group}`] = await open(agent, repo, `${agent}-${group}`));
      try {
        await rowsOf[group](agent, repo, session);
      } catch (error) {
        console.error(`${agent} ${group} broke off: ${error.stack}`);
        process.exitCode = 1;
      }
      console.log(`${agent.padEnd(6)} ${group} rows took ${Math.round((performance.now() - began) / 1000)} s`);
      if (group !== "reading") session.close();
    }),
  );
  if (agents.length === 2 && chosen.includes("memory"))
    await Promise.all(
      agents.map(async (agent) => {
        const owner = agent === "claude" ? "codex" : "claude";
        const session = await open(agent, repoOf(owner, "memory"), `${agent}-handover`);
        await handover(agent, owner, session);
        session.close();
      }),
    );
  const stats = run(vein, ["stats"]);
  for (const agent of agents) set(agent, "stats", stats.status === 0, stats.stdout || stats.stderr);

  const down = run(vein, ["service", "stop"]);
  if (chosen.includes("reading")) await Promise.all(
    agents.map(async (agent) => {
      const session = sessions[`${agent}:reading`];
      const from = session.log.received.length;
      await session.say(`${agent === "claude" ? "Use the Bash tool to run" : "Run this shell command"} once: node -e "console.log('STILL-' + 'HERE')"`);
      const hit = session.log.received.slice(from).find((text) => text.includes("STILL-HERE"));
      set(agent, "stopped", down.status === 0 && Boolean(hit), hit ? `with the service down the command ran: ${hit}` : "the command's output never arrived");
      session.close();
    }),
  );
  await sleep(2000);
} catch (error) {
  console.error(`the tour broke off: ${error.stack}`);
  process.exitCode = 1;
} finally {
  const removed = run(vein, ["uninstall", ...flags]);
  run(vein, ["service", "stop"]);
  for (const agent of agents) {
    const [file, text] = Object.entries(seeded).find(([name]) => name.startsWith(homes[agent]));
    const skills = existsSync(join(homes[agent], "skills")) ? readdirSync(join(homes[agent], "skills")).filter((name) => name.startsWith("vein")) : [];
    // What Codex wrote when the hooks were trusted is Codex's own, and stays.
    const same = readFileSync(file, "utf8").replace(/\n?\[hooks\.state[^\n]*\]\n(trusted_hash[^\n]*\n)?/g, "") === text;
    const clean = removed.status === 0 && same && skills.length === 0 && !existsSync(join(homes.codex, "hooks.json")) && !existsSync(`${file}.vein-backup`) && !existsSync(join(data, "servers"));
    set(agent, "uninstall", clean, clean ? `${file} has its old bytes${agent === "codex" ? " apart from the hook trust Codex itself saved" : ""}, and no Vein file is left` : `same bytes: ${same}, skills left: ${skills.length}. ${removed.stdout}${removed.stderr}`);
  }
  for (const proxy of proxies) proxy.close(), proxy.closeAllConnections();
}

if (everything) {
  const cell = (agent, row) => {
    const result = results[`${agent}:${row}`];
    if (!result) return "not reached";
    return result.ok === null ? result.evidence : `${result.ok ? "works" : "does not work"}: ${tidy(result.evidence)}`;
  };
  const commit = run("git", ["rev-parse", "--short", "HEAD"], { cwd: resolve(".") }).stdout.trim();
  const rows = SECTIONS.flatMap(([, list]) => list.map(([row]) => row));
  const count = (agent) => rows.filter((row) => results[`${agent}:${row}`]?.ok === true).length;
  const lines = [
    "# What works in real use", "",
    `Written by \`node tests/e2e/tour.mjs\` at \`${commit}\`. It installs Vein into throwaway homes, runs real sessions of each agent, seven at a time on a small made-up shop (Claude Code on \`claude-haiku-5-5\`, Codex on \`gpt-6-luna\` in script mode), and quotes what the model received.`, "",
    `Works: ${count("claude")} of ${rows.length} on Claude Code, ${count("codex")} of ${rows.length} on Codex.`, "",
    "On Codex you approve two things once: Vein's hooks, in `/hooks`, and Vein's tools when Codex first asks (or set `default_tools_approval_mode = \"approve\"` under `[mcp_servers.vein]`). `vein install` does neither for you. The tour approves both in its throwaway home.", "",
  ];
  for (const [title, list] of SECTIONS) lines.push(`## ${title}`, "", "| Feature | Claude Code | Codex |", "| --- | --- | --- |", ...list.map(([row, name]) => `| ${name} | ${cell("claude", row)} | ${cell("codex", row)} |`), "");
  lines.push("## Not part of the tour", "", "- Off by default: the check that an answer covers the request, and small-model decisions.", "- In the model proxy, not in this repo: naming what broke the prompt cache, keeping it warm, and dropping old results.", "");
  writeFileSync("tests/e2e/coverage.md", lines.join("\n"));
  console.log(`works: claude ${count("claude")}/${rows.length}, codex ${count("codex")}/${rows.length}`);
}
console.log(`took ${Math.round(performance.now() / 1000)} s`);
process.exit(process.exitCode ?? 0);
