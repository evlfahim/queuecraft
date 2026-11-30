import { describe, it, expect } from 'vitest';
import { parseTasksJson, parseEventsJson, parseTasksMarkdown, parseNotesMarkdown, parseEventsMarkdown } from '../src/core/loaders';

describe('parseTasksJson', () => {
  it('parses array of tasks', () => {
    const tasks = parseTasksJson(JSON.stringify([{ id: 'a', title: 'Buy milk', done: false, due: '2026-12-01', tags: ['home'], priority: 'high' }]));
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ id: 'a', title: 'Buy milk', priority: 'high', tags: ['home'] });
  });
});

describe('parseTasksMarkdown', () => {
  it('parses checklist items with inline tags', () => {
    const md = '- [ ] Call dentist #health +health\n  due: 2026-12-01\n  priority: high\n\n- [x] Done thing\n';
    const tasks = parseTasksMarkdown(md, 'todos.md');
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({ title: 'Call dentist', tags: ['health'], project: 'health', due: '2026-12-01', priority: 'high', done: false });
    expect(tasks[1].done).toBe(true);
  });
  it('parses frontmatter-only single task', () => {
    const md = '---\ntitle: Write report\ndue: 2026-12-05\npriority: low\n---\nBody text';
    const tasks = parseTasksMarkdown(md);
    expect(tasks[0]).toMatchObject({ title: 'Write report', due: '2026-12-05', priority: 'low' });
  });
});

describe('parseNotesMarkdown', () => {
  it('extracts note with embedded tasks', () => {
    const md = '---\ntitle: Project X\ntags: work, urgent\n---\n- [ ] Task one #tag\nSome body';
    const note = parseNotesMarkdown(md, 'notes/x.md');
    expect(note.title).toBe('Project X');
    expect(note.tags).toEqual(['work', 'urgent']);
    expect(note.tasks).toHaveLength(1);
    expect(note.tasks[0].title).toBe('Task one');
  });
});

describe('parseEventsMarkdown', () => {
  it('parses list of events', () => {
    const md = '- 2026-11-30 09:00 | Standup #work\n- 2026-12-01 | Holiday';
    const events = parseEventsMarkdown(md);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ title: 'Standup', tags: ['work'], allDay: false });
    expect(events[1].allDay).toBe(true);
  });
  it('parses frontmatter single event', () => {
    const md = '---\ntitle: Review\nstart: 2026-12-01T10:00\n---\nNotes';
    const events = parseEventsMarkdown(md);
    expect(events[0]).toMatchObject({ title: 'Review', start: '2026-12-01T10:00' });
  });
});

describe('parseEventsJson', () => {
  it('parses events', () => {
    const ev = parseEventsJson(JSON.stringify([{ title: 'Sync', start: '2026-12-01T09:00', allDay: false }]));
    expect(ev[0].title).toBe('Sync');
  });
});

describe('quick-add token stripping', () => {
  it('strips @date/#tag/+project/!priority from task titles', () => {
    const tasks = parseTasksMarkdown('- [ ] Review Q4 plan @tomorrow #work +planning !high\n');
    expect(tasks[0].title).toBe('Review Q4 plan');
    expect(tasks[0].tags).toContain('work');
    expect(tasks[0].project).toBe('planning');
  });
});
