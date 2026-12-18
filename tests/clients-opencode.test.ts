import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { opencodePreset } from "../src/clients/opencode.ts";
import { COMPUTER_USE_SERVER } from "../src/clients/types.ts";

function homeWithConfig(text: string): string {
  const home = mkdtempSync(join(tmpdir(), "sfa-client-"));
  mkdirSync(join(home, ".config/opencode"), { recursive: true });
  writeFileSync(join(home, ".config/opencode/opencode.jsonc"), text);
  return home;
}

test("plans the mcp entry for opencode", () => {
  const home = homeWithConfig(`{\n  // theme\n  "theme": "dark"\n}\n`);
  const edits = opencodePreset.plan(home, COMPUTER_USE_SERVER);
  assert.equal(edits.length, 1);
  edits[0].apply();
  const text = readFileSync(edits[0].file, "utf8");
  assert.match(text, /theme/);
  assert.match(text, /computer-use/);
});

test("plans nothing when already configured", () => {
  const home = homeWithConfig(JSON.stringify({
    mcp: { "computer-use": { type: "local", command: ["npx", "-y", "codex-computer-use-mcp"], enabled: true } }
  }));
  assert.equal(opencodePreset.plan(home, COMPUTER_USE_SERVER).length, 0);
});
