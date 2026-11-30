import { describe, it, expect } from 'vitest';
import { parseQuickAdd } from '../src/core/quickadd';

const NOW = new Date('2026-11-30T10:00:00');

describe('parseQuickAdd', () => {
  it('parses plain title', () => {
    const r = parseQuickAdd('Buy milk', NOW);
    expect(r.title).toBe('Buy milk');
    expect(r.tags).toEqual([]);
    expect(r.due).toBeUndefined();
  });

  it('parses @today and @tomorrow', () => {
    expect(parseQuickAdd('Call mom @today', NOW).due).toBe('2026-11-30');
    expect(parseQuickAdd('Call mom @tomorrow', NOW).due).toBe('2026-12-01');
  });

  it('parses #tags and +project', () => {
    const r = parseQuickAdd('Write report #work #urgent +q3', NOW);
    expect(r.tags).toEqual(['work', 'urgent']);
    expect(r.project).toBe('q3');
    expect(r.title).toBe('Write report');
  });

  it('parses duration 30m and 2h', () => {
    expect(parseQuickAdd('Focus 30m', NOW).durationMinutes).toBe(30);
    expect(parseQuickAdd('Focus 2h', NOW).durationMinutes).toBe(120);
  });

  it('parses explicit date and priority and waiting', () => {
    const r = parseQuickAdd('Review PR @2026-12-05 !high ~alice', NOW);
    expect(r.due).toBe('2026-12-05');
    expect(r.priority).toBe('high');
    expect(r.waitingOn).toBe('alice');
    expect(r.title).toBe('Review PR');
  });

  it('parses next-week', () => {
    expect(parseQuickAdd('X @next-week', NOW).due).toBe('2026-12-07');
  });
});
