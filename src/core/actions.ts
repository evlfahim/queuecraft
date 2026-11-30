import type { QueueItem } from './types.js';

export type ActionType = 'done' | 'snooze' | 'reschedule';

export interface ActionResult {
  done?: boolean;
  due?: string;
}

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Pure action application: returns the patch to apply to an item. */
export function applyAction(
  item: QueueItem,
  action: ActionType,
  opts: { now?: Date; date?: string } = {},
): ActionResult {
  const now = opts.now ?? new Date();
  if (action === 'done') return { done: true };
  if (action === 'snooze') {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    d.setDate(d.getDate() + 1);
    return { done: false, due: toISODate(d) };
  }
  if (action === 'reschedule') {
    return { done: false, due: opts.date ?? toISODate(now) };
  }
  return {};
}

/** Apply an action result onto an item (returns a new item). */
export function applyActionToItem(item: QueueItem, patch: ActionResult): QueueItem {
  return {
    ...item,
    done: patch.done !== undefined ? patch.done : item.done,
    due: patch.due !== undefined ? patch.due : item.due,
  };
}
