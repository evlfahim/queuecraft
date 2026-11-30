import type { Priority } from './types.js';

export interface QuickAddResult {
  title: string;
  due?: string; // ISO date YYYY-MM-DD
  tags: string[];
  project?: string;
  priority?: Priority;
  durationMinutes?: number;
  waitingOn?: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function parseQuickAdd(input: string, now: Date = new Date()): QuickAddResult {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  const tags: string[] = [];
  let project: string | undefined;
  let due: string | undefined;
  let priority: Priority | undefined;
  let durationMinutes: number | undefined;
  let waitingOn: string | undefined;
  const titleParts: string[] = [];

  const today = startOfDay(now);

  for (const tok of tokens) {
    if (tok.startsWith('#') && tok.length > 1) {
      tags.push(tok.slice(1));
      continue;
    }
    if (tok.startsWith('+') && tok.length > 1) {
      project = tok.slice(1);
      continue;
    }
    if (tok.startsWith('@') && tok.length > 1) {
      const spec = tok.slice(1).toLowerCase();
      if (spec === 'today') {
        due = toISODate(today);
      } else if (spec === 'tomorrow') {
        const d = new Date(today); d.setDate(d.getDate() + 1); due = toISODate(d);
      } else if (spec === 'day-after' || spec === 'dayafter') {
        const d = new Date(today); d.setDate(d.getDate() + 2); due = toISODate(d);
      } else if (spec === 'next-week' || spec === 'nextweek') {
        const d = new Date(today); d.setDate(d.getDate() + 7); due = toISODate(d);
      } else if (spec === 'in-3-days' || spec === 'in3days') {
        const d = new Date(today); d.setDate(d.getDate() + 3); due = toISODate(d);
      } else if (DATE_RE.test(spec)) {
        due = spec;
      } else {
        titleParts.push(tok);
      }
      continue;
    }
    if (/^\d+m$/.test(tok)) {
      durationMinutes = parseInt(tok.slice(0, -1), 10);
      continue;
    }
    if (/^\d+h$/.test(tok)) {
      durationMinutes = parseInt(tok.slice(0, -1), 10) * 60;
      continue;
    }
    if (tok === '!high' || tok === '!medium' || tok === '!low') {
      priority = tok.slice(1) as Priority;
      continue;
    }
    if (tok.startsWith('~') && tok.length > 1) {
      waitingOn = tok.slice(1);
      continue;
    }
    titleParts.push(tok);
  }

  return {
    title: titleParts.join(' ').trim(),
    due,
    tags,
    project,
    priority,
    durationMinutes,
    waitingOn,
  };
}
