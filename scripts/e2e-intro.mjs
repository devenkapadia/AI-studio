// Intro Studio browser check (Edge over CDP).   node scripts/e2e-intro.mjs [sheets|ui|export]
// Needs: vite dev server on :5199. Screenshots / sheets go to .bob/shots/intro-*.png, exports to .bob/tmp/intro-out/.
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://localhost:5199/';
const PORT = 9341;
const what = process.argv[2] ?? 'all';
fs.mkdirSync('.bob/shots', { recursive: true });
fs.mkdirSync('.bob/tmp/intro-out', { recursive: true });
fs.rmSync('.bob/tmp/edge-profile-intro', { recursive: true, force: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
let failed = 0;
const ok = (name, cond, extra = '') => {
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};

const edge = spawn(EDGE, [`--remote-debugging-port=${PORT}`, '--headless=new', '--hide-scrollbars', '--window-size=1500,1000', '--user-data-dir=' + process.cwd() + '\\.bob\\tmp\\edge-profile-intro', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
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
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  } else if (d.method === 'Runtime.exceptionThrown') problems.push(`exception: ${d.params.exceptionDetails.exception?.description?.split('\n')[0] ?? d.params.exceptionDetails.text}`);
  else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') problems.push(`console.error: ${d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300)}`);
};
const send = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.error) throw new Error('cdp: ' + JSON.stringify(r.error));
  if (r.result?.exceptionDetails) throw new Error('eval: ' + (r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text));
  return r.result?.result?.value;
};
const waitFor = async (expr, ms = 10000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    try {
      if (await ev(expr)) return true;
    } catch {}
    await sleep(150);
  }
  return false;
};
const saveDataUrl = (url, file) => fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
const shot = async (file) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
};

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: BASE + '#/intro' });
await sleep(1500);
const loaded = await waitFor(`document.querySelectorAll('[data-concept]').length === 5`, 15000);
ok('intro page renders 5 concept cards', loaded);

/* ---- contact sheets: every concept, 8 frames, both formats, with and without image ---- */
async function sheets() {
  const out = await ev(`(async () => {
    const R = await import('/src/lib/intro/render.ts');
    const C = await import('/src/lib/intro/concepts/index.ts');
    const K = await import('/src/lib/intro/config.ts');
    const D = await import('/src/lib/intro/draw.ts');
    await D.ensureFonts();
    // the real bundled photo, framed with the default crop the app uses
    const S = await import('/src/lib/intro/store.ts');
    const bmp = await createImageBitmap(await (await fetch('/intro/dp.jpeg')).blob());
    const dp = R.softCopy(R.cropToSquare(bmp, S.DEFAULT_DP_CROP));
    const frames = [0, 12, 24, 36, 48, 60, 84, 119];
    const res = {};
    for (const fmt of ['vertical','square']) {
      for (const withDp of [false, true]) {
        const f = K.FORMATS[fmt];
        const sc = fmt === 'vertical' ? 0.22 : 0.3;
        const cw = Math.round(f.w*sc), ch = Math.round(f.h*sc), gap = 6;
        const sheet = document.createElement('canvas');
        sheet.width = frames.length*(cw+gap)+gap; sheet.height = C.CONCEPTS.length*(ch+gap)+gap;
        const sg = sheet.getContext('2d'); sg.fillStyle = '#444'; sg.fillRect(0,0,sheet.width,sheet.height);
        const tmp = document.createElement('canvas');
        C.CONCEPTS.forEach((c, r) => frames.forEach((fr, col) => {
          R.paint(tmp, { concept: c, fmt, cfg: K.DEFAULT_CONFIG, dp: withDp ? dp : null, t: fr/30, scale: sc });
          sg.drawImage(tmp, gap + col*(cw+gap), gap + r*(ch+gap));
          if (fmt === 'vertical') {
            // safe-area outline so overflow is visible
            sg.strokeStyle = 'rgba(80,170,255,.7)'; sg.lineWidth = 1;
            sg.strokeRect(gap + col*(cw+gap) + f.safe.l*sc, gap + r*(ch+gap) + f.safe.t*sc, (f.w-f.safe.l-f.safe.r)*sc, (f.h-f.safe.t-f.safe.b)*sc);
          }
        }));
        res[fmt + (withDp ? '-dp' : '-text')] = sheet.toDataURL('image/png');
      }
    }
    return res;
  })()`);
  for (const [k, v] of Object.entries(out)) saveDataUrl(v, `.bob/shots/intro-sheet-${k}.png`);
  ok('contact sheets rendered', Object.keys(out).length === 4, Object.keys(out).join(','));
}

if (what === 'all' || what === 'sheets') await sheets();

/* ---- UI: upload, crop, variants, replay determinism, fullscreen, favourite, persistence ---- */
const clickSel = (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
const hash = (sel) => ev(`(() => { const c = document.querySelector(${JSON.stringify(sel)}); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i += 7) h = Math.imul(h ^ d[i], 16777619); return h >>> 0; })()`);

async function makeTestImages() {
  const imgs = await ev(`(async () => {
    const mk = (w, h, type) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0,0,w,h); gr.addColorStop(0,'#2a9d8f'); gr.addColorStop(1,'#e76f51'); g.fillStyle = gr; g.fillRect(0,0,w,h);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(w/2, h*0.4, Math.min(w,h)*0.18, 0, 7); g.fill();
      g.fillStyle = '#111'; g.fillRect(0, 0, 40, h); // dark bar on the far left: proves cropping/positioning, not distortion
      return c.toDataURL(type, 0.95); };
    return { png: mk(800, 600, 'image/png'), jpg: mk(600, 600, 'image/jpeg'), webp: mk(500, 700, 'image/webp'), bad: 'data:text/plain;base64,aGVsbG8=' };
  })()`);
  const files = { png: '.bob/tmp/dp-test.png', jpg: '.bob/tmp/dp-test.jpg', webp: '.bob/tmp/dp-test.webp', bad: '.bob/tmp/dp-test.gif' };
  for (const k of Object.keys(files)) fs.writeFileSync(files[k], Buffer.from(imgs[k].split(',')[1], 'base64'));
  return Object.fromEntries(Object.entries(files).map(([k, v]) => [k, process.cwd() + '\\' + v.replace(/\//g, '\\')]));
}
const setFile = async (path) => {
  const doc = await send('DOM.getDocument', { depth: 1 });
  const q = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '[data-testid="dp-input"]' });
  await send('DOM.setFileInputFiles', { nodeId: q.result.nodeId, files: [path] });
};

async function ui() {
  await send('DOM.enable');
  const paths = await makeTestImages();

  // The preview canvas is GPU-backed; reading it back repeatedly makes Chromium switch it to software rasterisation,
  // which shifts anti-aliased text by one shade. So: one warm-up replay, then every further replay must match exactly.
  const sel = '[data-concept="lens-reveal"] canvas';
  const hs = [];
  for (let i = 0; i < 4; i++) {
    await clickSel('[data-concept="lens-reveal"] [data-action="play"]');
    await sleep(4600);
    hs.push(await hash(sel));
  }
  ok('replays end on the identical final frame', hs[1] === hs[2] && hs[2] === hs[3], hs.join(' '));
  const sizeVert = await ev(`(() => { const c = document.querySelector(${JSON.stringify(sel)}); return [c.width, c.height]; })()`);
  ok('vertical preview has 9:16 aspect', Math.abs(sizeVert[0] / sizeVert[1] - 9 / 16) < 0.01, sizeVert.join('x'));

  // the bundled photo is the default DP on a fresh browser profile
  ok('bundled photo is used by default', await waitFor(`!!document.querySelector('[data-testid="dp-crop"]')`, 5000));
  ok('"With image" enabled with the default photo', await ev(`!document.querySelector('[data-concept="personal-brand"] [data-variant="image"]').disabled`));
  await shot('.bob/shots/intro-default-photo.png');
  // removing it works, stays removed after a reload, and text-only still works
  await clickSel('button[aria-label="Remove image"]');
  await sleep(700);
  ok('"With image" disabled after removing the photo', await ev(`document.querySelector('[data-concept="personal-brand"] [data-variant="image"]').disabled`));
  const noDp = await hash('[data-concept="personal-brand"] canvas');
  await send('Page.reload');
  await sleep(1500);
  await waitFor(`document.querySelectorAll('[data-concept]').length === 5`, 15000);
  await sleep(800);
  ok('removed photo is not put back after reload', !(await ev(`!!document.querySelector('[data-testid="dp-crop"]')`)));

  // upload: wrong type rejected, then PNG / JPG / WEBP accepted
  await setFile(paths.bad);
  await sleep(500);
  ok('non-image file rejected with a message', (await ev(`document.body.innerText`)).includes('PNG, JPG or WEBP'));
  for (const kind of ['png', 'jpg', 'webp']) {
    await setFile(paths[kind]);
    const shown = await waitFor(`!!document.querySelector('[data-testid="dp-crop"]')`, 5000);
    ok(`${kind.toUpperCase()} upload shows the circular crop preview`, shown);
    await sleep(300);
  }
  await sleep(500);
  const withDp = await hash('[data-concept="personal-brand"] canvas');
  ok('image appears in the animation after upload', withDp !== noDp);

  // toggle every concept to text-only and back
  await clickSel('[data-concept="idea-to-reality"] [data-variant="text"]');
  const a = await hash('[data-concept="idea-to-reality"] canvas');
  await clickSel('[data-concept="idea-to-reality"] [data-variant="image"]');
  const b = await hash('[data-concept="idea-to-reality"] canvas');
  ok('text-only / with-image toggle changes the render', a !== b);

  // crop: zoom changes the picture, original is not re-encoded
  const before = await hash('[data-testid="dp-crop"]');
  await ev(`(() => { const r = document.querySelector('input[type=range]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(r, '2'); r.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(300);
  ok('zoom changes the crop', (await hash('[data-testid="dp-crop"]')) !== before);

  // favourite persists across reload
  await clickSel('[data-concept="business-equation"] button[aria-pressed]');
  await sleep(700);
  ok('favourite marked', await ev(`!!document.querySelector('[data-concept="business-equation"]').className.includes('border-yellow')`));
  await send('Page.reload');
  await sleep(1500);
  await waitFor(`document.querySelectorAll('[data-concept]').length === 5`, 15000);
  await sleep(800);
  ok('favourite persists after reload', await ev(`!!document.querySelector('[data-concept="business-equation"]').className.includes('border-yellow')`));
  ok('uploaded image persists after reload', await waitFor(`!!document.querySelector('[data-testid="dp-crop"]')`, 5000));

  // square toggle
  await clickSel('[data-format-toggle="square"]');
  await sleep(500);
  const sq = await ev(`(() => { const c = document.querySelector('[data-concept="lens-reveal"] canvas'); return [c.width, c.height]; })()`);
  ok('square preview is 1:1', sq[0] === sq[1], sq.join('x'));

  // fullscreen
  await clickSel('[data-concept="unfiltered-stamp"] [data-action="fullscreen"]');
  ok('fullscreen opens', await waitFor(`!!document.querySelector('[data-testid="fullscreen"]')`, 3000));
  await shot('.bob/shots/intro-fullscreen.png');
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  ok('Esc closes fullscreen', await waitFor(`!document.querySelector('[data-testid="fullscreen"]')`, 3000));
  await clickSel('[data-format-toggle="vertical"]');
  await sleep(500);
  await shot('.bob/shots/intro-page.png');
}
if (what === 'all' || what === 'ui') await ui();
/* ---- exports: real files, validated from their bytes ---- */
async function exportsCheck() {
  const exp = (concept, fmt, kind, withDp) => ev(`(async () => {
    const X = await import('/src/lib/intro/export.ts');
    const C = await import('/src/lib/intro/concepts/index.ts');
    const K = await import('/src/lib/intro/config.ts');
    let dp = null;
    if (${withDp}) { dp = document.createElement('canvas'); dp.width = dp.height = 500; const g = dp.getContext('2d'); g.fillStyle = '#2a9d8f'; g.fillRect(0,0,500,500); g.fillStyle = '#fff'; g.beginPath(); g.arc(250,200,90,0,7); g.fill(); }
    const t0 = performance.now();
    const r = await X.runExport({ concept: C.conceptById(${JSON.stringify(concept)}), fmt: ${JSON.stringify(fmt)}, cfg: K.DEFAULT_CONFIG, dp, kind: ${JSON.stringify(kind)} });
    const buf = new Uint8Array(await r.blob.arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { name: r.filename, note: r.note || '', size: buf.length, type: r.blob.type, ms: Math.round(performance.now() - t0), b64: btoa(s) };
  })()`);
  const save = (r) => { const p = '.bob/tmp/intro-out/' + r.name; fs.writeFileSync(p, Buffer.from(r.b64, 'base64')); return p; };

  const hasEnc = await ev(`typeof VideoEncoder !== 'undefined'`);
  console.log('WebCodecs VideoEncoder available:', hasEnc);

  // MP4, both formats
  for (const [fmt, w, h] of [['vertical', 1080, 1920], ['square', 1080, 1080]]) {
    const r = await exp('lens-reveal', fmt, 'mp4', true);
    const p = save(r);
    const b = fs.readFileSync(p);
    ok(`MP4 ${fmt}: file written`, r.size > 5000, `${r.name} ${(r.size / 1024).toFixed(0)} KB in ${r.ms} ms ${r.note}`);
    ok(`MP4 ${fmt}: ftyp box + moov + mdat`, b.slice(4, 8).toString() === 'ftyp' && b.includes(Buffer.from('moov')) && b.includes(Buffer.from('mdat')) && b.includes(Buffer.from('avc1')), r.type);
    // let the browser itself decode it
    const info = await ev(`(async () => {
      const bin = atob(${JSON.stringify(r.b64)}); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(new Blob([u], { type: 'video/mp4' }));
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('video decode error ' + (v.error && v.error.message))); setTimeout(() => rej(new Error('timeout')), 8000); });
      v.currentTime = 2.0; await new Promise((res) => (v.onseeked = res));
      const c = document.createElement('canvas'); c.width = 270; c.height = Math.round(270 * v.videoHeight / v.videoWidth); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      return { w: v.videoWidth, h: v.videoHeight, d: v.duration, png: c.toDataURL('image/png') };
    })()`);
    ok(`MP4 ${fmt}: decodes in the browser at ${w}x${h}`, info.w === w && info.h === h, `${info.w}x${info.h}`);
    ok(`MP4 ${fmt}: duration is 4.00 s`, Math.abs(info.d - 4) < 0.06, `${info.d.toFixed(3)} s`);
    saveDataUrl(info.png, `.bob/shots/intro-mp4-${fmt}-t1.png`);
  }

  // MP4 without image, a different concept
  const r2 = await exp('business-equation', 'vertical', 'mp4', false);
  save(r2);
  ok('MP4 text-only (concept 3) exports', r2.size > 5000, r2.name);

  // GIF
  const g = await exp('unfiltered-stamp', 'vertical', 'gif', false);
  const gb = fs.readFileSync(save(g));
  let frames = 0, delay = 0;
  for (let i = 0; i < gb.length - 8; i++) if (gb[i] === 0x21 && gb[i + 1] === 0xf9 && gb[i + 2] === 4) { frames++; delay += gb.readUInt16LE(i + 4); }
  ok('GIF: valid header', gb.slice(0, 6).toString() === 'GIF89a' && gb[gb.length - 1] === 0x3b);
  ok('GIF: 540x960 and loops forever', gb.readUInt16LE(6) === 540 && gb.readUInt16LE(8) === 960 && gb.includes(Buffer.from('NETSCAPE2.0')), `${gb.readUInt16LE(6)}x${gb.readUInt16LE(8)}`);
  ok('GIF: 120 frames, total 4.00 s', frames === 120 && delay === 400, `${frames} frames, ${delay} cs, ${(gb.length / 1024 / 1024).toFixed(2)} MB`);
  const gs = await exp('personal-brand', 'square', 'gif', true);
  save(gs);
  ok('GIF square exports', gs.size > 5000, gs.name);

  // PNG sequence (zip)
  const z = await exp('idea-to-reality', 'square', 'png', false);
  const zb = fs.readFileSync(save(z));
  const eocd = zb.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const n = zb.readUInt16LE(eocd + 10);
  const cdOff = zb.readUInt32LE(eocd + 16);
  let off = cdOff, good = 0, sizes = new Set();
  const zlib = await import('node:zlib');
  const crcOf = (buf) => zlib.crc32 ? zlib.crc32(buf) : -1;
  for (let i = 0; i < n; i++) {
    const crc = zb.readUInt32LE(off + 16), sz = zb.readUInt32LE(off + 20), nl = zb.readUInt16LE(off + 28), lo = zb.readUInt32LE(off + 42);
    const name = zb.slice(off + 46, off + 46 + nl).toString();
    const dataStart = lo + 30 + zb.readUInt16LE(lo + 26) + zb.readUInt16LE(lo + 28);
    const data = zb.slice(dataStart, dataStart + sz);
    const isPng = data.slice(1, 4).toString() === 'PNG' && data.readUInt32BE(16) === 1080 && data.readUInt32BE(20) === 1080;
    if (isPng && (crcOf(data) === -1 || crcOf(data) === crc) && name === `frame_${String(i).padStart(4, '0')}.png`) good++;
    sizes.add(sz);
    off += 46 + nl;
  }
  ok('PNG zip: 120 valid 1080x1080 frames, CRC + names correct', n === 120 && good === 120, `${n} entries, ${good} valid, ${(zb.length / 1024 / 1024).toFixed(1)} MB`);

  // determinism: exporting twice gives identical bytes for GIF (no clock involved)
  const g2 = await exp('unfiltered-stamp', 'vertical', 'gif', false);
  ok('GIF export is byte-identical on a second run', g2.b64 === g.b64);
  // determinism: two independent forward renders (what a replay or an export does) must match pixel for pixel,
  // for every concept, both formats, with and without an image
  const det = await ev(`(async () => {
    const R = await import('/src/lib/intro/render.ts'); const C = await import('/src/lib/intro/concepts/index.ts'); const K = await import('/src/lib/intro/config.ts');
    const dpRaw = document.createElement('canvas'); dpRaw.width = dpRaw.height = 400; const dg = dpRaw.getContext('2d'); dg.fillStyle = '#2a9d8f'; dg.fillRect(0,0,400,400); dg.fillStyle = '#fff'; dg.beginPath(); dg.arc(200,150,70,0,7); dg.fill();
    const dp = R.softCopy(dpRaw);
    const pass = (concept, fmt, withDp) => { const c = document.createElement('canvas'); c.getContext('2d', { willReadFrequently: true }); const out = [];
      for (let i = 0; i < 120; i++) { R.paint(c, { concept, fmt, cfg: K.DEFAULT_CONFIG, dp: withDp ? dp : null, t: i / 30, scale: 0.5 }); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h = 2166136261; for (let k = 0; k < d.length; k++) h = Math.imul(h ^ d[k], 16777619); out.push(h >>> 0); } return out; };
    let bad = 0, total = 0;
    for (const concept of C.CONCEPTS) for (const fmt of ['vertical','square']) for (const withDp of [false, true]) { const a = pass(concept, fmt, withDp), b = pass(concept, fmt, withDp); a.forEach((h, i) => { total++; if (h !== b[i]) bad++; }); }
    return { bad, total };
  })()`);
  ok('two forward renders of every frame are pixel-identical (5 concepts x 2 formats x with/without image)', det.bad === 0, `${det.total} frames checked, ${det.bad} differ`);}
if (what === 'all' || what === 'export') await exportsCheck();
console.log(problems.length ? '\nProblems:\n' + problems.join('\n') : '\nNo console errors / exceptions.');
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
ws.close();
edge.kill();
process.exit(failed ? 1 : 0);
