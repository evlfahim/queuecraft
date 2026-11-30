# QueueCraft

> QueueCraft is a local-first next-action queue that merges inbox, todos, notes and calendar into one prioritized list, explaining in plain language why each item is next.

Task: QueueCraft: local-first next-action queue that merges inbox, todos, notes and calendar into one prioritized list with reasons; better than to-do apps by explaining why each item is next and later an Obsidian plugin #productivity #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- to-do apps that show a flat list with no reasoning
- SuperProductivity sync plugins that show tasks but not why they are next
- template/markdown todo systems that require manual triage
- Claude-vault systems that need an AI session to do the prioritizing

## Features
- Unified inbox: capture from todos, notes, and calendar events into one queue
- Explainable prioritization: each item shows a reason (due date, urgency, context match, waiting-on)
- Local-first: all data in plain Markdown/JSON files, no cloud account
- Quick-add with @date/#tag/+project shortcuts
- Daily view with 'next action' highlight and one-click done/snooze/reschedule
- Calendar-aware: surfaces events and time-boxed tasks in context
- Obsidian plugin wrapper: same core logic exposed as a sidebar view
- Testable core: pure TypeScript prioritization engine with unit tests

## Stack
TypeScript/Node core library (pure functions, no UI) with a small local web UI (Vite/React or plain HTML) for the queue; data stored as Markdown/JSON in a local folder

## Becoming a plugin
Obsidian plugin: wrap the same TypeScript core in an Obsidian sidebar view (View class) reading/writing the vault's Markdown files; core stays UI-agnostic so the plugin is a thin shell

## Steps
- [x] 1. Set up project: npm init, TypeScript, Vitest, folder structure (src/core, src/ui)
- [x] 2. Define data model: Task, Note, CalendarEvent types and Markdown/JSON loaders
- [x] 3. Implement inbox merge: scan todos/notes/calendar files into a single item list
- [x] 4. Implement prioritization engine: scoring function with reasons (due soon, overdue, context, waiting)
- [x] 5. Add quick-add parser: @today/@tomorrow/#tag/+project/30m shortcuts
- [x] 6. Build local web UI: queue list with reason badges, next-action highlight, done/snooze/reschedule actions
- [x] 7. Add calendar integration: read local calendar export and surface today's events
- [x] 8. Write unit tests for merge, scoring, and parser; run npm test
- [x] 9. Add CLI: queuecraft next / queuecraft list / queuecraft add
- [x] 10. Package core as a library (tsc build, exports)
- [x] 11. Create Obsidian plugin skeleton: manifest, main.ts, sidebar view using the core
- [x] 12. Wire plugin to vault files: read/write Markdown via Obsidian API
- [x] 13. Add settings: data folder, scoring weights, waiting-tag config
- [x] 14. Write README: how to run locally, how to install/build the Obsidian plugin
- [x] 15. Deduplicate calendar events across .md/.ics sources by title+date and add a dedup test
- [x] 16. Strip @date/#tag/+project/!priority tokens from the title when CLI/API add appends a task
- [ ] 17. Handle server 'error' event (EADDRINUSE) with a friendly message and non-zero exit
- [ ] 18. Add .queuecraft-settings.json to .gitignore or document it
