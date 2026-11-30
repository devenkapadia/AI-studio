// Real-time browser end-to-end check (Edge over CDP).   node scripts/e2e.mjs
// Needs: vite dev server on :5199 and .bob/tmp/seed.json (node scripts/run.mjs make-seed).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import crypto from 'node:crypto';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://localhost:5199/';
const PORT = 9333;
const seed = JSON.parse(fs.readFileSync('.bob/tmp/seed.json', 'utf8'));
fs.mkdirSync('.bob/shots', { recursive: true });
fs.rmSync('.bob/tmp/edge-profile', { recursive: true, force: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const problems = [];
const ok = (name, cond, extra = '') => {
  results.push([cond, name, extra]);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};

const edge = spawn(EDGE, [`--remote-debugging-port=${PORT}`, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--user-data-dir=' + process.cwd() + '\\.bob\\tmp\\edge-profile', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let tries = 0;
let targets;
while (tries++ < 40) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    if (targets.some((t) => t.type === 'page')) break;
  } catch {}
  await sleep(250);
}
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
let phase = 'boot';
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  } else if (d.method === 'Runtime.exceptionThrown') problems.push(`[${phase}] exception: ${d.params.exceptionDetails.exception?.description?.split('\n')[0] ?? d.params.exceptionDetails.text}`);
  else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') problems.push(`[${phase}] console.error: ${d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300)}`);
};
const send = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error('eval: ' + (r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text));
  return r.result?.result?.value;
};
const waitFor = async (expr, ms = 8000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    try {
      if (await ev(expr)) return true;
    } catch {}
    await sleep(150);
  }
  return false;
};
const shot = async (name, save = false) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  const buf = Buffer.from(r.result.data, 'base64');
  if (save) fs.writeFileSync(`.bob/shots/${name}.png`, buf);
  return crypto.createHash('md5').update(buf).digest('hex');
};
const key = async (k, code, vk, text) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
};
const go = async (hash) => {
  await ev(`location.hash = ${JSON.stringify(hash)}`);
  await sleep(500);
};
// React-aware value setter for controlled inputs
const setVal = (sel, v) =>
  ev(`(()=>{const el=${sel};const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLTextAreaElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(v)});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));return true})()`);

try {
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });

  /* ---- boot app, seed IndexedDB, reload ---- */
  await send('Page.navigate', { url: BASE });
  await waitFor(`document.body.innerText.includes('Local storage ready')`);
  await ev(`(async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('business-actually',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});const tx=db.transaction('projects','readwrite');for(const p of ${JSON.stringify(seed.projects)})tx.objectStore('projects').put(p);await new Promise(r=>tx.oncomplete=r);return 1})()`);
  await send('Page.reload');
  await sleep(800);
  await go('#/projects');
  ok('app boots and seeded projects load', await waitFor(`document.body.innerText.includes('All 30 layouts')`));

  /* ---- gallery ---- */
  phase = 'gallery';
  await go('#/layouts');
  ok('gallery route renders 30 layout cards', await waitFor(`document.querySelectorAll('button.group').length===30`), `cards=${await ev(`document.querySelectorAll('button.group').length`)}`);
  const headings = [];
  const notValid = [];
  for (let i = 0; i < 30; i++) {
    await ev(`document.querySelectorAll('button.group')[${i}].click()`);
    await sleep(120);
    headings.push(await ev(`document.querySelector('h2')?.innerText`));
    const v = await ev(`document.body.innerText.includes('Valid: imports with no warnings')`);
    if (!v) notValid.push(headings[i]);
  }
  ok('every one of the 30 cards opens its own detail pane', new Set(headings).size === 30, `unique=${new Set(headings).size}`);
  ok('every example shows "Valid: imports with no warnings" in the gallery', notValid.length === 0, notValid.join(', '));
  await ev(`[...document.querySelectorAll('button.group')].find(b=>b.querySelector('span.truncate')?.innerText==='Funnel').click()`);
  await sleep(300);
  await setVal(`document.querySelector('textarea')`, '{ not json');
  ok('gallery reports invalid JSON instead of crashing', await waitFor(`document.body.innerText.includes('Invalid JSON')`));
  await setVal(`document.querySelector('textarea')`, '{"funnel":{"stages":[{"label":"A","value":"₹199"},{"label":"B","value":5}]}}');
  ok('gallery flags a non-numeric value', await waitFor(`/must be a number/.test(document.body.innerText)`));
  ok('gallery has All / New / Existing filter', (await ev(`[...document.querySelectorAll('button')].filter(b=>/^New\\b/.test(b.innerText)).length`)) >= 1);

  /* ---- real-time counters (the headless virtual clock could not run these) ---- */
  phase = 'counters';
  for (const [layout, needle] of [['cost_stack', '₹199'], ['funnel', 'Views'], ['rating', '/10']]) {
    await go(`#/layouts/frame/${layout}`);
    await sleep(7500);
    await shot(`rt-${layout}`, true);
    const txt = (await ev(`document.body.innerText`)).replace(/\s+/g, ' ');
    const zero = /₹0(?![\d.,])/.test(txt) || /(^|\s)0 ?\/ ?10/.test(txt);
    ok(`counters settle in real time (${layout})`, txt.includes(needle) && !zero, JSON.stringify(txt.slice(0, 160)));
  }

  /* ---- inspector / editor ---- */
  phase = 'editor';
  await send('Emulation.setDeviceMetricsOverride', { width: 1700, height: 1100, deviceScaleFactor: 1, mobile: false });
  await go('#/project/p-all/reel/p-all-r/studio');
  ok('studio opens the 30-scene reel', await waitFor(`!!document.querySelector('select optgroup')`));
  const sel = `[...document.querySelectorAll('select')].find(s=>s.querySelector('optgroup'))`;
  const opts = await ev(`(()=>{const s=${sel};return {groups:s.querySelectorAll('optgroup').length,options:s.querySelectorAll('option').length,newTags:[...s.options].filter(o=>/\\(new\\)/.test(o.text)).length}})()`);
  ok('visual selector lists all 30 layouts in 6 groups, 14 flagged new', opts.options === 30 && opts.groups === 6 && opts.newTags === 14, JSON.stringify(opts));
  await setVal(sel, 'funnel');
  ok('switching a scene to a new layout shows its schema form', await waitFor(`document.body.innerText.includes('Load example data') && document.body.innerText.includes('Add stage')`));
  await ev(`[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Load example data')).click()`);
  ok('"Load example data" fills the funnel form', await waitFor(`[...document.querySelectorAll('input')].some(i=>i.value==='Views')`));
  const trans = await ev(`(()=>{const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>/\\(default\\)/.test(o.text)));return s?[...s.options].map(o=>o.text.replace(/\\s+/g,' ')).join('|'):null})()`);
  ok('transition select marks default and suited transitions', !!trans && /\(default\)/.test(trans) && /\(suits\)/.test(trans), trans);
  await setVal(sel, 'rating');
  ok('switching again to rating shows its form', await waitFor(`document.body.innerText.includes('Load example data')`));
  await setVal(sel, 'claim');
  ok('switching back to an existing layout (claim) shows the legacy form', await waitFor(`!document.body.innerText.includes('Load example data') && /handle/i.test(document.body.innerText)`));
  await shot('rt-studio', true);

  /* ---- recording mode: all 30 layouts, real key presses ---- */
  phase = 'record-all';
  await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 1, mobile: false });
  await go('#/project/p-all/reel/p-all-r/record');
  await waitFor(`document.body.classList.contains('recording')`);
  await sleep(5600); // hint card auto-hides after 5s
  const info = () => ev(`(()=>{const t=document.body.innerText;const s=t.match(/Scene (\\d+)\\/(\\d+)/);const r=t.match(/revealed (\\d+)\\/(\\d+)/);return {i:s?+s[1]:0,n:s?+s[2]:0,rev:r?+r[1]:null,tot:r?+r[2]:null}})()`);
  // the hint card is also the only place the scene/step counters are shown, so show it for reads, hide it for shots
  const readInfo = async () => {
    await key('h', 'KeyH', 72, 'h');
    await sleep(120);
    const r = await info();
    await key('h', 'KeyH', 72, 'h');
    await sleep(120);
    return r;
  };
  let i0 = await readInfo();
  ok('recording mode opens at scene 1/30', i0.i === 1 && i0.n === 30, JSON.stringify(i0));
  let visited = 0,
    manualScenes = 0,
    manualOk = 0;
  const badManual = [];
  for (let s = 1; s <= 30; s++) {
    const inf = await readInfo();
    if (inf.i !== s) {
      problems.push(`record: expected scene ${s}, got ${inf.i}`);
      break;
    }
    visited++;
    await sleep(1700);
    const h0 = await shot(`rec-${s}-0`, false);
    if (inf.tot) {
      manualScenes++;
      const total = inf.tot;
      for (let k = 0; k < total; k++) {
        await key('Enter', 'Enter', 13);
        await sleep(250);
      }
      await sleep(1100);
      const full = await readInfo();
      const hFull = await shot(`rec-${s}-full`, true);
      await key('ArrowUp', 'ArrowUp', 38);
      await sleep(900);
      const back = await readInfo();
      const hBack = await shot(`rec-${s}-back`, false);
      const good = full.rev === total && h0 !== hFull && back.rev === total - 1 && hBack !== hFull;
      if (good) manualOk++;
      else badManual.push(`scene ${s}: step ${full.rev}/${total}, changedOnReveal=${h0 !== hFull}, back=${back.rev}, changedOnHide=${hBack !== hFull}`);
    }
    if (s < 30) {
      await key('ArrowRight', 'ArrowRight', 39);
      await sleep(450);
    }
  }
  ok('recording mode visits all 30 scenes with ArrowRight', visited === 30, `visited=${visited}`);
  ok(`manual reveal works in recording mode (${manualScenes} manual scenes): step counter, picture changes on reveal and on hide`, manualScenes > 0 && manualOk === manualScenes, badManual.join(' ; '));
  await key('r', 'KeyR', 82, 'r');
  await sleep(600);
  ok('R replay keeps the same scene', (await readInfo()).i === 30);
  await key('Escape', 'Escape', 27);
  ok('Escape leaves recording mode back to the studio', await waitFor(`location.hash.endsWith('/studio')`));

  /* ---- legacy content through recording mode ---- */
  phase = 'record-legacy';
  await go('#/project/p-real/reel/p-real-r/record');
  await waitFor(`document.body.classList.contains('recording')`);
  await sleep(5600);
  const l0 = await readInfo();
  let lv = 0;
  for (let s = 1; s <= l0.n; s++) {
    const inf = await readInfo();
    if (inf.i !== s) break;
    lv++;
    await sleep(800);
    if (inf.tot) for (let k = 0; k < inf.tot; k++) {
      await key('Enter', 'Enter', 13);
      await sleep(150);
    }
    if (s % 6 === 1) await shot(`rec-legacy-${s}`, true);
    if (s < l0.n) {
      await key('ArrowRight', 'ArrowRight', 39);
      await sleep(300);
    }
  }
  ok(`legacy frozen-fruit-bars scripts play through recording mode (${l0.n} scenes)`, lv === l0.n && l0.n === seed.counts.real, `visited=${lv}/${l0.n}`);
} catch (e) {
  problems.push(`runner: ${e.stack || e}`);
}

const pass = results.filter((r) => r[0]).length;
console.log(`\n${pass}/${results.length} checks passed; ${problems.length} runtime problem(s)`);
for (const p of [...new Set(problems)]) console.log('  PROBLEM ' + p);
try {
  ws.close();
} catch {}
edge.kill();
process.exit(pass === results.length && problems.length === 0 ? 0 : 1);
