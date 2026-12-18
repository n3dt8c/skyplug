# Skydive / Sky / Computer Use - research notes

Compiled 2026-12-18 from public sources and evidence on this Mac.

## Naming

- **Skydive** - public product name, launched 14 December 2026 in the ChatGPT macOS app.
- **Sky** - internal codename family: `SkyComputerUseService` (bundle `com.openai.sky.CUAService`), `SkyComputerUseClient`, Skysight components (`SkysightSummarizer.md`, `SkysightMemoryInstructions.md` inside the app bundle).
- Not related to SkyDrive (Microsoft) or skydiving.

## What the service is (local evidence)

- Binary: `~/.codex/computer-use/Codex Computer Use.app/Contents/MacOS/SkyComputerUseService`, arm64-thin, signed `Developer ID Application: OpenAI OpCo, LLC (2DC432GLL2)`, timestamp 15 Dec 2026.
- Mach/XPC-related strings: `com.openai.sky.computer-use-json-rpc-socket`, `com.openai.sky.CUAService`, `com.openai.sky.LockScreenGuardian`, `com.openai.sky.CUAService.AuthorizationPlugin.remote`, `LockScreenLoginAuthorization.sock`.
- The runtime talks JSON-RPC to the service over the socket; the service performs screen capture and input injection.
- The service is only started by a signed OpenAI parent - the MCP adapter starts ChatGPT's signed app-server, which runs `node_repl`, which starts the service.

## Runtime settings (local evidence)

- `~/.codex/plugins/cache/openai-bundled/unified-computer-use/<ChatGPT version>/.mcp.json` defines the `cua_repl` server.
- `CUA_REPL_ENABLED_SURFACES` selects the surfaces: `browser` and/or `computer`. With `computer`, `NODE_REPL_TRUSTED_SERVICES` includes `sky: @oai/sky/service` (computed in `@oai/cua-repl`'s environment.js when not set explicitly).
- `~/Library/Application Support/Codex/executor-plugins/unified-computer-use/<hash>/.mcp.json` held 15 content-addressed copies on this Mac: 9 with `browser`, 6 with `browser,computer` - proving the computer surface had been enabled in earlier sessions.

## Public product facts

Sources: roeschel.io "OpenAI Skydive: Wenn ChatGPT den Mac in Echtzeit bedient" (15 Dec 2026), developers.openai.com computer-use docs, openai/codex GitHub issues.

- Model: GPT-6.1 Terra; continuous desktop video stream instead of screenshot cycles; streamed audio tokens for voice.
- Speed: 17x faster reaction than the previous computer use (26x in "Fastest" mode); OSWorld 2.1 task time ~11 min -> ~2 min with roughly the same accuracy.
- Rollout: 14 Dec 2026; Pro users in EEA/UK/CH excluded initially; ChatGPT Business premium seats worldwide; Windows support to follow.
- Quotas shared with ChatGPT Work and Codex: ~5/10/25 hours per week depending on plan; the fastest mode can drain the top Pro quota in ~2.7 hours.
- Safety: two-stage synchronous monitoring, confirmation for risky actions, user takeover (mouse move, stop button, double Escape). Video/audio are not stored or used for training per OpenAI; on safety flags the transcript, a text screen summary and action logs may be retained.
- Known service bugs reported in openai/codex issues: respawn storms, zombie processes, crashes on AX queries, memory blowups (up to 91 GiB), waking a locked display.

## Why it works outside the official rollout

The region/plan gate lives in ChatGPT's product layer (account entitlement). The signed service itself only verifies its parent's signature. A local MCP adapter that starts the signed runtime directly therefore bypasses the account gate - this is a gray area: technically signed components, but not the official product path, and OpenAI can close it at any time.
