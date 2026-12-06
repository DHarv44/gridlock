// Runs check scripts (scripts/tests/manifest.mjs), each in its own empty save folder, keeps going past
// a failure, and names every failure. On GitHub Actions each failure becomes an annotation from this
// first run (readable without a sign-in), and the times go in a notice.
//   node scripts/test-all.mjs                   every check (npm test)
//   node scripts/test-all.mjs --changed <ref>   the checks a change since <ref> needs (npm run test:changed)
//   node scripts/test-all.mjs <name>...         the named checks (`bums`, `redrock/family-names`)
//   --parked also runs the parked checks; --list prints the choice without running it.
//   --jobs N runs N checks at once (locally min(8, a third of the cores, what free memory allows);
//   on GitHub Actions 1, since CI already splits the checks across its matrix). Checks marked
//   `serial` in the manifest run alone after the rest. With more than one at once, each check's
//   output is held and printed whole when it finishes, so logs never interleave.
import { spawn } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, freemem, tmpdir } from 'node:os';
import { join } from 'node:path';
import { CHECKS, argsOf, nameOf } from './tests/manifest.mjs';
import { changedSince, select } from './tests/select.mjs';

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const ref = args.includes('--changed') ? args[args.indexOf('--changed') + 1] : undefined;
const names = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--changed' && args[i - 1] !== '--jobs');
const CI = !!process.env.GITHUB_ACTIONS;
/** A check's room takes up to about this much memory: no more at once than free memory holds. */
const CHECK_MEMORY = 1.5 * 2 ** 30;
const asked = args.includes('--jobs') ? Math.floor(Number(args[args.indexOf('--jobs') + 1])) : NaN;
if (args.includes('--jobs') && !(asked >= 1)) { console.error('--jobs needs a number, 1 or more.'); process.exit(2); }
const JOBS = asked >= 1 ? asked
  : CI ? 1 : Math.max(1, Math.min(8, Math.floor(availableParallelism() / 3), Math.floor(freemem() / CHECK_MEMORY)));

let chosen;
if (names.length) {
  chosen = names.map((n) => {
    const c = CHECKS.find((x) => nameOf(x) === n);
    if (!c) { console.error(`No check named ${n}. Checks: ${CHECKS.map(nameOf).join(', ')}`); process.exit(2); }
    return c;
  });
} else {
  const files = ref ? changedSince(ref) : null;
  if (ref && !files) console.log(`Couldn't tell what changed since ${ref}: running every check.`);
  chosen = select(files, { parked: flag('--parked') });
}
console.log(`${chosen.length} check(s): ${chosen.map(nameOf).join(' ') || '(none)'}`);
if (flag('--list') || !chosen.length) process.exit(0);

/** GitHub's escaping for a workflow command's message and properties. */
const esc = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/:/g, '%3A').replace(/,/g, '%2C');
const escMsg = (s) => s.replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A');

/** The lines worth reading from a failed check's output: assertion and error lines, then its end. */
function gist(out) {
  const lines = out.split(/\r?\n/).filter((l) => l.trim());
  const picked = lines.filter((l) => /AssertionError|Error\b|FAIL|\bfail|actual|expected|at file:|✗/.test(l)).slice(0, 8);
  const tail = lines.slice(-4).filter((l) => !picked.includes(l));
  return [...picked, ...(tail.length ? ['…', ...tail] : [])].join('\n').slice(0, 3000);
}

/** Runs one check; `live`: its output goes straight through as it comes (else it's only kept). */
function run(check, live) {
  const dir = mkdtempSync(join(tmpdir(), 'gridlock-check-'));
  const started = Date.now();
  const limit = (check.timeout ?? 600) * 1000;
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--import', 'tsx', ...argsOf(check)], {
      env: { ...process.env, GRIDLOCK_DATA: dir }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    const take = (stream, to) => stream.on('data', (d) => { out += d; if (live) to.write(d); });
    take(child.stdout, process.stdout);
    take(child.stderr, process.stderr);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, limit);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      rmSync(dir, { recursive: true, force: true });
      const seconds = (Date.now() - started) / 1000;
      const why = timedOut ? `timed out after ${limit / 1000} s` : code !== 0 ? `exit ${code ?? signal}` : '';
      resolve({ check, ok: !why, why, seconds, out });
    });
  });
}

/** Runs a check and reports it: streamed under its header when it runs alone, held and printed
 *  whole (header, output, verdict) when others run beside it. */
async function report(check, alone) {
  const name = nameOf(check);
  const head = CI ? `::group::${name}` : `\n=== ${name}`;
  if (alone) console.log(head);
  const r = await run(check, alone);
  if (!alone) { console.log(head); process.stdout.write(r.out.endsWith('\n') || !r.out ? r.out : `${r.out}\n`); }
  if (CI) console.log('::endgroup::');
  console.log(`${r.ok ? 'PASS' : 'FAIL'} ${name} (${r.seconds.toFixed(1)} s)${r.ok ? '' : `: ${r.why}`}`);
  if (!r.ok && CI) console.log(`::error title=${esc(`${name} failed (${r.why})`)}::${escMsg(gist(r.out) || r.why)}`);
  return r;
}

const wall = Date.now();
const byCheck = new Map();
// Those that can share the machine first, `JOBS` at a time, the longest (by weight) started first;
// then the `serial` ones, one by one, with the machine to themselves.
const shared = JOBS > 1 ? chosen.filter((c) => !c.serial).sort((a, b) => (b.weight ?? 1) - (a.weight ?? 1)) : [];
const alone = chosen.filter((c) => !shared.includes(c));
if (shared.length) console.log(`${Math.min(JOBS, shared.length)} at once${alone.length ? `, then ${alone.length} alone` : ''}.`);
let next = 0;
const lane = async () => { while (next < shared.length) { const c = shared[next++]; byCheck.set(c, await report(c, false)); } };
await Promise.all(Array.from({ length: Math.min(JOBS, shared.length) }, lane));
for (const c of alone) byCheck.set(c, await report(c, true));
const results = chosen.map((c) => byCheck.get(c));

const failed = results.filter((r) => !r.ok);
const times = results.map((r) => `${nameOf(r.check)} ${r.seconds.toFixed(0)}s`).join(', ');
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed${failed.length ? `: ${failed.map((r) => nameOf(r.check)).join(', ')}` : ''}`);
console.log(`(${((Date.now() - wall) / 60000).toFixed(1)} min, ${JOBS} at once)`);
if (CI) {
  console.log(`::notice title=${esc('Check times')}::${escMsg(times)}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results.map((r) => `| ${nameOf(r.check)} | ${r.ok ? 'pass' : `**FAIL** (${r.why})`} | ${r.seconds.toFixed(1)} s |`);
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, ['| Check | Result | Time |', '|---|---|---|', ...rows, ''].join('\n'));
  }
}
process.exit(failed.length ? 1 : 0);
