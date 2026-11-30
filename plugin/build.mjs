import { build } from 'esbuild';
import { copyFileSync } from 'node:fs';

await build({
  entryPoints: ['plugin/main.ts'],
  bundle: true,
  external: ['obsidian', 'electron', '@codemirror/*'],
  format: 'cjs',
  target: 'es2020',
  outfile: 'plugin/main.js',
  sourcemap: true,
});
copyFileSync('plugin/manifest.json', 'plugin/manifest.json');
console.log('plugin built');
