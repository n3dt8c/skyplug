export interface McpServerEntry {
  command: string;
  args: string[];
}

export interface PlannedEdit {
  file: string;
  summary: string;
  apply(): void;
}

export interface ClientPreset {
  id: string;
  displayName: string;
  /** Config file this preset edits, or null for print-only presets. */
  configPath(home: string): string | null;
  /** True when the client appears to be installed (config file exists). */
  detect(home: string): boolean;
  /** Edits needed to register the server; empty when already configured. */
  plan(home: string, entry: McpServerEntry): PlannedEdit[];
}

export const COMPUTER_USE_SERVER: McpServerEntry = {
  command: "npx",
  args: ["-y", "codex-computer-use-mcp"],
};
