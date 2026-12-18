import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverChatGpt } from "../src/sky/discover.ts";

function fakeHome(versions: string[]): string {
  const home = mkdtempSync(join(tmpdir(), "sfa-home-"));
  mkdirSync(join(home, "Applications/ChatGPT.app/Contents"), { recursive: true });
  writeFileSync(join(home, "Applications/ChatGPT.app/Contents/Info.plist"),
    `<?xml version="1.0"?><plist><dict><key>CFBundleShortVersionString</key><string>26.1215.22330</string></dict></plist>`);
  for (const v of versions) {
    const dir = join(home, ".codex/plugins/cache/openai-bundled/unified-computer-use", v);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, ".mcp.json"), "{}");
  }
  return home;
}

test("finds app, matching version and settings", () => {
  const home = fakeHome(["26.1000.1", "26.1215.22330"]);
  const r = discoverChatGpt({ home });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.install.version, "26.1215.22330");
    assert.match(r.install.settingsPath, /26\.1215\.22330/);
  }
});

test("falls back to newest version dir when the exact one is missing", () => {
  const home = fakeHome(["26.1000.1"]);
  const r = discoverChatGpt({ home });
  assert.ok(r.ok);
  if (r.ok) assert.match(r.install.settingsPath, /26\.1000\.1/);
});

test("explains a missing app", () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-home-"));
  const r = discoverChatGpt({ home });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.hint, /ChatGPT/);
});

test("flags a version mismatch and lists cached versions", () => {
  const home = fakeHome(["26.1000.1", "26.0900.1"]);
  const r = discoverChatGpt({ home });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.install.versionMatched, false);
    assert.deepEqual(r.install.cachedVersions, ["26.0900.1", "26.1000.1"]);
  }
});

test("reports a matched version", () => {
  const home = fakeHome(["26.1215.22330"]);
  const r = discoverChatGpt({ home });
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.install.versionMatched, true);
});
