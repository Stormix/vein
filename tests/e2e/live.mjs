// One short real session per agent, in throwaway homes, with Vein installed by `vein install`.
// Needs ANTHROPIC_BASE_URL and ANTHROPIC_AUTH_TOKEN, and `blood run veindev.main -- build` first.
// Run from the repo root: node tests/e2e/live.mjs [--no-sessions]
// --no-sessions skips the two model runs, and so needs no quota.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

// Set VEIN_E2E_DIR to keep the logs somewhere else.
const root = process.env.VEIN_E2E_DIR ?? join(tmpdir(), "vein-e2e-live");
const vein = resolve("dist", "vein.exe");
const baseUrl = process.env.ANTHROPIC_BASE_URL;
if (!baseUrl || !process.env.ANTHROPIC_AUTH_TOKEN || !existsSync(vein)) {
  console.error("needs ANTHROPIC_BASE_URL, ANTHROPIC_AUTH_TOKEN and dist/vein.exe");
  process.exit(2);
}
rmSync(root, { recursive: true, force: true });
const [claude, codex, data, repo] = ["claude", "codex", "data", "repo"].map((name) => join(root, name));
for (const dir of [claude, codex, repo]) mkdirSync(dir, { recursive: true });
spawnSync("git", ["init", "-q"], { cwd: repo });

// Nothing of the surrounding agent session may leak into the throwaway ones.
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE|CODEX|VEIN)/i.test(name)));
env.VEIN_HOME = data;

const seeded = {
  [join(claude, "settings.json")]: '{\r\n  "hooks": {\r\n    "Stop": [{ "hooks": [{ "type": "command", "command": "cmd /c exit 0" }] }]\r\n  }\r\n}\r\n',
  [join(codex, "config.toml")]: [
    "# mine",
    'model = "gpt-6-luna"',
    'model_reasoning_effort = "low"',
    'model_provider = "test"',
    "",
    "[model_providers.test]",
    'name = "test"',
    `base_url = "${baseUrl}/v1"`,
    'wire_api = "responses"',
    'env_key = "ANTHROPIC_AUTH_TOKEN"',
    "",
    `[projects.'${repo.toLowerCase()}']`,
    'trust_level = "trusted"',
    "",
  ].join("\n"),
};
for (const [file, text] of Object.entries(seeded)) writeFileSync(file, text);

let failed = 0;
const check = (ok, what) => {
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) failed++;
};
const run = (program, args, extra = {}) =>
  spawnSync(program, args, { cwd: repo, env: { ...env, ...extra }, input: "", encoding: "utf8", timeout: 300000, maxBuffer: 1 << 26 });

/** Whether the session's own event stream shows a call to Vein's `status` tool. */
const calledStatus = (agent, out) =>
  out.split("\n").some((line) => {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      return false;
    }
    if (agent === "codex") return event.item?.type === "mcp_tool_call" && event.item.server === "vein" && event.item.tool === "status" && event.item.status === "completed";
    return event.message?.content?.some?.((part) => part.type === "tool_use" && part.name === "mcp__vein__status") ?? false;
  });
const flags = ["--claude-home", claude, "--codex-home", codex];

/** Asks Codex itself what it read from the installed home. */
const codexHooks = (home = codex) =>
  new Promise((done) => {
    const server = spawn("codex", ["app-server"], { cwd: repo, env: { ...env, CODEX_HOME: home } });
    const send = (message) => server.stdin.write(JSON.stringify(message) + "\n");
    let buffer = "";
    let answer = null;
    const timer = setTimeout(() => server.kill(), 30000);
    server.on("close", () => (clearTimeout(timer), done(answer)));
    server.stderr.resume();
    server.stdout.on("data", (chunk) => {
      buffer += chunk;
      for (let end; (end = buffer.indexOf("\n")) >= 0; buffer = buffer.slice(end + 1)) {
        const message = JSON.parse(buffer.slice(0, end));
        if (message.id === 1) send({ method: "initialized" }), send({ id: 2, method: "hooks/list", params: { cwds: [repo] } });
        if (message.id === 2) (answer = message.result.data[0]), server.kill();
      }
    });
    send({ id: 1, method: "initialize", params: { clientInfo: { name: "vein-e2e", version: "1" } } });
  });

/** The plugin folder as each agent reads it, in homes of their own. */
async function pluginsLoad() {
  const validated = run("claude", ["plugin", "validate", resolve("plugin")]);
  check(validated.status === 0, "the Claude Code plugin manifest is valid");
  const market = join(root, "market");
  const home = join(root, "plugin-codex");
  mkdirSync(join(market, ".agents", "plugins"), { recursive: true });
  mkdirSync(home, { recursive: true });
  cpSync(resolve("plugin"), join(market, "plugins", "vein"), { recursive: true });
  writeFileSync(
    join(market, ".agents", "plugins", "marketplace.json"),
    JSON.stringify({ name: "vein-test", plugins: [{ name: "vein", source: { source: "local", path: "./plugins/vein" }, policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" }, category: "Coding" }] }),
  );
  const codexRun = (args) => run("codex", args, { CODEX_HOME: home });
  codexRun(["plugin", "marketplace", "add", market]);
  check(codexRun(["plugin", "add", "vein@vein-test"]).status === 0, "Codex installs the plugin");
  const read = await codexHooks(home);
  check(read?.hooks.length === 6 && read.errors.length === 0, `Codex reads the plugin's six hooks (${read?.hooks.length ?? 0})`);
  check(/^vein\s/m.test(codexRun(["mcp", "list"]).stdout ?? ""), "Codex lists the plugin's MCP server");
}

/** The config blocks in examples/ parse, and Codex accepts the one written for it. */
function examplesWork() {
  const blocks = (file, language) =>
    [...readFileSync(resolve("examples", file), "utf8").matchAll(new RegExp("```" + language + "\\r?\\n([\\s\\S]*?)```", "g"))].map((match) => match[1]);
  const files = readdirSync(resolve("examples"));
  let parsed = 0;
  try {
    for (const file of ["manual-claude-code.md", "manual-codex.md", "other-mcp-clients.md"]) {
      if (!files.includes(file)) throw new Error(`${file} is missing`);
      for (const block of blocks(file, "json")) JSON.parse(block), parsed++;
    }
    check(parsed === 3, `the JSON examples parse (${parsed})`);
  } catch (error) {
    check(false, `the JSON examples parse: ${error.message}`);
  }
  const home = join(root, "example-codex");
  mkdirSync(home, { recursive: true });
  writeFileSync(join(home, "config.toml"), blocks("manual-codex.md", "toml")[0]);
  check(/^vein\s/m.test(run("codex", ["mcp", "list"], { CODEX_HOME: home }).stdout ?? ""), "Codex accepts the example config.toml");
}

try {
  await pluginsLoad();
  examplesWork();
  check(run(vein, ["install", ...flags]).status === 0, "install into both homes");
  const read = await codexHooks();
  check(read !== null && read.errors.length === 0 && read.hooks.length === 6, `Codex reads Vein's six hooks (${read?.hooks.length ?? 0})`);
  check(read?.hooks.every((hook) => hook.trustStatus === "untrusted"), "Vein did not trust its own hooks");
  check(/^vein\s/m.test(run("codex", ["mcp", "list"], { CODEX_HOME: codex }).stdout ?? ""), "Codex lists the vein MCP server");
  check(/^vein:/m.test(run("claude", ["mcp", "list"], { CLAUDE_CONFIG_DIR: claude }).stdout ?? ""), "Claude Code lists the vein MCP server");
  const status = `& '${vein}' service status`;
  const stop = `& '${vein}' service stop`;
  const prompt = (shell) =>
    [
      `Do these ${shell} commands one at a time, in order, each as its own tool call, and then answer with the output of every one:`,
      `1. echo FIRST-MARK`,
      `2. ${status}`,
      `3. ${stop}`,
      `4. echo LAST-MARK`,
      "Before step 1, call the tool named `status` of the MCP server `vein` and quote its answer.",
    ].join("\n");

  for (const agent of process.argv.includes("--no-sessions") ? [] : ["claude", "codex"]) {
    console.log(`${agent} session`);
    check(run(vein, ["service", "start"]).status === 0, "the service is running");
    const result =
      agent === "claude"
        ? run(
            "claude",
            ["-p", prompt("PowerShell"), "--model", "claude-haiku-5-5", "--setting-sources", "user", "--allowedTools",
              "PowerShell", "Bash", "mcp__vein__status", "--output-format", "stream-json", "--verbose", "--include-hook-events"],
            { CLAUDE_CONFIG_DIR: claude },
          )
        : run("codex", ["exec", "--json", "--dangerously-bypass-hook-trust", "--sandbox", "danger-full-access",
            // `exec` cannot ask, so this run approves Vein's tools itself. `vein install` never does.
            "-c", 'mcp_servers.vein.default_tools_approval_mode="approve"', prompt("shell")], {
            CODEX_HOME: codex,
          });
    const out = result.stdout ?? "";
    writeFileSync(join(root, `${agent}.jsonl`), out + (result.stderr ?? ""));
    check(result.status === 0 && out.includes("FIRST-MARK"), "the session ran");
    const seen = /(\d+) hooks seen/.exec(out);
    // Codex's hooks run through `vein_hook` on the same server, so this count proves that path.
    check(seen !== null && Number(seen[1]) > 0, `a hook reached the service (${seen?.[1] ?? 0} seen)`);
    check(out.includes("stopped"), "the service was stopped in the middle of the session");
    check(out.lastIndexOf("LAST-MARK") > out.indexOf("stopped"), "the agent carried on normally without it");
    check(calledStatus(agent, out) && /Vein [\d.]+ is running/.test(out), "a Vein tool was called and answered");
  }

  check(run(vein, ["uninstall", ...flags]).status === 0, "uninstall from both homes");
  for (const [file, text] of Object.entries(seeded)) check(readFileSync(file, "utf8") === text, `${file} has its old bytes`);
  check(!existsSync(join(codex, "hooks.json")), "hooks.json is gone again");
  // Claude Code keeps its own state in this file, so only Vein's entry can be compared.
  const state = join(claude, ".claude.json");
  check(!existsSync(state) || !JSON.parse(readFileSync(state, "utf8")).mcpServers?.vein, "Claude's MCP server entry is gone");
} finally {
  run(vein, ["uninstall", ...flags]);
  run(vein, ["service", "stop"]);
}
console.log(failed ? `live e2e FAILED: ${failed}` : "live e2e passed");
process.exit(failed ? 1 : 0);
