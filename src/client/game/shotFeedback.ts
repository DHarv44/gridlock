// All pellets keep their tracer; firing audio and model/camera impulses happen once per discharge.
export function firstDischarge(event: readonly number[], seen: Set<number>): boolean {
  const id = event[13];
  if (!id) return true; // non-hitscan effects without a discharge ID retain their existing presentation
  if (seen.has(id)) return false;
  seen.add(id); return true;
}
