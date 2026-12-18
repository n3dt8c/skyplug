import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildOverride, readSurfaces } from "../src/sky/settings.ts";

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "sfa-sky-"));
  const stateDir = join(dir, "state");
  mkdirSync(stateDir, { recursive: true });
  const settingsPath = join(dir, ".mcp.json");
  writeFileSync(settingsPath, JSON.stringify({
    mcpServers: { cua_repl: { env: {
      CUA_REPL_ENABLED_SURFACES: "browser",
      NODE_REPL_TRUSTED_SERVICES: JSON.stringify({ browser: "@oai/browser-desktop/service" }),
      OTHER: "keep-me"
    } } }
  }));
  return { dir, stateDir, settingsPath };
}

test("adds computer surface and sky service, preserving others", () => {
  const { stateDir, settingsPath } = setup();
  const r = buildOverride(settingsPath, stateDir);
  assert.equal(r.surfaces, "browser,computer");
  assert.match(r.trustedServices, /"sky":"@oai\/sky\/service"/);
  const override = JSON.parse(readFileSync(r.overridePath, "utf8"));
  assert.equal(override.mcpServers.cua_repl.env.OTHER, "keep-me");
  assert.deepEqual(readSurfaces(r.overridePath), ["browser", "computer"]);
});

test("is idempotent and backs up the adapter config on change", () => {
  const { stateDir, settingsPath } = setup();
  const r1 = buildOverride(settingsPath, stateDir);
  const r2 = buildOverride(settingsPath, stateDir);
  assert.equal(r1.overridePath, r2.overridePath);
  const cfg = JSON.parse(readFileSync(r2.adapterConfigPath, "utf8"));
  assert.equal(cfg.cuaReplConfigPath, r2.overridePath);
  const backups = readdirSync(stateDir).filter((f) => f.includes(".bak-"));
  assert.equal(backups.length, 0);
  assert.equal(readSurfaces(r2.overridePath).includes("computer"), true);
});
