const queueEl = document.getElementById('queue');
const nextEl = document.getElementById('next-action');
const emptyEl = document.getElementById('empty');
const inputEl = document.getElementById('quickadd-input');
const btnEl = document.getElementById('quickadd-btn');
const contextEl = document.getElementById('context-input');
const todayEl = document.getElementById('today');
const todayList = document.getElementById('today-list');

let items = [];

function contextTags() {
  return contextEl.value.split(',').map(s => s.trim()).filter(Boolean);
}

async function load() {
  const ctx = contextTags().join(',');
  const [qRes, tRes] = await Promise.all([
    fetch(`/api/queue?context=${encodeURIComponent(ctx)}`),
    fetch('/api/today'),
  ]);
  const data = await qRes.json();
  const tData = await tRes.json();
  items = data.items ?? [];
  renderToday(tData.events ?? []);
  render();
}

function renderToday(events) {
  if (!events.length) { todayEl.hidden = true; todayList.innerHTML = ''; return; }
  todayEl.hidden = false;
  todayList.innerHTML = events.map(e => {
    const time = e.allDay ? 'All day' : (e.start.slice(11,16) || '');
    return `<li><span class="time">${escapeHtml(time)}</span> <span class="title">${escapeHtml(e.title)}</span>${e.location ? ` <span class="loc">@ ${escapeHtml(e.location)}</span>` : ''}</li>`;
  }).join('');
}

function render() {
  const active = items.filter(i => !i.done);
  const done = items.filter(i => i.done);
  const next = active[0];
  if (next) {
    nextEl.hidden = false;
    nextEl.innerHTML = `
      <div class="label">Next action</div>
      <h3>${escapeHtml(next.title)}</h3>
      <div class="badges">${(next.reasons ?? []).map(r => `<span class="badge reason">${escapeHtml(r.label)}</span>`).join('')}</div>
      <div class="item-actions">
        <button data-action="done" data-id="${escapeHtml(next.id)}">✓ Done</button>
        <button data-action="snooze" data-id="${escapeHtml(next.id)}">Snooze +1d</button>
        <button data-action="reschedule" data-id="${escapeHtml(next.id)}">Reschedule…</button>
      </div>`;
  } else {
    nextEl.hidden = true;
    nextEl.innerHTML = '';
  }
  queueEl.innerHTML = '';
  for (const item of [...active, ...done]) {
    const li = document.createElement('li');
    li.className = 'item' + (item.done ? ' done' : '');
    const badges = [
      ...(item.reasons ?? []).map(r => `<span class="badge reason">${escapeHtml(r.label)}</span>`),
      ...(item.project ? [`<span class="badge project">+${escapeHtml(item.project)}</span>`] : []),
      ...(item.tags ?? []).map(t => `<span class="badge">#${escapeHtml(t)}</span>`),
      ...(item.due ? [`<span class="badge">${escapeHtml(item.due)}</span>`] : []),
    ].join('');
    li.innerHTML = `
      <div class="item-head">
        <div class="item-title">${escapeHtml(item.title)}</div>
        <div class="score">${Math.round(item.score ?? 0)}</div>
      </div>
      <div class="badges">${badges}</div>
      <div class="item-actions">
        <button data-action="done" data-id="${escapeHtml(item.id)}">✓ Done</button>
        <button data-action="snooze" data-id="${escapeHtml(item.id)}">Snooze</button>
        <button data-action="reschedule" data-id="${escapeHtml(item.id)}">Reschedule</button>
      </div>`;
    queueEl.appendChild(li);
  }
  emptyEl.hidden = items.length > 0;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function doAction(id, action) {
  let date;
  if (action === 'reschedule') {
    date = prompt('Reschedule to (YYYY-MM-DD):', new Date().toISOString().slice(0,10));
    if (!date) return;
  }
  const res = await fetch('/api/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action, date }),
  });
  if (res.ok) await load();
}

document.addEventListener('click', e => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  doAction(btn.dataset.id, btn.dataset.action);
});

async function add() {
  const text = inputEl.value.trim();
  if (!text) return;
  const res = await fetch('/api/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (res.ok) { inputEl.value = ''; await load(); }
}
btnEl.addEventListener('click', add);
inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
contextEl.addEventListener('change', load);

load();

const W_KEYS = ['overdue','dueToday','dueSoon','context','waiting','eventToday','priorityHigh','priorityMedium','priorityLow'];
async function loadSettings() {
  const res = await fetch('/api/settings');
  if (!res.ok) return;
  const s = await res.json();
  document.getElementById('set-folder').value = s.dataFolder ?? '.';
  document.getElementById('set-waiting').value = (s.waitingTags ?? []).join(', ');
  for (const k of W_KEYS) {
    const el = document.getElementById('w-' + k);
    if (el) el.value = s.weights?.[k] ?? '';
  }
}
async function saveSettings() {
  const weights = {};
  for (const k of W_KEYS) {
    const v = parseInt(document.getElementById('w-' + k).value, 10);
    if (!Number.isNaN(v)) weights[k] = v;
  }
  const waitingTags = document.getElementById('set-waiting').value.split(',').map(x => x.trim()).filter(Boolean);
  const res = await fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataFolder: document.getElementById('set-folder').value.trim() || '.', waitingTags, weights }),
  });
  const status = document.getElementById('settings-status');
  if (res.ok) { status.textContent = 'Saved'; await load(); }
  else status.textContent = 'Error';
  setTimeout(() => { status.textContent = ''; }, 2000);
}
document.getElementById('settings-save').addEventListener('click', saveSettings);
loadSettings();
