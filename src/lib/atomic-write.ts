import { renameSync, writeFileSync } from "node:fs";

/** Write a file atomically: temp file in the same dir, then rename. */
export function writeFileAtomic(file: string, content: string): void {
  const tmp = `${file}.tmp-${process.pid}`;
  writeFileSync(tmp, content, { mode: 0o600 });
  renameSync(tmp, file);
}
