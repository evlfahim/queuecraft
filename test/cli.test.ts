import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let dir: string;
const CLI = join(process.cwd(), 'dist', 'cli.js');

function run(args: string[]): string {
  return execFileSync('node', [CLI, ...args], {
    env: { ...process.env, QUEUECRAFT_DATA: dir },
    encoding: 'utf8',
  });
}

describe('CLI', () => {
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'queuecraft-cli-'));
    mkdirSync(join(dir, 'todos'), { recursive: true });
    writeFileSync(join(dir, 'todos', 'a.md'), '- [ ] Buy milk @today #home\n');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('list prints ranked items', () => {
    const out = run(['list']);
    expect(out).toContain('Buy milk');
  });

  it('next prints the top item', () => {
    const out = run(['next']);
    expect(out).toContain('Buy milk');
  });

  it('add appends a quick-add line', () => {
    const out = run(['add', 'Call mom', '@tomorrow', '#family']);
    expect(out).toContain('Added: Call mom');
    const md = readFileSync(join(dir, 'todos', 'quickadd.md'), 'utf8');
    expect(md).toContain('Call mom');
    expect(md).toContain('#family');
  });

  it('next on empty queue reports empty', () => {
    rmSync(join(dir, 'todos'), { recursive: true, force: true });
    const out = run(['next']);
    expect(out).toContain('empty');
  });
});
