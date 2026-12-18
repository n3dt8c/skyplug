import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { geminiPreset } from "../src/clients/gemini.ts";
import { vscodePreset } from "../src/clients/vscode.ts";
import { windsurfPreset } from "../src/clients/windsurf.ts";
import { zedPreset } from "../src/clients/zed.ts";
import { codexPreset } from "../src/clients/codex.ts";
import { COMPUTER_USE_SERVER } from "../src/clients/types.ts";

function homeWith(rel: string, text: string): string {
  const home = mkdtempSync(join(tmpdir(), "sfa-more-"));
  mkdirSync(join(home, rel.split("/").slice(0, -1).join("/")), { recursive: true });
  writeFileSync(join(home, rel), text);
  return home;
}

test("gemini writes mcpServers in ~/.gemini/settings.json", () => {
  const home = homeWith(".gemini/settings.json", `{"theme": "dark"}`);
  geminiPreset.plan(home, COMPUTER_USE_SERVER)[0].apply();
  const cfg = JSON.parse(readFileSync(join(home, ".gemini/settings.json"), "utf8"));
  assert.equal(cfg.theme, "dark");
  assert.deepEqual(cfg.mcpServers["computer-use"], { command: "npx", args: ["-y", "codex-computer-use-mcp"] });
});

test("vscode writes mcpServers in ~/.copilot/mcp-config.json", () => {
  const home = homeWith(".copilot/mcp-config.json", "{}");
  vscodePreset.plan(home, COMPUTER_USE_SERVER)[0].apply();
  const cfg = JSON.parse(readFileSync(join(home, ".copilot/mcp-config.json"), "utf8"));
  assert.equal(cfg.mcpServers["computer-use"].type, "stdio");
});

test("windsurf writes mcpServers in ~/.config/devin/mcp_config.json", () => {
  const home = homeWith(".config/devin/mcp_config.json", "{}");
  windsurfPreset.plan(home, COMPUTER_USE_SERVER)[0].apply();
  const cfg = JSON.parse(readFileSync(join(home, ".config/devin/mcp_config.json"), "utf8"));
  assert.equal(cfg.mcpServers["computer-use"].command, "npx");
});

test("zed writes context_servers", () => {
  const home = homeWith(".config/zed/settings.json", "{}");
  zedPreset.plan(home, COMPUTER_USE_SERVER)[0].apply();
  const cfg = JSON.parse(readFileSync(join(home, ".config/zed/settings.json"), "utf8"));
  assert.deepEqual(cfg.context_servers["computer-use"], { command: "npx", args: ["-y", "codex-computer-use-mcp"], env: {} });
});

test("codex appends a TOML block once", () => {
  const home = homeWith(".codex/config.toml", `model = "gpt-6"\n`);
  const edits = codexPreset.plan(home, COMPUTER_USE_SERVER);
  assert.equal(edits.length, 1);
  edits[0].apply();
  const text = readFileSync(join(home, ".codex/config.toml"), "utf8");
  assert.match(text, /\[mcp_servers\.computer-use\]/);
  assert.match(text, /command = "npx"/);
  assert.equal(codexPreset.plan(home, COMPUTER_USE_SERVER).length, 0);
});
