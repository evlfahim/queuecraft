import { describe, it, expect } from 'vitest';
import { parseIcs, eventsForDay, todaysEvents } from '../src/core/calendar';
import { scanDataFolder } from '../src/core/scan';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:a-1
DTSTART:20261130T093000
DTEND:20261130T094500
SUMMARY:Standup
LOCATION:Room 4
END:VEVENT
BEGIN:VEVENT
UID:b-1
DTSTART;VALUE=DATE:20261130
SUMMARY:All-day planning
END:VEVENT
END:VCALENDAR`;

describe('parseIcs', () => {
  it('parses events with times and all-day events', () => {
    const ev = parseIcs(ICS);
    expect(ev.length).toBe(2);
    expect(ev[0].title).toBe('Standup');
    expect(ev[0].start).toBe('2026-11-30T09:30:00');
    expect(ev[0].allDay).toBe(false);
    expect(ev[0].location).toBe('Room 4');
    expect(ev[1].allDay).toBe(true);
    expect(ev[1].start).toBe('2026-11-30');
  });
});

describe('eventsForDay / todaysEvents', () => {
  it('filters events to the given day', () => {
    const ev = parseIcs(ICS);
    const day = new Date('2026-11-30T12:00:00');
    expect(eventsForDay(ev, day).length).toBe(2);
    expect(eventsForDay(ev, new Date('2026-12-01T12:00:00')).length).toBe(0);
    expect(todaysEvents(ev, day).length).toBe(2);
  });
});

describe('scanDataFolder ics', () => {
  it('reads .ics files from calendar/', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qc-'));
    try {
      mkdirSync(join(dir, 'calendar'));
      writeFileSync(join(dir, 'calendar', 'cal.ics'), ICS);
      const r = scanDataFolder(dir);
      expect(r.events.length).toBe(2);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
