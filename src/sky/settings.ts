import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readJsonc, setJsoncValue } from "../lib/jsonc-edit.ts";
import { writeFileAtomic } from "../lib/atomic-write.ts";

export interface OverrideResult {
  overridePath: string;
  adapterConfigPath: string;
  surfaces: string;
  trustedServices: string;
}

export interface ComputedOverride {
  surfaces: string;
  trustedServices: string;
}

const REQUIRED_SURFACES = ["browser", "computer"] as const;
const REQUIRED_SERVICES: Record<string, string> = {
  browser: "@oai/browser-desktop/service",
  sky: "@oai/sky/service",
};

interface SettingsData {
  mcpServers?: { cua_repl?: { env?: Record<string, string> } };
}

function prepare(settingsPath: string): {
  data: SettingsData;
  env: Record<string, string>;
  surfaces: string;
  trustedServices: string;
} {
  const data = readJsonc(settingsPath) as SettingsData;
  const repl = data.mcpServers?.cua_repl;
  if (!data.mcpServers || !repl) {
    throw new Error(
      `${settingsPath} has no mcpServers.cua_repl entry - is this a Computer Use settings file?`,
    );
  }
  const env = (repl.env ??= {});

  const surfaceSet = new Set(
    String(env.CUA_REPL_ENABLED_SURFACES ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  for (const s of REQUIRED_SURFACES) surfaceSet.add(s);
  const surfaces = [...surfaceSet].join(",");

  let trusted: Record<string, string> = {};
  try {
    trusted = JSON.parse(env.NODE_REPL_TRUSTED_SERVICES ?? "{}") as Record<string, string>;
  } catch {
    trusted = {};
  }
  Object.assign(trusted, REQUIRED_SERVICES);
  const trustedServices = JSON.stringify(trusted);

  return { data, env, surfaces, trustedServices };
}

/** Compute the effective surfaces and trusted services without writing anything. */
export function computeOverride(settingsPath: string): ComputedOverride {
  const { surfaces, trustedServices } = prepare(settingsPath);
  return { surfaces, trustedServices };
}

export function readSurfaces(overridePath: string): string[] {
  const data = readJsonc(overridePath) as {
    mcpServers?: { cua_repl?: { env?: { CUA_REPL_ENABLED_SURFACES?: string } } };
  };
  const raw = data?.mcpServers?.cua_repl?.env?.CUA_REPL_ENABLED_SURFACES ?? "";
  return String(raw)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Build the adapter override from ChatGPT's runtime settings:
 * - union CUA_REPL_ENABLED_SURFACES with browser+computer
 * - ensure NODE_REPL_TRUSTED_SERVICES knows browser and sky, keeping other entries
 * - write <stateDir>/unified-computer-use.json
 * - merge cuaReplConfigPath into <stateDir>/config.json
 */
export function buildOverride(settingsPath: string, stateDir: string): OverrideResult {
  const { data, env, surfaces, trustedServices } = prepare(settingsPath);
  env.CUA_REPL_ENABLED_SURFACES = surfaces;
  env.NODE_REPL_TRUSTED_SERVICES = trustedServices;

  mkdirSync(stateDir, { recursive: true });
  const overridePath = join(stateDir, "unified-computer-use.json");
  const content = JSON.stringify(data, null, 2) + "\n";
  if (!existsSync(overridePath) || readFileSync(overridePath, "utf8") !== content) {
    writeFileAtomic(overridePath, content);
  }

  const adapterConfigPath = join(stateDir, "config.json");
  const current = existsSync(adapterConfigPath)
    ? (readJsonc(adapterConfigPath) as { cuaReplConfigPath?: string })
    : undefined;
  if (current?.cuaReplConfigPath !== overridePath) {
    setJsoncValue(adapterConfigPath, ["cuaReplConfigPath"], overridePath);
  }

  return { overridePath, adapterConfigPath, surfaces, trustedServices };
}
