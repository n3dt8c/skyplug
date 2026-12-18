import { existsSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { readJsonc, setJsoncValue } from "../lib/jsonc-edit.ts";
import type { ClientPreset, McpServerEntry, PlannedEdit } from "./types.ts";

// Zed calls MCP servers "context servers".
const configPath = (home: string): string => join(home, ".config/zed/settings.json");

export const zedPreset: ClientPreset = {
  id: "zed",
  displayName: "Zed",
  configPath,
  detect: (home) => existsSync(configPath(home)),
  plan(home: string, entry: McpServerEntry): PlannedEdit[] {
    const file = configPath(home);
    const value = { command: entry.command, args: entry.args, env: {} };
    const data = readJsonc(file) as { context_servers?: Record<string, unknown> } | null;
    if (isDeepStrictEqual(data?.context_servers?.["computer-use"], value)) return [];
    return [
      {
        file,
        summary: `set context_servers.computer-use in ${file}`,
        apply: () => {
          setJsoncValue(file, ["context_servers", "computer-use"], value);
        },
      },
    ];
  },
};
