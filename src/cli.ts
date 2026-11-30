#!/usr/bin/env node
import { join } from 'node:path';
import { scanDataFolder } from './core/scan.js';
import { prioritizeQueue } from './core/score.js';
import { loadState, applyOverrides } from './core/state.js';
import { appendQuickAdd } from './core/add.js';
import { loadSettings } from './core/settings.js';

const ROOT = process.env.QUEUECRAFT_DATA ?? join(process.cwd(), 'data');

function buildQueue(contextTags: string[]) {
  const settings = loadSettings(ROOT);
  const scan = scanDataFolder(ROOT, { dataFolder: settings.dataFolder });
  const state = loadState(ROOT);
  const items = applyOverrides(scan.queue, state);
  return prioritizeQueue(items, { contextTags, weights: settings.weights, waitingTags: settings.waitingTags });
}

function parseArgs(argv: string[]): { cmd: string; args: string[]; flags: Record<string, string | true> } {
  const args: string[] = [];
  const flags: Record<string, string | true> = {};
  let cmd = '';
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq >= 0) flags[a.slice(2, eq)] = a.slice(eq + 1);
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) flags[a.slice(2)] = argv[++i];
      else flags[a.slice(2)] = true;
    } else if (!cmd) cmd = a;
    else args.push(a);
  }
  return { cmd, args, flags };
}

function fmtItem(rank: number, entry: { item: any; score: number; reasons: any[] }): string {
  const { item, score, reasons } = entry;
  const reasonsStr = reasons.map(r => r.label).join('; ');
  const due = item.due ? ` [${item.due.slice(0, 10)}]` : '';
  const done = item.done ? ' (done)' : '';
  return `${rank}. ${item.title}${due}${done}\n   score=${score}${reasonsStr ? ' — ' + reasonsStr : ''}`;
}

function cmdNext(flags: Record<string, string | true>) {
  const context = typeof flags.context === 'string' ? flags.context.split(',').map(s => s.trim()).filter(Boolean) : [];
  const ranked = buildQueue(context).filter(r => !r.item.done);
  if (ranked.length === 0) { console.log('Queue is empty.'); return; }
  console.log(fmtItem(1, ranked[0]));
}

function cmdList(flags: Record<string, string | true>) {
  const context = typeof flags.context === 'string' ? flags.context.split(',').map(s => s.trim()).filter(Boolean) : [];
  const limit = typeof flags.limit === 'string' ? parseInt(flags.limit, 10) : Infinity;
  const ranked = buildQueue(context);
  if (ranked.length === 0) { console.log('Queue is empty.'); return; }
  ranked.slice(0, limit).forEach((r, i) => console.log(fmtItem(i + 1, r)));
}

function cmdAdd(args: string[]) {
  const text = args.join(' ').trim();
  if (!text) { console.error('Usage: queuecraft add <text with @date/#tag/+project>'); process.exit(1); }
  const settings = loadSettings(ROOT);
  const result = appendQuickAdd(ROOT, text, { dataFolder: settings.dataFolder });
  console.log(`Added: ${result.title}${result.due ? ` (due ${result.due})` : ''}`);
}

function usage() {
  console.log(`QueueCraft CLI

Usage:
  queuecraft next [--context tag1,tag2]
  queuecraft list [--limit N] [--context tag1,tag2]
  queuecraft add <text>

Data folder: ${ROOT} (override with QUEUECRAFT_DATA)`);
}

const { cmd, args, flags } = parseArgs(process.argv.slice(2));
try {
  if (cmd === 'next') cmdNext(flags);
  else if (cmd === 'list') cmdList(flags);
  else if (cmd === 'add') cmdAdd(args);
  else usage();
} catch (err: any) {
  console.error(`Error: ${err?.message ?? err}`);
  process.exit(1);
}
