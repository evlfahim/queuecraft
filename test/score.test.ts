import { describe, it, expect } from 'vitest';
import { scoreItem, prioritizeQueue, DEFAULT_WEIGHTS } from '../src/core/score';
import type { QueueItem } from '../src/core/types';

const NOW = new Date('2026-11-30T10:00:00');

function item(overrides: Partial<QueueItem> = {}): QueueItem {
  return {
    kind: 'task', id: 't1', title: 'Test', tags: [], priority: 'medium',
    source: 'todo', done: false, ...overrides,
  };
}

describe('scoreItem', () => {
  it('scores overdue items highly', () => {
    const r = scoreItem(item({ due: '2026-11-25' }), { now: NOW });
    expect(r.score).toBeGreaterThan(0);
    expect(r.reasons.some(x => x.code === 'overdue')).toBe(true);
  });

  it('scores due-today items', () => {
    const r = scoreItem(item({ due: '2026-11-30' }), { now: NOW });
    expect(r.reasons.some(x => x.code === 'due-today')).toBe(true);
  });

  it('scores due-soon items', () => {
    const r = scoreItem(item({ due: '2026-12-02' }), { now: NOW });
    expect(r.reasons.some(x => x.code === 'due-soon')).toBe(true);
  });

  it('adds context match reason', () => {
    const r = scoreItem(item({ tags: ['work', 'urgent'] }), { now: NOW, contextTags: ['work'] });
    expect(r.reasons.some(x => x.code === 'context')).toBe(true);
  });

  it('penalizes waiting items', () => {
    const r = scoreItem(item({ waitingOn: 'Alice' }), { now: NOW });
    const w = r.reasons.find(x => x.code === 'waiting');
    expect(w?.points).toBe(DEFAULT_WEIGHTS.waiting);
  });

  it('marks done items low', () => {
    const r = scoreItem(item({ done: true }), { now: NOW });
    expect(r.reasons[0].code).toBe('done');
    expect(r.score).toBeLessThan(0);
  });

  it('adds event-today reason for today events', () => {
    const r = scoreItem(item({ kind: 'event', due: '2026-11-30T14:00:00' }), { now: NOW });
    expect(r.reasons.some(x => x.code === 'event-today')).toBe(true);
  });
});

describe('prioritizeQueue', () => {
  it('sorts by score descending', () => {
    const items = [
      item({ id: 'a', due: '2026-11-20', priority: 'high' }),
      item({ id: 'b', priority: 'low' }),
      item({ id: 'c', done: true }),
    ];
    const out = prioritizeQueue(items, { now: NOW });
    expect(out[0].item.id).toBe('a');
    expect(out[out.length - 1].item.id).toBe('c');
  });
});

describe('scoreItem edge cases', () => {
  it('gives priority points for high priority', () => {
    const r = scoreItem(item({ priority: 'high' }), { now: NOW });
    expect(r.reasons.some(x => x.code === 'priority')).toBe(true);
  });
  it('respects custom weights', () => {
    const r = scoreItem(item({ due: '2026-11-25' }), { now: NOW, weights: { ...DEFAULT_WEIGHTS, overdue: 100 } });
    const o = r.reasons.find(x => x.code === 'overdue');
    expect(o?.points).toBe(100);
  });
  it('handles items with no due date', () => {
    const r = scoreItem(item({}), { now: NOW });
    expect(r.reasons.some(x => x.code === 'overdue')).toBe(false);
  });
});
