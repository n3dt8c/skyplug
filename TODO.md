# TODO

Stand: 2026-12-19

## Erledigt

- [x] npm-Paket veröffentlicht: `skyplug@0.1.1` (`npx skyplug`)
- [x] MCP-Registry: `io.github.n3dt8c/skyplug`
- [x] skills.sh: `npx skills add n3dt8c/skyplug` funktioniert
- [x] GitHub-Release `v0.1.0` (alpha), AGPL-3.0
- [x] 9 Client-Presets + `serve`-Befehl
- [x] README mit Badges, Star-History, Ziel und Alpha-Status

## Wartet auf Glama

- [ ] **awesome-mcp-servers PR öffnen**
  Vorbereitet: Fork `n3dt8c/awesome-mcp-servers`, Branch `add-skyplug` (Commit `7d9966d5`), Eintrag in OS Automation.
  Blockiert, bis https://glama.ai/mcp/servers/n3dt8c/skyplug lebt.
  Dann: Glama-Backlink ins README, PR gegen `punkpeye/awesome-mcp-servers` (Body: PR-Beschreibung mit Backlink, npm, Registry).

## Manuell (Browser / Accounts)

- [ ] Glama: Repo einreichen/beschleunigen auf glama.ai
- [ ] mcpservers.org, MCP Market, mcp.so, Smithery – Verzeichnis-Formulare
- [ ] Demo-GIF (Terminal: `init` → `doctor` → Agent klickt Finder) + GitHub Social Preview

## Code-Minors (vom Review zurückgestellt)

- [ ] `writeFileAtomic`: bestehenden Datei-Modus erhalten, Symlinks nicht ersetzen, `*.tmp-*` in `.gitignore`
- [ ] Backup-Kollisionen innerhalb derselben Sekunde vermeiden
- [ ] JSONC-Idempotenz-Vergleich auf `isDeepStrictEqual` umstellen (in `jsonc-edit.ts` noch `JSON.stringify`)
- [ ] `print-config` aus den Presets ableiten statt hartkodieren
- [ ] Plattform-Check in allen Befehlen, nicht nur `doctor`
- [ ] `init` ohne erkannte Clients: auf `print-config` verweisen
- [ ] Adapter-Version in generierten Configs pinnen
- [ ] Spotlight-/Bundle-ID-Suche für ChatGPT.app
- [ ] macOS-Versionscheck in `doctor`
- [ ] `process.exitCode` statt `process.exit` (Piping)
- [ ] Testlücken: Kommentar-Assertion, „nothing to do", restore-Exitcode, mehrere Caches
