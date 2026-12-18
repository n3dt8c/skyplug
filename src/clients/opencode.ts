import { existsSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { readJsonc, setJsoncValue } from "../lib/jsonc-edit.ts";
import type { ClientPreset, McpServerEntry, PlannedEdit } from "./types.ts";

const configPath = (home: string): string => join(home, ".config/opencode/opencode.jsonc");

export const opencodePreset: ClientPreset = {
  id: "opencode",
  displayName: "OpenCode",
  configPath,
  detect: (home) => existsSync(configPath(home)),
  plan(home: string, entry: McpServerEntry): PlannedEdit[] {
    const file = configPath(home);
    const value = {
      type: "local",
      command: [entry.command, ...entry.args],
      enabled: true,
    };
    const data = readJsonc(file) as { mcp?: Record<string, unknown> } | null;
    if (isDeepStrictEqual(data?.mcp?.["computer-use"], value)) return [];
    return [
      {
        file,
        summary: `set mcp.computer-use in ${file}`,
        apply: () => {
          setJsoncValue(file, ["mcp", "computer-use"], value);
        },
      },
    ];
  },
};
