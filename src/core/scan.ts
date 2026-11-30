import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Task, Note, CalendarEvent } from './types.js';
import {
  parseTasksJson, parseTasksMarkdown, parseNotesMarkdown,
  parseEventsJson, parseEventsMarkdown,
} from './loaders.js';
import { mergeInbox, dedupEvents, type InboxInput } from './merge.js';
import { parseIcs } from './calendar.js';
import type { QueueItem } from './types.js';

function listFiles(dir: string, exts: string[]): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) continue;
    if (exts.some(e => entry.toLowerCase().endsWith(e))) out.push(p);
  }
  return out.sort();
}

export interface ScanResult extends InboxInput {
  queue: QueueItem[];
}

/** Scan a data folder: todos/, notes/, calendar/ (.md or .json) into a merged queue. */
export function scanDataFolder(root: string, opts: { dataFolder?: string } = {}): ScanResult {
  const base = opts.dataFolder && opts.dataFolder !== '.' ? join(root, opts.dataFolder) : root;
  const tasks: Task[] = [];
  const notes: Note[] = [];
  const events: CalendarEvent[] = [];

  for (const f of listFiles(join(base, 'todos'), ['.md', '.json'])) {
    const content = readFileSync(f, 'utf8');
    const rel = relative(base, f);
    if (f.endsWith('.json')) tasks.push(...parseTasksJson(content).map(t => ({ ...t, sourceFile: rel })));
    else tasks.push(...parseTasksMarkdown(content, rel));
  }
  for (const f of listFiles(join(base, 'notes'), ['.md'])) {
    const content = readFileSync(f, 'utf8');
    notes.push(parseNotesMarkdown(content, relative(root, f)));
  }
  for (const f of listFiles(join(base, 'calendar'), ['.md', '.json', '.ics'])) {
    const content = readFileSync(f, 'utf8');
    const rel = relative(base, f);
    if (f.endsWith('.json')) events.push(...parseEventsJson(content));
    else if (f.endsWith('.ics')) events.push(...parseIcs(content));
    else events.push(...parseEventsMarkdown(content, rel));
  }

  const deduped = dedupEvents(events);
  const input: InboxInput = { tasks, notes, events: deduped };
  return { ...input, queue: mergeInbox(input) };
}
