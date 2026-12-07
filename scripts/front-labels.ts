// No cut-off text on the front screens (docs/PLAN.md "Front-menu once-over"). Opens the front end in
// this machine's own Chrome (or Edge), headless, at a desktop, a small laptop and a phone size,
// makes a character with the longest name allowed, and walks every screen the menus reach (not
// into a game, nothing deleted). On each screen, and through every value an option row can take,
// it lists any row label, value, heading, card title, news line or text box placeholder that doesn't
// fit (ellipsized or clipped), the menu running into the news card, the credit or the character
// card, and the title menu needing a scroll (with an invite link's row on top too). Joining or starting a game is stubbed out, so a public game going doesn't end the walk.
// `npx tsx scripts/front-labels.ts [url]`, default http://localhost:5244/?mute (a running server:
// `npm run play`, or a worktree's own on its port).
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] ?? 'http://localhost:5244/?mute';
const SIZES = [
  { name: 'desktop', width: 1280, height: 800, mobile: false },
  { name: 'wide laptop', width: 1366, height: 768, mobile: false },
  { name: 'laptop', width: 1024, height: 700, mobile: false },
  { name: 'small', width: 800, height: 600, mobile: false },
  { name: 'phone', width: 390, height: 844, mobile: true },
];
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
const exe = process.env.CHROME ?? BROWSERS.find((b) => existsSync(b));
if (!exe) { console.log('no Chrome or Edge found (set CHROME=path)'); process.exit(1); }

const PORT = 9334;
const profile = mkdtempSync(join(tmpdir(), 'gridlock-labels-'));
const chrome = spawn(exe, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--headless=new',
  '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => { chrome.kill(); setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500); });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** A walk that's gone this long (ms) without reaching a new screen is stuck. */
const STUCK = 30_000;
let page = '';
for (let i = 0; i < 50 && !page; i++) {
  await sleep(200);
  try { page = ((await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[]).find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? ''; } catch { /* starting */ }
}
if (!page) { console.log('the browser did not start'); process.exit(1); }
const ws = new WebSocket(page);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const waiting = new Map<number, (v: any) => void>();
const events: ((m: { method: string }) => void)[] = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)!(m.result ?? m.error); waiting.delete(m.id); } else for (const f of events) f(m);
});
const send = (method: string, params: object = {}) => new Promise<any>((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr: string) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result?.value;
};
await send('Page.enable');

// Runs in the page: the walk. `__front` is the front end's dev hook (client/lobby.ts).
const WALK = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // The front end can still be starting (a dev server's slower to serve it).
  for (let i = 0; i < 200 && !window.__front; i++) await wait(50);
  const { menu, f } = window.__front;
  // Never off into a game (a public one listed, or one of theirs).
  f.join = () => {}; f.create = () => {};
  for (let i = 0; i < 100 && !menu.screen; i++) await wait(50);
  // A character with a name as long as names go (the builder opens on a first visit).
  if (menu.screen.title === 'New character') {
    menu.rows.find((r) => r.label === 'Name').input.change('Maximilian Thorn');
    menu.rows.find((r) => r.label === 'Create character').act();
    await wait(300);
  }
  const out = [];
  const SEL = '#front .fr-row, #front .fr-label span, #front .fr-label small, #front .fr-value span, #front .fr-head, #front .fr-group, #front .fr-card h3, #front .fr-who b, #front .fr-news b, #front .fr-news li';
  // Labels may wrap onto a second line, no further.
  const lines = (e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
  // A news line runs past the bottom of its card.
  const clipped = (e) => { const c = e.closest('.fr-news'); return !!c && e.getBoundingClientRect().bottom > c.getBoundingClientRect().bottom + 1; };
  const cut = () => [...document.querySelectorAll(SEL)].filter((e) => e.offsetParent && (e.scrollWidth > e.clientWidth + 1
      || (e.matches('.fr-label span, .fr-label small') && lines(e) > 2) || (e.matches('li') && clipped(e))))
    .map((e) => JSON.stringify(e.matches('.fr-row') ? e.querySelector('.fr-label span')?.textContent + ' (row)' : e.textContent));
  // An empty text box's placeholder wider than the box.
  const pen = document.createElement('canvas').getContext('2d');
  const boxes = () => [...document.querySelectorAll('#front .fr-box')].filter((b) => {
    if (!b.offsetParent || b.value || !b.placeholder) return false;
    const s = getComputedStyle(b);
    pen.font = s.font; pen.letterSpacing = s.letterSpacing;
    return pen.measureText(b.placeholder).width > b.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 1;
  }).map((b) => JSON.stringify(b.placeholder) + ' (placeholder)');
  // The menu running into a card beside or under it.
  const box = (e) => e && e.offsetParent ? e.getBoundingClientRect() : null;
  const meets = (a, b) => a && b && a.width && b.width && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const overlaps = () => {
    const col = box(document.querySelector('#front .fr-col'));
    return [['the news card', '#front .fr-news'], ['the character', '#front .fr-who']]
      .filter(([, q]) => meets(col, box(document.querySelector(q)))).map(([what]) => 'the menu runs into ' + what);
  };
  // The title screen's menu needing a scroll to reach its last rows (it shows no hint that it does).
  const scrolls = () => {
    const c = document.querySelector('#front .fr-col');
    return document.body.classList.contains('fr-title') && c && c.scrollHeight > c.clientHeight + 1
      ? ['the title menu scrolls, ' + (c.scrollHeight - c.clientHeight) + ' px of rows out of view'] : [];
  };
  // Each cut-off text once, with where it was first seen.
  const had = new Set();
  const note = (where) => { for (const t of [...cut(), ...boxes(), ...overlaps(), ...scrolls()]) if (!had.has(t)) { had.add(t); out.push(t + '  (' + where + ')'); } };
  // The title screen with an invite link's row on top too (its longest).
  f.invite = 'WXYZ';
  menu.refresh();
  await wait(450);
  note('Main, with an invite');
  f.invite = '';
  menu.refresh();
  // Rows that would leave the front end (or open another tab), delete or keep something: not chosen.
  const SKIP = /^(Continue|Source code|Start game|Join|Delete|Create character|Save changes|Keep editing|Discard|Random name|Randomize)/;
  const seen = new Set();
  const visit = async (path) => {
    window.__walkAt = path;
    await wait(450);
    note(path);
    const depth = menu.stack.length;
    for (let i = 0; i < menu.rows.length; i++) {
      const r = menu.rows[i];
      if (r.step && r.value && !r.off) {
        // Every value it can take (up to eight), then back where it was.
        for (let k = 0; k < 8; k++) { menu.step(i, 1); await wait(20); note(path + ' › ' + r.label + ' = ' + r.value()); }
        for (let k = 0; k < 8; k++) menu.step(i, -1);
      }
    }
    if (depth > 4) return;
    for (let i = 0; i < menu.rows.length; i++) {
      const r = menu.rows[i];
      const key = (menu.screen.title || 'Main') + '/' + r.label;
      if (!r.act || r.off || r.hold || r.input || SKIP.test(r.label) || seen.has(key) || r.back) continue;
      seen.add(key);
      menu.top.sel = i;
      r.act();
      if (menu.stack.length > depth) {
        await visit(path + ' › ' + (menu.screen.title || r.label));
        while (menu.stack.length > depth) menu.pop();
        await wait(150);
      } else if (menu.stack.length < depth) return; // it chose and went back (a character)
    }
  };
  await visit('Main');
  return out;
})()`;

let total = 0;
for (const s of SIZES) {
  await send('Emulation.setDeviceMetricsOverride', { width: s.width, height: s.height, deviceScaleFactor: 1, mobile: s.mobile });
  await send('Storage.clearDataForOrigin', { origin: new URL(url).origin, storageTypes: 'all' });
  const loaded = new Promise<void>((r) => events.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
  await send('Page.navigate', { url });
  if (await Promise.race([loaded.then(() => false), sleep(30_000).then(() => true)])) { console.log(`FAIL ${s.name}: ${url} didn't load (is the server up?)`); process.exit(1); }
  events.length = 0;
  await sleep(800);
  let found: string[];
  // However many screens there are (the roadmap's items each have one), the walk only fails for time
  // when it stops getting anywhere: no new screen in STUCK.
  let walking = true;
  const stuck = async (): Promise<never> => {
    let at = '', since = Date.now();
    for (;;) {
      await sleep(2000);
      if (!walking) return new Promise<never>(() => {});
      const now = String(await evaluate('window.__walkAt'));
      if (now !== at) { at = now; since = Date.now(); } else if (Date.now() - since > STUCK) throw new Error(`stuck for ${STUCK / 1000} s`);
    }
  };
  try {
    found = await Promise.race([evaluate(WALK), stuck()]);
  } catch (e) {
    console.log(`FAIL ${s.name}: the walk broke at ${await evaluate('window.__walkAt')}: ${(e as Error).message}`);
    total++;
    continue;
  } finally {
    walking = false;
  }
  const uniq = [...new Set(found)];
  total += uniq.length;
  console.log(`${uniq.length ? 'FAIL' : 'ok  '} ${s.name} ${s.width}x${s.height}: ${uniq.length ? `${uniq.length} cut off` : 'everything fits'}`);
  for (const f of uniq) console.log('       ' + f);
}
ws.close();
process.exit(total ? 1 : 0);
