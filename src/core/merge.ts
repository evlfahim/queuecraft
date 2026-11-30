import type { Task, Note, CalendarEvent, QueueItem, Priority } from './types.js';

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export function taskToQueueItem(t: Task): QueueItem {
  return {
    kind: 'task',
    id: t.id,
    title: t.title,
    due: t.due,
    tags: t.tags,
    project: t.project,
    priority: t.priority,
    waitingOn: t.waitingOn,
    source: t.source,
    sourceFile: t.sourceFile,
    done: t.done,
    raw: t,
  };
}

export function noteToQueueItem(n: Note): QueueItem {
  return {
    kind: 'note',
    id: n.id,
    title: n.title,
    tags: n.tags,
    project: n.project,
    priority: 'medium',
    source: 'note',
    sourceFile: n.path,
    done: false,
    raw: n,
  };
}

export function eventToQueueItem(e: CalendarEvent): QueueItem {
  return {
    kind: 'event',
    id: e.id,
    title: e.title,
    due: e.start,
    tags: e.tags,
    project: e.project,
    priority: 'medium',
    source: 'calendar',
    done: false,
    raw: e,
  };
}

function dueTime(due?: string): number {
  if (!due) return Infinity;
  const t = Date.parse(due);
  return Number.isNaN(t) ? Infinity : t;
}

export function sortQueue(items: QueueItem[]): QueueItem[] {
  return [...items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const d = dueTime(a.due) - dueTime(b.due);
    if (d !== 0) return d;
    return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  });
}

export interface InboxInput {
  tasks?: Task[];
  notes?: Note[];
  events?: CalendarEvent[];
}

/** Merge todos, notes (and their checklist tasks) and calendar events into one queue. */
export function mergeInbox(input: InboxInput): QueueItem[] {
  const items: QueueItem[] = [];
  for (const t of input.tasks ?? []) items.push(taskToQueueItem(t));
  for (const n of input.notes ?? []) {
    items.push(noteToQueueItem(n));
    for (const t of n.tasks) items.push(taskToQueueItem(t));
  }
  for (const e of dedupEvents(input.events ?? [])) items.push(eventToQueueItem(e));
  return sortQueue(items);
}

function eventKey(e: CalendarEvent): string {
  const date = (e.start || '').slice(0, 10);
  return `${e.title.trim().toLowerCase()}|${date}`;
}

/** Deduplicate calendar events by normalized title + start date (first wins). */
export function dedupEvents(events: CalendarEvent[]): CalendarEvent[] {
  const seen = new Set<string>();
  const out: CalendarEvent[] = [];
  for (const e of events) {
    const k = eventKey(e);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }
  return out;
}
