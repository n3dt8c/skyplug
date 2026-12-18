import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claudePreset } from "../src/clients/claude.ts";
import { cursorPreset } from "../src/clients/cursor.ts";
import { genericPreset } from "../src/clients/generic.ts";
import { COMPUTER_USE_SERVER } from "../src/clients/types.ts";
import { getPreset } from "../src/clients/index.ts";

test("claude writes mcpServers.computer-use", () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-c-"));
  writeFileSync(join(home, ".claude.json"), `{"numStartups": 3}`);
  const edits = claudePreset.plan(home, COMPUTER_USE_SERVER);
  assert.equal(edits.length, 1);
  edits[0].apply();
  const cfg = JSON.parse(readFileSync(join(home, ".claude.json"), "utf8"));
  assert.equal(cfg.numStartups, 3);
  assert.deepEqual(cfg.mcpServers["computer-use"], { command: "npx", args: ["-y", "codex-computer-use-mcp"] });
});

test("cursor uses ~/.cursor/mcp.json and is idempotent", () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-c-"));
  mkdirSync(join(home, ".cursor"), { recursive: true });
  writeFileSync(join(home, ".cursor/mcp.json"), "{}");
  cursorPreset.plan(home, COMPUTER_USE_SERVER)[0].apply();
  assert.equal(cursorPreset.plan(home, COMPUTER_USE_SERVER).length, 0);
});

test("generic prints a snippet and has no config path", () => {
  assert.equal(genericPreset.configPath("/tmp/x"), null);
  assert.match(genericPreset.printSnippet(COMPUTER_USE_SERVER), /codex-computer-use-mcp/);
  assert.equal(getPreset("nope"), undefined);
});
