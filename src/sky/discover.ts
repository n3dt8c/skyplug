import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export interface ChatGptInstall {
  appPath: string;
  version: string;
  settingsPath: string;
  versionMatched: boolean;
  cachedVersions: string[];
  componentPath: string | null;
}

export type DiscoveryResult =
  | { ok: true; install: ChatGptInstall }
  | { ok: false; reason: string; hint: string };

const CACHE_REL = ".codex/plugins/cache/openai-bundled/unified-computer-use";
const COMPONENT_REL = ".codex/computer-use/Codex Computer Use.app";
const OPEN_HINT =
  "Install the ChatGPT macOS app from chatgpt.com/download, open it once, and make sure Computer Use is available in its settings.";

/** Locate the ChatGPT app, its version and the Computer Use runtime settings. Never hardcodes a version. */
export function discoverChatGpt(opts: { home: string; appDirs?: string[] }): DiscoveryResult {
  const dirs = opts.appDirs ?? [join(opts.home, "Applications"), "/Applications"];
  const appCandidates = dirs.map((dir) => join(dir, "ChatGPT.app"));
  const appPath = appCandidates.find((p) => existsSync(p));
  if (!appPath) {
    return { ok: false, reason: "ChatGPT.app not found", hint: OPEN_HINT };
  }

  const plist = join(appPath, "Contents/Info.plist");
  const version = existsSync(plist)
    ? readFileSync(plist, "utf8").match(
        /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/,
      )?.[1]
    : undefined;
  if (!version) {
    return {
      ok: false,
      reason: `Could not read the app version from ${plist}`,
      hint: `Open ChatGPT once so it writes its version. ${OPEN_HINT}`,
    };
  }

  const cacheDir = join(opts.home, CACHE_REL);
  const cachedVersions = existsSync(cacheDir)
    ? readdirSync(cacheDir)
        .filter((v) => existsSync(join(cacheDir, v, ".mcp.json")))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    : [];
  const exact = cachedVersions.includes(version) ? join(cacheDir, version, ".mcp.json") : undefined;
  const newest = cachedVersions.at(-1);
  const settingsPath = exact ?? (newest ? join(cacheDir, newest, ".mcp.json") : undefined);
  const versionMatched = exact !== undefined;
  if (!settingsPath) {
    return {
      ok: false,
      reason: `No Computer Use runtime settings found under ${cacheDir}`,
      hint: `Open ChatGPT once and enable Computer Use (Any App). ${OPEN_HINT}`,
    };
  }

  const component = join(opts.home, COMPONENT_REL);
  return {
    ok: true,
    install: {
      appPath,
      version,
      settingsPath,
      versionMatched,
      cachedVersions,
      componentPath: existsSync(component) ? component : null,
    },
  };
}
