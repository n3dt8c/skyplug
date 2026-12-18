import type { ClientPreset, McpServerEntry } from "./types.ts";

export type GenericPreset = ClientPreset & {
  printSnippet(entry: McpServerEntry): string;
};

export const genericPreset: GenericPreset = {
  id: "generic",
  displayName: "Generic MCP client",
  configPath: () => null,
  detect: () => true,
  plan: () => [],
  printSnippet(entry: McpServerEntry): string {
    return JSON.stringify(
      { mcpServers: { "computer-use": { command: entry.command, args: entry.args } } },
      null,
      2,
    );
  },
};
