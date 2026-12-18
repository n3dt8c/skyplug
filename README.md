# skyplug

Use OpenAI's **Skydive** (internally **Sky**) computer use from any MCP-capable AI client on macOS - explained, enabled, and verified by one CLI.

**Goal:** make Skydive's computer use available from any MCP client on macOS - especially where the official rollout excludes you. At launch that meant: private Pro users in the EEA, UK and Switzerland (Germany included) got no access, while US users and ChatGPT Business premium seats did.

**Status:** v0.1.0, **alpha** - personal project, tested on one Mac only. Expect breakage on other setups.

> Independent project. Not produced or endorsed by OpenAI. It relies on components installed by the official ChatGPT macOS app and on an experimental runtime interface that may change or break at any time.
>
> **Personal project:** built and used by one person (`n3dt8c`) on a single Mac - it works there, and it was used before Skydive was officially available in Germany/EU through this local runtime path. How it behaves on other Macs, ChatGPT versions or setups is untested. No support, no guarantees.

## What is Skydive / Sky / Computer Use?

Skydive is the public product name for computer use inside the ChatGPT macOS app (launched 14 December 2026). Under the hood, a signed macOS service called `SkyComputerUseService` (bundle id `com.openai.sky.CUAService`) does the actual work: it reads the screen through the Accessibility and Screen Recording APIs and injects clicks and keystrokes. A JavaScript runtime (`cua_repl`, powered by OpenAI's `node_repl`) exposes an API to the model: `cua.getApp("Finder")`, `app.getAXState()`, `app.click(42)`, `app.typeText("hello")`, and so on. "Sky" is the internal codename family (`SkyComputerUseService`, `SkyComputerUseClient`, Skysight components); "Skydive" is the public name.

The service is signed by OpenAI (Team ID `2DC432GLL2`) and only accepts callers started by a signed OpenAI parent process. The macOS permissions (Screen Recording, Accessibility) are granted per app by the user in System Settings.

## Why does this project exist?

Officially, computer use access is gated by account plan and region - at launch, private Pro users in the EEA, UK and Switzerland were excluded, while ChatGPT Business premium seats got it worldwide. The gate sits in ChatGPT's product layer, not in the local service: the signed components ship on every Mac with the ChatGPT app. The MIT-licensed MCP adapter [`codex-computer-use-mcp`](https://github.com/tmustier/codex-computer-use-mcp) starts the same signed runtime directly, without going through ChatGPT's account check.

This project was born from that exclusion: its author in Germany used Skydive through this local runtime path before OpenAI made it officially available there.

Making that work by hand means finding the version-dependent runtime settings, patching the enabled surfaces, pointing the adapter at an override, and registering the MCP server in each client. This CLI automates all of it - with backups, diffs and a dry-run instead of blind edits.

## Quickstart

Requirements: macOS on Apple Silicon, Node >= 22, the ChatGPT macOS app installed and opened once (with its Computer Use component).

```bash
git clone <this repo>        # or npm install from a local checkout
npm install && npm run build && npm link

skyplug init --client opencode   # or: claude, cursor, generic
skyplug doctor
```

Restart your client afterwards. `init` will:

1. Find ChatGPT.app and its Computer Use runtime settings (version discovered, never hardcoded).
2. Write an override settings file with `browser,computer` surfaces and `sky` trusted, into `~/.direct-computer-use/`.
3. Point the adapter at it (`cuaReplConfigPath` in `~/.direct-computer-use/config.json`).
4. Register the MCP server `codex-computer-use-mcp` in the selected clients.

Nothing is written without showing you the planned change first; `--dry-run` writes nothing at all; existing files are backed up to `<file>.bak-<timestamp>`.

## Commands

| Command | What it does |
| --- | --- |
| `init [--client <id>]... [--dry-run] [--yes]` | Enable Sky and register the MCP server in clients |
| `doctor` | Diagnose prerequisites (platform, ChatGPT app, settings, override, adapter) |
| `test` | Verify the adapter answers (`codex-computer-use-mcp --status`) |
| `restore [--yes]` | Restore the newest backups of touched config files |
| `print-config [--client <id>]` | Print ready-made config snippets |

## Supported clients

`opencode`, `claude` (Claude Code), `cursor`, and `generic` (any MCP client - prints a snippet).

## Safety

- The ChatGPT app's own cache is never edited as the mechanism; the adapter override is used instead.
- Every write goes through a backup and an atomic rename.
- `restore` brings back the newest backup per file.
- No telemetry. The only network access is npm/npx fetching the adapter.

## Development

```bash
npm test    # node --test (type stripping; Node 22.6-23.5 needs --experimental-strip-types)
npm run build
```

## License

MIT
