import { existsSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { readJsonc, setJsoncValue } from "../lib/jsonc-edit.ts";
import type { ClientPreset, McpServerEntry, PlannedEdit } from "./types.ts";

// Windsurf is now Devin Desktop (renamed June 2026); this is its current
// user config. The legacy ~/.codeium/windsurf/mcp_config.json is imported
// by the app automatically.
const configPath = (home: string): string => join(home, ".config/devin/mcp_config.json");

export const windsurfPreset: ClientPreset = {
  id: "windsurf",
  displayName: "Windsurf / Devin Desktop",
  configPath,
  detect: (home) => existsSync(configPath(home)),
  plan(home: string, entry: McpServerEntry): PlannedEdit[] {
    const file = configPath(home);
    const value = { command: entry.command, args: entry.args };
    const data = readJsonc(file) as { mcpServers?: Record<string, unknown> } | null;
    if (isDeepStrictEqual(data?.mcpServers?.["computer-use"], value)) return [];
    return [
      {
        file,
        summary: `set mcpServers.computer-use in ${file}`,
        apply: () => {
          setJsoncValue(file, ["mcpServers", "computer-use"], value);
        },
      },
    ];
  },
};
