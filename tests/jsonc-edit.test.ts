import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setJsoncValue, readJsonc } from "../src/lib/jsonc-edit.ts";

test("preserves comments and existing keys", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "opencode.jsonc");
  writeFileSync(file, `{
  // my comment
  "theme": "dark", /* inline */
  "mcp": {}
}
`);
  const changed = setJsoncValue(file, ["mcp", "computer-use"], { enabled: true });
  assert.equal(changed, true);
  const text = readFileSync(file, "utf8");
  assert.match(text, /my comment/);
  assert.match(text, /inline/);
  assert.equal((readJsonc(file) as any).theme, "dark");
  assert.equal((readJsonc(file) as any).mcp["computer-use"].enabled, true);
});

test("reports no change when value is identical", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "c.json");
  writeFileSync(file, `{"a":1}`);
  assert.equal(setJsoncValue(file, ["a"], 1), false);
});

test("backs up the file before changing it, never on a no-op", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "c.json");
  writeFileSync(file, `{"a":1}`);
  assert.equal(setJsoncValue(file, ["a"], 1), false);
  assert.deepEqual(readdirSync(dir), ["c.json"]);
  assert.equal(setJsoncValue(file, ["a"], 2), true);
  assert.equal(readdirSync(dir).filter((f) => f.includes(".bak-")).length, 1);
});
