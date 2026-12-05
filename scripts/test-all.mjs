// Runs check scripts (scripts/tests/manifest.mjs) one after another, each in its own empty save folder,
// keeps going past a failure, and names every failure. On GitHub Actions each failure becomes an
// annotation from this first run (readable without a sign-in), and the times go in a notice.
//   node scripts/test-all.mjs                   every check (npm test)
//   node scripts/test-all.mjs --changed <ref>   the checks a change since <ref> needs (npm run test:changed)
//   node scripts/test-all.mjs <name>...         the named checks (`bums`, `redrock/family-names`)
//   --parked also runs the parked checks; --list prints the choice without running it.
import { spawn } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CHECKS, argsOf, nameOf } from './tests/manifest.mjs';
import { changedSince, select } from './tests/select.mjs';

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const ref = args.includes('--changed') ? args[args.indexOf('--changed') + 1] : undefined;
const names = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--changed');
const CI = !!process.env.GITHUB_ACTIONS;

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

function run(check) {
  const dir = mkdtempSync(join(tmpdir(), 'gridlock-check-'));
  const started = Date.now();
  const limit = (check.timeout ?? 600) * 1000;
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--import', 'tsx', ...argsOf(check)], {
      env: { ...process.env, GRIDLOCK_DATA: dir }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    const take = (stream, to) => stream.on('data', (d) => { out += d; to.write(d); });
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

const results = [];
for (const check of chosen) {
  const name = nameOf(check);
  console.log(CI ? `::group::${name}` : `\n=== ${name}`);
  const r = await run(check);
  if (CI) console.log('::endgroup::');
  console.log(`${r.ok ? 'PASS' : 'FAIL'} ${name} (${r.seconds.toFixed(1)} s)${r.ok ? '' : `: ${r.why}`}`);
  if (!r.ok && CI) console.log(`::error title=${esc(`${name} failed (${r.why})`)}::${escMsg(gist(r.out) || r.why)}`);
  results.push(r);
}

const failed = results.filter((r) => !r.ok);
const times = results.map((r) => `${nameOf(r.check)} ${r.seconds.toFixed(0)}s`).join(', ');
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed${failed.length ? `: ${failed.map((r) => nameOf(r.check)).join(', ')}` : ''}`);
if (CI) {
  console.log(`::notice title=${esc('Check times')}::${escMsg(times)}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results.map((r) => `| ${nameOf(r.check)} | ${r.ok ? 'pass' : `**FAIL** (${r.why})`} | ${r.seconds.toFixed(1)} s |`);
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, ['| Check | Result | Time |', '|---|---|---|', ...rows, ''].join('\n'));
  }
}
process.exit(failed.length ? 1 : 0);
