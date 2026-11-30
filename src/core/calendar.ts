import type { CalendarEvent } from './types.js';

function unfold(ics: string): string[] {
  const raw = ics.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const lines: string[] = [];
  for (const line of raw) {
    if (line.startsWith(' ') || line.startsWith('\t')) {
      if (lines.length) lines[lines.length - 1] += line.slice(1);
    } else lines.push(line);
  }
  return lines;
}

function parseIcsDate(value: string, params: string): { iso: string; allDay: boolean } {
  const v = value.trim();
  const d8 = v.match(/^(\d{4})-?(\d{2})-?(\d{2})$/);
  if (d8) return { iso: `${d8[1]}-${d8[2]}-${d8[3]}`, allDay: true };
  const m = v.match(/^(\d{4})-?(\d{2})-?(\d{2})T(\d{2}):?(\d{2}):?(\d{2})/);
  if (m) return { iso: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`, allDay: false };
  return { iso: v, allDay: false };
}

function splitProp(line: string): { name: string; params: string; value: string } | null {
  const idx = line.indexOf(':');
  if (idx === -1) return null;
  const head = line.slice(0, idx);
  const value = line.slice(idx + 1);
  const parts = head.split(';');
  return { name: parts[0].toUpperCase(), params: parts.slice(1).join(';'), value };
}

/** Parse a local calendar export (.ics) into CalendarEvents. */
export function parseIcs(ics: string): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of unfold(ics)) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') {
      if (cur && cur.SUMMARY) {
        const start = parseIcsDate(cur.DTSTART ?? '', cur.DTSTART_PARAMS ?? '');
        const end = cur.DTEND ? parseIcsDate(cur.DTEND, cur.DTEND_PARAMS ?? '') : undefined;
        const tags = (cur.CATEGORIES ?? '').split(/[,;]/).map(s => s.trim()).filter(Boolean);
        events.push({
          id: cur.UID ?? `event-${events.length}`,
          title: cur.SUMMARY.replace(/\\n/g, ' ').replace(/\\,/g, ','),
          start: start.iso,
          end: end?.iso,
          allDay: start.allDay,
          location: cur.LOCATION?.replace(/\\,/g, ','),
          tags,
          notes: cur.DESCRIPTION?.replace(/\\n/g, '\n'),
        });
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const p = splitProp(line);
    if (!p) continue;
    if (p.name === 'DTSTART' || p.name === 'DTEND') {
      cur[p.name] = p.value;
      cur[p.name + '_PARAMS'] = p.params;
    } else if (p.name === 'SUMMARY' || p.name === 'LOCATION' || p.name === 'DESCRIPTION' || p.name === 'UID' || p.name === 'CATEGORIES') {
      cur[p.name] = p.value;
    }
  }
  return events;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Events whose start falls on the given day (defaults to today). */
export function eventsForDay(events: CalendarEvent[], day: Date = new Date()): CalendarEvent[] {
  const target = startOfDay(day).getTime();
  return events.filter(e => {
    const t = Date.parse(e.start);
    if (Number.isNaN(t)) return false;
    return startOfDay(new Date(t)).getTime() === target;
  }).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

/** Events happening today, as queue-friendly summaries. */
export function todaysEvents(events: CalendarEvent[], now: Date = new Date()): CalendarEvent[] {
  return eventsForDay(events, now);
}
