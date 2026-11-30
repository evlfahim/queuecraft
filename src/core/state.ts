import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { QueueItem } from './types.js';
import type { ActionResult } from './actions.js';

export interface QueueState {
  overrides: Record<string, ActionResult>;
}

const STATE_FILE = '.queuecraft-state.json';

export function statePath(root: string): string {
  return join(root, STATE_FILE);
}

export function loadState(root: string): QueueState {
  const p = statePath(root);
  if (!existsSync(p)) return { overrides: {} };
  try {
    const raw = JSON.parse(readFileSync(p, 'utf8'));
    return { overrides: raw?.overrides ?? {} };
  } catch {
    return { overrides: {} };
  }
}

export function saveState(root: string, state: QueueState): void {
  mkdirSync(root, { recursive: true });
  writeFileSync(statePath(root), JSON.stringify(state, null, 2));
}

/** Apply stored overrides to a queue of items. */
export function applyOverrides(items: QueueItem[], state: QueueState): QueueItem[] {
  return items.map(item => {
    const patch = state.overrides[item.id];
    if (!patch) return item;
    return {
      ...item,
      done: patch.done !== undefined ? patch.done : item.done,
      due: patch.due !== undefined ? patch.due : item.due,
    };
  });
}
