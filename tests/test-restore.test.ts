import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runRestore } from "../src/commands/restore.ts";
import { backupFile } from "../src/lib/backup.ts";

test("restore brings back the newest backup and reports missing ones", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-r-"));
  const file = join(dir, "config.json");
  writeFileSync(file, "orig");
  backupFile(file, new Date("2026-12-18T10:00:00Z"));
  writeFileSync(file, "broken");
  const results = runRestore([file, join(dir, "missing.json")], { yes: true });
  assert.equal(readFileSync(file, "utf8"), "orig");
  assert.ok(results[0].restoredFrom);
  assert.equal(results[1].restoredFrom, null);
});
