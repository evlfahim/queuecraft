import { ItemView, Plugin, Notice, TFile, TFolder } from 'obsidian';
import { mergeInbox } from '../src/core/merge.js';
import { prioritizeQueue } from '../src/core/score.js';
import { parseTasksMarkdown, parseNotesMarkdown, parseEventsMarkdown, parseEventsJson, parseTasksJson } from '../src/core/loaders.js';
import { parseIcs } from '../src/core/calendar.js';
import { parseQuickAdd } from '../src/core/quickadd.js';
import { applyAction } from '../src/core/actions.js';
import type { QueueItem, Task, Note, CalendarEvent } from '../src/core/types.js';

const VIEW_TYPE = 'queuecraft-view';

export default class QueueCraftPlugin extends Plugin {
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new QueueCraftView(leaf, this));
    this.addRibbonIcon('list-checks', 'QueueCraft', () => {
      this.activateView();
    });
    this.addCommand({
      id: 'open-queuecraft',
      name: 'Open QueueCraft',
      callback: () => this.activateView(),
    });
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

class QueueCraftView extends ItemView {
  plugin: QueueCraftPlugin;
  items: Array<{ item: QueueItem; score: number; reasons: any[] }> = [];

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

  async refresh() {
    const folder = (this.plugin as any).settings?.dataFolder ?? 'QueueCraft';
    const tasks: Task[] = [];
    const notes: Note[] = [];
    const events: CalendarEvent[] = [];

    const vault = this.app.vault;
    const walk = async (folder: string): Promise<TFile[]> => {
      const out: TFile[] = [];
      const dir = vault.getAbstractFileByPath(folder);
      if (dir instanceof TFolder) {
        for (const child of dir.children) {
          if (child instanceof TFile) out.push(child);
        }
      }
      return out;
    };

    for (const f of await walk(`${folder}/todos`)) {
      const content = await vault.read(f);
      if (f.extension === 'json') tasks.push(...parseTasksJson(content).map(t => ({ ...t, sourceFile: f.path })));
      else tasks.push(...parseTasksMarkdown(content, f.path));
    }
    for (const f of await walk(`${folder}/notes`)) {
      if (f.extension !== 'md') continue;
      notes.push(parseNotesMarkdown(await vault.read(f), f.path));
    }
    for (const f of await walk(`${folder}/calendar`)) {
      const content = await vault.read(f);
      if (f.extension === 'json') events.push(...parseEventsJson(content));
      else if (f.extension === 'ics') events.push(...parseIcs(content));
      else if (f.extension === 'md') events.push(...parseEventsMarkdown(content, f.path));
    }

    const queue = mergeInbox({ tasks, notes, events });
    this.items = prioritizeQueue(queue, { contextTags: [] });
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
      const folder = (this.plugin as any).settings?.dataFolder ?? 'QueueCraft';
      const path = `${folder}/todos/quickadd.md`;
      const line = `- [ ] ${parsed.title}${parsed.due ? ` @${parsed.due}` : ''}${parsed.tags.length ? ' ' + parsed.tags.map(t => '#' + t).join(' ') : ''}${parsed.project ? ' +' + parsed.project : ''}\n`;
      const file = this.app.vault.getAbstractFileByPath(path);
      if (file) await this.app.vault.append(file as TFile, line);
      else {
        const folderPath = `${folder}/todos`;
        const dir = this.app.vault.getAbstractFileByPath(folderPath);
        if (!dir) await this.app.vault.createFolder(folderPath);
        await this.app.vault.create(path, line);
      }
      input.value = '';
      new Notice('QueueCraft: added');
      await this.refresh();
    };
    btn.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') submit(); });

    if (!this.items.length) {
      root.createEl('p', { text: 'Queue is empty. Add a task above or create files under QueueCraft/todos, QueueCraft/notes, QueueCraft/calendar.' });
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
    new Notice(`QueueCraft: ${type} — ${item.title}`);
    // Persist by editing the source markdown file line if possible
    if (item.sourceFile) {
      const file = this.app.vault.getAbstractFileByPath(item.sourceFile);
      if (file instanceof TFile) {
        const content = await this.app.vault.read(file);
        const lines = content.split('\n');
        const idx = lines.findIndex(l => l.includes(item.title));
        if (idx >= 0) {
          let line = lines[idx];
          if (type === 'done') line = line.replace(/- \[ \]/, '- [x]');
          else if (patch.due) line = line.replace(/@\S+/, `@${patch.due}`);
          lines[idx] = line;
          await this.app.vault.modify(file, lines.join('\n'));
        }
      }
    }
    await this.refresh();
  }
}
