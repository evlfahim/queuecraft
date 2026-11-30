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

describe('parseQuickAdd edge cases', () => {
  it('handles empty input', () => {
    const r = parseQuickAdd('', NOW);
    expect(r.title).toBe('');
    expect(r.tags).toEqual([]);
  });
  it('handles @day-after and @in-3-days', () => {
    expect(parseQuickAdd('X @day-after', NOW).due).toBe('2026-12-02');
    expect(parseQuickAdd('X @in-3-days', NOW).due).toBe('2026-12-03');
  });
  it('keeps unknown @tokens in title', () => {
    const r = parseQuickAdd('Email @someone about it', NOW);
    expect(r.title).toContain('@someone');
  });
  it('parses multiple tags and keeps title order', () => {
    const r = parseQuickAdd('Buy milk #home #errands', NOW);
    expect(r.tags).toEqual(['home', 'errands']);
    expect(r.title).toBe('Buy milk');
  });
  it('parses !low priority', () => {
    expect(parseQuickAdd('X !low', NOW).priority).toBe('low');
  });
});
