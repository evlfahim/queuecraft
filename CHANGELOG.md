# Changelog

## 0.1.0

Initial release.

- Unified inbox: todos, notes (incl. checklist tasks) and calendar events merged into one queue
- Explainable prioritization engine with reasons (overdue, due-today, due-soon, context match, waiting-on, event-today, priority)
- Quick-add parser: `@today`/`@tomorrow`/`@in-3-days`/`#tag`/`+project`/`30m`/`!high`/`~waitingOn`
- Local web UI: queue list with reason badges, next-action highlight, done/snooze/reschedule, today's events panel, settings
- Calendar integration: reads local `.ics` exports and `.md`/`.json` events; dedups events across sources by title+date
- CLI: `queuecraft next` / `list` / `add`
- Local-first storage: plain Markdown/JSON/ICS in a data folder
- Obsidian plugin: sidebar view wrapping the same core, with settings tab
- Pure TypeScript core packaged as a library (`queuecraft`) with unit tests
