import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseQuickAdd } from './quickadd.js';

/** Append a quick-add line to todos/quickadd.md in the data folder. Returns the parsed result. */
export function appendQuickAdd(root: string, text: string, opts: { dataFolder?: string } = {}): { title: string; due?: string } {
  const parsed = parseQuickAdd(text);
  if (!parsed.title) throw new Error('Empty quick-add');
  const base = opts.dataFolder && opts.dataFolder !== '.' ? join(root, opts.dataFolder) : root;
  const dir = join(base, 'todos');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'quickadd.md');
  const tags = parsed.tags.map(t => `#${t}`).join(' ');
  const proj = parsed.project ? `+${parsed.project}` : '';
  const line = `- [ ] ${parsed.title} ${tags} ${proj}`.replace(/\s+/g, ' ').trim();
  const meta: string[] = [];
  if (parsed.due) meta.push(`  due: ${parsed.due}`);
  if (parsed.priority) meta.push(`  priority: ${parsed.priority}`);
  if (parsed.waitingOn) meta.push(`  waiting-on: ${parsed.waitingOn}`);
  const block = meta.length ? `${line}\n${meta.join('\n')}\n` : `${line}\n`;
  const existing = existsSync(file) ? readFileSync(file, 'utf8') : '';
  writeFileSync(file, existing + block);
  return { title: parsed.title, due: parsed.due };
}
