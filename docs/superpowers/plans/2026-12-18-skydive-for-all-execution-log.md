# SDD ledger — plan: docs/superpowers/plans/2026-12-18-skydive-for-all.md

## Setup

- Branch: feat/v0.1.0 (new repo, no commits yet; worktree not possible without a commit)
- Workspace: .superpowers/sdd/2026-12-18-skydive-for-all/
- Spec: docs/superpowers/specs/2026-12-18-skydive-for-all-design.md (read)
- .gitignore created now with `node_modules/`, `dist/`, `*.bak-*`, `.superpowers/` so the workspace stays ignored.
- Strategy: Native execution (user chose).

## Pre-flight interface scan

| Earlier task produces | Later task consumes | Finding |
| --- | --- | --- |
| T2 writeFileAtomic | T3 jsonc-edit | ok |
| T2 backupFile/listBackups/restoreNewestBackup | T9 restore | ok |
| T3 readJsonc/setJsoncValue | T5 settings | ok |
| T3 readJsonc/setJsoncValue | T6 opencode preset | ok |
| T4 discoverChatGpt | T8 doctor | ok |
| T4 discoverChatGpt | T10 init | ok |
| T5 buildOverride/readSurfaces | T8 doctor | ok |
| T5 buildOverride | T10 init | ok |
| T6 types/COMPUTER_USE_SERVER/PRESETS/getPreset | T7 presets | ok (imports split types.ts vs index.ts) |
| T6/T7 PRESETS/getPreset | T10 init | ok |

No conflicts.


Task 1: complete (commits none, tests: npm test → 3 pass, 0 fail)
Task 1: Ruling: task-done script needs a BASE SHA, but no commits exist yet (commits require the owner's approval) — completion lines are written manually with test evidence — cost if wrong: the ledger line lacks a commit range, recoverable from the ledger and workspace logs.

Task 2: complete (commits none, tests: npm test → 7 pass, 0 fail)
Task 3: complete (commits none, tests: npm test → 9 pass, 0 fail) [rewritten after a premature ledger line - initial run had 1 failing test; fixed idempotency by comparing parsed node values before editing]
Task 4: complete (commits none, tests: npm test → 12 pass, 0 fail)
Task 5: complete (commits none, tests: npm test → 14 pass, 0 fail)
Task 6: complete (commits none, tests: npm test → 16 pass, 0 fail)
Task 7: complete (commits none, tests: npm test → 19 pass, 0 fail; print-config smoke ok)
Task 8: complete (commits none, tests: npm test → 22 pass, 0 fail; doctor smoke ok)
Task 8: Ruling: discoverChatGpt/runChecks got optional appDirs and checkAdapter injection — the plan tests would see the real /Applications/ChatGPT.app and the slow npx adapter on this Mac, making them non-deterministic — cost if wrong: tests may not cover the real-machine default paths (covered by the doctor smoke test).
Task 9: complete (commits none, tests: npm test → 23 pass, 0 fail; skydive-for-all test exits 0 with adapter status)
Task 10: complete (commits none, tests: npm test → 25 pass, 0 fail)
Task 11: complete (commits none, tests: npm test → 25 pass, 0 fail; doctor exit 0; init --dry-run lists edits and writes nothing)
Final: fixed Critical 1 (client edits unbacked) — central backup in setJsoncValue, redundant backup removed from settings.ts; test "backs up the file before changing it, never on a no-op" RED→GREEN, suite 26/26
Final: fixed Critical 2 (version mismatch silently ignored), Important 3 (init wrote state before validating client ids), Important 4 (settings shape crash / doctor said ok), Important 6 (dry-run printed canned lines), and Minor 10 re-graded Important (doctor override check missed the sky service) — versionMatched/cachedVersions added to discovery, doctor fails on mismatch and warns on multiple caches, init refuses mismatch and validates first, dry-run computes real surfaces; tests RED→GREEN (discover +2, doctor +4, init +4), suite 36/36.
Final: fixed Important 5 (CLI edges: --help never honored, positional `help` exited 1, unknown options threw a stack) — 3 tests RED→GREEN, suite 39/39.
Final: Ruling: reviewer model left to the harness default instead of naming the most capable model explicitly — the environment's hard rule forbids setting a model unless the user asks for it, and the reviewer ran as a fresh-context subagent regardless — cost if wrong: the review might be less sharp than the most capable model.
Final: Ruling: workspace NOT deleted after the review even though the skill deletes it on a clean finish — no commits are allowed without the owner's approval, so the ledger (rulings, task records) is the only durable record and would be lost with the git-ignored workspace — cost if wrong: an extra scratch dir remains until approval/commit.
Final: minor (deferred): 7 - writeFileAtomic forces mode 0600 and replaces symlinks; consider preserving mode/realpath and ignoring *.tmp-*.
Final: minor (deferred): 8 - backup timestamps are second-resolution, same-second backups overwrite; add a counter or COPYFILE_EXCL retry.
Final: minor (deferred): 9 - jsonc idempotency compare uses JSON.stringify (key-order sensitive); use isDeepStrictEqual.
Final: minor (deferred): 11 - print-config hardcodes the opencode block; derive it from the preset. README suggests init --client generic, which is a no-op; point to print-config.
Final: minor (deferred): 12 - platform check only runs in doctor; restore/print-config run anywhere.
Final: minor (deferred): 13 - init without detected clients prints "nothing to do" instead of pointing to print-config.
Final: minor (deferred): 14 - adapter version unpinned in generated configs (npx -y codex-computer-use-mcp).
Final: minor (deferred): 15 - discovery only checks <home>/Applications and /Applications, no Spotlight/bundle-id search.
Final: minor (deferred): 16 - no macOS version check in doctor.
Final: minor (deferred): 17 - test gaps: /theme/ matches the key not the comment; no test for "nothing to do", restore CLI exit code, multiple caches, backup-on-client-edit (now covered by the jsonc test).
Final: minor (deferred): 18 - process.exit() after awaited work can truncate piped stdout; prefer process.exitCode.
