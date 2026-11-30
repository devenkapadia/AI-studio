// Browser check for: Add scene in Studio, timed reveal, voice-over timeline.   node scripts/e2e-voice.mjs
// Needs: vite dev server on :5199 (CI=true npx vite --port 5199 --strictPort) and .bob/tmp/seed.json (node scripts/run.mjs make-seed). Edge over CDP.
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://localhost:5199/';
const PORT = 9334;
const seed = JSON.parse(fs.readFileSync('.bob/tmp/seed.json', 'utf8'));
fs.mkdirSync('.bob/shots', { recursive: true });
fs.rmSync('.bob/tmp/edge-profile-voice', { recursive: true, force: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const problems = [];
const ok = (name, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};

const edge = spawn(EDGE, [`--remote-debugging-port=${PORT}`, '--headless=new', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--user-data-dir=' + process.cwd() + '\\.bob\\tmp\\edge-profile-voice', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let i = 0; i < 40; i++) {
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
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) (pending.get(d.id)(d), pending.delete(d.id));
  else if (d.method === 'Runtime.exceptionThrown') problems.push('exception: ' + (d.params.exceptionDetails.exception?.description?.split('\n')[0] ?? d.params.exceptionDetails.text));
  else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') problems.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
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
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`.bob/shots/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const go = async (hash) => {
  await ev(`location.hash = ${JSON.stringify(hash)}`);
  await sleep(600);
};
const setSelect = (sel, v) => ev(`(()=>{const el=${sel};Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(el,${JSON.stringify(v)});el.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
const clickText = (sel, re) => ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>${re}.test(x.innerText));if(!b)return false;b.click();return true})()`);
const clickTitle = (t) => ev(`(()=>{const b=document.querySelector('button[title=${JSON.stringify(t)}]');if(!b)return false;b.click();return true})()`);
const key = async (k, code, vk) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
};

// 40 s, 440 Hz WAV (louder for the first 60% of each second so the waveform is visibly non-flat)
const wavB64 = (() => {
  const sr = 8000, secs = 40, n = sr * secs;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 12000 * ((i / sr) % 1 < 0.6 ? 1 : 0.2)), 44 + i * 2);
  return b.toString('base64');
})();

try {
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1700, height: 1100, deviceScaleFactor: 1, mobile: false });

  await send('Page.navigate', { url: BASE });
  await waitFor(`document.body.innerText.includes('Local storage ready')`);
  await ev(`(async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('business-actually',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});const tx=db.transaction('projects','readwrite');for(const p of ${JSON.stringify(seed.projects)})tx.objectStore('projects').put(p);await new Promise(r=>tx.oncomplete=r);return 1})()`);
  await send('Page.reload');
  await sleep(800);

  ok('brand reads BUSINESS UNFILTERED', (await waitFor(`document.body.innerText.includes('UNFILTERED') && !document.body.innerText.includes('ACTUALLY')`)) && (await ev(`document.title`)) === 'BUSINESS UNFILTERED.');

  /* ---- Studio ---- */
  const P = '#/project/p-all/reel/p-all-r/studio';
  await go(P);
  ok('studio opens', await waitFor(`!!document.querySelector('[data-testid="studio-add-scene"]')`));
  const before = await ev(`(()=>{const m=document.body.innerText.match(/(\\d+) scenes/);return m?+m[1]:0})()`);

  /* Add scene button */
  await ev(`document.querySelector('[data-testid="studio-add-scene"]').click()`);
  ok('Add scene modal opens from Studio', await waitFor(`/any scene type/i.test(document.body.innerText)`));
  const nBtn = await ev(`document.querySelectorAll('.fixed button.btn').length`);
  ok('modal offers every layout (>=30 buttons)', nBtn >= 30, `buttons=${nBtn}`);
  await clickText('.fixed button.btn', '/^List\\b/');
  ok('scene is added', await waitFor(`new RegExp('${before + 1} scenes').test(document.body.innerText)`), `before=${before}`);
  ok('new scene is selected', await waitFor(`document.body.innerText.includes('2/${before + 1}')`));

  /* the seeded list scene is now index 27 */
  await ev(`document.querySelectorAll('[data-i]')[27].click()`);
  await sleep(500);
  ok('list scene shows reveal editor', await waitFor(`!!document.querySelector('[data-testid="reveal-editor"]')`));
  await setSelect(`document.querySelector('[data-testid="reveal-mode"]')`, 'timed');
  const nIn = await waitFor(`document.querySelectorAll('[data-testid="reveal-editor"] input[type=number]').length===3`);
  ok('timed mode shows 3 per-item time inputs', nIn);
  ok('timed badge shown in transport', await waitFor(`document.body.innerText.includes('timed reveal 0/3')`));

  /* play: items appear one by one over time (no voice) */
  await clickTitle('Replay scene (R)');
  await clickTitle('Play / pause (Space)');
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 6500) {
    const m = await ev(`(document.body.innerText.match(/timed reveal (\\d)\\/3/)||[])[1]`);
    if (m !== undefined) seen.add(+m);
    await sleep(150);
  }
  ok('items appear progressively over time (>=3 distinct counts)', seen.size >= 3, `counts seen=${[...seen].join(',')}`);
  await shot('voice-01-timed');
  await ev(`(()=>{const b=document.querySelector('button[title="Play / pause (Space)"]');if(b&&b.innerText.includes('Pause'))b.click()})()`);

  /* ---- voice-over ---- */
  await ev(`(async()=>{const b=Uint8Array.from(atob(${JSON.stringify(wavB64)}),c=>c.charCodeAt(0));const f=new File([b],'test-voice.wav',{type:'audio/wav'});const inp=document.querySelector('[data-testid="voice-timeline"] input[type=file]');const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`);
  ok('voice uploads and the timeline shows it', await waitFor(`document.querySelector('[data-testid="voice-timeline"]')?.innerText.includes('test-voice.wav')`, 10000));
  ok('voice length read (40s)', await ev(`document.querySelector('[data-testid="voice-timeline"]').innerText.includes('(40s)')`));
  await sleep(700);
  ok('waveform canvas is drawn', await ev(`(()=>{const c=document.querySelector('[data-testid="voice-timeline"] canvas');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n>200})()`));
  const handles = await ev(`document.querySelectorAll('[data-testid="voice-timeline"] [title^="Drag to retime"]').length`);
  ok('drag handles exist between scenes', handles >= 5, `handles=${handles}`);

  await clickText('[data-testid="voice-timeline"] button', '/Fit to voice/');
  await sleep(400);
  const tot = await ev(`(()=>{const m=document.querySelector('[data-testid="voice-timeline"]').innerText.match(/scenes [\\d:]+ \\(([\\d.]+)s\\)/);return m?+m[1]:-1})()`);
  ok('Fit to voice makes scenes sum to the voice length', Math.abs(tot - 40) < 0.1, `total=${tot}`);

  const durOf = (i) => ev(`(()=>{const t=document.querySelectorAll('[data-testid="voice-timeline"] .flex.h-9 > div')[${i}].getAttribute('title');return +t.match(/· ([\\d.]+)s/)[1]})()`);
  const d0 = await durOf(0), d1 = await durOf(1);
  const rect = await ev(`(()=>{const h=document.querySelector('[data-testid="voice-timeline"] [title^="Drag to retime"]').getBoundingClientRect();return {x:h.x+h.width/2,y:h.y+h.height/2}})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x + 25, y: rect.y, button: 'left' });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x + 25, y: rect.y, button: 'left', clickCount: 1 });
  await sleep(300);
  const e0 = await durOf(0), e1 = await durOf(1);
  ok('dragging a boundary lengthens scene 1', e0 > d0, `${d0} -> ${e0}`);
  ok('...and shortens the next by the same amount (pair total kept)', Math.abs(e0 + e1 - (d0 + d1)) < 0.11, `${d0}+${d1} vs ${e0}+${e1}`);
  await ev(`document.querySelector('[data-testid="voice-timeline"]').scrollIntoView()`);
  await shot('voice-02-timeline');

  /* the voice is the clock */
  await clickTitle('Restart & play');
  await sleep(2600);
  const idx = await ev(`(document.body.innerText.match(/(\\d+)\\/\\d+ · [\\d.]+s \\/ /)||[])[1]`);
  ok('with a voice, playback advances scenes from the audio clock', +idx >= 2, `scene=${idx}`);
  await ev(`(()=>{const b=document.querySelector('button[title="Play / pause (Space)"]');if(b&&b.innerText.includes('Pause'))b.click()})()`);

  /* Mark end (T) */
  await clickTitle('Restart & play');
  await sleep(700);
  const m0 = await durOf(0);
  await key('t', 'KeyT', 84);
  await sleep(300);
  const m1 = await durOf(0);
  ok('pressing T while playing sets the scene end to the playhead', m1 !== m0 && m1 < 2 && m1 > 0.3, `${m0} -> ${m1}`);
  await ev(`(()=>{const b=document.querySelector('button[title="Play / pause (Space)"]');if(b&&b.innerText.includes('Pause'))b.click()})()`);

  await clickText('[data-testid="voice-timeline"] button', '/Undo/');
  await sleep(300);
  ok('Undo restores the previous duration', (await durOf(0)) === m0, `${await durOf(0)} vs ${m0}`);

  /* persistence */
  await send('Page.reload');
  await sleep(1200);
  await go(P);
  ok('voice persists after reload', await waitFor(`document.querySelector('[data-testid="voice-timeline"]')?.innerText.includes('test-voice.wav')`, 10000));

  /* Recording Mode with voice */
  await go('#/project/p-all/reel/p-all-r/record');
  ok('recording mode loads with voice', await waitFor(`document.body.innerText.includes('voice-over on')`, 8000));
  await key(' ', 'Space', 32);
  await sleep(1500);
  await shot('voice-03-record');

  /* Asset library hides voice files */
  await go('#/assets');
  await sleep(800);
  ok('voice file is not listed in the Asset Library', !(await ev(`document.body.innerText.includes('test-voice.wav')`)));
} catch (e) {
  console.log('ERROR', e.message);
  results.push(false);
}

ok('no console errors or exceptions', problems.length === 0, problems.slice(0, 3).join(' | '));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
try { ws.close(); } catch {}
edge.kill();
process.exit(failed ? 1 : 0);
