import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runChecks, formatChecks } from "../src/commands/doctor.ts";

test("reports missing ChatGPT app as fail with a hint", async () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-doc-"));
  const checks = await runChecks({ home, stateDir: join(home, "state"), appDirs: [join(home, "Applications")] });
  const app = checks.find((c) => c.id === "chatgpt-app");
  assert.equal(app?.status, "fail");
  assert.ok(app?.hint && app.hint.length > 0);
});

test("app present but no cached Computer Use settings fails with a hint", async () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-doc-"));
  mkdirSync(join(home, "Applications/ChatGPT.app/Contents"), { recursive: true });
  writeFileSync(join(home, "Applications/ChatGPT.app/Contents/Info.plist"),
    `<plist><dict><key>CFBundleShortVersionString</key><string>26.1215.22330</string></dict></plist>`);
  const checks = await runChecks({ home, stateDir: join(home, "state"), appDirs: [join(home, "Applications")] });
  const settings = checks.find((c) => c.id === "settings-file");
  assert.equal(settings?.status, "fail");
  assert.match(settings?.hint ?? "", /ChatGPT/);
});

test("formats checks with status prefixes", () => {
  const text = formatChecks([{ id: "node", status: "ok", detail: "v22" },
    { id: "x", status: "fail", detail: "broken", hint: "fix it" }]);
  assert.match(text, /\[ok\] node/);
  assert.match(text, /\[fail\] x - broken\n {2}hint: fix it/);
});

function doctorHome(appVersion: string, caches: string[], settings = JSON.stringify({ mcpServers: { cua_repl: { env: {} } } })): string {
  const home = mkdtempSync(join(tmpdir(), "sfa-doc-"));
  mkdirSync(join(home, "Applications/ChatGPT.app/Contents"), { recursive: true });
  writeFileSync(join(home, "Applications/ChatGPT.app/Contents/Info.plist"),
    `<plist><dict><key>CFBundleShortVersionString</key><string>${appVersion}</string></dict></plist>`);
  for (const v of caches) {
    const dir = join(home, ".codex/plugins/cache/openai-bundled/unified-computer-use", v);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, ".mcp.json"), settings);
  }
  return home;
}

test("fails when the app version has no matching cache", async () => {
  const home = doctorHome("99.0.0", ["26.1215.22330"]);
  const checks = await runChecks({ home, stateDir: join(home, "state"), appDirs: [join(home, "Applications")] });
  assert.equal(checks.find((c) => c.id === "settings-file")?.status, "fail");
});

test("warns when several cached versions exist", async () => {
  const home = doctorHome("26.1215.22330", ["26.1215.22330", "26.1000.1"]);
  const checks = await runChecks({ home, stateDir: join(home, "state"), appDirs: [join(home, "Applications")] });
  assert.equal(checks.find((c) => c.id === "settings-file")?.status, "warn");
});

test("fails when the settings file has an unexpected shape", async () => {
  const home = doctorHome("26.1215.22330", ["26.1215.22330"], "{}");
  const checks = await runChecks({ home, stateDir: join(home, "state"), appDirs: [join(home, "Applications")] });
  assert.equal(checks.find((c) => c.id === "settings-file")?.status, "fail");
});

test("override check requires the sky trusted service", async () => {
  const home = doctorHome("26.1215.22330", ["26.1215.22330"]);
  const stateDir = join(home, "state");
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(join(stateDir, "unified-computer-use.json"), JSON.stringify({
    mcpServers: { cua_repl: { env: {
      CUA_REPL_ENABLED_SURFACES: "browser,computer",
      NODE_REPL_TRUSTED_SERVICES: JSON.stringify({ browser: "@oai/browser-desktop/service" })
    } } }
  }));
  const checks = await runChecks({ home, stateDir, appDirs: [join(home, "Applications")] });
  assert.equal(checks.find((c) => c.id === "override-file")?.status, "fail");
});
