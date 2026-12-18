import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backupFile, listBackups, restoreNewestBackup } from "../src/lib/backup.ts";
import { writeFileAtomic } from "../src/lib/atomic-write.ts";

test("backupFile returns null for a missing file", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  assert.equal(backupFile(join(dir, "nope.json")), null);
});

test("backup and restore round-trip with two backups", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "config.json");
  writeFileSync(file, "v1");
  const b1 = backupFile(file, new Date("2026-12-18T10:00:00Z"));
  writeFileSync(file, "v2");
  const b2 = backupFile(file, new Date("2026-12-18T11:00:00Z"));
  assert.ok(b1 && b2);
  assert.equal(listBackups(file)[0], b2);
  assert.equal(restoreNewestBackup(file), b2);
  assert.equal(readFileSync(file, "utf8"), "v2");
});

test("restoreNewestBackup returns null without backups", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "config.json");
  writeFileSync(file, "x");
  assert.equal(restoreNewestBackup(file), null);
});

test("writeFileAtomic leaves no temp files behind", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "out.json");
  writeFileAtomic(file, "done");
  assert.deepEqual(readdirSync(dir), ["out.json"]);
});
