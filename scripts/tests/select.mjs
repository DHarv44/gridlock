// Picks the checks a change needs (scripts/tests/manifest.mjs) and splits them into CI jobs. Plain
// Node with no packages, so CI's planning job runs it before `npm ci`.
//   node scripts/tests/select.mjs --changed <ref> [--jobs N]   GitHub outputs: count, matrix
//   node scripts/tests/select.mjs --all [--jobs N]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ALWAYS, CHECKS, CLIENT_ONLY, ENGINE, UNIVERSE_CONTENT, nameOf } from './manifest.mjs';

/** A glob as a regular expression: `**` any depth, `*` within one folder, `{a,b}` either. */
export function globRe(glob) {
  let re = '', braces = 0;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*';
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else if (c === '{') { braces++; re += '(?:'; }
    else if (c === '}' && braces) { braces--; re += ')'; }
    else if (c === ',' && braces) re += '|';
    else re += c.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

const cache = new Map();
const matches = (globs, file) => globs.some((g) => {
  let re = cache.get(g);
  if (!re) cache.set(g, (re = globRe(g)));
  return re.test(file);
});

/** The repo files a script imports directly (`from '../src/x'`, `import('./y')`), as repo paths. */
export function importsOf(script, root = process.cwd()) {
  const path = `scripts/${script}.ts`;
  if (!existsSync(posix.join(root, path))) return [];
  const text = readFileSync(posix.join(root, path), 'utf8');
  const out = new Set();
  for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"`]+)['"]/g)) {
    const base = posix.normalize(posix.join('scripts', m[1]));
    for (const p of [base, `${base}.ts`, `${base}/index.ts`]) {
      if (/\.(m?[jt]s|json)$/.test(p) && existsSync(posix.join(root, p))) { out.add(p); break; }
    }
  }
  return [...out];
}

/** The files a check covers outright (its script, its direct imports, the universe runner). */
export function ownFiles(check, root) {
  return [`scripts/${check.script}.ts`, ...importsOf(check.script, root), ...(check.via ? ['scripts/universe.ts'] : [])];
}

/** Whether a change to `file` needs `check` run. */
export function needs(check, file, own) {
  if (matches(ALWAYS, file) || own.includes(file) || matches(check.covers ?? [], file)) return true;
  if (check.engine === false || matches(CLIENT_ONLY, file)) return false;
  const universe = check.universe ?? check.via ?? 'bayhaven';
  return matches(ENGINE, file) || matches(UNIVERSE_CONTENT[universe] ?? [], file);
}

/** The checks to run (unparked unless `parked`), for these changed files; all of them when `files` is null. */
export function select(files, { parked = false, root = process.cwd() } = {}) {
  return CHECKS.filter((c) => (parked || !c.skip) && (!files || files.some((f) => needs(c, f, ownFiles(c, root)))));
}

/** The files changed since `ref` (from where this branch left it, when git can tell), with the
 *  working tree's own changes; null when git can't tell (then everything runs). */
export function changedSince(ref) {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    let base = ref;
    try { base = git('merge-base', ref, 'HEAD').trim(); } catch { /* shallow CI clone: diff the commits */ }
    const lines = [git('diff', '--name-only', base, 'HEAD'), git('diff', '--name-only', 'HEAD'), git('ls-files', '--others', '--exclude-standard')];
    return [...new Set(lines.join('\n').split('\n').map((s) => s.trim()).filter(Boolean))];
  } catch {
    return null;
  }
}

/** Splits checks into at most `jobs` groups of about equal weight (heaviest first, into the lightest). */
export function shard(checks, jobs) {
  const total = checks.reduce((s, c) => s + (c.weight ?? 1), 0);
  const n = Math.max(1, Math.min(jobs, Math.ceil(total / 4), checks.length));
  const bins = Array.from({ length: n }, () => ({ weight: 0, checks: [] }));
  for (const c of [...checks].sort((a, b) => (b.weight ?? 1) - (a.weight ?? 1))) {
    const bin = bins.reduce((a, b) => (b.weight < a.weight ? b : a));
    bin.weight += c.weight ?? 1;
    bin.checks.push(c);
  }
  return bins.filter((b) => b.checks.length);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const at = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  const ref = at('--changed');
  const files = args.includes('--all') || !ref ? null : changedSince(ref);
  const chosen = select(files);
  const bins = shard(chosen, Number(at('--jobs') ?? 4));
  const matrix = { include: bins.map((b, i) => ({ job: i + 1, checks: b.checks.map(nameOf).join(' ') })) };
  const why = files === null ? 'every check' : `${files.length} changed file(s)`;
  console.error(`${chosen.length} of ${CHECKS.filter((c) => !c.skip).length} checks for ${why}, in ${bins.length} job(s)`);
  for (const m of matrix.include) console.error(`  job ${m.job}: ${m.checks}`);
  console.log(`count=${chosen.length}`);
  console.log(`matrix=${JSON.stringify(matrix)}`);
}
