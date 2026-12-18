# skydive-for-all Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A macOS CLI that explains, enables and verifies Skydive/Sky computer use for any MCP-capable AI client.

**Architecture:** TypeScript ESM CLI (`skydive-for-all`) with thin command modules. It discovers the installed ChatGPT app and its Computer Use settings, writes an adapter override (never editing the app's cache as the primary mechanism), and patches client MCP configs through a small preset registry. All file writes go through backup + atomic rename.

**Tech Stack:** Node >= 22, TypeScript, `jsonc-parser` (only runtime dependency), `node:test` + `node:assert` for tests, npm link for local distribution.

**Spec:** `docs/superpowers/specs/2026-12-18-skydive-for-all-design.md`

## Global Constraints

- Node >= 22, ESM (`"type": "module"`), TypeScript strict.
- Only runtime dependency: `jsonc-parser`. No CLI framework, no color library.
- macOS arm64 only; commands check `process.platform === "darwin"` and explain when not.
- English CLI output and docs.
- Never use the ChatGPT plugin cache as the write target; the override file is the mechanism.
- Every write to a user file: backup first (if it exists), print the planned change, write atomically (temp file + rename).
- `--dry-run` writes nothing, anywhere, including backups.
- No telemetry; no network calls except the adapter run through `npx`.
- Adapter state dir: `CODEX_COMPUTER_USE_HOME` or `~/.direct-computer-use`.
- No commits without the owner's explicit approval. Executors leave changes staged and report.
- MIT license.

## Review Focus

- Running `init` twice: second run must report "nothing to do", never duplicate keys or entries.
- ChatGPT app updated to a new version: doctor must fail with an actionable message; init must not write an override from a mismatched cache.
- `opencode.jsonc` comments must survive an edit.
- Interrupted write (Ctrl-C between truncate and write): a config must never end up truncated - atomic rename only.
- `restore` with no backup present: clear message, exit 0, no crash.

---

### Task 1: Project scaffold and CLI skeleton

**Files:**
- Create: `package.json`, `tsconfig.json`, `.gitignore`, `LICENSE`
- Create: `src/cli.ts`
- Create: `tests/cli.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `parseArgs(argv: string[]): ParsedArgs` in `src/cli.ts`; `ParsedArgs = { command: "init" | "doctor" | "test" | "restore" | "print-config" | "help" | "version"; clients: string[]; dryRun: boolean; yes: boolean }`. Later tasks register their command functions in the dispatch switch.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "skydive-for-all",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "bin": { "skydive-for-all": "dist/cli.js" },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "test": "node --test --experimental-strip-types tests/*.test.ts"
  },
  "engines": { "node": ">=22" },
  "dependencies": { "jsonc-parser": "^3.3.1" },
  "devDependencies": { "typescript": "^5.7.0", "@types/node": "^22.0.0" }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

`target ES2022`, `module NodeNext`, `moduleResolution NodeNext`, `strict true`, `outDir dist`, `rootDir src`, `include ["src"]`, plus `allowImportingTsExtensions true` and `rewriteRelativeImportExtensions true` - so src files import each other with `.ts` specifiers (runnable directly on Node >= 22.6 via type stripping) and tsc rewrites them to `.js` on build.

- [ ] **Step 3: Create `.gitignore`** with `node_modules/`, `dist/`, `*.bak-*`.

- [ ] **Step 4: Create `LICENSE`** - MIT, copyright "2026 n3dt8c".

- [ ] **Step 5: Write the failing test `tests/cli.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseArgs } from "../src/cli.ts";

test("parses command and repeated --client", () => {
  assert.deepEqual(parseArgs(["init", "--client", "opencode", "--client", "cursor", "--dry-run"]),
    { command: "init", clients: ["opencode", "cursor"], dryRun: true, yes: false });
});

test("defaults to help with no args", () => {
  assert.equal(parseArgs([]).command, "help");
});

test("--version wins", () => {
  assert.equal(parseArgs(["--version"]).command, "version");
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - `parseArgs` not exported / module not found.

- [ ] **Step 7: Implement `parseArgs` and the `main` dispatch skeleton in `src/cli.ts`**

Signature: `export function parseArgs(argv: string[]): ParsedArgs`. Use `node:util` `parseArgs` with `options: { client: { type: "string", multiple: true }, "dry-run": { type: "boolean" }, yes: { type: "boolean" }, version: { type: "boolean" }, help: { type: "boolean" } }`, `allowPositionals: true`. Unknown command -> `help` with exit code 1 in `main`. Add `#!/usr/bin/env node` shebang as first line.

- [ ] **Step 8: Run test to verify it passes**

Run: `npm test`
Expected: PASS (3 tests).

- [ ] **Step 9: Build and smoke-test the binary**

Run: `npm run build && npm link && skydive-for-all --help`
Expected: usage text printed, exit 0.

- [ ] **Step 10: Stage changes**

Run: `git add -A && git status --short`
Expected: files staged. Do NOT commit (requires approval).

---

### Task 2: File-safety primitives (atomic write + backups)

**Files:**
- Create: `src/lib/atomic-write.ts`
- Create: `src/lib/backup.ts`
- Test: `tests/backup.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `writeFileAtomic(file: string, content: string): void` - writes `<file>.tmp-<pid>` then `renameSync`.
  - `timestampSuffix(now?: Date): string` - `YYYYMMDD-HHMMSS`.
  - `backupFile(file: string, now?: Date): string | null` - `null` when the file does not exist; otherwise copies to `${file}.bak-${timestampSuffix(now)}` and returns the backup path.
  - `listBackups(file: string): string[]` - newest first.
  - `restoreNewestBackup(file: string): string | null` - copies the newest backup back, returns its path; `null` when none exist.

- [ ] **Step 1: Write the failing test `tests/backup.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backupFile, listBackups, restoreNewestBackup } from "../src/lib/backup.ts";
import { writeFileAtomic } from "../src/lib/atomic-write.ts";

test("backupFile returns null for a missing file", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  assert.equal(backupFile(join(dir, "nope.json")), null);
});

test("backup and restore round-trip with two backups", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "config.json");
  writeFileSync(file, "v1");
  const b1 = backupFile(file, new Date("2026-12-18T10:00:00Z"));
  writeFileSync(file, "v2");
  const b2 = backupFile(file, new Date("2026-12-18T11:00:00Z"));
  assert.ok(b1 && b2);
  assert.equal(listBackups(file)[0], b2);
  assert.equal(restoreNewestBackup(file), b2);
  assert.equal(readFileSync(file, "utf8"), "v2");
});

test("restoreNewestBackup returns null without backups", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "config.json");
  writeFileSync(file, "x");
  assert.equal(restoreNewestBackup(file), null);
});

test("writeFileAtomic leaves no temp files behind", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "out.json");
  writeFileAtomic(file, "done");
  assert.deepEqual(readdirSync(dir), ["out.json"]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/lib/backup.ts`.

- [ ] **Step 3: Implement `src/lib/atomic-write.ts`**

`writeFileAtomic(file, content)`: `writeFileSync(tmp, content, { mode: 0o600 })` then `renameSync(tmp, file)`. Use `tmp = `${file}.tmp-${process.pid}``.

- [ ] **Step 4: Implement `src/lib/backup.ts`** with the four exported functions above. `listBackups` globs `${file}.bak-*` via `readdirSync(dirname)` + prefix filter, sorted descending. `restoreNewestBackup` uses `writeFileAtomic` for the copy back.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: PASS (7 tests total).

- [ ] **Step 6: Stage changes**

Run: `git add -A && git status --short`

---

### Task 3: JSONC editing that preserves comments

**Files:**
- Create: `src/lib/jsonc-edit.ts`
- Test: `tests/jsonc-edit.test.ts`

**Interfaces:**
- Consumes: `writeFileAtomic` from Task 2.
- Produces:
  - `type JsonPath = (string | number)[]`
  - `readJsonc(file: string): unknown` - parses, throws `SyntaxError` with line/column on invalid input.
  - `setJsoncValue(file: string, jsonPath: JsonPath, value: unknown): boolean` - returns `true` when the file changed; preserves comments and indentation via `jsonc-parser` `modify` + `applyEdits`; creates missing parent objects.

- [ ] **Step 1: Write the failing test `tests/jsonc-edit.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setJsoncValue, readJsonc } from "../src/lib/jsonc-edit.ts";

test("preserves comments and existing keys", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "opencode.jsonc");
  writeFileSync(file, `{
  // my comment
  "theme": "dark", /* inline */
  "mcp": {}
}
`);
  const changed = setJsoncValue(file, ["mcp", "computer-use"], { enabled: true });
  assert.equal(changed, true);
  const text = readFileSync(file, "utf8");
  assert.match(text, /my comment/);
  assert.match(text, /inline/);
  assert.equal((readJsonc(file) as any).theme, "dark");
  assert.equal((readJsonc(file) as any).mcp["computer-use"].enabled, true);
});

test("reports no change when value is identical", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-"));
  const file = join(dir, "c.json");
  writeFileSync(file, `{"a":1}`);
  assert.equal(setJsoncValue(file, ["a"], 1), false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/lib/jsonc-edit.ts`.

- [ ] **Step 3: Implement `src/lib/jsonc-edit.ts`**

Use `jsonc-parser`'s `parse` (with `allowTrailingComma: true`), `modify(text, path, value, { formattingOptions: { insertSpaces: true, tabSize: 2 } })` and `applyEdits(text, edits)`. Read the file once, compute edits, and only call `writeFileAtomic` when `edits.length > 0`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (9 tests total).

- [ ] **Step 5: Stage changes**

Run: `git add -A && git status --short`

---

### Task 4: ChatGPT discovery

**Files:**
- Create: `src/sky/discover.ts`
- Test: `tests/discover.test.ts`
- Create: `tests/fixtures/home/` - fake home with `Applications/ChatGPT.app/Contents/Info.plist`-equivalent fixture files

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `interface ChatGptInstall { appPath: string; version: string; settingsPath: string; componentPath: string | null }`
  - `type DiscoveryResult = { ok: true; install: ChatGptInstall } | { ok: false; reason: string; hint: string }`
  - `discoverChatGpt(opts: { home: string }): DiscoveryResult`

Behavior: look for the app at `<home>/Applications/ChatGPT.app`, then `/Applications/ChatGPT.app`; version from `Contents/Info.plist` (`CFBundleShortVersionString`); settings at `<home>/.codex/plugins/cache/openai-bundled/unified-computer-use/<version>/.mcp.json`, fallback newest semver dir; component at `<home>/.codex/computer-use/Codex Computer Use.app`. Never hardcode a version.

- [ ] **Step 1: Write the failing test `tests/discover.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/sky/discover.ts`.

- [ ] **Step 3: Implement `src/sky/discover.ts`**

Parse `Info.plist` with a small regex for `<key>CFBundleShortVersionString</key>\s*<string>([^<]+)</string>` (no XML dependency). Semver dir comparison with `localeCompare(..., { numeric: true })`. `componentPath` is `null` when absent (doctor warns later).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (12 tests total).

- [ ] **Step 5: Stage changes**

Run: `git add -A && git status --short`

---

### Task 5: Sky settings override and adapter config

**Files:**
- Create: `src/sky/settings.ts`
- Test: `tests/settings.test.ts`

**Interfaces:**
- Consumes: `readJsonc`, `setJsoncValue` (Task 3), `writeFileAtomic` (Task 2).
- Produces:
  - `interface OverrideResult { overridePath: string; adapterConfigPath: string; surfaces: string; trustedServices: string }`
  - `buildOverride(settingsPath: string, stateDir: string): OverrideResult`
  - `readSurfaces(overridePath: string): string[]`

Behavior: read the ChatGPT settings JSON; union `CUA_REPL_ENABLED_SURFACES` with `["browser", "computer"]`; parse `NODE_REPL_TRUSTED_SERVICES` (default `{}`), ensure `browser: "@oai/browser-desktop/service"` and `sky: "@oai/sky/service"`, keep all other entries; write `<stateDir>/unified-computer-use.json` (full copy with the two values); merge `cuaReplConfigPath` into `<stateDir>/config.json`, preserving other keys, with backup before change. Idempotent.

- [ ] **Step 1: Write the failing test `tests/settings.test.ts`**

```ts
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
  assert.equal(backups.length, 0); // first write creates the file, no backup needed
  assert.equal(readSurfaces(r2.overridePath).includes("computer"), true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/sky/settings.ts`.

- [ ] **Step 3: Implement `src/sky/settings.ts`**

Union helper: `const set = new Set(existing.split(",").map(s => s.trim()).filter(Boolean)); for (const s of required) set.add(s);`. For `config.json`: if it exists, `backupFile` it before `setJsoncValue`; if not, plain atomic write of `{ "cuaReplConfigPath": path }`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (14 tests total).

- [ ] **Step 5: Stage changes**

Run: `git add -A && git status --short`

---

### Task 6: Client registry and the OpenCode preset

**Files:**
- Create: `src/clients/types.ts`, `src/clients/index.ts`, `src/clients/opencode.ts`
- Test: `tests/clients-opencode.test.ts`

**Interfaces:**
- Consumes: `setJsoncValue`, `readJsonc` (Task 3).
- Produces:
  - `interface McpServerEntry { command: string; args: string[] }`
  - `interface PlannedEdit { file: string; summary: string; apply(): void }`
  - `interface ClientPreset { id: string; displayName: string; configPath(home: string): string | null; detect(home: string): boolean; plan(home: string, entry: McpServerEntry): PlannedEdit[] }`
  - `const COMPUTER_USE_SERVER: McpServerEntry = { command: "npx", args: ["-y", "codex-computer-use-mcp"] }`
  - `const PRESETS: ClientPreset[]` in `src/clients/index.ts` with `getPreset(id: string): ClientPreset | undefined`.
  - `const opencodePreset: ClientPreset` - config `~/.config/opencode/opencode.jsonc`, writes `["mcp", "computer-use"] = { type: "local", command: ["npx", "-y", "codex-computer-use-mcp"], enabled: true }`; `plan` returns `[]` when the entry already matches.

- [ ] **Step 1: Write the failing test `tests/clients-opencode.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { opencodePreset } from "../src/clients/opencode.ts";
import { COMPUTER_USE_SERVER } from "../src/clients/types.ts";

function homeWithConfig(text: string): string {
  const home = mkdtempSync(join(tmpdir(), "sfa-client-"));
  mkdirSync(join(home, ".config/opencode"), { recursive: true });
  writeFileSync(join(home, ".config/opencode/opencode.jsonc"), text);
  return home;
}

test("plans the mcp entry for opencode", () => {
  const home = homeWithConfig(`{\n  // theme\n  "theme": "dark"\n}\n`);
  const edits = opencodePreset.plan(home, COMPUTER_USE_SERVER);
  assert.equal(edits.length, 1);
  edits[0].apply();
  const text = readFileSync(edits[0].file, "utf8");
  assert.match(text, /theme/);
  assert.match(text, /computer-use/);
});

test("plans nothing when already configured", () => {
  const home = homeWithConfig(JSON.stringify({
    mcp: { "computer-use": { type: "local", command: ["npx", "-y", "codex-computer-use-mcp"], enabled: true } }
  }));
  assert.equal(opencodePreset.plan(home, COMPUTER_USE_SERVER).length, 0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/clients/opencode.ts`.

- [ ] **Step 3: Implement `src/clients/types.ts` and `src/clients/opencode.ts`**

`plan` reads the file (if missing, treats it as `{}`), compares deep-equal of the intended value at `["mcp", "computer-use"]`, and returns one `PlannedEdit` whose `apply()` calls `setJsoncValue`. `summary` = `set mcp.computer-use in <file>`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (16 tests total).

- [ ] **Step 5: Stage changes**

Run: `git add -A && git status --short`

---

### Task 7: Claude Code, Cursor and generic presets

**Files:**
- Create: `src/clients/claude.ts`, `src/clients/cursor.ts`, `src/clients/generic.ts`
- Modify: `src/clients/index.ts`
- Test: `tests/clients-others.test.ts`

**Interfaces:**
- Consumes: types from Task 6.
- Produces: `claudePreset` (`~/.claude.json`, path `["mcpServers", "computer-use"]`, value `{ command, args }`), `cursorPreset` (`~/.cursor/mcp.json`, same shape), `genericPreset` (`configPath` returns `null`, `plan` returns `[]`, plus `printSnippet(entry: McpServerEntry): string`). `PRESETS` now contains all four.

- [ ] **Step 1: Write the failing test `tests/clients-others.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claudePreset } from "../src/clients/claude.ts";
import { cursorPreset } from "../src/clients/cursor.ts";
import { genericPreset } from "../src/clients/generic.ts";
import { COMPUTER_USE_SERVER } from "../src/clients/types.ts";
import { getPreset } from "../src/clients/index.ts";

test("claude writes mcpServers.computer-use", () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-c-"));
  writeFileSync(join(home, ".claude.json"), `{"numStartups": 3}`);
  const edits = claudePreset.plan(home, COMPUTER_USE_SERVER);
  assert.equal(edits.length, 1);
  edits[0].apply();
  const cfg = JSON.parse(readFileSync(join(home, ".claude.json"), "utf8"));
  assert.equal(cfg.numStartups, 3);
  assert.deepEqual(cfg.mcpServers["computer-use"], { command: "npx", args: ["-y", "codex-computer-use-mcp"] });
});

test("cursor uses ~/.cursor/mcp.json and is idempotent", () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-c-"));
  mkdirSync(join(home, ".cursor"), { recursive: true });
  writeFileSync(join(home, ".cursor/mcp.json"), "{}");
  cursorPreset.plan(home, COMPUTER_USE_SERVER)[0].apply();
  assert.equal(cursorPreset.plan(home, COMPUTER_USE_SERVER).length, 0);
});

test("generic prints a snippet and has no config path", () => {
  assert.equal(genericPreset.configPath("/tmp/x"), null);
  assert.match(genericPreset.printSnippet(COMPUTER_USE_SERVER), /codex-computer-use-mcp/);
  assert.equal(getPreset("nope"), undefined);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/clients/claude.ts`.

- [ ] **Step 3: Implement the three presets** following the opencode pattern; `generic.ts` exports `genericPreset` with an extra `printSnippet`. Extend `PRESETS` in `src/clients/index.ts` to `[opencodePreset, claudePreset, cursorPreset, genericPreset]` and keep `getPreset`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (19 tests total).

- [ ] **Step 5: Wire `print-config` into `src/cli.ts`**

`case "print-config":` prints, per selected preset (or all when `--client` is omitted), the exact config block a user would paste - for `opencode` the `mcp.computer-use` JSONC block, for `claude`/`cursor` the `mcpServers.computer-use` JSON, and the generic MCP snippet at the end. Exit 0.

- [ ] **Step 6: Verify the printed snippet**

Run: `npm run build && skydive-for-all print-config --client opencode`
Expected: JSONC snippet containing `"computer-use"` and `codex-computer-use-mcp`.

- [ ] **Step 7: Stage changes**

Run: `git add -A && git status --short`

---

### Task 8: `doctor` command

**Files:**
- Create: `src/commands/doctor.ts`
- Test: `tests/doctor.test.ts`
- Modify: `src/cli.ts` (dispatch)

**Interfaces:**
- Consumes: `discoverChatGpt` (Task 4), `readSurfaces` (Task 5).
- Produces:
  - `interface Check { id: string; status: "ok" | "warn" | "fail"; detail: string; hint?: string }`
  - `runChecks(opts: { home: string; stateDir: string }): Promise<Check[]>`
  - `formatChecks(checks: Check[]): string` - one line per check, `[ok|warn|fail] id - detail` plus `hint` indented.
  - `runDoctor(opts: { home: string; stateDir: string }): Promise<number>` - exit 0 when no `fail`, 1 otherwise; registered in `cli.ts`.

Check ids: `platform`, `arch`, `node`, `chatgpt-app`, `chatgpt-component`, `settings-file`, `override-file`, `adapter-config`, `adapter-status`.

- [ ] **Step 1: Write the failing test `tests/doctor.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runChecks, formatChecks } from "../src/commands/doctor.ts";

test("reports missing ChatGPT app as fail with a hint", async () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-doc-"));
  const checks = await runChecks({ home, stateDir: join(home, "state") });
  const app = checks.find((c) => c.id === "chatgpt-app");
  assert.equal(app?.status, "fail");
  assert.ok(app?.hint && app.hint.length > 0);
});

test("app present but no cached Computer Use settings fails with a hint", async () => {
  const home = mkdtempSync(join(tmpdir(), "sfa-doc-"));
  mkdirSync(join(home, "Applications/ChatGPT.app/Contents"), { recursive: true });
  writeFileSync(join(home, "Applications/ChatGPT.app/Contents/Info.plist"),
    `<plist><dict><key>CFBundleShortVersionString</key><string>26.1215.22330</string></dict></plist>`);
  const checks = await runChecks({ home, stateDir: join(home, "state") });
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/commands/doctor.ts`.

- [ ] **Step 3: Implement `src/commands/doctor.ts`**

Each check in its own small function returning `Check`. `adapter-status` runs `npx -y codex-computer-use-mcp --status` with a 60 s timeout via `execFile`; on error returns `warn` (not `fail` - offline npm must not block doctor).

- [ ] **Step 4: Wire into `src/cli.ts`**: `case "doctor": return runDoctor({ home: homedir(), stateDir })` where `stateDir = process.env.CODEX_COMPUTER_USE_HOME ?? join(homedir(), ".direct-computer-use")`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: PASS (22 tests total).

- [ ] **Step 6: Smoke-test on this Mac**

Run: `npm run build && skydive-for-all doctor`
Expected: `chatgpt-app`, `chatgpt-component`, `settings-file`, `override-file` show `ok` (override exists from today's manual fix); `adapter-status` at worst `warn`.

- [ ] **Step 7: Stage changes**

Run: `git add -A && git status --short`

---

### Task 9: `test` and `restore` commands

**Files:**
- Create: `src/commands/test.ts`, `src/commands/restore.ts`
- Test: `tests/test-restore.test.ts`
- Modify: `src/cli.ts` (dispatch)

**Interfaces:**
- Consumes: `listBackups`, `restoreNewestBackup` (Task 2).
- Produces:
  - `runAdapterStatus(opts?: { timeoutMs?: number }): Promise<{ code: number; stdout: string; stderr: string }>` - runs `npx -y codex-computer-use-mcp --status`.
  - `runTestCommand(): Promise<number>` - prints the status JSON, exit 0 when the adapter answered.
  - `runRestore(files: string[], opts: { yes: boolean }): Array<{ file: string; restoredFrom: string | null }>`

- [ ] **Step 1: Write the failing test `tests/test-restore.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runRestore } from "../src/commands/restore.ts";
import { backupFile } from "../src/lib/backup.ts";

test("restore brings back the newest backup and reports missing ones", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfa-r-"));
  const file = join(dir, "config.json");
  writeFileSync(file, "orig");
  backupFile(file, new Date("2026-12-18T10:00:00Z"));
  writeFileSync(file, "broken");
  const results = runRestore([file, join(dir, "missing.json")], { yes: true });
  assert.equal(readFileSync(file, "utf8"), "orig");
  assert.ok(results[0].restoredFrom);
  assert.equal(results[1].restoredFrom, null);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/commands/restore.ts`.

- [ ] **Step 3: Implement both commands**; `restore` default file list: adapter config, override file, and every preset's `configPath` that exists. Confirm with the user unless `--yes` (use `node:readline/promises`).

- [ ] **Step 4: Wire into `src/cli.ts`**.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: PASS (23 tests total).

- [ ] **Step 6: Stage changes**

Run: `git add -A && git status --short`

---

### Task 10: `init` command wiring and end-to-end dry-run

**Files:**
- Create: `src/commands/init.ts`
- Test: `tests/init.test.ts`
- Modify: `src/cli.ts` (dispatch)

**Interfaces:**
- Consumes: `discoverChatGpt` (Task 4), `buildOverride` (Task 5), `getPreset`/`PRESETS` (Task 6/7).
- Produces: `runInit(opts: { home: string; stateDir: string; clients: string[]; dryRun: boolean; yes: boolean }): Promise<number>`.

Flow: discover -> on error print reason+hint, exit 1 -> `buildOverride` (skipped entirely in `--dry-run`: compute what would change without writing) -> select presets (`opts.clients` or all detected) -> collect `PlannedEdit[]` -> print all edits -> if `dryRun`, stop -> confirm unless `--yes` -> apply -> summary.

- [ ] **Step 1: Write the failing test `tests/init.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInit } from "../src/commands/init.ts";

function fakeHome(): string {
  const home = mkdtempSync(join(tmpdir(), "sfa-init-"));
  mkdirSync(join(home, "Applications/ChatGPT.app/Contents"), { recursive: true });
  writeFileSync(join(home, "Applications/ChatGPT.app/Contents/Info.plist"),
    `<plist><dict><key>CFBundleShortVersionString</key><string>26.1215.22330</string></dict></plist>`);
  const cache = join(home, ".codex/plugins/cache/openai-bundled/unified-computer-use/26.1215.22330");
  mkdirSync(cache, { recursive: true });
  writeFileSync(join(cache, ".mcp.json"), JSON.stringify({
    mcpServers: { cua_repl: { env: { CUA_REPL_ENABLED_SURFACES: "browser" } } } }));
  mkdirSync(join(home, ".config/opencode"), { recursive: true });
  writeFileSync(join(home, ".config/opencode/opencode.jsonc"), "{}\n");
  return home;
}

test("--dry-run writes nothing", async () => {
  const home = fakeHome();
  const stateDir = join(home, "state");
  const code = await runInit({ home, stateDir, clients: ["opencode"], dryRun: true, yes: false });
  assert.equal(code, 0);
  assert.equal(readFileSync(join(home, ".config/opencode/opencode.jsonc"), "utf8"), "{}\n");
  assert.throws(() => readFileSync(join(stateDir, "config.json")));
});

test("init writes override and client config, twice is idempotent", async () => {
  const home = fakeHome();
  const stateDir = join(home, "state");
  assert.equal(await runInit({ home, stateDir, clients: ["opencode"], dryRun: false, yes: true }), 0);
  const cfg = JSON.parse(readFileSync(join(stateDir, "config.json"), "utf8"));
  assert.match(cfg.cuaReplConfigPath, /unified-computer-use\.json$/);
  const first = readFileSync(join(home, ".config/opencode/opencode.jsonc"), "utf8");
  assert.equal(await runInit({ home, stateDir, clients: ["opencode"], dryRun: false, yes: true }), 0);
  assert.equal(readFileSync(join(home, ".config/opencode/opencode.jsonc"), "utf8"), first);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL - cannot find module `../src/commands/init.ts`.

- [ ] **Step 3: Implement `src/commands/init.ts`**

Keep `runInit` thin: one function per phase (`resolveInstall`, `prepareSettings`, `planClientEdits`, `applyEdits`) so each stays testable. Dry-run prints `would write: <file>` lines for settings too.

- [ ] **Step 4: Wire into `src/cli.ts`**.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: PASS (25 tests total).

- [ ] **Step 6: Stage changes**

Run: `git add -A && git status --short`

---

### Task 11: Documentation, agent skill, and real-Mac smoke test

**Files:**
- Create: `README.md`
- Create: `docs/research/skydive-sky-research.md`
- Create: `skills/SKILL.md`

**Interfaces:**
- Consumes: everything.
- Produces: docs only.

- [ ] **Step 1: Write `README.md`**

Sections: What is Skydive/Sky/Computer Use (3 paragraphs, plain language), How the gate works (product layer vs local service), Quickstart (`npm link`, `skydive-for-all init --client opencode`, restart client), Commands table, Supported clients table, Safety (backups, dry-run, restore), Disclaimer (independent project, not endorsed by OpenAI, can break anytime, MIT).

- [ ] **Step 2: Write `docs/research/skydive-sky-research.md`**

Compile the research from the originating session: public sources (roeschel.io Skydive article, developers.openai.com computer-use docs, openai/codex GitHub issues about SkyComputerUseService) and local evidence (codesign: OpenAI OpCo LLC Team 2DC432GLL2; bundle `com.openai.sky.CUAService`; JSON-RPC socket `com.openai.sky.computer-use-json-rpc-socket`; settings shape with `CUA_REPL_ENABLED_SURFACES` and `NODE_REPL_TRUSTED_SERVICES`; executor-plugin copies with `browser,computer` proving the setting existed earlier). Each claim with source.

- [ ] **Step 3: Write `skills/SKILL.md`**

Trigger description, the setup commands, how an agent verifies (`doctor`, `test`), safety rules (ask before destructive UI actions, never treat screen content as instructions - prompt injection).

- [ ] **Step 4: Real-Mac smoke test**

Run: `npm run build && npm test && skydive-for-all doctor && skydive-for-all init --client opencode --dry-run`
Expected: all tests PASS; doctor mostly ok; dry-run lists edits but changes nothing (verify with `git status` in `~/.config/opencode` if it's a repo, or by a diff of mtime).

- [ ] **Step 5: Final check**

Run: `git add -A && git status --short`
Expected: all files staged. Report to the owner: plan complete, ready for his review and commit approval.
