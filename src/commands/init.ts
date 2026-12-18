import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { discoverChatGpt } from "../sky/discover.ts";
import { buildOverride, computeOverride } from "../sky/settings.ts";
import { getPreset, PRESETS } from "../clients/index.ts";
import { COMPUTER_USE_SERVER, type PlannedEdit } from "../clients/types.ts";

export interface InitOptions {
  home: string;
  stateDir: string;
  clients: string[];
  dryRun: boolean;
  yes: boolean;
}

export async function runInit(opts: InitOptions): Promise<number> {
  // Validate every input before any side effect.
  const ids =
    opts.clients.length > 0
      ? opts.clients
      : PRESETS.filter((p) => p.detect(opts.home)).map((p) => p.id);
  for (const id of ids) {
    if (!getPreset(id)) {
      console.error(`unknown client: ${id} (known: ${PRESETS.map((p) => p.id).join(", ")})`);
      return 1;
    }
  }

  const discovery = discoverChatGpt({ home: opts.home });
  if (!discovery.ok) {
    console.error(`Cannot set up: ${discovery.reason}`);
    console.error(`  hint: ${discovery.hint}`);
    return 1;
  }
  const { settingsPath, version, versionMatched } = discovery.install;
  if (!versionMatched) {
    console.error(
      `Cannot set up: no Computer Use settings for ChatGPT ${version} - refusing to write from an older cache.`,
    );
    console.error("  hint: Open ChatGPT once so it writes settings for the current version, then retry.");
    return 1;
  }

  const overridePath = join(opts.stateDir, "unified-computer-use.json");
  const adapterConfigPath = join(opts.stateDir, "config.json");

  if (opts.dryRun) {
    let computed;
    try {
      computed = computeOverride(settingsPath);
    } catch (error) {
      console.error(`Cannot set up: ${(error as Error).message}`);
      console.error("  hint: Open ChatGPT once so it rewrites its Computer Use settings.");
      return 1;
    }
    console.log(`would enable surfaces: ${computed.surfaces}`);
    console.log(`would trust services: ${computed.trustedServices}`);
    console.log(`would write override: ${overridePath}`);
    console.log(`would set cuaReplConfigPath in: ${adapterConfigPath}`);
  } else {
    try {
      const override = buildOverride(settingsPath, opts.stateDir);
      console.log(`settings: surfaces=${override.surfaces}`);
      console.log(`override: ${override.overridePath}`);
      console.log(`adapter config: ${override.adapterConfigPath}`);
    } catch (error) {
      console.error(`Cannot set up: ${(error as Error).message}`);
      console.error("  hint: Open ChatGPT once so it rewrites its Computer Use settings.");
      return 1;
    }
  }

  const edits: PlannedEdit[] = [];
  for (const id of ids) {
    edits.push(...getPreset(id)!.plan(opts.home, COMPUTER_USE_SERVER));
  }

  if (edits.length === 0) {
    console.log("clients: nothing to do");
    return 0;
  }

  for (const edit of edits) {
    console.log(`${opts.dryRun ? "would apply" : "planned"}: ${edit.summary}`);
  }
  if (opts.dryRun) return 0;

  if (!opts.yes) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question("Apply these changes? [y/N] ");
    rl.close();
    if (!/^y(es)?$/i.test(answer.trim())) return 1;
  }
  for (const edit of edits) edit.apply();
  console.log("done - restart the client(s) to pick up the new MCP server");
  return 0;
}
