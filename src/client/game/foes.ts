// Who's been fighting you lately: anyone whose shot or blow landed on you (game/fxRouter.ts). Nobody
// offers to talk to them for a while after (game/faceTalk.ts).

/** How long (ms) someone stays a foe after their last hit on you. */
const FOE_MS = 12_000;
const lastHit = new Map<number, number>();

export function markFoe(pid: number): void {
  if (pid) lastHit.set(pid, performance.now());
}

export function isFoe(pid: number): boolean {
  const t = lastHit.get(pid);
  if (t === undefined) return false;
  if (performance.now() - t < FOE_MS) return true;
  lastHit.delete(pid);
  return false;
}
