import type { QueueItem, Priority } from './types.js';

export interface ScoringWeights {
  overdue: number;
  dueToday: number;
  dueSoon: number;
  context: number;
  waiting: number;
  eventToday: number;
  priorityHigh: number;
  priorityMedium: number;
  priorityLow: number;
  done: number;
}

export const DEFAULT_WEIGHTS: ScoringWeights = {
  overdue: 60,
  dueToday: 35,
  dueSoon: 20,
  context: 15,
  waiting: -12,
  eventToday: 25,
  priorityHigh: 30,
  priorityMedium: 15,
  priorityLow: 5,
  done: -100,
};

export type ReasonCode =
  | 'overdue' | 'due-today' | 'due-soon' | 'context' | 'waiting'
  | 'event-today' | 'priority' | 'done';

export interface Reason {
  code: ReasonCode;
  label: string;
  points: number;
}

export interface ScoreResult {
  score: number;
  reasons: Reason[];
}

export interface ScoreOptions {
  now?: Date;
  contextTags?: string[]; // tags considered relevant right now
  weights?: Partial<ScoringWeights>;
  waitingTags?: string[]; // tags that mark an item as waiting
}

const PRIORITY_POINTS: Record<Priority, keyof ScoringWeights> = {
  high: 'priorityHigh',
  medium: 'priorityMedium',
  low: 'priorityLow',
};

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysUntil(due: string, now: Date): number {
  const t = Date.parse(due);
  if (Number.isNaN(t)) return Infinity;
  const dueDate = startOfDay(new Date(t));
  const today = startOfDay(now);
  return Math.round((dueDate.getTime() - today.getTime()) / 86400000);
}

/** Score a queue item and explain why it is next. Pure function. */
export function scoreItem(item: QueueItem, opts: ScoreOptions = {}): ScoreResult {
  const now = opts.now ?? new Date();
  const weights = { ...DEFAULT_WEIGHTS, ...(opts.weights ?? {}) };
  const reasons: Reason[] = [];
  let score = 0;

  const add = (code: ReasonCode, label: string, points: number) => {
    if (points === 0) return;
    reasons.push({ code, label, points });
    score += points;
  };

  if (item.done) {
    add('done', 'Done', weights.done);
    return { score, reasons };
  }

  // Priority baseline
  const pKey = PRIORITY_POINTS[item.priority];
  add('priority', `${item.priority} priority`, weights[pKey]);

  // Due date reasoning
  if (item.due) {
    const days = daysUntil(item.due, now);
    if (days < 0) {
      add('overdue', `Overdue by ${-days} day${-days === 1 ? '' : 's'}`, weights.overdue);
    } else if (days === 0) {
      add('due-today', 'Due today', weights.dueToday);
    } else if (days <= 3) {
      add('due-soon', `Due in ${days} day${days === 1 ? '' : 's'}`, weights.dueSoon);
    }
  }

  // Calendar event today
  if (item.kind === 'event' && item.due) {
    const days = daysUntil(item.due, now);
    if (days === 0) add('event-today', 'Event today', weights.eventToday);
  }

  // Context match (tags matching current context)
  if (opts.contextTags && opts.contextTags.length > 0) {
    const ctx = new Set(opts.contextTags.map(t => t.toLowerCase()));
    const matched = item.tags.filter(t => ctx.has(t.toLowerCase()));
    if (matched.length > 0) {
      add('context', `Matches context: ${matched.join(', ')}`, weights.context);
    }
  }

  // Waiting on someone or tagged waiting
  const waitingTags = (opts.waitingTags ?? []).map(t => t.toLowerCase());
  const tagWait = waitingTags.length > 0 && item.tags.some(t => waitingTags.includes(t.toLowerCase()));
  if (item.waitingOn) {
    add('waiting', `Waiting on ${item.waitingOn}`, weights.waiting);
  } else if (tagWait) {
    add('waiting', 'Waiting', weights.waiting);
  }

  return { score, reasons };
}

/** Score and sort a queue; returns items with scores attached. */
export function prioritizeQueue(
  items: QueueItem[],
  opts: ScoreOptions = {},
): Array<{ item: QueueItem; score: number; reasons: Reason[] }> {
  return items
    .map(item => {
      const { score, reasons } = scoreItem(item, opts);
      return { item, score, reasons };
    })
    .sort((a, b) => b.score - a.score);
}
