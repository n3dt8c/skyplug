<div align="center">

# 🛰️ skyplug

**Skydive / Sky computer use for every MCP client on macOS**

[![Status: alpha](https://img.shields.io/badge/status-v0.1.0%20alpha-orange)](#status)
[![Platform: macOS](https://img.shields.io/badge/platform-macOS%20(Apple%20Silicon)-blue)](#requirements)
[![Node: >=22](https://img.shields.io/badge/node-%3E%3D22-green)](#requirements)
[![Protocol: MCP](https://img.shields.io/badge/protocol-MCP-purple)](#supported-clients)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)
[![Not affiliated with OpenAI](https://img.shields.io/badge/not%20affiliated%20with-OpenAI-lightgrey)](#disclaimer)

[![GitHub stars](https://img.shields.io/github/stars/n3dt8c/skyplug?style=social)](https://github.com/n3dt8c/skyplug/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/n3dt8c/skyplug)](https://github.com/n3dt8c/skyplug/forks)
[![GitHub issues](https://img.shields.io/github/issues/n3dt8c/skyplug)](https://github.com/n3dt8c/skyplug/issues)
[![Last commit](https://img.shields.io/github/last-commit/n3dt8c/skyplug)](https://github.com/n3dt8c/skyplug/commits/main)
[![Release](https://img.shields.io/github/v/release/n3dt8c/skyplug?include_prereleases)](https://github.com/n3dt8c/skyplug/releases)

One command sets up OpenAI's **Skydive** computer use for any MCP-capable AI client - with backups, a dry-run, and a doctor that tells you what's wrong.

</div>

---

## 📖 Table of contents

- [What is Skydive / Sky / Computer Use?](#-what-is-skydive--sky--computer-use)
- [Why skyplug?](#-why-skyplug)
- [Features](#-features)
- [Requirements](#-requirements)
- [Quickstart](#-quickstart)
- [Commands](#-commands)
- [Supported clients](#-supported-clients)
- [How it works](#-how-it-works)
- [Safety](#-safety)
- [Development](#-development)
- [Status](#-status)
- [Disclaimer](#-disclaimer)
- [License](#-license)

## 🧠 What is Skydive / Sky / Computer Use?

**Skydive** is OpenAI's public product name for computer use inside the ChatGPT macOS app (launched 14 December 2026). **Sky** is the internal codename family behind it.

Under the hood a signed macOS service - `SkyComputerUseService`, bundle id `com.openai.sky.CUAService` - reads the screen through the Accessibility and Screen Recording APIs and injects clicks and keystrokes. A JavaScript runtime (`cua_repl`, powered by OpenAI's `node_repl`) exposes it to the model:

```js
let app = await cua.getApp("Finder");
await app.getAXState();
await app.click(42);
await app.typeText("hello");
```

The service is signed by OpenAI (Team ID `2DC432GLL2`) and only accepts callers started by a signed OpenAI parent process. macOS permissions (Screen Recording, Accessibility) are granted per app by you in System Settings.

## ❓ Why skyplug?

Officially, computer use access is gated by **account plan and region**. At launch, private Pro users in the EEA, UK and Switzerland (Germany included) got no access, while US users and ChatGPT Business premium seats did.

The gate sits in ChatGPT's product layer, not in the local service: the signed components ship on every Mac with the ChatGPT app. The MIT-licensed MCP adapter [`codex-computer-use-mcp`](https://github.com/tmustier/codex-computer-use-mcp) starts the same signed runtime directly, without going through ChatGPT's account check.

Doing that by hand means finding the version-dependent runtime settings, patching the enabled surfaces, pointing the adapter at an override, and registering the MCP server in every client. **skyplug automates exactly that** - and was born from the exclusion: its author in Germany used Skydive through this local runtime path before it was officially available there.

## ✨ Features

- 🔍 **Discovers** your ChatGPT.app and its Computer Use runtime settings - version-aware, never hardcoded
- 🧩 **Builds the override** that enables the `computer` surface and trusts the `sky` service, keeping your other settings untouched
- 🔌 **Registers the MCP server** in OpenCode, Claude Code, Cursor or any other client
- 🩺 **`doctor`** - nine checks with plain-language hints for everything that's missing
- 🧪 **`test`** - proves the adapter actually answers
- 🛡️ **Safe by design** - backup + atomic write on every edit, `--dry-run` writes nothing, `restore` undoes changes
- ♻️ **Idempotent** - running it twice changes nothing

## 📋 Requirements

- macOS on **Apple Silicon**
- **Node >= 22**
- The **ChatGPT macOS app**, installed and opened at least once (so it writes its Computer Use settings)

> **Recommended:** enable computer use manually in the ChatGPT app first:
> **Settings → Computer use (Computernutzung) → "Any App" (Beliebige App)**.
> With the toggle on, ChatGPT writes the `computer` surface into its own runtime settings and everything is consistent. skyplug also works without it (it forces the surface through the adapter override), but manual activation is the officially supported path.
>
> ![ChatGPT settings - Computer use](docs/assets/chatgpt-computernutzung.png)

## 🚀 Quickstart

```bash
# one-time build from source (npm publishing comes later)
git clone https://github.com/n3dt8c/skyplug.git
cd skyplug
npm install && npm run build && npm link
```

Then set it up for your client:

```bash
skyplug init --client opencode    # or: claude, cursor, generic
skyplug doctor                   # check everything
skyplug test                     # verify the adapter answers
```

Restart your client afterwards.

`init` will:

1. Find ChatGPT.app and its Computer Use runtime settings.
2. Write an override settings file (`browser,computer` surfaces, `sky` trusted) to `~/.direct-computer-use/`.
3. Point the adapter at it (`cuaReplConfigPath`).
4. Register the MCP server `codex-computer-use-mcp` in the selected clients.

## ⌨️ Commands

| Command | What it does |
| --- | --- |
| `skyplug init [--client <id>]... [--dry-run] [--yes]` | Enable Sky and register the MCP server in clients |
| `skyplug doctor` | Diagnose prerequisites (platform, ChatGPT app, settings, override, adapter) |
| `skyplug test` | Verify the adapter answers |
| `skyplug serve` | Run the computer-use MCP server on stdio (use skyplug itself as the MCP server) |
| `skyplug restore [--yes]` | Restore the newest backups of touched config files |
| `skyplug print-config [--client <id>]` | Print ready-made config snippets |

## 🧩 Supported clients

| Client | Id | Config |
| --- | --- | --- |
| OpenCode | `opencode` | `~/.config/opencode/opencode.jsonc` |
| Claude Code | `claude` | `~/.claude.json` |
| Cursor | `cursor` | `~/.cursor/mcp.json` |
| Gemini CLI | `gemini` | `~/.gemini/settings.json` |
| VS Code / Copilot | `vscode` | `~/.copilot/mcp-config.json` |
| Windsurf / Devin Desktop | `windsurf` | `~/.config/devin/mcp_config.json` |
| Zed | `zed` | `~/.config/zed/settings.json` |
| Codex CLI | `codex` | `~/.codex/config.toml` |
| Any MCP client | `generic` | prints a snippet |

## 🤖 Agent skill

The repo ships a standard `SKILL.md` - install it into your agent with:

```bash
npx skills add n3dt8c/skyplug
```

## ⚙️ How it works

```
ChatGPT.app ──► node_repl runtime ──► SkyComputerUseService
                                        (signed, does the clicking)
skyplug ──► override settings + client MCP config ──► adapter
```

skyplug configures; the actual computer use comes from the signed OpenAI runtime, driven through the adapter.

## 🛡️ Safety

- The ChatGPT app's own cache is **never** edited as the mechanism - the adapter override is used instead
- Every write: **backup** (`.bak-<timestamp>`), **diff**, **atomic rename**
- `--dry-run` writes nothing at all
- `restore` brings back the newest backup per file
- No telemetry. The only network access is npm/npx fetching the adapter

## 🛠️ Development

```bash
npm test     # node --test (Node 22.6-23.5 needs --experimental-strip-types)
npm run build
```

## 📌 Status

**v0.1.0, alpha** - a personal project, built and used by one person (`n3dt8c`) on a single Mac. It works there. How it behaves on other Macs, ChatGPT versions or setups is untested. **No support, no guarantees.**

## ⚖️ Disclaimer

Independent project, **not produced or endorsed by OpenAI**. It relies on components installed by the official ChatGPT macOS app and on an experimental runtime interface that may change or break at any time. Use at your own risk.

## 📄 License

[AGPL-3.0](LICENSE) - strong copyleft: modified versions and network services built on it must stay open.

## ⭐ Star history

[![Star History Chart](https://api.star-history.com/svg?repos=n3dt8c/skyplug&type=Date)](https://star-history.com/#n3dt8c/skyplug&Date)
