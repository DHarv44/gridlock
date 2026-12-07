// How fast the front screen comes up (docs/PLAN.md "Performance pass"): loads it in this machine's
// own Chrome (or Edge), headless, over the DevTools protocol (no packages), cold (cache and storage
// cleared) and then warm, and prints the front end's load marks (lobby.ts, front/backdrop.ts):
//   unload    when the page before it finished unloading (0: each load starts from a settled about:blank)
//   paint     first contentful paint
//   menu      the menu column drawn (front:menu)
//   ready     estimated start of the first quiet second after menu setup (no task over 50 ms)
//   models    exterior scenery models loaded (front:models)
//   reveal    the title and controls begin fading into view
//   city      the backdrop city's first frame (front:city)
//   blocking  total blocking time (each task's ms over 50) until the city
//   longest   the longest single task
// and what came over the network. Point it at a running server (a production build on `npm start`,
// or a dev server). `npx tsx scripts/front-load.ts [url] [warm runs]`
// Default http://localhost:5244/?mute, 3 warm runs. A first visit opens the character builder
// (no saved characters); that's what's measured, cold and warm alike.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] ?? 'http://localhost:5244/?mute';
const warm = Number(process.argv[3] ?? 3);
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
const exe = process.env.CHROME ?? BROWSERS.find((b) => existsSync(b));
if (!exe) { console.log('no Chrome or Edge found (set CHROME=path)'); process.exit(1); }

// Port 0: Chrome picks a free port and writes it to DevToolsActivePort in its profile, so this never
// attaches to another tool's browser.
const profile = mkdtempSync(join(tmpdir(), 'gridlock-front-'));
const chrome = spawn(exe, ['--remote-debugging-port=0', `--user-data-dir=${profile}`, '--headless=new', '--window-size=1280,800',
  '--no-first-run', '--no-default-browser-check', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const closed = new Promise<void>((r) => chrome.once('exit', () => r()));
/** Closes the browser, waits for it to go, deletes its profile (with retries while Windows lets go
 *  of its files), then exits: a profile is ~30–140 MB, and they'd pile up in %TEMP%. */
const finish = async (code: number): Promise<never> => {
  chrome.kill();
  await Promise.race([closed, sleep(5000)]);
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { console.log(`could not delete ${profile}`); }
  process.exit(code);
};
process.once('SIGINT', () => void finish(130));
process.once('unhandledRejection', (e) => { console.log(e); void finish(1); });

let page = '';
for (let i = 0; i < 50 && !page; i++) {
  await sleep(200);
  try {
    const port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim();
    page = ((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[]).find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? '';
  } catch { /* starting */ }
}
if (!page) { console.log('the browser did not start'); await finish(1); }

const ws = new WebSocket(page);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const waiting = new Map<number, (v: unknown) => void>();
const events: ((m: { method: string }) => void)[] = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)!(m.result ?? m.error); waiting.delete(m.id); } else for (const f of events) f(m);
});
const send = (method: string, params: object = {}) => new Promise<any>((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr: string) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;

await send('Page.enable');
await send('Network.enable');
// Long tasks from the very start of each load.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });` });

const MEASURE = `(async () => {
  for (let i = 0; i < 160 && ['front:city', 'front:reveal'].some(n => !performance.getEntriesByName(n).length); i++) await new Promise((r) => setTimeout(r, 250));
  await new Promise((r) => setTimeout(r, 1200));
  const mark = (n) => performance.getEntriesByName(n)[0]?.startTime ?? NaN;
  const menu = mark('front:menu'), city = mark('front:city');
  const long = window.__long.slice().sort((a, b) => a[0] - b[0]);
  let ready = menu;
  for (const [s, d] of long) if (s + d > ready && s < ready + 1000) ready = s + d;
  const res = performance.getEntriesByType('resource');
  const net = res.filter((r) => r.transferSize > 0);
  const kb = (list, re) => Math.round(list.filter((r) => re.test(r.name.split('?')[0])).reduce((n, r) => n + r.encodedBodySize, 0) / 1024);
  return {
    paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? NaN, menu, ready, models: mark('front:models'), city, reveal: mark('front:reveal'),
    blocking: long.filter(([s]) => s < city).reduce((n, [, d]) => n + Math.max(0, d - 50), 0), longest: Math.max(0, ...long.map(([, d]) => d)),
    js: kb(res, /\\.js$/), glb: kb(res, /\\.glb$/), audio: kb(res, /\\.(ogg|m4a|mp3|wav)$/), fonts: kb(res, /\\.woff2?$/), css: kb(res, /\\.css$/),
    files: res.length, fetched: net.length,
    unload: performance.getEntriesByType('navigation')[0]?.unloadEventEnd ?? NaN,
    steps: [...performance.getEntriesByType('measure').map((m) => m.name + ' ' + Math.round(m.duration)),
      ...(${!!process.env.LONG} ? long.filter(([, d]) => d > 100).map(([s, d]) => 'task@' + Math.round(s) + ' ' + Math.round(d)) : [])].join(', '),
  };
})()`;

async function load(cold: boolean): Promise<Record<string, number>> {
  if (cold) {
    await send('Network.clearBrowserCache');
    await send('Storage.clearDataForOrigin', { origin: new URL(url).origin, storageTypes: 'all' });
  }
  // Through a settled blank page first: leaving the last load straight for the next one (its city
  // still building, the game chunk still evaluating) put up to ~400 ms of its unload into this
  // load's menu time.
  await go('about:blank');
  await sleep(500);
  await go(url);
  return evaluate(MEASURE);
}

async function go(to: string): Promise<void> {
  const loaded = new Promise<void>((r) => events.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
  await send('Page.navigate', { url: to });
  await loaded;
  events.length = 0;
}

const cols = ['unload', 'paint', 'menu', 'ready', 'models', 'city', 'reveal', 'blocking', 'longest', 'js', 'glb', 'audio', 'fonts', 'css', 'files', 'fetched'];
// Any performance.measure the page made (timing a step while looking into it) follows its row.
const row = (name: string, r: Record<string, number>) => console.log(name.padEnd(8) + cols.map((c) => String(Math.round(r[c])).padStart(9)).join('') +
  ((r as unknown as { steps?: string }).steps ? '\n         ' + (r as unknown as { steps: string }).steps : ''));
console.log(`front screen load: ${url} (${exe.split('/').pop()}, headless; ms, then KB)`);
console.log(''.padEnd(8) + cols.map((c) => c.padStart(9)).join(''));
row('cold', await load(true));
const runs: Record<string, number>[] = [];
for (let i = 0; i < warm; i++) { const r = await load(false); runs.push(r); row(`warm ${i + 1}`, r); }
if (runs.length) {
  const med = Object.fromEntries(cols.map((c) => { const v = runs.map((r) => r[c]).sort((a, b) => a - b); return [c, v[Math.floor(v.length / 2)]]; }));
  row('warm med', med);
}
ws.close();
await finish(0);
