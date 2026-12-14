// Headless Chrome check for a live chapter: loads the page, mounts every demo (?all), reports console errors,
// and screenshots chosen elements. No dependencies (Chrome DevTools Protocol over Node's WebSocket).
//
//   node tools/shoot.mjs <page.html | url> [options]
//     --out DIR           where PNGs go (default ./shots)
//     --w 1280 --h 900    viewport size (use --w 390 for a phone)
//     --dark              emulate prefers-color-scheme: dark (default is light)
//     --shot "SEL[|JS[|WAIT_MS]]"   repeatable: scroll SEL into view, run optional JS, wait, capture SEL
//     --js "CODE"         run once after load, before the shots
//     --wait 1500         ms to wait after load
//     --errors-only       skip screenshots, just print errors
//     --timeout 120000    give up (exit 3) if the page hangs
//
// Example:
//   node tools/shoot.mjs chemistry11/ch01/index.html --shot "#s1-2-1" --shot "#s1-5-1|document.querySelector('#s1-5-1 button').click()|1500"
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
if (!argv.length) {
  console.error('usage: node tools/shoot.mjs <page.html|url> [--shot SEL] [--w 1280] [--dark] [--out DIR]');
  process.exit(2);
}
const opt = { timeout: 120000, out: 'shots', w: 1280, h: 900, dark: false, light: false, shots: [], js: '', wait: 1500, errorsOnly: false };
let target = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--out') opt.out = argv[++i];
  else if (a === '--w') opt.w = +argv[++i];
  else if (a === '--h') opt.h = +argv[++i];
  else if (a === '--dark') opt.dark = true;
  else if (a === '--light') opt.light = true;
  else if (a === '--shot') opt.shots.push(argv[++i]);
  else if (a === '--js') opt.js = argv[++i];
  else if (a === '--wait') opt.wait = +argv[++i];
  else if (a === '--errors-only') opt.errorsOnly = true;
  else if (a === '--timeout') opt.timeout = +argv[++i];
  else target = a;
}
let url = /^(https?|file):/.test(target) ? target : pathToFileURL(path.resolve(target)).href;
url += (url.includes('?') ? '&' : '?') + 'all';

const CHROME = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].find(existsSync);
if (!CHROME) { console.error('Chrome not found'); process.exit(2); }

// port 0 lets Chrome pick a free port; it writes the port to DevToolsActivePort in its profile,
// so parallel runs never connect to each other's browser
const profile = mkdtempSync(path.join(tmpdir(), 'lb-shoot-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  `--window-size=${opt.w},${opt.h}`, '--hide-scrollbars', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cleanup = () => { try { chrome.kill(); } catch {} try { rmSync(profile, { recursive: true, force: true }); } catch {} };
process.on('exit', cleanup);
setTimeout(() => { console.error(`TIMEOUT after ${opt.timeout} ms (the page may be stuck in a loop)`); cleanup(); process.exit(3); }, opt.timeout).unref();

let port = 0;
for (let i = 0; i < 100 && !port; i++) {
  try { port = parseInt(readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0], 10) || 0; } catch { await sleep(100); }
}
let ws;
for (let i = 0; i < 80 && !ws && port; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = list.find((t) => t.type === 'page');
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
  } catch { await sleep(150); }
}
if (!ws) { console.error('could not reach Chrome'); process.exit(1); }
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errors.push(`EXCEPTION ${d.exception?.description || d.text} @${d.url || ''}:${d.lineNumber}`);
  } else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
    errors.push(`CONSOLE.${m.params.type} ` + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
    const t = m.params.entry.text + ' ' + (m.params.entry.url || '');
    if (!/fonts\.(googleapis|gstatic)/.test(t)) errors.push('LOG ' + t);
  }
});
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) errors.push('EVAL ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
  return r.result?.result?.value;
};

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: opt.w, height: opt.h, deviceScaleFactor: 1, mobile: opt.w < 600 });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: opt.dark ? 'dark' : 'light' }] });
await send('Page.navigate', { url });
await sleep(opt.wait);
await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
// keep the sticky top bar out of element screenshots
await evaluate(`(() => { const s = document.createElement('style'); s.textContent = '.topbar{position:static!important}'; document.head.append(s); return true; })()`);
if (opt.js) { const r = await evaluate(`(async () => { ${opt.js} })()`); if (r !== undefined) console.log('js result:', JSON.stringify(r)); }

const overflow = await evaluate('document.documentElement.scrollWidth > window.innerWidth + 1 ? document.documentElement.scrollWidth : 0');
if (overflow) errors.push(`LAYOUT page scrolls sideways: scrollWidth ${overflow} > ${opt.w}`);

if (!opt.errorsOnly) {
  mkdirSync(opt.out, { recursive: true });
  for (const spec of opt.shots) {
    const [sel, js = '', wait = '1200'] = spec.split('|');
    const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.scrollIntoView({block: 'start'}); return true; })()`);
    if (!ok) { errors.push(`SHOT selector not found: ${sel}`); continue; }
    await sleep(400);
    if (js) await evaluate(`(async () => { ${js} })()`);
    await sleep(+wait);
    const rect = await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return {x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height}; })()`);
    const h = Math.min(rect.h, 6000);
    const shot = await send('Page.captureScreenshot', {
      format: 'png', captureBeyondViewport: true,
      clip: { x: Math.max(0, rect.x - 8), y: Math.max(0, rect.y - 8), width: Math.min(opt.w, rect.w + 16), height: h + 16, scale: 1 },
    });
    const name = sel.replace(/[^a-z0-9-]+/gi, '_').replace(/^_+|_+$/g, '') + (opt.dark ? '-dark' : '') + (opt.w < 600 ? '-phone' : '') + '.png';
    writeFileSync(path.join(opt.out, name), Buffer.from(shot.result.data, 'base64'));
    console.log('shot', path.join(opt.out, name), `${Math.round(rect.w)}x${Math.round(h)}`);
  }
}
console.log(errors.length ? `\n${errors.length} problem(s):\n` + errors.join('\n') : '\nno console errors');
cleanup();
process.exit(0);
