// Keyframed motion for the melee swings (render/meleePose.ts, render/fpSwing.ts): a row per key,
// [time 0..1, ...values], sampled along a smooth curve through them (a cubic through each key, its
// slope set by the keys either side), so a swing keeps its speed through the middle of its arc
// instead of slowing to a stop at every key. The first and last keys are at rest (no slope).

/** Keys: each row [t, v1, v2, ...], t rising from 0 to 1. */
export type Keys = readonly (readonly number[])[];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The values at `u` (0..1) into `out` (one fewer than a row). */
export function sampleKeys(keys: Keys, u: number, out: number[]): number[] {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && u > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0];
  const s = h > 0 ? clamp01((u - a[0]) / h) : 1, s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  const p = i > 0 ? keys[i - 1] : null, q = i + 2 < n ? keys[i + 2] : null;
  for (let j = 1; j < a.length; j++) {
    const ma = p ? ((b[j] - p[j]) / (b[0] - p[0])) * h : 0;
    const mb = q ? ((q[j] - a[j]) / (q[0] - a[0])) * h : 0;
    out[j - 1] = h00 * a[j] + h10 * ma + h01 * b[j] + h11 * mb;
  }
  return out;
}

/** Two sets of keys sampled at `u` and mixed, `k` of the way from `a` to `b` (light to heavy). */
export function mixKeys(a: Keys, b: Keys, u: number, k: number, out: number[], tmp: number[]): number[] {
  sampleKeys(a, u, out);
  if (k <= 0.001) return out;
  sampleKeys(b, u, tmp);
  for (let j = 0; j < out.length; j++) out[j] += (tmp[j] - out[j]) * k;
  return out;
}
