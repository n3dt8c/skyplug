import type { ClientPreset } from "./types.ts";
import { opencodePreset } from "./opencode.ts";
import { claudePreset } from "./claude.ts";
import { cursorPreset } from "./cursor.ts";
import { genericPreset } from "./generic.ts";

export const PRESETS: ClientPreset[] = [opencodePreset, claudePreset, cursorPreset, genericPreset];

export function getPreset(id: string): ClientPreset | undefined {
  return PRESETS.find((p) => p.id === id);
}
