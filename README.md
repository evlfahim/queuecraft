# QueueCraft

**A local-first next-action queue that merges your inbox, todos, notes and calendar into one prioritized list — and tells you in plain language why each item is next.**

![QueueCraft desktop](docs/screenshots/desktop.png)

![QueueCraft mobile](docs/screenshots/mobile.png)

## Why QueueCraft?

| | Flat to-do apps | SuperProductivity-style sync plugins | Markdown/template todo systems | Claude-vault systems | **QueueCraft** |
|---|---|---|---|---|---|
| Merges inbox/todos/notes/calendar | ❌ | ❌ | ❌ | ⚠️ | ✅ |
| Explains *why* each item is next | ❌ | ❌ | ❌ | ⚠️ (needs AI session) | ✅ |
| Local-first, plain files | ⚠️ | ❌ | ✅ | ✅ | ✅ |
| Quick-add with `@date`/`#tag`/`+project` | ⚠️ | ❌ | ⚠️ | ❌ | ✅ |
| Calendar-aware | ❌ | ❌ | ❌ | ❌ | ✅ |
| Obsidian plugin | ❌ | ✅ | ✅ | ⚠️ | ✅ |

## Features

- **Unified inbox** — todos, notes (incl. checklist tasks) and calendar events merged into one queue
- **Explainable prioritization** — every item shows reasons: overdue, due-today, due-soon, context match, waiting-on, event-today, priority
- **Quick-add** — `@today` / `@tomorrow` / `@in-3-days` / `#tag` / `+project` / `30m` / `!high` / `~waitingOn`
- **Daily view** — next-action highlight with one-click done / snooze / reschedule
- **Calendar-aware** — reads local `.ics` exports and `.md`/`.json` events; surfaces today's events
- **Local-first** — plain Markdown/JSON/ICS in a local folder, no cloud account
- **Testable core** — pure TypeScript prioritization engine with unit tests

## Install & run

```bash
npm install
npm run build
npm start          # serves UI on http://localhost:4173
```

Data lives in `data/` (`todos/`, `notes/`, `calendar/`). Override with `QUEUECRAFT_DATA=/path/to/folder` and `PORT=8080`.

## CLI

```bash
node dist/cli.js next                 # top actionable item
node dist/cli.js list --limit 10      # ranked queue
node dist/cli.js add "Write report @tomorrow #work +proj !high"
```

Or `npm link` and run `queuecraft next|list|add`.

## Tests

```bash
npm test           # Vitest suite
```

## Library usage

```bash
npm install queuecraft
```

```ts
import { scanDataFolder, prioritizeQueue, parseQuickAdd } from 'queuecraft';

const items = scanDataFolder('./data');
const ranked = prioritizeQueue(items, { contextTags: ['work'] });
console.log(ranked[0]); // next action + reasons
```

## Obsidian plugin

QueueCraft ships as an Obsidian plugin wrapping the same TypeScript core as a sidebar view.

```sh
npm run plugin:build   # esbuild bundle -> plugin/main.js
npm run plugin:check   # typecheck plugin + core
```

Install: copy `plugin/manifest.json`, `plugin/main.js` and `plugin/styles.css` into `<vault>/.obsidian/plugins/queuecraft/`, then enable **QueueCraft** in Settings → Community plugins. Open the ribbon icon to open the sidebar.

The view reads `<dataFolder>/todos`, `<dataFolder>/notes` and `<dataFolder>/calendar` inside the vault (default `QueueCraft/`) and renders the prioritized queue with reason badges, next-action highlight, quick-add, and done/snooze/reschedule actions that edit the source Markdown in place. Settings (data folder, waiting tags, scoring weights) live in Settings → QueueCraft.

## Project layout

- `src/core/` — pure TypeScript core (types, loaders, merge, scan, score, quickadd, actions, state, calendar, add)
- `src/cli.ts` — CLI entry (next/list/add)
- `src/server.ts` — local HTTP server (API + static UI)
- `ui/` — static web UI
- `data/` — local data folder (todos/, notes/, calendar/)
- `plugin/` — Obsidian plugin (thin shell over the core)
- `test/` — Vitest unit tests

## License

MIT
