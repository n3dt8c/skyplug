# Changelog

Alle nennenswerten Änderungen an diesem Projekt. Format nach
[Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionierung nach
[SemVer](https://semver.org/lang/de/).

## [Unreleased]

- README: dynamische Badges und Star-History
- README: Hinweis, die Computernutzung in der ChatGPT-App manuell zu aktivieren
- TODO.md mit offenen Fäden

## [0.1.1] - 2026-12-18

### Added

- `mcpName` und `server.json` für die offizielle MCP-Registry
  (`io.github.n3dt8c/skyplug`)
- Fünf weitere Client-Presets: Gemini CLI, VS Code/Copilot, Windsurf/Devin
  Desktop, Zed, Codex CLI (TOML)
- `serve`-Befehl: skyplug läuft selbst als MCP-Server (stdio)

## [0.1.0] - 2026-12-18

### Added

- `init`: findet ChatGPT.app und die versionsabhängigen Computer-Use-Settings,
  baut den Adapter-Override (`browser,computer`-Flächen, `sky` vertrauenswürdig)
  und registriert den MCP-Server in OpenCode, Claude Code, Cursor und generisch
- `doctor`: neun Voraussetzungs-Checks mit Hinweisen
- `test`: prüft, ob der Adapter antwortet
- `restore`: stellt die neuesten Backups berührter Konfigurationsdateien wieder her
- `print-config`: fertige Konfigurations-Snippets pro Client
- Sicherheit: Backup + atomares Schreiben bei jeder Änderung, `--dry-run` schreibt
  nichts, idempotente Läufe
- Agent-Skill (`SKILL.md`), installierbar über skills.sh
- 39 Tests (`node:test`)

### Changed

- Lizenz auf **AGPL-3.0-only** festgelegt
