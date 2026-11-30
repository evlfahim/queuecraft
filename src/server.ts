import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { scanDataFolder } from './core/scan.js';
import { todaysEvents } from './core/calendar.js';
import { prioritizeQueue } from './core/score.js';
import { appendQuickAdd } from './core/add.js';
import { applyAction } from './core/actions.js';
import { loadState, saveState, applyOverrides } from './core/state.js';
import { loadSettings, saveSettings } from './core/settings.js';
import type { QueueItem } from './core/types.js';

const PORT = Number(process.env.PORT ?? 4173);
const ROOT = process.env.QUEUECRAFT_DATA ?? join(process.cwd(), 'data');
const UI_DIR = join(process.cwd(), 'ui');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function send(res: any, status: number, body: string, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' });
  res.end(body);
}

function readBody(req: any): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c: Buffer) => { data += c; if (data.length > 1e6) reject(new Error('too large')); });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function buildQueue(contextTags: string[]) {
  const settings = loadSettings(ROOT);
  const scan = scanDataFolder(ROOT, { dataFolder: settings.dataFolder });
  const state = loadState(ROOT);
  const items = applyOverrides(scan.queue, state);
  const scored = prioritizeQueue(items, { contextTags, weights: settings.weights, waitingTags: settings.waitingTags });
  return scored.map(({ item, score, reasons }) => ({
    ...item,
    score,
    reasons: reasons.map(r => ({ code: r.code, label: r.label, points: r.points })),
  }));
}


const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    if (req.method === 'GET' && url.pathname === '/api/today') {
      const settings = loadSettings(ROOT);
      const scan = scanDataFolder(ROOT, { dataFolder: settings.dataFolder });
      const events = todaysEvents(scan.events ?? []);
      return send(res, 200, JSON.stringify({ events }));
    }
    if (req.method === 'GET' && url.pathname === '/api/queue') {
      const context = (url.searchParams.get('context') ?? '').split(',').map(s => s.trim()).filter(Boolean);
      return send(res, 200, JSON.stringify({ items: buildQueue(context), root: ROOT }));
    }
    if (req.method === 'POST' && url.pathname === '/api/action') {
      const body = JSON.parse(await readBody(req));
      const { id, action, date } = body ?? {};
      if (!id || !action) return send(res, 400, JSON.stringify({ error: 'id and action required' }));
      const settings = loadSettings(ROOT);
      const scan = scanDataFolder(ROOT, { dataFolder: settings.dataFolder });
      const state = loadState(ROOT);
      const items = applyOverrides(scan.queue, state);
      const item = items.find(i => i.id === id);
      if (!item) return send(res, 404, JSON.stringify({ error: 'item not found' }));
      const patch = applyAction(item, action, { date });
      state.overrides[id] = patch;
      saveState(ROOT, state);
      const context = (url.searchParams.get('context') ?? '').split(',').map(s => s.trim()).filter(Boolean);
      return send(res, 200, JSON.stringify({ items: buildQueue(context) }));
    }
    if (req.method === 'GET' && url.pathname === '/api/settings') {
      return send(res, 200, JSON.stringify(loadSettings(ROOT)));
    }
    if (req.method === 'POST' && url.pathname === '/api/settings') {
      const body = JSON.parse(await readBody(req));
      const current = loadSettings(ROOT);
      const next = {
        dataFolder: typeof body?.dataFolder === 'string' ? body.dataFolder : current.dataFolder,
        weights: { ...current.weights, ...(body?.weights ?? {}) },
        waitingTags: Array.isArray(body?.waitingTags) ? body.waitingTags : current.waitingTags,
      };
      saveSettings(ROOT, next);
      return send(res, 200, JSON.stringify(next));
    }
    if (req.method === 'POST' && url.pathname === '/api/add') {
      const body = JSON.parse(await readBody(req));
      const text = String(body?.text ?? '').trim();
      if (!text) return send(res, 400, JSON.stringify({ error: 'text required' }));
      const settings = loadSettings(ROOT);
      appendQuickAdd(ROOT, text, { dataFolder: settings.dataFolder });
      const context = (url.searchParams.get('context') ?? '').split(',').map(s => s.trim()).filter(Boolean);
      return send(res, 200, JSON.stringify({ items: buildQueue(context) }));
    }
    if (req.method === 'GET') {
      let path = url.pathname === '/' ? '/index.html' : url.pathname;
      const safe = normalize(path).replace(/^(\.\.[/\\])+/, '');
      const file = join(UI_DIR, safe);
      if (!file.startsWith(UI_DIR) || !existsSync(file)) return send(res, 404, 'Not found', 'text/plain');
      const content = readFileSync(file);
      return send(res, 200, content.toString('utf8'), MIME[extname(file)] ?? 'application/octet-stream');
    }
    send(res, 405, 'Method not allowed', 'text/plain');
  } catch (err: any) {
    send(res, 500, JSON.stringify({ error: err?.message ?? 'internal error' }));
  }
});

server.listen(PORT, () => {
  console.log(`QueueCraft UI on http://localhost:${PORT} (data: ${ROOT})`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`QueueCraft: port ${PORT} is already in use. Set PORT to a different port (e.g. PORT=${PORT + 1} npm start).`);
    process.exit(1);
  }
  console.error(`QueueCraft: server error: ${err.message}`);
  process.exit(1);
});
