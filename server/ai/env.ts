/**
 * Server-side secret lookup. Order: process environment, then .env.local, then .env in the project root.
 * Secrets are returned to provider code only; no function here logs or returns them to the browser.
 */
import fs from 'node:fs';
import path from 'node:path';

let cache: { at: number; vars: Record<string, string> } | null = null;

function parseEnvFile(file: string): Record<string, string> {
  const out: Record<string, string> = {};
  let text = '';
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return out;
  }
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || m[1].startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, '');
    out[m[1]] = v;
  }
  return out;
}

function fileVars(): Record<string, string> {
  // re-read at most every 2s so editing .env works without restarting the server
  if (cache && Date.now() - cache.at < 2000) return cache.vars;
  const root = process.cwd();
  const vars = { ...parseEnvFile(path.join(root, '.env')), ...parseEnvFile(path.join(root, '.env.local')) };
  cache = { at: Date.now(), vars };
  return vars;
}

/** First non-empty value among the given variable names. */
export function secret(...names: string[]): string | undefined {
  const f = fileVars();
  for (const n of names) {
    const v = process.env[n] || f[n];
    if (v && v.trim()) return v.trim();
  }
  return undefined;
}
