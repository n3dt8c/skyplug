import { existsSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { readJsonc, setJsoncValue } from "../lib/jsonc-edit.ts";
import type { ClientPreset, McpServerEntry, PlannedEdit } from "./types.ts";

const configPath = (home: string): string => join(home, ".gemini/settings.json");

export const geminiPreset: ClientPreset = {
  id: "gemini",
  displayName: "Gemini CLI",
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
