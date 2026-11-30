import type { Task, Note, CalendarEvent, Priority } from './types.js';

function parsePriority(v: unknown): Priority {
  return v === 'low' || v === 'high' ? v : 'medium';
}

function parseTags(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean);
  if (typeof v === 'string') return v.split(/[\s,]+/).map(s => s.replace(/^#/, '')).filter(Boolean);
  return [];
}

function parseFrontmatter(md: string): { data: Record<string, string>; body: string } {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: md };
  const data: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) data[kv[1].toLowerCase()] = kv[2].trim();
  }
  return { data, body: m[2] };
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item';
}

const DATE_TOKEN_RE = /^(?:today|tomorrow|day-after|dayafter|next-week|nextweek|in-3-days|in3days|\d{4}-\d{2}-\d{2})$/i;

function extractInlineTags(text: string): { tags: string[]; project?: string; title: string } {
  const tags: string[] = [];
  let project: string | undefined;
  const title = text.split(/\s+/).filter(tok => {
    if (/^#[A-Za-z0-9_-]+$/.test(tok)) { tags.push(tok.slice(1)); return false; }
    if (/^\+[A-Za-z0-9_-]+$/.test(tok)) { project = tok.slice(1); return false; }
    if (/^!(high|medium|low)$/i.test(tok)) return false;
    if (/^@[A-Za-z0-9_-]+$/.test(tok) && DATE_TOKEN_RE.test(tok.slice(1))) return false;
    return true;
  }).join(' ').trim();
  return { tags, project, title };
}

// ---------- JSON loaders ----------

export function parseTasksJson(json: string): Task[] {
  const arr = JSON.parse(json);
  if (!Array.isArray(arr)) throw new Error('Tasks JSON must be an array');
  return arr.map((raw: any, i: number) => ({
    id: String(raw.id ?? `task-${i}`),
    title: String(raw.title ?? ''),
    done: Boolean(raw.done),
    due: raw.due ? String(raw.due) : undefined,
    tags: parseTags(raw.tags),
    project: raw.project ? String(raw.project) : undefined,
    priority: parsePriority(raw.priority),
    waitingOn: raw.waitingOn ? String(raw.waitingOn) : undefined,
    source: 'todo',
    sourceFile: raw.sourceFile ? String(raw.sourceFile) : undefined,
    createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
    scheduled: raw.scheduled ? String(raw.scheduled) : undefined,
    notes: raw.notes ? String(raw.notes) : undefined,
  }));
}

export function parseEventsJson(json: string): CalendarEvent[] {
  const arr = JSON.parse(json);
  if (!Array.isArray(arr)) throw new Error('Events JSON must be an array');
  return arr.map((raw: any, i: number) => ({
    id: String(raw.id ?? `event-${i}`),
    title: String(raw.title ?? ''),
    start: String(raw.start ?? ''),
    end: raw.end ? String(raw.end) : undefined,
    allDay: Boolean(raw.allDay),
    location: raw.location ? String(raw.location) : undefined,
    tags: parseTags(raw.tags),
    project: raw.project ? String(raw.project) : undefined,
    notes: raw.notes ? String(raw.notes) : undefined,
  }));
}

// ---------- Markdown loaders ----------

export function parseTasksMarkdown(md: string, sourceFile?: string): Task[] {
  const { data, body } = parseFrontmatter(md);
  const tasks: Task[] = [];
  const lines = body.split(/\r?\n/);
  let current: Partial<Task> | null = null;
  const flush = () => {
    if (current && current.title) {
      tasks.push({
        id: current.id ?? `task-${slugify(current.title)}`,
        title: current.title,
        done: current.done ?? false,
        due: current.due,
        tags: current.tags ?? [],
        project: current.project,
        priority: current.priority ?? 'medium',
        waitingOn: current.waitingOn,
        source: 'todo',
        sourceFile,
        createdAt: current.createdAt,
        scheduled: current.scheduled,
        notes: current.notes,
      });
    }
    current = null;
  };
  for (const line of lines) {
    const cb = line.match(/^\s*-\s*\[( |x|X)\]\s+(.*)$/);
    if (cb) {
      flush();
      const { tags, project, title } = extractInlineTags(cb[2]);
      current = { title, done: cb[1].toLowerCase() === 'x', tags, project, priority: 'medium' };
      continue;
    }
    const kv = line.match(/^\s*(due|priority|waiting-on|project|tags|scheduled|created):\s*(.*)$/i);
    if (kv && current) {
      const key = kv[1].toLowerCase();
      const val = kv[2].trim();
      if (key === 'due') current.due = val;
      else if (key === 'priority') current.priority = parsePriority(val);
      else if (key === 'waiting-on') current.waitingOn = val;
      else if (key === 'project') current.project = val;
      else if (key === 'tags') current.tags = parseTags(val);
      else if (key === 'scheduled') current.scheduled = val;
      else if (key === 'created') current.createdAt = val;
      continue;
    }
    if (!line.trim()) { flush(); continue; }
    if (current) {
      current.notes = current.notes ? current.notes + '\n' + line : line;
    }
  }
  flush();
  if (tasks.length === 0 && Object.keys(data).length > 0) {
    // single-task file with frontmatter only
    const { tags, project, title } = extractInlineTags(data.title ?? data.name ?? 'Untitled');
    tasks.push({
      id: data.id ?? `task-${slugify(title)}`,
      title,
      done: data.done === 'true',
      due: data.due,
      tags: parseTags(data.tags).length ? parseTags(data.tags) : tags,
      project: data.project ?? project,
      priority: parsePriority(data.priority),
      waitingOn: data['waiting-on'],
      source: 'todo',
      sourceFile,
      createdAt: data.created,
      scheduled: data.scheduled,
      notes: body.trim() || undefined,
    });
  }
  return tasks;
}

export function parseNotesMarkdown(md: string, path: string): Note {
  const { data, body } = parseFrontmatter(md);
  const title = data.title ?? data.name ?? path.split('/').pop()?.replace(/\.md$/, '') ?? 'Untitled';
  const { tags: inlineTags, project: inlineProject } = extractInlineTags(title);
  const tasks: Task[] = [];
  for (const line of body.split(/\r?\n/)) {
    const cb = line.match(/^\s*-\s*\[( |x|X)\]\s+(.*)$/);
    if (cb) {
      const { tags, project, title: t } = extractInlineTags(cb[2]);
      tasks.push({
        id: `note-task-${slugify(t)}`,
        title: t,
        done: cb[1].toLowerCase() === 'x',
        tags: [...parseTags(data.tags), ...tags],
        project: project ?? data.project,
        priority: parsePriority(data.priority),
        source: 'note',
        sourceFile: path,
      });
    }
  }
  return {
    id: data.id ?? `note-${slugify(title)}`,
    title,
    path,
    tags: parseTags(data.tags).length ? parseTags(data.tags) : inlineTags,
    project: data.project ?? inlineProject,
    body: body.trim(),
    tasks,
    createdAt: data.created,
    modifiedAt: data.modified,
  };
}

export function parseEventsMarkdown(md: string, sourceFile?: string): CalendarEvent[] {
  const { data, body } = parseFrontmatter(md);
  const events: CalendarEvent[] = [];
  // frontmatter-only single event
  if (data.title && (data.start || data.date)) {
    events.push({
      id: data.id ?? `event-${slugify(data.title)}`,
      title: data.title,
      start: data.start ?? data.date,
      end: data.end,
      allDay: data.allday === 'true' || data.allday === 'yes',
      location: data.location,
      tags: parseTags(data.tags),
      project: data.project,
      notes: body.trim() || undefined,
    });
    return events;
  }
  // list of events: lines like "- 2026-11-30 09:00 | Title | #tag +project"
  for (const line of body.split(/\r?\n/)) {
    const m = line.match(/^\s*-\s*(\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?)\s*\|\s*(.*)$/);
    if (!m) continue;
    const { tags, project, title } = extractInlineTags(m[2]);
    events.push({
      id: `event-${slugify(m[1] + '-' + title)}`,
      title,
      start: m[1].replace(' ', 'T'),
      allDay: !/\d{2}:\d{2}/.test(m[1]),
      tags,
      project,
      notes: sourceFile ? undefined : undefined,
    });
  }
  return events;
}
