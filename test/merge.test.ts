import { describe, it, expect } from 'vitest';
import { mergeInbox, taskToQueueItem, noteToQueueItem, eventToQueueItem, sortQueue } from '../src/core/merge';
import { scanDataFolder } from '../src/core/scan';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('mergeInbox', () => {
  it('merges tasks, notes (with checklist tasks) and events', () => {
    const q = mergeInbox({
      tasks: [{ id: 't1', title: 'Do thing', done: false, tags: [], priority: 'high', source: 'todo', due: '2026-12-01' }],
      notes: [{ id: 'n1', title: 'Note', path: 'notes/n.md', tags: [], body: '', tasks: [{ id: 'nt1', title: 'Note task', done: false, tags: [], priority: 'medium', source: 'note' }] }],
      events: [{ id: 'e1', title: 'Meeting', start: '2026-11-30T10:00', allDay: false, tags: [] }],
    });
    expect(q.length).toBe(4);
    expect(q.map(i => i.kind).sort()).toEqual(['event', 'note', 'task', 'task']);
  });
  it('sorts done last, then by due date, then priority', () => {
    const q = sortQueue([
      { kind: 'task', id: 'a', title: 'a', tags: [], priority: 'low', source: 'todo', done: false, raw: {} as any },
      { kind: 'task', id: 'b', title: 'b', tags: [], priority: 'high', source: 'todo', done: false, due: '2026-12-01', raw: {} as any },
      { kind: 'task', id: 'c', title: 'c', tags: [], priority: 'high', source: 'todo', done: true, raw: {} as any },
    ]);
    expect(q[0].id).toBe('b');
    expect(q[2].id).toBe('c');
  });
});

describe('scanDataFolder', () => {
  it('scans todos/notes/calendar folders', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qc-'));
    try {
      mkdirSync(join(dir, 'todos')); mkdirSync(join(dir, 'notes')); mkdirSync(join(dir, 'calendar'));
      writeFileSync(join(dir, 'todos', 'a.md'), '- [ ] Buy milk\n  due: 2026-12-01\n');
      writeFileSync(join(dir, 'notes', 'n.md'), '---\ntitle: My Note\n---\n- [ ] Note task\n');
      writeFileSync(join(dir, 'calendar', 'c.md'), '- 2026-11-30 09:00 | Standup\n');
      const r = scanDataFolder(dir);
      expect(r.tasks.length).toBe(1);
      expect(r.notes.length).toBe(1);
      expect(r.events.length).toBe(1);
      expect(r.queue.length).toBe(4); // task + note + note task + event
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('merge edge cases', () => {
  it('taskToQueueItem maps fields', () => {
    const q = taskToQueueItem({ id: 't', title: 'T', done: false, tags: ['x'], priority: 'high', source: 'todo', due: '2026-12-01' });
    expect(q.kind).toBe('task');
    expect(q.due).toBe('2026-12-01');
  });
  it('eventToQueueItem maps event', () => {
    const q = eventToQueueItem({ id: 'e', title: 'M', start: '2026-11-30T10:00', allDay: false, tags: [] });
    expect(q.kind).toBe('event');
    expect(q.due).toBe('2026-11-30T10:00');
  });
  it('noteToQueueItem maps note', () => {
    const q = noteToQueueItem({ id: 'n', title: 'N', path: 'p', tags: [], body: '', tasks: [] });
    expect(q.kind).toBe('note');
  });
  it('sortQueue puts undated after dated', () => {
    const q = sortQueue([
      { kind: 'task', id: 'a', title: 'a', tags: [], priority: 'high', source: 'todo', done: false, raw: {} as any },
      { kind: 'task', id: 'b', title: 'b', tags: [], priority: 'low', source: 'todo', done: false, due: '2026-12-01', raw: {} as any },
    ]);
    expect(q[0].id).toBe('b');
  });
});

describe('dedupEvents', () => {
  it('dedupes by title+date across sources, first wins', async () => {
    const { dedupEvents } = await import('../src/core/merge');
    const evs = [
      { id: 'a', title: 'Team standup', start: '2026-11-30T09:00', allDay: false, tags: [] },
      { id: 'b', title: 'team standup', start: '2026-11-30T09:00', allDay: false, tags: [] },
      { id: 'c', title: 'Team standup', start: '2026-12-01T09:00', allDay: false, tags: [] },
    ];
    const out = dedupEvents(evs);
    expect(out.length).toBe(2);
    expect(out[0].id).toBe('a');
    expect(out[1].id).toBe('c');
  });
  it('mergeInbox dedupes events', async () => {
    const { mergeInbox } = await import('../src/core/merge');
    const q = mergeInbox({ events: [
      { id: 'a', title: 'Standup', start: '2026-11-30T09:00', allDay: false, tags: [] },
      { id: 'b', title: 'Standup', start: '2026-11-30T09:00', allDay: false, tags: [] },
    ]});
    expect(q.filter(i => i.kind === 'event').length).toBe(1);
  });
});
