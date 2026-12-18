import { existsSync } from "node:fs";
import { join } from "node:path";
import { restoreNewestBackup } from "../lib/backup.ts";
import { PRESETS } from "../clients/index.ts";

export interface RestoreResult {
  file: string;
  restoredFrom: string | null;
}

/** Files that `restore` covers by default: adapter + override state and existing client configs. */
export function defaultRestoreFiles(stateDir: string, home: string): string[] {
  const files = [join(stateDir, "config.json"), join(stateDir, "unified-computer-use.json")];
  for (const preset of PRESETS) {
    const config = preset.configPath(home);
    if (config && existsSync(config)) files.push(config);
  }
  return files;
}

/** Restore the newest backup for each file. Returns what was (not) restored. */
export function runRestore(files: string[], _opts: { yes: boolean }): RestoreResult[] {
  return files.map((file) => ({ file, restoredFrom: restoreNewestBackup(file) }));
}
