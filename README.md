# QueueCraft

Local-first next-action queue that merges inbox, todos, notes and calendar into one prioritized list, explaining in plain language why each item is next.

## Run locally

```bash
npm install
npm run build
npm start          # serves UI on http://localhost:4173
```

Data lives in `data/` (todos/, notes/, calendar/) as Markdown/JSON/ICS. Calendar folder accepts `.md`, `.json` and `.ics` (iCalendar export) files. Override with `QUEUECRAFT_DATA=/path/to/folder` and `PORT=8080`.

## Features

- Unified inbox: todos + notes (incl. checklist tasks) + calendar events
- Calendar integration: reads local `.ics` exports; `/api/today` returns today's events; UI shows a "Today's events" panel
- Explainable prioritization: each item shows reasons (overdue, due-today, due-soon, context match, waiting-on, event-today, priority)
- Quick-add with `@today`/`@tomorrow`/`@in-3-days`/`#tag`/`+project`/`30m`/`!high`/`~waitingOn`
- Daily view with next-action highlight and one-click done/snooze/reschedule
- Local-first: plain Markdown/JSON, no cloud account

## CLI

```bash
npm run build
node dist/cli.js next                 # top actionable item
node dist/cli.js list --limit 10      # ranked queue
node dist/cli.js add "Write report @tomorrow #work +proj !high"
```

Or install the `queuecraft` bin (`npm link`) and run `queuecraft next|list|add`. Data folder override: `QUEUECRAFT_DATA=/path`.

## Scripts

- `npm run build` — compile TypeScript to dist/
- `npm test` — run Vitest suite
- `npm start` — run the local web UI server

## Project layout

- `src/core/` — pure TypeScript core (types, loaders, merge, scan, score, quickadd, actions, state, calendar, add)
- `src/cli.ts` — CLI entry (next/list/add)
- `src/server.ts` — local HTTP server (API + static UI)
- `ui/` — static web UI (index.html, style.css, app.js)
- `data/` — local data folder (todos/, notes/, calendar/)
- `test/` — Vitest unit tests

## Library usage

QueueCraft's core is a pure TypeScript library (no UI, no side effects):

```bash
npm install queuecraft
```

```ts
import { scanDataFolder, prioritizeQueue, parseQuickAdd } from 'queuecraft';

const items = scanDataFolder('./data');
const ranked = prioritizeQueue(items, { contextTags: ['work'] });
console.log(ranked[0]); // next action + reasons
```

The package ships `dist/core` (JS + `.d.ts`) with an `exports` map (`.` and `./core`).
Run `npm run build` to rebuild; `npm pack` produces the tarball.

## Obsidian plugin

The Obsidian plugin lives in `plugin/` and wraps the same TypeScript core as a sidebar view.

### Build

```sh
npm install
npm run plugin:build   # esbuild bundle -> plugin/main.js (+ sourcemap)
npm run plugin:check   # typecheck plugin + core
```

### Install

1. Build the plugin (`npm run plugin:build`).
2. Copy `plugin/manifest.json`, `plugin/main.js` and `plugin/styles.css` into `<vault>/.obsidian/plugins/queuecraft/`.
3. In Obsidian, open Settings → Community plugins, enable **QueueCraft**.
4. Open the ribbon icon (or run the "QueueCraft: Open queue" command) to open the sidebar view.

The view reads `<dataFolder>/todos`, `<dataFolder>/notes` and `<dataFolder>/calendar` inside the vault (default `QueueCraft/`) and renders the prioritized queue with reason badges, a next-action highlight, quick-add, and done/snooze/reschedule actions that edit the source Markdown in place. The view refreshes automatically when files change.

### Settings

Open Settings → QueueCraft to configure:

- **Data folder** — vault subfolder containing `todos/`, `notes/`, `calendar/` (default `QueueCraft`)
- **Waiting tags** — tags that mark an item as waiting (penalized in scoring)
- **Scoring weights** — overdue, due-today, due-soon, context, waiting, event-today, priority, done

Settings are stored via Obsidian's `loadData`/`saveData` (plugin data.json).

## Settings

QueueCraft reads `.queuecraft-settings.json` in the data folder (created on first save):

```json
{
  "dataFolder": ".",
  "weights": { "overdue": 60, "dueToday": 35, "dueSoon": 20, "context": 15, "waiting": -12, "eventToday": 25, "priorityHigh": 30, "priorityMedium": 15, "priorityLow": 5, "done": -100 },
  "waitingTags": ["waiting"]
}
```

- `dataFolder`: subfolder (relative to the data root) containing `todos/`, `notes/`, `calendar/`. `.` means the root itself.
- `weights`: scoring weights; any subset may be overridden.
- `waitingTags`: tags that mark an item as waiting (penalized).

The settings file is git-ignored (`.queuecraft-settings.json`) since it is local user state.

The web UI has a Settings section (data folder, waiting tags, weights). The Obsidian plugin has a Settings tab with the same options. The CLI and server both load settings automatically.
