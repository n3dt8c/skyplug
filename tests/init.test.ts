import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInit } from "../src/commands/init.ts";

function fakeHome(): string {
  const home = mkdtempSync(join(tmpdir(), "sfa-init-"));
  mkdirSync(join(home, "Applications/ChatGPT.app/Contents"), { recursive: true });
  writeFileSync(join(home, "Applications/ChatGPT.app/Contents/Info.plist"),
    `<plist><dict><key>CFBundleShortVersionString</key><string>26.1215.22330</string></dict></plist>`);
  const cache = join(home, ".codex/plugins/cache/openai-bundled/unified-computer-use/26.1215.22330");
  mkdirSync(cache, { recursive: true });
  writeFileSync(join(cache, ".mcp.json"), JSON.stringify({
    mcpServers: { cua_repl: { env: { CUA_REPL_ENABLED_SURFACES: "browser" } } } }));
  mkdirSync(join(home, ".config/opencode"), { recursive: true });
  writeFileSync(join(home, ".config/opencode/opencode.jsonc"), "{}\n");
  return home;
}

test("--dry-run writes nothing", async () => {
  const home = fakeHome();
  const stateDir = join(home, "state");
  const code = await runInit({ home, stateDir, clients: ["opencode"], dryRun: true, yes: false });
  assert.equal(code, 0);
  assert.equal(readFileSync(join(home, ".config/opencode/opencode.jsonc"), "utf8"), "{}\n");
  assert.throws(() => readFileSync(join(stateDir, "config.json")));
});

test("init writes override and client config, twice is idempotent", async () => {
  const home = fakeHome();
  const stateDir = join(home, "state");
  assert.equal(await runInit({ home, stateDir, clients: ["opencode"], dryRun: false, yes: true }), 0);
  const cfg = JSON.parse(readFileSync(join(stateDir, "config.json"), "utf8"));
  assert.match(cfg.cuaReplConfigPath, /unified-computer-use\.json$/);
  const first = readFileSync(join(home, ".config/opencode/opencode.jsonc"), "utf8");
  assert.equal(await runInit({ home, stateDir, clients: ["opencode"], dryRun: false, yes: true }), 0);
  assert.equal(readFileSync(join(home, ".config/opencode/opencode.jsonc"), "utf8"), first);
});

test("refuses on version mismatch and writes nothing", async () => {
  const home = fakeHome();
  writeFileSync(join(home, "Applications/ChatGPT.app/Contents/Info.plist"),
    `<plist><dict><key>CFBundleShortVersionString</key><string>99.0.0</string></dict></plist>`);
  const stateDir = join(home, "state");
  assert.equal(await runInit({ home, stateDir, clients: ["opencode"], dryRun: false, yes: true }), 1);
  assert.throws(() => readFileSync(join(stateDir, "config.json")));
  assert.equal(readFileSync(join(home, ".config/opencode/opencode.jsonc"), "utf8"), "{}\n");
});

test("validates client ids before touching anything", async () => {
  const home = fakeHome();
  const stateDir = join(home, "state");
  assert.equal(await runInit({ home, stateDir, clients: ["opencod"], dryRun: false, yes: true }), 1);
  assert.throws(() => readFileSync(join(stateDir, "config.json")));
});

test("explains a settings file with an unexpected shape", async () => {
  const home = fakeHome();
  writeFileSync(join(home, ".codex/plugins/cache/openai-bundled/unified-computer-use/26.1215.22330/.mcp.json"), "{}");
  const stateDir = join(home, "state");
  assert.equal(await runInit({ home, stateDir, clients: ["opencode"], dryRun: false, yes: true }), 1);
  assert.throws(() => readFileSync(join(stateDir, "config.json")));
});

test("--dry-run validates the settings file", async () => {
  const home = fakeHome();
  writeFileSync(join(home, ".codex/plugins/cache/openai-bundled/unified-computer-use/26.1215.22330/.mcp.json"), "{}");
  const stateDir = join(home, "state");
  assert.equal(await runInit({ home, stateDir, clients: ["opencode"], dryRun: true, yes: false }), 1);
});
