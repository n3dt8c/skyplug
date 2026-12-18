import { copyFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { writeFileAtomic } from "./atomic-write.ts";

/** UTC timestamp suffix: YYYYMMDD-HHMMSS (sorts lexicographically). */
export function timestampSuffix(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${now.getUTCFullYear()}${p(now.getUTCMonth() + 1)}${p(now.getUTCDate())}` +
    `-${p(now.getUTCHours())}${p(now.getUTCMinutes())}${p(now.getUTCSeconds())}`
  );
}

/** Copy `file` to `<file>.bak-<timestamp>`. Returns null when the file does not exist. */
export function backupFile(file: string, now?: Date): string | null {
  if (!existsSync(file)) return null;
  const dest = `${file}.bak-${timestampSuffix(now)}`;
  copyFileSync(file, dest);
  return dest;
}

/** All backups of `file`, newest first. */
export function listBackups(file: string): string[] {
  const dir = dirname(file);
  const prefix = `${basename(file)}.bak-`;
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.startsWith(prefix))
    .sort()
    .reverse()
    .map((name) => join(dir, name));
}

/** Restore the newest backup over `file`. Returns the backup path, or null when none exists. */
export function restoreNewestBackup(file: string): string | null {
  const newest = listBackups(file)[0];
  if (!newest) return null;
  writeFileAtomic(file, readFileSync(newest, "utf8"));
  return newest;
}
