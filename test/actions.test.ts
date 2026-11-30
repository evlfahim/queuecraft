import { describe, it, expect } from 'vitest';
import { applyAction, applyActionToItem } from '../src/core/actions';
import { loadState, saveState, applyOverrides } from '../src/core/state';
import type { QueueItem } from '../src/core/types';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const item: QueueItem = {
  kind: 'task', id: 't1', title: 'Test', tags: [], priority: 'medium',
  source: 'todo', done: false, raw: {} as any,
};

describe('applyAction', () => {
  it('done marks done', () => {
    expect(applyAction(item, 'done')).toEqual({ done: true });
  });
  it('snooze sets due to tomorrow', () => {
    const now = new Date('2026-11-30T10:00:00');
    const r = applyAction(item, 'snooze', { now });
    expect(r.due).toBe('2026-12-01');
    expect(r.done).toBe(false);
  });
  it('reschedule sets due to given date', () => {
    expect(applyAction(item, 'reschedule', { date: '2026-12-05' }).due).toBe('2026-12-05');
  });
  it('applyActionToItem merges patch', () => {
    const next = applyActionToItem(item, { done: true });
    expect(next.done).toBe(true);
  });
});

describe('state', () => {
  it('round-trips overrides', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qc-'));
    try {
      saveState(dir, { overrides: { t1: { done: true } } });
      const s = loadState(dir);
      expect(s.overrides.t1.done).toBe(true);
      const items = applyOverrides([item], s);
      expect(items[0].done).toBe(true);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
