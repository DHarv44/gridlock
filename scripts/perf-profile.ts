// Sums self time per function (and per file) in a V8 .cpuprofile: Node's --cpu-prof or a Chrome
// DevTools performance profile saved as .cpuprofile (docs/PERF-BASELINE.md).
// `npx tsx scripts/perf-profile.ts <file.cpuprofile> [fromFraction=0] [top=30]`
// fromFraction skips the start of the recording (boot), e.g. 0.5 keeps the second half.
import { readFileSync } from 'node:fs';

type Node = { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] };
const [file, fromArg = '0', topArg = '30'] = process.argv.slice(2);
if (!file) throw new Error('Give a .cpuprofile file.');
const prof = JSON.parse(readFileSync(file, 'utf8')) as { nodes: Node[]; samples: number[]; timeDeltas: number[] };
const byId = new Map(prof.nodes.map(n => [n.id, n]));
const times: number[] = [];
let t = 0;
for (const d of prof.timeDeltas) times.push(t += d);
const from = times[times.length - 1] * Number(fromArg);
const self = new Map<string, number>(), files = new Map<string, number>();
let total = 0;
for (let i = 1; i < prof.samples.length; i++) {
  if (times[i] < from) continue;
  const dt = times[i] - times[i - 1];
  const n = byId.get(prof.samples[i])!;
  const f = n.callFrame;
  const short = f.url.replace(/^.*\/(src|node_modules)\//, '$1/').replace(/\?.*$/, '');
  const key = `${f.functionName || '(anon)'} ${short}:${f.lineNumber + 1}`;
  self.set(key, (self.get(key) ?? 0) + dt);
  files.set(short || f.functionName, (files.get(short || f.functionName) ?? 0) + dt);
  total += dt;
}
const show = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n)
  .forEach(([k, v]) => console.log(`${(100 * v / total).toFixed(1).padStart(5)}%  ${(v / 1000).toFixed(0).padStart(6)} ms  ${k}`));
// With a fourth argument (a function name), also who calls it: its self time split by caller chain (2 up).
const parent = new Map<number, Node>();
for (const n of prof.nodes) for (const c of n.children ?? []) parent.set(c, n);
const callers = new Map<string, number>(), want = process.argv[5];
if (want) for (let i = 1; i < prof.samples.length; i++) {
  if (times[i] < from) continue;
  const n = byId.get(prof.samples[i])!;
  if (n.callFrame.functionName !== want) continue;
  const p1 = parent.get(n.id), p2 = p1 && parent.get(p1.id);
  const key = [p2, p1].map(p => p?.callFrame.functionName || '(anon)').join(' > ');
  callers.set(key, (callers.get(key) ?? 0) + times[i] - times[i - 1]);
}
console.log(`sampled ${(total / 1e6).toFixed(1)} s\n-- self time by function`);
show(self, Number(topArg));
console.log('-- self time by file');
show(files, 20);
if (want) { console.log(`-- callers of ${want}`); show(callers, 12); }
