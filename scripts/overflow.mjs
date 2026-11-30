// Measures real rendered boxes of each new layout (worst-case data) against the 9:16 safe area. Edge over CDP, real time.
//   node scripts/overflow.mjs [stress|example]      needs vite on :5199
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const MODE = process.argv[2] ?? 'stress';
const ONLY = process.argv[3];
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9444;
const SAFE = { top: 210, bottom: 400, side: 84 };
const data = JSON.parse(fs.readFileSync('.bob/tmp/stress.json', 'utf8'));
fs.rmSync('.bob/tmp/edge-profile2', { recursive: true, force: true });
fs.mkdirSync('.bob/shots', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const edge = spawn(EDGE, [`--remote-debugging-port=${PORT}`, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--user-data-dir=' + process.cwd() + '\\.bob\\tmp\\edge-profile2', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let i = 0; i < 40; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    if (targets.some((t) => t.type === 'page')) break;
  } catch {}
  await sleep(250);
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) (pending.get(d.id)(d), pending.delete(d.id));
  else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description?.split('\n')[0] ?? d.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; const to = setTimeout(() => { pending.delete(i); res({ error: 'timeout ' + method }); }, 15000); pending.set(i, (d) => { clearTimeout(to); res(d); }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });

// runs inside the page: logical-pixel boxes (canvas is 1080x1920 at scale 1) of every visible leaf element
const MEASURE = `(() => {
  const root = document.querySelector('[data-layout-frame]');
  if (!root) return { err: 'no frame' };
  const out = [];
  const all = root.querySelectorAll('*');
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const isSvg = el instanceof SVGElement;
    const painted = hasText || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundImage === 'none') || +cs.borderTopWidth > 0;
    if (!hasText && !painted && !isSvg) continue;
    // clamped / scrolled text: content taller than its box
    const clipped = hasText && el.scrollHeight > el.clientHeight + 3 && /(hidden|clip)/.test(cs.overflowY);
    out.push({ tag: el.tagName.toLowerCase(), t: (el.innerText || '').trim().slice(0, 28), l: Math.round(r.left), r: Math.round(r.right), tp: Math.round(r.top), b: Math.round(r.bottom), clipped, text: hasText });
  }
  return { n: out.length, boxes: out };
})()`;

let bad = 0;
const report = [];
for (const lid of Object.keys(data).filter((k) => !ONLY || k === ONLY)) {
  const sceneJson = MODE === 'stress' ? JSON.stringify(data[lid]) : '';
  const url = `http://localhost:5199/#/layouts/frame/${lid}${sceneJson ? '?json=' + encodeURIComponent(encodeURIComponent(sceneJson)) : ''}`;
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url });
  for (let k = 0; k < 40 && !(await ev(`!!document.querySelector('[data-layout-frame]')`)); k++) await sleep(250);
  await sleep(7500); // let every entrance animation and counter finish
  const m = await ev(MEASURE);
  if (!m || m.err) { report.push(`${lid}: ${m?.err ?? 'measure failed'}`); bad++; continue; }
  const issues = [];
  for (const b of m.boxes) {
    // frame chrome (series bar + part label) lives above the safe area by design; ignore items entirely above it
    if (b.b <= SAFE.top) continue;
    if (b.r - b.l >= 1000 && b.b - b.tp >= 1700) continue; // full-canvas wrapper, not content
    const over = [];
    if (b.l < SAFE.side - 4) over.push(`left ${SAFE.side - b.l}`);
    if (b.r > 1080 - SAFE.side + 4) over.push(`right ${b.r - (1080 - SAFE.side)}`);
    if (b.b > 1920 - SAFE.bottom + 4) over.push(`bottom ${b.b - (1920 - SAFE.bottom)}`);
    if (b.tp < SAFE.top - 4) over.push(`top ${SAFE.top - b.tp}`);
    if (over.length || b.clipped) issues.push(`${b.tag} "${b.t}" ${over.join(', ')}${b.clipped ? ' CLIPPED-TEXT' : ''}`);
  }
  if (issues.length) bad++;
  console.log(`${issues.length ? 'FAIL' : 'ok  '} ${lid.padEnd(18)} ${m.n} boxes${issues.length ? '\n        ' + [...new Set(issues)].slice(0, 8).join('\n        ') : ''}`);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  if (shot.result) fs.writeFileSync(`.bob/shots/${MODE}-${lid}.png`, Buffer.from(shot.result.data, 'base64'));
}
const total = Object.keys(data).filter((k) => !ONLY || k === ONLY).length;
console.log(`\n${total - bad}/${total} layouts clean (${MODE}); ${errors.length} page error(s)`);
for (const e of [...new Set(errors)]) console.log('  ERROR ' + e);
try { ws.close(); } catch {}
edge.kill();
process.exit(bad || errors.length ? 1 : 0);
