// Tiny runner: bundles scripts/<name>.ts with esbuild (aliasing "@" to ./src) and runs it in node.
//   node scripts/run.mjs <name> [args...]
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const [name, ...args] = process.argv.slice(2);
if (!name) {
  console.error('usage: node scripts/run.mjs <script-name> [args]');
  process.exit(2);
}
const outfile = path.join('.bob', 'tmp', `${name}.mjs`);
await build({
  entryPoints: [path.join('scripts', `${name}.ts`)],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile,
  alias: { '@': path.resolve('src') },
  logLevel: 'error',
  jsx: 'automatic',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
const r = spawnSync(process.execPath, [outfile, ...args], { stdio: 'inherit' });
process.exit(r.status ?? 1);
