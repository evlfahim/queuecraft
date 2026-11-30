import { ItemView, Plugin, Notice, TFile, TFolder, Vault } from 'obsidian';
import { mergeInbox } from '../src/core/merge.js';
import { prioritizeQueue } from '../src/core/score.js';
import { parseTasksMarkdown, parseNotesMarkdown, parseEventsMarkdown, parseEventsJson, parseTasksJson } from '../src/core/loaders.js';
import { parseIcs } from '../src/core/calendar.js';
import { parseQuickAdd } from '../src/core/quickadd.js';
import { applyAction } from '../src/core/actions.js';
import type { QueueItem, Task, Note, CalendarEvent } from '../src/core/types.js';

const VIEW_TYPE = 'queuecraft-view';

import { DEFAULT_WEIGHTS } from '../src/core/score.js';

export interface QueueCraftSettings {
  dataFolder: string;
  weights: Record<string, number>;
  waitingTags: string[];
}

const DEFAULT_SETTINGS: QueueCraftSettings = {
  dataFolder: 'QueueCraft',
  weights: { ...DEFAULT_WEIGHTS },
  waitingTags: ['waiting'],
};

import { PluginSettingTab, Setting, App } from 'obsidian';

class QueueCraftSettingTab extends PluginSettingTab {
  plugin: QueueCraftPlugin;
  constructor(app: App, plugin: QueueCraftPlugin) { super(app, plugin as any); this.plugin = plugin; }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl)
      .setName('Data folder')
      .setDesc('Vault folder containing todos/, notes/, calendar/')
      .addText(t => t.setValue(this.plugin.settings.dataFolder).onChange(async v => {
        this.plugin.settings.dataFolder = v.trim() || 'QueueCraft';
        await this.plugin.saveSettings();
        this.plugin.refreshViews();
      }));
    new Setting(containerEl)
      .setName('Waiting tags')
      .setDesc('Comma-separated tags that mark an item as waiting')
      .addText(t => t.setValue(this.plugin.settings.waitingTags.join(', ')).onChange(async v => {
        this.plugin.settings.waitingTags = v.split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
        await this.plugin.saveSettings();
        this.plugin.refreshViews();
      }));
    new Setting(containerEl)
      .setName('Scoring weights')
      .setDesc('Overdue / due today / due soon / context / waiting / event today / high / medium / low')
      .addText(t => t.setValue(Object.entries(this.plugin.settings.weights).map(([k,v]) => `${k}=${v}`).join(', ')).onChange(async v => {
        const weights: Record<string, number> = {};
        for (const part of v.split(',')) {
          const [k, val] = part.split('=').map(x => x?.trim());
          const n = Number(val);
          if (k && !Number.isNaN(n)) weights[k] = n;
        }
        this.plugin.settings.weights = { ...this.plugin.settings.weights, ...weights };
        await this.plugin.saveSettings();
        this.plugin.refreshViews();
      }));
  }
}

export default class QueueCraftPlugin extends Plugin {
  settings: QueueCraftSettings = { ...DEFAULT_SETTINGS };

  async onload() {
    await this.loadSettings();
    this.registerView(VIEW_TYPE, (leaf) => new QueueCraftView(leaf, this));
    this.addSettingTab(new QueueCraftSettingTab(this.app, this));
    this.addRibbonIcon('list-checks', 'QueueCraft', () => {
      this.activateView();
    });
    this.addCommand({
      id: 'open-queuecraft',
      name: 'Open QueueCraft',
      callback: () => this.activateView(),
    });
    this.registerEvent(
      this.app.vault.on('modify', () => this.refreshViews()),
    );
    this.registerEvent(
      this.app.vault.on('create', () => this.refreshViews()),
    );
    this.registerEvent(
      this.app.vault.on('delete', () => this.refreshViews()),
    );
  }

  async loadSettings() {
    const data = await this.loadData();
    this.settings = {
      dataFolder: data?.dataFolder ?? DEFAULT_SETTINGS.dataFolder,
      weights: { ...DEFAULT_SETTINGS.weights, ...(data?.weights ?? {}) },
      waitingTags: Array.isArray(data?.waitingTags) ? data.waitingTags : [...DEFAULT_SETTINGS.waitingTags],
    };
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  refreshViews() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof QueueCraftView) view.refresh().catch(() => {});
    }
  }

  async activateView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }
}

function walkFiles(vault: Vault, folder: string): TFile[] {
  const dir = vault.getAbstractFileByPath(folder);
  const out: TFile[] = [];
  if (dir instanceof TFolder) {
    const stack: TFolder[] = [dir];
    while (stack.length) {
      const cur = stack.pop()!;
      for (const child of cur.children) {
        if (child instanceof TFolder) stack.push(child);
        else if (child instanceof TFile) out.push(child);
      }
    }
  }
  return out;
}

class QueueCraftView extends ItemView {
  plugin: QueueCraftPlugin;
  items: Array<{ item: QueueItem; score: number; reasons: any[] }> = [];
  contextTags: string[] = [];

  constructor(leaf: any, plugin: QueueCraftPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'QueueCraft'; }
  getIcon() { return 'list-checks'; }

  async onOpen() {
    await this.refresh();
  }

  async onClose() {}

  get dataFolder(): string {
    return this.plugin.settings?.dataFolder ?? 'QueueCraft';
  }

  async refresh() {
    const folder = this.dataFolder;
    const vault = this.app.vault;
    const tasks: Task[] = [];
    const notes: Note[] = [];
    const events: CalendarEvent[] = [];

    for (const f of walkFiles(vault, `${folder}/todos`)) {
      const content = await vault.read(f);
      if (f.extension === 'json') tasks.push(...parseTasksJson(content).map(t => ({ ...t, sourceFile: f.path })));
      else if (f.extension === 'md') tasks.push(...parseTasksMarkdown(content, f.path));
    }
    for (const f of walkFiles(vault, `${folder}/notes`)) {
      if (f.extension !== 'md') continue;
      notes.push(parseNotesMarkdown(await vault.read(f), f.path));
    }
    for (const f of walkFiles(vault, `${folder}/calendar`)) {
      const content = await vault.read(f);
      if (f.extension === 'json') events.push(...parseEventsJson(content));
      else if (f.extension === 'ics') events.push(...parseIcs(content));
      else if (f.extension === 'md') events.push(...parseEventsMarkdown(content, f.path));
    }

    const queue = mergeInbox({ tasks, notes, events });
    this.items = prioritizeQueue(queue, { contextTags: this.contextTags, weights: this.plugin.settings.weights, waitingTags: this.plugin.settings.waitingTags });
    this.render();
  }

  render() {
    const root = this.containerEl.children[1] as HTMLElement;
    root.empty();
    root.addClass('queuecraft-view');

    const add = root.createDiv({ cls: 'queuecraft-add' });
    const input = add.createEl('input', { type: 'text', placeholder: 'Quick add: call dentist @tomorrow #health +home' });
    const btn = add.createEl('button', { text: 'Add' });
    const submit = async () => {
      const text = input.value.trim();
      if (!text) return;
      const parsed = parseQuickAdd(text);
      if (!parsed.title) { new Notice('QueueCraft: empty quick-add'); return; }
      const folder = this.dataFolder;
      const path = `${folder}/todos/quickadd.md`;
      const tags = parsed.tags.map(t => `#${t}`).join(' ');
      const proj = parsed.project ? `+${parsed.project}` : '';
      const line = `- [ ] ${parsed.title}${tags ? ' ' + tags : ''}${proj ? ' ' + proj : ''}`.replace(/\s+/g, ' ').trim();
      const meta: string[] = [];
      if (parsed.due) meta.push(`  due: ${parsed.due}`);
      if (parsed.priority) meta.push(`  priority: ${parsed.priority}`);
      if (parsed.waitingOn) meta.push(`  waiting-on: ${parsed.waitingOn}`);
      const block = meta.length ? `${line}\n${meta.join('\n')}\n` : `${line}\n`;
      const file = this.app.vault.getAbstractFileByPath(path);
      if (file instanceof TFile) {
        await this.app.vault.append(file, block);
      } else {
        const folderPath = `${folder}/todos`;
        const dir = this.app.vault.getAbstractFileByPath(folderPath);
        if (!dir) await this.app.vault.createFolder(folderPath);
        await this.app.vault.create(path, block);
      }
      input.value = '';
      new Notice('QueueCraft: added');
      await this.refresh();
    };
    btn.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') submit(); });

    const ctx = root.createDiv({ cls: 'queuecraft-context' });
    ctx.createEl('span', { text: 'Context tags:' });
    const ctxInput = ctx.createEl('input', { type: 'text', placeholder: 'e.g. work, home' });
    ctxInput.value = this.contextTags.join(', ');
    const ctxBtn = ctx.createEl('button', { text: 'Set' });
    const setCtx = async () => {
      this.contextTags = ctxInput.value.split(',').map(s => s.trim()).filter(Boolean);
      await this.refresh();
    };
    ctxBtn.addEventListener('click', setCtx);
    ctxInput.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') setCtx(); });

    if (!this.items.length) {
      root.createEl('p', { text: `Queue is empty. Add a task above or create files under ${this.dataFolder}/todos, ${this.dataFolder}/notes, ${this.dataFolder}/calendar.` });
      return;
    }

    this.items.forEach(({ item, reasons }, idx) => {
      const el = root.createDiv({ cls: 'queuecraft-item' + (idx === 0 ? ' next' : '') });
      if (idx === 0) el.createEl('div', { cls: 'queuecraft-next-label', text: 'Next action' });
      el.createEl('div', { cls: 'queuecraft-title', text: item.title });
      const meta = el.createDiv();
      if (item.due) meta.createEl('span', { cls: 'queuecraft-badge', text: item.due });
      if (item.project) meta.createEl('span', { cls: 'queuecraft-badge', text: '+' + item.project });
      for (const t of item.tags) meta.createEl('span', { cls: 'queuecraft-badge', text: '#' + t });
      if (item.waitingOn) meta.createEl('span', { cls: 'queuecraft-badge', text: 'waiting: ' + item.waitingOn });
      const rdiv = el.createDiv();
      for (const r of reasons.slice(0, 4)) rdiv.createEl('span', { cls: 'queuecraft-badge', text: r.label });
      const actions = el.createDiv({ cls: 'queuecraft-actions' });
      const doneBtn = actions.createEl('button', { text: 'Done' });
      const snoozeBtn = actions.createEl('button', { text: 'Snooze' });
      const reschedBtn = actions.createEl('button', { text: 'Reschedule' });
      doneBtn.addEventListener('click', () => this.doAction(item, 'done'));
      snoozeBtn.addEventListener('click', () => this.doAction(item, 'snooze'));
      reschedBtn.addEventListener('click', () => this.doAction(item, 'reschedule'));
    });
  }

  async doAction(item: QueueItem, type: 'done' | 'snooze' | 'reschedule') {
    const patch = applyAction(item, type);
    if (!item.sourceFile || item.kind !== 'task') {
      new Notice(`QueueCraft: ${type} — ${item.title} (not a markdown task; not written)`);
      await this.refresh();
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(item.sourceFile);
    if (!(file instanceof TFile)) {
      new Notice('QueueCraft: source file not found');
      return;
    }
    const content = await this.app.vault.read(file);
    const lines = content.split('\n');
    const idx = lines.findIndex(l => l.includes(item.title));
    if (idx < 0) {
      new Notice('QueueCraft: could not find task line');
      return;
    }
    let line = lines[idx];
    if (type === 'done') {
      line = line.replace(/- \[( |x|X)\]/, '- [x]');
    } else if (patch.due) {
      // update or insert a due: meta line directly under the task line
      const next = lines[idx + 1] ?? '';
      if (/^\s*due:/i.test(next)) {
        lines[idx + 1] = `  due: ${patch.due}`;
      } else {
        // remove any inline @date token from the task line
        line = line.replace(/\s*@\S+/, '');
        lines.splice(idx + 1, 0, `  due: ${patch.due}`);
      }
    }
    lines[idx] = line;
    await this.app.vault.modify(file, lines.join('\n'));
    new Notice(`QueueCraft: ${type} — ${item.title}`);
    await this.refresh();
  }
}
