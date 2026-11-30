import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadSettings, saveSettings, settingsPath, DEFAULT_SETTINGS } from '../src/core/settings';
import { scanDataFolder } from '../src/core/scan';
import { prioritizeQueue } from '../src/core/score';
import type { QueueItem } from '../src/core/types';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'qc-settings-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe('settings', () => {
  it('returns defaults when file missing', () => {
    const s = loadSettings(root);
    expect(s.dataFolder).toBe(DEFAULT_SETTINGS.dataFolder);
    expect(s.waitingTags).toContain('waiting');
    expect(s.weights.overdue).toBe(60);
  });

  it('saves and loads settings', () => {
    saveSettings(root, { dataFolder: 'sub', weights: { overdue: 99 }, waitingTags: ['blocked'] });
    const s = loadSettings(root);
    expect(s.dataFolder).toBe('sub');
    expect(s.weights.overdue).toBe(99);
    expect(s.waitingTags).toEqual(['blocked']);
  });

  it('scanDataFolder respects dataFolder', () => {
    const sub = join(root, 'sub', 'todos');
    require('node:fs').mkdirSync(sub, { recursive: true });
    writeFileSync(join(sub, 'a.md'), '- [ ] Task A\n');
    const s = loadSettings(root);
    const scan = scanDataFolder(root, { dataFolder: 'sub' });
    expect(scan.queue.some(i => i.title === 'Task A')).toBe(true);
    expect(s.dataFolder).toBe('.');
  });

  it('waiting tag penalizes item', () => {
    const item: QueueItem = { kind: 'task', id: 'x', title: 't', tags: ['waiting'], priority: 'medium', source: 'todo', done: false };
    const r = prioritizeQueue([item], { waitingTags: ['waiting'] });
    expect(r[0].reasons.some(x => x.code === 'waiting')).toBe(true);
  });
});
