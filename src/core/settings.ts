import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ScoringWeights } from './score.js';
import { DEFAULT_WEIGHTS } from './score.js';

export interface QueueCraftSettings {
  /** Folder (relative to data root) containing todos/, notes/, calendar/. */
  dataFolder: string;
  /** Scoring weights overrides. */
  weights: Partial<ScoringWeights>;
  /** Tags that mark an item as waiting (penalized). */
  waitingTags: string[];
}

export const DEFAULT_SETTINGS: QueueCraftSettings = {
  dataFolder: '.',
  weights: { ...DEFAULT_WEIGHTS },
  waitingTags: ['waiting'],
};

const SETTINGS_FILE = '.queuecraft-settings.json';

export function settingsPath(root: string): string {
  return join(root, SETTINGS_FILE);
}

export function loadSettings(root: string): QueueCraftSettings {
  const p = settingsPath(root);
  if (!existsSync(p)) return { ...DEFAULT_SETTINGS, weights: { ...DEFAULT_WEIGHTS }, waitingTags: [...DEFAULT_SETTINGS.waitingTags] };
  try {
    const raw = JSON.parse(readFileSync(p, 'utf8'));
    return {
      dataFolder: typeof raw?.dataFolder === 'string' && raw.dataFolder.trim() ? raw.dataFolder : DEFAULT_SETTINGS.dataFolder,
      weights: { ...DEFAULT_WEIGHTS, ...(raw?.weights ?? {}) },
      waitingTags: Array.isArray(raw?.waitingTags) ? raw.waitingTags.map((x: unknown) => String(x)).map((s: string) => s.trim().toLowerCase()).filter(Boolean) : [...DEFAULT_SETTINGS.waitingTags],
    };
  } catch {
    return { ...DEFAULT_SETTINGS, weights: { ...DEFAULT_WEIGHTS }, waitingTags: [...DEFAULT_SETTINGS.waitingTags] };
  }
}

export function saveSettings(root: string, settings: QueueCraftSettings): void {
  mkdirSync(root, { recursive: true });
  const clean: QueueCraftSettings = {
    dataFolder: settings.dataFolder?.trim() || DEFAULT_SETTINGS.dataFolder,
    weights: { ...DEFAULT_WEIGHTS, ...(settings.weights ?? {}) },
    waitingTags: (settings.waitingTags ?? []).map(s => String(s).trim().toLowerCase()).filter(Boolean),
  };
  writeFileSync(settingsPath(root), JSON.stringify(clean, null, 2));
}

export function mergeWeights(partial?: Partial<ScoringWeights>): ScoringWeights {
  return { ...DEFAULT_WEIGHTS, ...(partial ?? {}) };
}
