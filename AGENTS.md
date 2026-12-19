# AGENTS.md - skyplug

Guidance for AI agents (and humans) working on this repository. Read this
file first, then the README.

## What this project is

`skyplug` is a macOS CLI that enables, diagnoses and verifies OpenAI's
Skydive/Sky Computer Use runtime for any MCP client. It is a **setup layer**:
the computer use itself comes from the signed runtime installed by the
ChatGPT macOS app, driven through the MIT-licensed adapter
`codex-computer-use-mcp`.

## Setup

Requires macOS on Apple Silicon, Node >= 22, and the ChatGPT macOS app
(installed, opened once).

```bash
npm install
npm run build
npm link        # gives you the `skyplug` command
npm test        # node --test (type stripping)
```

## Architecture map

- `src/cli.ts` - argument parsing, command dispatch
- `src/commands/` - `init`, `doctor`, `test`, `serve`, `restore` (one file per command)
- `src/clients/` - one preset per MCP client + registry in `index.ts`
- `src/sky/` - `discover.ts` (find ChatGPT app/settings) and `settings.ts` (override)
- `src/lib/` - file-safety primitives: `atomic-write.ts`, `backup.ts`, `jsonc-edit.ts`
- `tests/` - `node:test` suites, one per module; fixtures built in temp dirs
- `docs/research/` - what is known about Skydive/Sky; `docs/superpowers/` - design, plan, execution log

## Invariants - do not break these

1. **Never edit ChatGPT's plugin cache as the mechanism.** skyplug uses the
   adapter override (`cuaReplConfigPath` in the state dir), never the app's
   own `.mcp.json` as the write target.
2. **Every write to a user file goes through backup + atomic rename.**
   `writeFileAtomic` (temp file + rename) and `backupFile` are the only write
   paths. No bare `writeFileSync` on user configs.
3. **`--dry-run` writes nothing** - no files, no backups, no folders.
4. **Idempotency:** running any command twice must not duplicate keys, entries
   or backups. Compare before writing (deep equal, not string order).
5. **JSONC stays JSONC:** edit with `jsonc-parser` `modify` + `applyEdits`;
   never `JSON.parse` + rewrite (it drops comments and formatting).
6. **No telemetry, no network at runtime** except the `npx` adapter fetch.

## Conventions

- TypeScript strict, ESM, imports with `.ts` specifiers (tsc rewrites them on
  build via `rewriteRelativeImportExtensions`).
- Runtime dependency budget: `jsonc-parser` only. Justify any addition.
- Tests come first (TDD): write the failing test, watch it fail, then implement.
- Commit style: conventional commits with a gitmoji prefix, e.g.
  `📝 docs: ...`, `✨ feat(cli): ...`, `🐛 fix(sky): ...`, `🔖 chore: ...`.
- Versioning: SemVer; `package.json` version must match the published npm
  version. Record every user-visible change in `CHANGELOG.md`
  (Keep a Changelog format) under `Unreleased`.
- Docs language: English in the repository.

## Privacy rules for this repo

- The owner is identified publicly only as `n3dt8c`. Do not add real names,
  private email addresses, phone numbers or addresses to code, docs, commits
  or package metadata.
- Commit identity is the GitHub noreply address only.
- No secrets, tokens or credentials in the repo - not even in test fixtures.
- Before publishing anything, check history and metadata for personal data.

## What NOT to do

- Don't commit `dist/`, `node_modules/` or `.superpowers/` (gitignored).
- Don't force-push or rewrite published history without the owner's explicit
  approval.
- Don't claim OpenAI endorsement: skyplug is independent, not affiliated.
- Don't add a GUI, Windows/Linux support or a reimplemented runtime - the
  design doc lists them as non-goals (see `docs/superpowers/specs/`).
- Don't "fix" the macOS-only checks by removing them; explain limits instead.

## Known open threads

See `TODO.md` (Glama listing, awesome-mcp-servers PR, directory submissions,
deferred review minors).
