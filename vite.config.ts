import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

export const ASSET_FOLDERS = [
  'products',
  'manufacturing',
  'packaging',
  'logistics',
  'marketing',
  'businesses',
  'countries',
  'bengaluru',
  'graphs',
  'backgrounds',
  'miscellaneous',
];

const IMG = /\.(png|jpe?g|webp|gif|svg|avif)$/i;
const VID = /\.(mp4|webm|mov|m4v)$/i;
const PDF = /\.pdf$/i;

function scan(root: string) {
  const out: Record<string, { name: string; url: string; kind: string }[]> = {};
  for (const folder of ASSET_FOLDERS) {
    const dir = path.join(root, folder);
    out[folder] = [];
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      if (!fs.statSync(full).isFile()) continue;
      const kind = IMG.test(f) ? 'image' : VID.test(f) ? 'video' : PDF.test(f) ? 'pdf' : null;
      if (!kind) continue;
      out[folder].push({ name: f, url: `/assets/${folder}/${encodeURIComponent(f)}`, kind });
    }
  }
  return out;
}

/**
 * Exposes everything under public/assets/<folder>/ as /assets-manifest.json so the
 * Asset Library can list files dropped into those folders. In dev, it also accepts
 * POST /__upload?folder=x&name=y to save a file straight into the project folder.
 */
function assetLibrary(): Plugin {
  const root = path.resolve(process.cwd(), 'public/assets');
  return {
    name: 'business-actually-assets',
    configureServer(server) {
      server.middlewares.use('/assets-manifest.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify({ folders: scan(root) }));
      });
      server.middlewares.use('/__upload', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end();
        }
        const url = new URL(req.url ?? '', 'http://x');
        const folder = url.searchParams.get('folder') ?? '';
        const name = path.basename(url.searchParams.get('name') ?? '').replace(/[^\w.\- ()]/g, '_');
        if (!ASSET_FOLDERS.includes(folder) || !name) {
          res.statusCode = 400;
          return res.end('bad request');
        }
        const chunks: Buffer[] = [];
        req.on('data', (c) => chunks.push(c as Buffer));
        req.on('end', () => {
          const dir = path.join(root, folder);
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(path.join(dir, name), Buffer.concat(chunks));
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, url: `/assets/${folder}/${encodeURIComponent(name)}` }));
        });
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'assets-manifest.json',
        source: JSON.stringify({ folders: scan(root) }),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), assetLibrary()],
  resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
  server: { port: 5173, open: false },
});
