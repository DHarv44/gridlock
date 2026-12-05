// Picks the checks a change needs (scripts/tests/manifest.mjs) and splits them into CI jobs. Plain
// Node with no packages, so CI's planning job runs it before `npm ci`.
//   node scripts/tests/select.mjs --changed <ref> [--jobs N]   GitHub outputs: count, matrix
//   node scripts/tests/select.mjs --all [--jobs N]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ALWAYS, CHECKS, CLIENT_ONLY, ENGINE, ENGINE_ROOTS, UNIVERSE_CONTENT, nameOf } from './manifest.mjs';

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

/** The repo files a file imports directly (`from '../src/x'`, `import('./y')`, `import './z'`), as
 *  repo paths; none when it doesn't exist. */
export function importsOf(path, root = process.cwd()) {
  if (!existsSync(posix.join(root, path))) return [];
  const text = readFileSync(posix.join(root, path), 'utf8');
  const out = new Set();
  for (const m of text.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|^\s*import\s+)['"](\.{1,2}\/[^'"`]+)['"]/gm)) {
    const base = posix.normalize(posix.join(posix.dirname(path), m[1]));
    for (const p of [base, `${base}.ts`, `${base}/index.ts`, base.replace(/\.js$/, '.ts')]) {
      if (/\.(m?[jt]s|json)$/.test(p) && existsSync(posix.join(root, p))) { out.add(p); break; }
    }
  }
  return [...out];
}

/** Every repo file reached by imports from `entries`. */
export function reach(entries, root = process.cwd()) {
  const seen = new Set();
  const stack = [...entries];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    stack.push(...importsOf(f, root));
  }
  return seen;
}

/** The files a check covers outright (its script, its direct imports, the universe runner). */
export function ownFiles(check, root) {
  const script = `scripts/${check.script}.ts`;
  return [script, ...importsOf(script, root), ...(check.via ? ['scripts/universe.ts'] : [])];
}

/** Whether a change to `file` needs `check` run. `unmapped`: the file is code a room runs that no
 *  list names (no check's own files or covers, not ENGINE, no universe's content), so it runs every
 *  engine check: a file nobody listed must never run nothing. */
export function needs(check, file, own, unmapped = false) {
  if (matches(ALWAYS, file) || own.includes(file) || matches(check.covers ?? [], file)) return true;
  if (check.engine === false || matches(CLIENT_ONLY, file)) return false;
  const universe = check.universe ?? check.via ?? 'bayhaven';
  return unmapped || matches(ENGINE, file) || matches(UNIVERSE_CONTENT[universe] ?? [], file);
}

/** Whether some list names `file` (a running check's own files or covers, ENGINE, a universe's
 *  content, or CLIENT_ONLY). A parked check's files don't count: nothing would run for them. */
function mapped(file, owns) {
  return matches(ENGINE, file) || matches(CLIENT_ONLY, file) || matches(Object.values(UNIVERSE_CONTENT).flat(), file)
    || CHECKS.some((c, i) => !c.skip && (owns[i].includes(file) || matches(c.covers ?? [], file)));
}

/** The checks to run (unparked unless `parked`), for these changed files; all of them when `files` is null. */
export function select(files, { parked = false, root = process.cwd() } = {}) {
  const owns = CHECKS.map((c) => ownFiles(c, root));
  let reached = null;
  const unmapped = new Set((files ?? []).filter((f) => {
    if (mapped(f, owns)) return false;
    reached ??= reach(ENGINE_ROOTS, root);
    return reached.has(f);
  }));
  return CHECKS.filter((c, i) => (parked || !c.skip) && (!files || files.some((f) => needs(c, f, owns[i], unmapped.has(f)))));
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
