// Browser end-to-end check of the AI SCRIPT DIRECTOR (Edge over CDP, real Gemini through the real dev server).
//   node scripts/run.mjs make-seed ; npx vite --port 5199 --strictPort   (in another shell) ; node scripts/e2e-ai.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://localhost:5199/';
const PORT = 9334;
const seed = JSON.parse(fs.readFileSync('.bob/tmp/seed.json', 'utf8'));
fs.mkdirSync('.bob/shots', { recursive: true });
fs.rmSync('.bob/tmp/edge-profile-ai', { recursive: true, force: true });

const PARAGRAPH =
  'Instagram pe ek reel viral hai. Claim hai ki sirf ₹50,000 lagao aur mahine ke ₹2 lakh kamao. Lekin kya ye sach hai? Packaging mein ₹30 per pack lagte hain. Delivery mein ₹25 per pack lagte hain. Mera verdict: pehle chhote level pe test karo, scale baad mein.';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const problems = [];
const ok = (name, cond, extra = '') => {
  results.push([cond, name]);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};

const edge = spawn(EDGE, [`--remote-debugging-port=${PORT}`, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--user-data-dir=' + process.cwd() + '\\.bob\\tmp\\edge-profile-ai', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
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
const waitFor = async (expr, ms = 10000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    try {
      if (await ev(expr)) return true;
    } catch {}
    await sleep(200);
  }
  return false;
};
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`.bob/shots/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const setVal = (sel, v) =>
  ev(`(()=>{const el=${sel};const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:el.tagName==='INPUT'?HTMLInputElement.prototype:HTMLTextAreaElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(v)});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));return true})()`);
const click = (sel) => ev(`(()=>{const el=${sel};if(!el)return false;el.click();return true})()`);
const T = (id) => `document.querySelector('[data-testid="${id}"]')`;
const TA = (id) => `[...document.querySelectorAll('[data-testid="${id}"]')]`;
const scenes = () => ev(`${TA('ai-scene')}.length`);
const spokenAll = () => ev(`${TA('ai-dialogue')}.map(t=>t.value).join(' ').replace(/\\s+/g,' ').trim()`);
const visuals = () => ev(`${TA('ai-scene')}.map(s=>s.dataset.visual)`);
const norm = (s) => s.replace(/\s+/g, ' ').trim();

try {
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1300, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE });
  await waitFor(`document.body.innerText.includes('Local storage ready')`);
  await ev(`(async()=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('business-actually',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});const tx=db.transaction('projects','readwrite');for(const p of ${JSON.stringify(seed.projects)})tx.objectStore('projects').put(p);await new Promise(r=>tx.oncomplete=r);return 1})()`);
  await send('Page.reload');
  await sleep(800);

  /* ---- open the editor and the director ---- */
  phase = 'open';
  await ev(`location.hash = '#/project/p-real'`);
  await waitFor(`[...document.querySelectorAll('button')].some(b=>b.innerText.trim()==='Script')`);
  await click(`[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Script')`);
  ok('the Script Editor shows an AI SCRIPT DIRECTOR button', await waitFor(`!!${T('open-ai-director')}`) && /AI SCRIPT DIRECTOR/.test(await ev(`${T('open-ai-director')}.innerText`)));
  const before = await ev(`document.body.innerText.match(/(\\d+) scenes/)?.[1]`);
  await click(T('open-ai-director'));
  ok('the director opens with paragraph, JSON, series, instructions and Generate', await waitFor(`!!${T('ai-paragraph')} && !!${T('ai-json')} && !!${T('ai-series')} && !!${T('ai-instructions')} && !!${T('ai-generate')}`));
  ok('Generate is disabled until there is a paragraph', await ev(`${T('ai-generate')}.disabled`));
  ok('the server reports the provider as configured (no key in the page)', await waitFor(`!${T('ai-not-configured')} && !${T('ai-status-error')}`, 4000));
  const html = await ev(`document.documentElement.outerHTML`);
  ok('no API key or provider endpoint in the page', !/AIza|x-goog-api-key|generativelanguage/.test(html));
  ok('series selector lists all 6 series and defaults to the project series', (await ev(`${T('ai-series')}.options.length`)) === 6 && (await ev(`${T('ai-series')}.value`)) === 'reality-check');

  /* ---- JSON input is validated ---- */
  await setVal(T('ai-json'), '{ broken');
  ok('invalid JSON is explained and blocks Generate', (await waitFor(`/not valid JSON/.test(document.body.innerText)`)) && (await ev(`${T('ai-generate')}.disabled`)));
  await setVal(T('ai-json'), '');

  /* ---- generate (live) ---- */
  phase = 'generate';
  await setVal(T('ai-paragraph'), PARAGRAPH);
  await setVal(T('ai-series'), 'reality-check');
  await setVal(T('ai-instructions'), 'Fast and punchy. Keep me on camera for the verdict.');
  ok('Generate enables once there is a paragraph', await waitFor(`!${T('ai-generate')}.disabled`));
  await click(T('ai-generate'));
  ok('generating shows progress', await waitFor(`/Directing…/.test(${T('ai-generate')}?.innerText ?? '')`, 3000));
  const done = await waitFor(`!!${T('ai-review')} || !!${T('ai-error')}`, 200000);
  await shot('ai-review');
  ok('a review panel appears with scenes', done && !!(await ev(`!!${T('ai-review')}`)), (await ev(`${T('ai-error')}?.innerText ?? ''`)) || '');
  const n0 = await scenes();
  ok('the paragraph became several scenes, but not one per sentence', n0 >= 3 && n0 < 6, `scenes=${n0} for 6 sentences`);
  ok('dialogue is the original paragraph, exactly', norm(await spokenAll()) === norm(PARAGRAPH));
  ok('the panel says the dialogue matches the script exactly', /matches your script exactly/.test(await ev(`${T('ai-dialogue-status')}.innerText`)));
  const v0 = await visuals();
  ok('different layouts are used', new Set(v0).size >= 3, v0.join(', '));
  ok('each scene shows layout, animation, transition, duration, on-screen text and dialogue', await ev(`${TA('ai-scene')}.every(s=>s.querySelector('[data-testid=ai-layout]')&&s.querySelectorAll('select').length>=3&&s.querySelector('input[type=number]')&&s.querySelector('[data-testid=ai-onscreen]')&&s.querySelector('[data-testid=ai-dialogue]'))`));
  ok('a live preview of the selected scene is drawn', await ev(`!!document.querySelector('[data-testid=ai-review] canvas, [data-testid=ai-review] [style*="1080px"], [data-testid=ai-review] svg')`));
  ok('Import is enabled (every scene valid)', await ev(`!${T('ai-import')}.disabled`) && /valid/i.test(await ev(`${T('ai-import-status')}.innerText`)));

  /* ---- edit on-screen text and dialogue ---- */
  phase = 'edit';
  await setVal(`${TA('ai-onscreen')}.find(t=>!t.disabled)`, 'MY OWN HEADLINE');
  ok('on-screen text can be edited', await waitFor(`${TA('ai-onscreen')}.some(t=>t.value==='MY OWN HEADLINE')`));
  const firstIdx = await ev(`${TA('ai-onscreen')}.findIndex(t=>t.value==='MY OWN HEADLINE')`);
  await setVal(`${TA('ai-dialogue')}[${n0 - 1}]`, (await ev(`${TA('ai-dialogue')}[${n0 - 1}].value`)) + ' Ye ek extra line hai.');
  ok('dialogue can be edited; the panel says so and marks the scene changed', (await waitFor(`/Dialogue edited/.test(${T('ai-dialogue-status')}.innerText)`)) && (await waitFor(`/changed/.test(${TA('ai-scene')}[${n0 - 1}].innerText)`)));
  await setVal(`${TA('ai-dialogue')}[${n0 - 1}]`, (await ev(`${TA('ai-dialogue')}[${n0 - 1}].value`)).replace(' Ye ek extra line hai.', ''));

  /* ---- layout change ---- */
  phase = 'layout';
  const target = await ev(`${TA('ai-layout')}.findIndex(s=>s.value!=='list')`);
  await setVal(`${TA('ai-layout')}[${target}]`, 'list');
  ok('layout can be changed (the AI refits the scene to the chosen layout)', await waitFor(`${TA('ai-scene')}[${target}].dataset.visual==='list'`, 90000), `scene ${target + 1}`);
  ok('all 30 layouts are offered in the layout dropdown', (await ev(`${TA('ai-layout')}[0].options.length`)) === 30);
  ok('dialogue unchanged after a layout change', norm(await spokenAll()) === norm(PARAGRAPH));
  await waitFor(`!${TA('ai-scene')}[${target}].querySelector('.animate-spin')`, 60000);

  /* ---- split ---- */
  phase = 'split';
  const splitIdx = await ev(`${TA('ai-dialogue')}.findIndex(t=>t.value.split(/[.?!]/).filter(x=>x.trim()).length>1)`);
  const nSplit = await scenes();
  if (splitIdx >= 0) {
    await click(`${TA('ai-split')}[${splitIdx}]`);
    ok('a multi-sentence scene can be split', await waitFor(`${TA('ai-scene')}.length===${nSplit + 1}`));
  } else ok('a multi-sentence scene can be split (skipped: every scene is one sentence)', true);
  ok('dialogue unchanged after split', norm(await spokenAll()) === norm(PARAGRAPH));

  /* ---- merge ---- */
  phase = 'merge';
  const nMerge = await scenes();
  await click(`${TA('ai-merge')}[0]`);
  ok('two scenes can be merged', await waitFor(`${TA('ai-scene')}.length===${nMerge - 1}`));
  ok('dialogue unchanged after merge', norm(await spokenAll()) === norm(PARAGRAPH));

  /* ---- lock ---- */
  phase = 'lock';
  await click(`${TA('ai-lock')}[0]`);
  ok('a scene can be locked (its fields and Regenerate become disabled)', await waitFor(`${TA('ai-scene')}[0].innerText.includes('locked')`) && (await ev(`${TA('ai-dialogue')}[0].disabled && ${TA('ai-regen')}[0].disabled`)));
  const lockedSnapshot = await ev(`JSON.stringify({d:${TA('ai-dialogue')}[0].value,o:${TA('ai-onscreen')}[0].value,l:${TA('ai-layout')}[0].value})`);

  /* ---- regenerate one scene ---- */
  phase = 'regen-one';
  const regenIdx = 1;
  const beforeScene = await ev(`${TA('ai-scene')}[${regenIdx}].dataset.visual`);
  await click(`${TA('ai-regen')}[${regenIdx}]`);
  ok('regenerating one scene shows progress', await waitFor(`!!${TA('ai-scene')}[${regenIdx}].querySelector('.animate-spin')`, 4000));
  ok('a single scene regenerates and stays valid', await waitFor(`!${TA('ai-scene')}[${regenIdx}].querySelector('.animate-spin')`, 90000) && !(await ev(`${TA('ai-error')}.length`)));
  ok('dialogue unchanged after regenerating a scene', norm(await spokenAll()) === norm(PARAGRAPH), `was ${beforeScene}`);

  /* ---- regenerate everything: the locked scene must survive ---- */
  phase = 'regen-all';
  await click(T('ai-regenerate-all'));
  ok('Regenerate entire script runs', await waitFor(`/Regenerate entire script \\d+s/.test(${T('ai-regenerate-all')}.innerText)`, 5000));
  ok('regenerate-all finishes', await waitFor(`!/Regenerate entire script \\d+s/.test(${T('ai-regenerate-all')}.innerText) && !${T('ai-regenerate-all')}.disabled`, 220000));
  const lockedAfter = await ev(`JSON.stringify({d:${TA('ai-dialogue')}[0].value,o:${TA('ai-onscreen')}[0].value,l:${TA('ai-layout')}[0].value})`);
  ok('the locked scene is exactly as it was after regenerating the whole script', lockedSnapshot === lockedAfter, lockedAfter.slice(0, 120));
  ok('dialogue still the original paragraph after full regeneration', norm(await spokenAll()) === norm(PARAGRAPH));
  await shot('ai-after-regen');

  /* ---- a broken scene cannot be imported ---- */
  phase = 'blocked';
  await click(`${TA('ai-lock')}[0]`); // unlock
  const funnelIdx = await ev(`${TA('ai-scene')}.findIndex(s=>!s.querySelector('[data-testid=ai-dialogue]').disabled)`);
  // work offline: make the server unreachable for this step by choosing a layout via the UI after disabling the AI path
  await ev(`window.__realFetch = window.fetch; window.fetch = (u,o)=> String(u).includes('/api/ai/scene') ? Promise.reject(new TypeError('offline')) : window.__realFetch(u,o); true`);
  await setVal(`${TA('ai-layout')}[${funnelIdx}]`, 'funnel');
  ok('with the AI unreachable, the error is understandable (not silent)', await waitFor(`!!${T('ai-error')} && /reach the app server/i.test(${T('ai-error')}.innerText)`, 8000));
  ok('the failed layout change does not alter the dialogue', norm(await spokenAll()) === norm(PARAGRAPH));
  await ev(`window.fetch = window.__realFetch; true`);

  /* ---- import ---- */
  phase = 'import';
  const importBtn = await ev(`${T('ai-import')}.disabled`);
  ok('Import is enabled again when every scene is valid', !importBtn);
  const total = await scenes();
  await click(T('ai-import'));
  ok('importing closes the director and adds the scenes to the script', await waitFor(`!${T('ai-director')}`));
  await sleep(500);
  const after = await ev(`document.body.innerText.match(/(\\d+) scenes/)?.[1]`);
  ok('the script editor now has the imported scenes', Number(after) === Number(before) + total, `before=${before}, imported=${total}, after=${after}`);
  await shot('ai-imported');

  /* ---- not configured / network failure ---- */
  phase = 'status';
  await ev(`window.fetch = (u,o)=> String(u).includes('/api/ai/status') ? Promise.resolve(new Response(JSON.stringify({ok:true,providers:[{id:'gemini',label:'Google Gemini',configured:false,defaultModel:'x',models:[],hint:'Set GEMINI_API_KEY in .env'}],default:'gemini'}))) : window.__realFetch(u,o); true`);
  await click(T('open-ai-director'));
  ok('when no key is configured the panel explains how to set it up and disables Generate', (await waitFor(`!!${T('ai-not-configured')}`)) && /GEMINI_API_KEY/.test(await ev(`${T('ai-not-configured')}.innerText`)));
  await click(`document.querySelector('[data-testid=ai-director] button[aria-label=Close]')`);
} catch (e) {
  problems.push(`runner: ${e.stack || e}`);
  try {
    await shot('ai-failure');
  } catch {}
}

const pass = results.filter((r) => r[0]).length;
console.log(`\n${pass}/${results.length} checks passed; ${problems.length} runtime problem(s)`);
for (const p of [...new Set(problems)]) console.log('  PROBLEM ' + p);
try {
  ws.close();
} catch {}
edge.kill();
process.exit(pass === results.length && problems.length === 0 ? 0 : 1);
