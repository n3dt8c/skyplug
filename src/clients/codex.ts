import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileAtomic } from "../lib/atomic-write.ts";
import { backupFile } from "../lib/backup.ts";
import type { ClientPreset, McpServerEntry, PlannedEdit } from "./types.ts";

// Codex CLI uses TOML: [mcp_servers.<name>] with command and args.
const configPath = (home: string): string => join(home, ".codex/config.toml");

function tomlBlock(entry: McpServerEntry): string {
  const args = entry.args.map((a) => JSON.stringify(a)).join(", ");
  return `\n[mcp_servers.computer-use]\ncommand = ${JSON.stringify(entry.command)}\nargs = [${args}]\n`;
}

export const codexPreset: ClientPreset = {
  id: "codex",
  displayName: "Codex CLI",
  configPath,
  detect: (home) => existsSync(configPath(home)),
  plan(home: string, entry: McpServerEntry): PlannedEdit[] {
    const file = configPath(home);
    const text = existsSync(file) ? readFileSync(file, "utf8") : "";
    if (/^\[mcp_servers\.computer-use\]/m.test(text)) return [];
    return [
      {
        file,
        summary: `append [mcp_servers.computer-use] in ${file}`,
        apply: () => {
          backupFile(file);
          writeFileAtomic(file, text + tomlBlock(entry));
        },
      },
    ];
  },
};
