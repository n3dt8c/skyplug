import { existsSync } from "node:fs";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { discoverChatGpt } from "../sky/discover.ts";
import { readSurfaces } from "../sky/settings.ts";
import { readJsonc } from "../lib/jsonc-edit.ts";

const execFileP = promisify(execFile);

export interface Check {
  id: string;
  status: "ok" | "warn" | "fail";
  detail: string;
  hint?: string;
}

export interface CheckOptions {
  home: string;
  stateDir: string;
  /** Override the app search dirs (tests keep this deterministic). */
  appDirs?: string[];
  /** Run the slow `npx codex-computer-use-mcp --status` check (default: false). */
  checkAdapter?: boolean;
}

export function formatChecks(checks: Check[]): string {
  return checks
    .map((c) => `[${c.status}] ${c.id} - ${c.detail}${c.hint ? `\n  hint: ${c.hint}` : ""}`)
    .join("\n");
}

async function adapterStatus(): Promise<Check> {
  try {
    const { stdout } = await execFileP("npx", ["-y", "codex-computer-use-mcp", "--status"], {
      timeout: 60_000,
    });
    const first = stdout.trim().split("\n")[0] || "adapter answered";
    return { id: "adapter-status", status: "ok", detail: first };
  } catch {
    return {
      id: "adapter-status",
      status: "warn",
      detail: "adapter did not answer",
      hint: "Check your network or run: npx -y codex-computer-use-mcp --status",
    };
  }
}

export async function runChecks(opts: CheckOptions): Promise<Check[]> {
  const checks: Check[] = [];

  checks.push(
    process.platform === "darwin"
      ? { id: "platform", status: "ok", detail: process.platform }
      : { id: "platform", status: "fail", detail: process.platform, hint: "Skydive is macOS only." },
  );
  checks.push(
    process.arch === "arm64"
      ? { id: "arch", status: "ok", detail: process.arch }
      : { id: "arch", status: "warn", detail: process.arch, hint: "Apple Silicon expected; the signed service is arm64." },
  );
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  checks.push(
    nodeMajor >= 22
      ? { id: "node", status: "ok", detail: process.version }
      : { id: "node", status: "fail", detail: process.version, hint: "Install Node 22 or newer." },
  );

  const discovery = discoverChatGpt({ home: opts.home, appDirs: opts.appDirs });
  if (discovery.ok) {
    checks.push({ id: "chatgpt-app", status: "ok", detail: discovery.install.appPath });
    checks.push(
      discovery.install.componentPath
        ? { id: "chatgpt-component", status: "ok", detail: discovery.install.componentPath }
        : {
            id: "chatgpt-component",
            status: "warn",
            detail: "Computer Use component not found",
            hint: "Open ChatGPT and install its Computer Use component.",
          },
    );
    const { settingsPath, version, versionMatched, cachedVersions } = discovery.install;
    let shapeError: string | null = null;
    try {
      const data = readJsonc(settingsPath) as { mcpServers?: { cua_repl?: unknown } } | null;
      if (!data?.mcpServers?.cua_repl) shapeError = "settings file has no mcpServers.cua_repl entry";
    } catch (error) {
      shapeError = (error as Error).message;
    }
    if (shapeError) {
      checks.push({
        id: "settings-file",
        status: "fail",
        detail: shapeError,
        hint: "Open ChatGPT once so it rewrites its Computer Use settings.",
      });
    } else if (!versionMatched) {
      checks.push({
        id: "settings-file",
        status: "fail",
        detail: `no Computer Use settings for app version ${version}`,
        hint: "ChatGPT was updated? Open ChatGPT once so it writes settings for the current version, then retry.",
      });
    } else if (cachedVersions.length > 1) {
      checks.push({
        id: "settings-file",
        status: "warn",
        detail: `${settingsPath} (${cachedVersions.length} cached versions)`,
        hint: "Several cached versions exist; the current app version's settings are used.",
      });
    } else {
      checks.push({ id: "settings-file", status: "ok", detail: settingsPath });
    }
  } else {
    checks.push({ id: "chatgpt-app", status: "fail", detail: discovery.reason, hint: discovery.hint });
    checks.push({
      id: "settings-file",
      status: "fail",
      detail: "Computer Use runtime settings not found",
      hint: `Open ChatGPT once and enable Computer Use. ${discovery.hint}`,
    });
  }

  const overridePath = join(opts.stateDir, "unified-computer-use.json");
  if (!existsSync(overridePath)) {
    checks.push({
      id: "override-file",
      status: "fail",
      detail: `${overridePath} missing`,
      hint: "Run: skydive-for-all init",
    });
  } else {
    const surfaces = readSurfaces(overridePath);
    let skyTrusted = false;
    try {
      const data = readJsonc(overridePath) as {
        mcpServers?: { cua_repl?: { env?: { NODE_REPL_TRUSTED_SERVICES?: string } } };
      };
      const trusted = JSON.parse(
        data?.mcpServers?.cua_repl?.env?.NODE_REPL_TRUSTED_SERVICES ?? "{}",
      ) as Record<string, string>;
      skyTrusted = trusted.sky === "@oai/sky/service";
    } catch {
      skyTrusted = false;
    }
    const missing = [
      ...(surfaces.includes("computer") ? [] : ["computer surface"]),
      ...(skyTrusted ? [] : ["sky trusted service"]),
    ];
    checks.push(
      missing.length === 0
        ? {
            id: "override-file",
            status: "ok",
            detail: `${overridePath} (surfaces: ${surfaces.join(",")})`,
          }
        : {
            id: "override-file",
            status: "fail",
            detail: `${overridePath} missing: ${missing.join(", ")}`,
            hint: "Run: skydive-for-all init",
          },
    );
  }

  const adapterConfigPath = join(opts.stateDir, "config.json");
  if (!existsSync(adapterConfigPath)) {
    checks.push({
      id: "adapter-config",
      status: "fail",
      detail: `${adapterConfigPath} missing`,
      hint: "Run: skydive-for-all init",
    });
  } else {
    const cfg = readJsonc(adapterConfigPath) as { cuaReplConfigPath?: string };
    checks.push(
      cfg.cuaReplConfigPath === overridePath
        ? { id: "adapter-config", status: "ok", detail: `cuaReplConfigPath -> ${overridePath}` }
        : {
            id: "adapter-config",
            status: "fail",
            detail: `cuaReplConfigPath is ${cfg.cuaReplConfigPath ?? "unset"}`,
            hint: "Run: skydive-for-all init",
          },
    );
  }

  if (opts.checkAdapter) checks.push(await adapterStatus());
  return checks;
}

export async function runDoctor(opts: CheckOptions): Promise<number> {
  const checks = await runChecks({ ...opts, checkAdapter: true });
  console.log(formatChecks(checks));
  return checks.some((c) => c.status === "fail") ? 1 : 0;
}
