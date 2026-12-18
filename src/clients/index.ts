import type { ClientPreset } from "./types.ts";
import { opencodePreset } from "./opencode.ts";
import { claudePreset } from "./claude.ts";
import { cursorPreset } from "./cursor.ts";
import { geminiPreset } from "./gemini.ts";
import { vscodePreset } from "./vscode.ts";
import { windsurfPreset } from "./windsurf.ts";
import { zedPreset } from "./zed.ts";
import { codexPreset } from "./codex.ts";
import { genericPreset } from "./generic.ts";

export const PRESETS: ClientPreset[] = [
  opencodePreset,
  claudePreset,
  cursorPreset,
  geminiPreset,
  vscodePreset,
  windsurfPreset,
  zedPreset,
  codexPreset,
  genericPreset,
];

export function getPreset(id: string): ClientPreset | undefined {
  return PRESETS.find((p) => p.id === id);
}
