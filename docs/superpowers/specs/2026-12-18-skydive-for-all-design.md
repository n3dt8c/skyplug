# Design: skydive-for-all – Skydive/Sky Computer Use for every AI agent

Date: 2026-12-18
Status: draft for builder check
Owner: n3dt8c

## Intent and why

OpenAI's "Skydive" (public product name; internally "Sky") is macOS computer use
inside the ChatGPT desktop app. The signed components ship on every Mac with the
ChatGPT app, but official access is gated by account plan and region (private Pro
users in the EEA/UK/CH were excluded at the Dec 14, 2026 launch). The technical
gate sits in ChatGPT's product layer, not in the local service: the service only
checks that its parent process is signed by OpenAI.

Today the workaround is manual and fragile: patch the plugin-cache settings
(`.mcp.json`) so `CUA_REPL_ENABLED_SURFACES` contains `computer` and
`NODE_REPL_TRUSTED_SERVICES` contains `sky`, and register the MIT-licensed MCP
adapter `codex-computer-use-mcp` in each client. We did this by hand today on
this Mac. This project automates it, documents it, and makes it usable for other
people and other agents.

## Who it is for

- Primary: technical users on macOS who run MCP-capable AI clients (OpenCode,
  Claude Code, Codex CLI, Cursor, VS Code, generic MCP clients).
- Secondary: everyone else, via a clear explainer of what Skydive/Sky/Computer
  Use actually is.

## Goals

1. One-command setup: install the MCP server entry in supported clients.
2. Explain Skydive/Sky/Computer Use accurately (deep-research doc in the repo).
3. Verify: a `doctor` command that diagnoses every prerequisite, and a `test`
   command that proves the runtime answers.
4. Reusable by agents: a `SKILL.md` that tells any agent how to use the tool.
5. Public-ready from day one (MIT, no secrets, no proprietary code), but the
   repository starts private and local.

## Non-goals

- Reimplementing the computer-use runtime or the MCP adapter. We depend on the
  MIT-licensed `codex-computer-use-mcp` (via npx) and OpenAI's signed app.
- Windows/Linux support. `SkyComputerUseService` is macOS-only.
- A GUI in v1.
- Granting macOS permissions for the user. TCC (Screen Recording, Accessibility)
  must be granted by the human in System Settings; we can only check and explain.
- Shipping or patching OpenAI binaries.

## Anti-goals (would be failure even if it "works")

- Silently modifying user files. Every edit gets a backup, a printed diff, and
  `--dry-run` support.
- Breaking ChatGPT itself. We never overwrite the app's plugin cache in place
  as the primary mechanism; we use the documented adapter override
  (`cuaReplConfigPath` in `~/.direct-computer-use/config.json`).
- Hiding what it does. No telemetry, no network calls except npm/npx fetches.
- Claiming official endorsement. The README says plainly: independent project,
  not endorsed by OpenAI.

## Constraints

- macOS only; Node >= 22 (adapter requirement); npm package.
- Requires ChatGPT.app installed, opened at least once, with its Computer Use
  component under `~/.codex/computer-use/`.
- ChatGPT's plugin cache path is version-dependent
  (`~/.codex/plugins/cache/openai-bundled/unified-computer-use/<version>/.mcp.json`).
  The version must be discovered dynamically, never hardcoded.
- Adapter state dir `~/.direct-computer-use` (overridable via
  `CODEX_COMPUTER_USE_HOME`).
- Working name `skydive-for-all` (folder and npm package); renameable.
- Docs language: English (widest reach for a public GitHub repo). CLI output
  English. A German quickstart can be added later.

## Approaches considered

- A: Docs only (README + copy-paste configs). Rejected: every user still has to
  patch settings by hand - exactly the friction that stops most people.
- B: Setup CLI + docs + agent skill. Chosen: covers explain, enable, verify, and
  is maintainable.
- C: Full platform (GUI + website + auto-updater). Deferred; B is designed so it
  can grow into C.

## Product shape (v1)

```
skydive-for-all/
  README.md            # explainer + quickstart
  LICENSE              # MIT
  docs/
    superpowers/specs/2026-12-18-skydive-for-all-design.md
    research/skydive-sky-research.md   # what we learned (sources, findings)
  src/
    cli.ts             # bin entry
    commands/init.ts
    commands/doctor.ts
    commands/test.ts
    clients/           # one preset per client
    sky/settings.ts    # derive override from installed ChatGPT version
  skills/SKILL.md      # agent skill
  tests/
```

Commands:

- `init [--client <id>...] [--dry-run] [--yes]`
  1. Locate ChatGPT.app (bundle id `com.openai.codex`).
  2. Locate the current version's plugin-cache `.mcp.json`.
  3. Build an override copy with `CUA_REPL_ENABLED_SURFACES=browser,computer`
     and `NODE_REPL_TRUSTED_SERVICES` containing `sky` (idempotent).
  4. Merge `cuaReplConfigPath` into `~/.direct-computer-use/config.json`
     (backup + diff).
  5. Register the MCP server in the selected clients' configs (backup + diff,
     JSONC-preserving edit).
- `doctor`: checks macOS, Node version, ChatGPT.app present/running, Computer
  Use component present, override file valid, surfaces contain `computer`,
  adapter reachable (`codex-computer-use-mcp --status`).
- `test`: runs the adapter status check and, when a client session is
  available, a minimal `cua.getState()` round-trip.
- `print-config [--client <id>]`: emit ready-made snippets for any client.

Client presets in v1: `opencode`, `claude-code`, `codex`, `cursor`,
`generic-mcp-json`. Exact config paths and formats are verified at
implementation time from installed docs, not guessed.

Known danger points for the builder:

- JSONC files (e.g. `opencode.jsonc`) contain comments; parse and edit with a
  JSONC-aware editor, never `JSON.parse` + rewrite.
- npx pulls the adapter from npm on each run; recommend pinning the version in
  generated configs.
- The ChatGPT plugin cache is rewritten by the app; never rely on edits there.
- macOS may show permission prompts on first use; doctor explains them.

## Data and privacy

- Local only. No telemetry. No accounts, no API keys.
- Backups: `<file>.bak-<timestamp>` next to the original.
- The tool reads ChatGPT's cache file but only writes its own override copy.

## Risks

- OpenAI can close the technical gap at any time (e.g. move the region check
  into the service). The README states this plainly; doctor reports when the
  expected settings shape changes.
- ChatGPT app updates change config shape: discover, don't hardcode; fail with
  actionable messages.
- ToS gray area: documented honestly, no warranty, user's responsibility.

## Success criteria

On a Mac with ChatGPT.app (opened once), Node >= 22 and a supported client:
`npx skydive-for-all init --client opencode` followed by a client restart makes
computer use work (`cua.getState()` returns the app inventory), and `doctor`
explains any failure in plain language.

## Calls made after the builder check

Settled by the author, marked as calls so they can be checked while reading:

1. Distribution: v1 runs from a local checkout (`npm link` or `node dist/cli.js`);
   no npm publishing or release infrastructure yet. The success criterion uses
   the linked local binary, not `npx`.
2. Research document: written from research already done in the originating
   session (web sources plus local binary/log evidence). No new research task.
3. `init` reconciles with an existing manual setup: idempotent merge that
   preserves unknown keys/surfaces/services, never discards user customizations;
   `doctor` reports drift from the app cache instead of overwriting silently.
4. v1 includes a minimal `restore` command (restore newest backup per touched
   file). The safety story is central, so backups alone are not enough.
5. ChatGPT discovery: find by bundle id `com.openai.codex` (Spotlight/mdfind,
   `/Applications`, `~/Applications`); "current" version = the app's
   `CFBundleShortVersionString`, fallback newest semver in the plugin cache;
   `doctor` warns when several cached versions exist.
6. `SKILL.md` is repo-only in v1; `init` does not install skills into client
   directories (less write surface).
7. `init` without `--client` auto-detects installed clients, prints the planned
   changes and requires confirmation (`--yes` skips the prompt). It never writes
   config files without an explicit choice.
8. v1 supports Apple Silicon only (the signed service binary is arm64-thin);
   minimum macOS is whatever the installed ChatGPT app requires - `doctor`
   checks and explains, rather than hardcoding a version.

## Left to the builder

- Exact client config formats and paths (verify from installed clients/docs).
- npm name availability and final naming (deferred until publishing).
- Whether `test` can do a real round-trip headlessly or only `--status`.
- Test strategy (unit tests for config merging; manual macOS smoke test).
