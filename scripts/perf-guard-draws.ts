// Client draw guard (docs/PERF-BASELINE.md "Budgets"): draw calls, triangles and scene objects at
// a fixed camera downtown at noon, in top-down, chase and first person. These counts don't move
// with the machine's load, so they make a merge gate; frame time is printed, not checked.
// Builds the client, serves it on its own port with a scratch save folder, and drives this
// machine's Chrome (or Edge) headless over the DevTools protocol (no packages). Under a minute.
// `node --import tsx scripts/perf-guard-draws.ts [--no-build] [url]`
// With a url, it uses that server instead. The server must allow the `tp` cheat.
// Exit code 1 if a count is over its limit. Limits are today's counts plus a margin; targets are
// the budgets. When a fix lands, lower its limits in the same change.
// For a before/after: GUARD_SPOT="x y" (or a place's name) measures there instead, unchecked;
// GUARD_FRAMES=120 times more frames (default 10).
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** [limit, target] per view, at 1024×768, quality high, 12:00 at Crown Center. Set 2026-12-04 after
 *  perf/draw-distance (fix 2) landed, from eight runs at 1f4728a5: top 501–518 calls, 4.6 M
 *  triangles; chase 1,312–1,334 calls, 6.0 M; first 1,238–1,256, 6.0 M; 12.1–12.2 K objects. The
 *  eye-level limits are ~10–15% over that (draw-distance took chase from ~2,190 draws to ~1,320).
 *  Traffic moves the top-down count by ~20.
 *  objectsK raised 2026-12-06 for the wider map (#414): 12.1 K → 14.1 K. The new objects are the city's
 *  instanced tiles over the new land east of x 2048 (2,161 of the 2,500 out there), never on screen
 *  from here. Per frame they cost nothing measured: the matrix pass 6.5 → 6.1 ms, the walk over what's
 *  visible +0.08 ms. */
const BUDGET: Record<string, Record<'calls' | 'trisK' | 'objectsK', [number, number]>> = {
  top: { calls: [560, 400], trisK: [5200, 3000], objectsK: [14.6, 7] },
  chase: { calls: [1500, 1000], trisK: [6600, 3000], objectsK: [14.6, 7] },
  first: { calls: [1500, 1000], trisK: [6600, 3000], objectsK: [14.6, 7] },
};

const args = process.argv.slice(2);
const given = args.find((a) => a.startsWith('http'));
const PORT = Number(process.env.GUARD_PORT ?? 5254);
const SPOT = process.env.GUARD_SPOT ?? 'Crown Center', FRAMES = Number(process.env.GUARD_FRAMES ?? 10);
const base = given ?? `http://localhost:${PORT}`;
const started = performance.now();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const children: ChildProcess[] = [], dirs: string[] = [];
/** Stops the browser and the server, waits for them to go, deletes their folders (with retries while
 *  Windows lets go of the files), then exits: a Chrome profile is ~180 MB, and they'd pile up in
 *  %TEMP%. */
const exit = async (code: number): Promise<never> => {
  await Promise.all(children.map((c) => c.exitCode !== null ? null : Promise.race([new Promise((r) => { c.once('exit', r); c.kill(); }), sleep(5000)])));
  for (const d of dirs) try { rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { console.log(`could not delete ${d}`); }
  process.exit(code);
};
process.once('SIGINT', () => void exit(130));
process.once('unhandledRejection', (e) => { console.log(e); void exit(1); });

if (!given) {
  if (!args.includes('--no-build')) {
    const b = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error'], { stdio: 'inherit' });
    if (b.status) await exit(1);
  }
  // Never drive someone else's server.
  if (await fetch(`${base}/api/health`).then(() => true, () => false)) { console.log(`FAIL port ${PORT} is in use (GUARD_PORT=another)`); await exit(1); }
  const data = mkdtempSync(join(tmpdir(), 'gridlock-guard-draws-'));
  const server = spawn(process.execPath, ['--import', 'tsx', 'src/server/main.ts'], {
    env: { ...process.env, GRIDLOCK_PORT: String(PORT), GRIDLOCK_DEV: '1', GRIDLOCK_DATA: data, GRIDLOCK_STORE: 'memory' }, stdio: 'ignore' });
  children.push(server);
  dirs.push(data);
  let up = false;
  for (let i = 0; i < 100 && !up; i++) { await sleep(200); try { up = (await fetch(`${base}/api/health`)).ok; } catch { /* starting */ } }
  if (!up) { console.log(`FAIL the server did not start on ${PORT}`); await exit(1); }
}

const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
const exe = process.env.CHROME ?? BROWSERS.find((b) => existsSync(b));
if (!exe) { console.log('no Chrome or Edge found (set CHROME=path)'); await exit(1); }
const profile = mkdtempSync(join(tmpdir(), 'gridlock-guard-chrome-'));
// Port 0: Chrome picks a free port and writes it to DevToolsActivePort in its profile, so this never
// attaches to another tool's browser.
const chrome = spawn(exe!, ['--remote-debugging-port=0', `--user-data-dir=${profile}`, '--headless=new', '--window-size=1024,768',
  '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
children.push(chrome);
dirs.push(profile);

let page = '';
for (let i = 0; i < 50 && !page; i++) {
  await sleep(200);
  try {
    const port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
    const list = (await (await fetch(`http://127.0.0.1:${port.trim()}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
    page = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? '';
  } catch { page = ''; /* starting */ }
}
if (!page) { console.log("FAIL the browser did not start"); await exit(1); }
const ws = new WebSocket(page);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const waiting = new Map<number, (v: any) => void>();
let loaded = () => {};
ws.addEventListener('message', (e) => {
  const m = JSON.parse(String(e.data));
  if (m.method === 'Page.loadEventFired') loaded();
  waiting.get(m.id)?.(m.result ?? { exceptionDetails: { text: m.error?.message } });
  waiting.delete(m.id);
});
const send = (method: string, params: object = {}) => new Promise<any>((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr: string) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return { error: r.exceptionDetails.exception?.description ?? r.exceptionDetails.text };
  return r.result?.value;
};
// Whatever happens in the page, give up after two minutes.
setTimeout(() => { console.log('FAIL timed out'); void exit(1); }, 120_000).unref();

await send('Page.enable');
await new Promise<void>((r) => { loaded = r; void send('Page.navigate', { url: `${base}/?mute&play=Guard` }); });

// In the page: wait for the game and its first snapshot, take frames into our own hands (rAF
// stubbed, quality pinned high, noon), go to Crown Center, let the city stream in, then count one
// view at a time.
const MEASURE = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 240 && !(window.__game && window.__game.ownState(1)); i++) await wait(250);
  const g = window.__game;
  if (!g || !g.ownState(1)) return { error: 'the game did not start' };
  window.requestAnimationFrame = () => 0;
  g.quality.sample = () => {};
  g.stage.setQuality('high');
  window.__forceTime = 720;
  const r = g.stage.renderer, info = r.info;
  info.autoReset = false;
  const gl = r.getContext(), tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const step = async (n) => { for (let i = 0; i < n; i++) { await wait(16); g.frame(performance.now()); } };
  g.conn.send({ t: 'console', line: 'cheat god' });
  g.conn.send({ t: 'console', line: ${JSON.stringify(`cheat tp ${SPOT}`)} });
  await step(90);
  const out = {};
  for (const v of ['top', 'chase', 'first']) {
    g.viewMode = v;
    g.input.setFirstPerson(v !== 'top');
    g.input.fpYaw = 0; g.input.fpPitch = 0;
    await step(30);
    const calls = [], tris = [], ms = [], queries = [], gpu = [];
    for (let i = 0; i < ${FRAMES}; i++) {
      await wait(16);
      info.reset();
      const q = tq ? gl.createQuery() : null;
      if (q) gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
      const s = performance.now();
      g.frame(performance.now());
      ms.push(performance.now() - s);
      if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); queries.push(q); }
      calls.push(info.render.calls); tris.push(info.render.triangles);
    }
    // The GPU's time per frame comes back a few frames later.
    for (let k = 0; k < 40 && queries.length; k++) {
      await wait(16);
      for (let i = queries.length - 1; i >= 0; i--) {
        if (!gl.getQueryParameter(queries[i], gl.QUERY_RESULT_AVAILABLE)) continue;
        if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(queries[i], gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(queries[i]); queries.splice(i, 1);
      }
    }
    let objects = 0;
    g.stage.scene.traverse(() => objects++);
    const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
    const at = g.ownState(1);
    const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
    out[v] = { calls: med(calls), trisK: Math.round(med(tris) / 1000), objectsK: +(objects / 1000).toFixed(1), ms: +med(ms).toFixed(1), meanMs: +mean.toFixed(1),
      gpuMs: gpu.length ? +med(gpu).toFixed(1) : null, at: [Math.round(at.x), Math.round(at.y)] };
  }
  return out;
})()`;
interface View { calls: number; trisK: number; objectsK: number; ms: number; meanMs: number; gpuMs: number | null; at: number[] }
const res = await evaluate(MEASURE) as Record<string, View> | { error: string };
if ('error' in res) { console.log(`FAIL ${res.error}`); await exit(1); }

let failed = 0;
const checked = SPOT === 'Crown Center';
console.log(`client draw guard: ${base}, ${SPOT} at noon${checked ? '' : ' (not checked)'}, 1024×768, quality high, ${FRAMES} frames, ${((performance.now() - started) / 1000).toFixed(0)} s`);
for (const [view, r] of Object.entries(res as Record<string, View>)) {
  const parts = (['calls', 'trisK', 'objectsK'] as const).map((k) => {
    const v = r[k], [limit, target] = BUDGET[view][k];
    if (!checked) return `${k} ${v}`;
    if (v > limit) failed++;
    return `${v > limit ? 'FAIL ' : ''}${k} ${v} (limit ${limit}, target ${target}${v > target && v <= limit ? ', over target' : ''})`;
  });
  console.log(`${view.padEnd(6)} ${parts.join('; ')}; frame ${r.ms} ms median, ${r.meanMs} mean, GPU ${r.gpuMs ?? '–'} ms (not checked) at ${r.at.join(',')}`);
}
console.log(failed ? `${failed} over the limit` : 'all within limits');
await exit(failed ? 1 : 0);
