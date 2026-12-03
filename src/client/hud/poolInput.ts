// The pool cue in your hand (hud/poolCanvas.ts draws it), the way the classic online pool rooms play:
// the cue follows the pointer round the cue ball as you move; press the left button and pull back to
// draw the cue, then push forward or let go to strike (how far back is the power; let go without
// pulling and the aim stays put where it is: click again to free it). The right button turns the cue
// from where it is, by as much as you move round the ball (Shift: finer). The cue ball's face on the
// right: press or drag on it to set where the tip meets the ball. Ball in hand: grab the cue ball and
// drag it where you want it (again, until you shoot). Shooting the 8: click a pocket to call it.
import { placeable, POCKETS, R } from '../../shared/games/pool';
import { barSound } from './barSound';
import { ballsNow, cueBall, myShot, poolUi } from './poolCanvas';
import { spinAt } from './poolHud';

/** How far back (m on the table) a full-power stroke is drawn. */
export const PULL_MAX = 0.32;
/** How long the cue takes to come through to the ball (ms). */
export const STROKE_MS = 90;

type Pt = { x: number; y: number; px: number; py: number };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Strike at this power: the cue comes through, then the shot goes to the server. */
export function stroke(power: number): void {
  if (!myShot() || poolUi.drag || poolUi.stroke || poolUi.pending) return;
  if (poolUi.v?.call && poolUi.call < 0) return;
  poolUi.power = Math.max(0.03, Math.min(1, power));
  poolUi.stroke = { at: performance.now(), from: poolUi.pull || poolUi.power };
}

/** Called every frame: a stroke that's reached the ball is sent. */
export function strokeTick(): void {
  const s = poolUi.stroke;
  if (!s || performance.now() - s.at < STROKE_MS) return;
  poolUi.stroke = null;
  poolUi.pull = 0;
  poolUi.pending = true;
  poolUi.locked = false;
  barSound('cue', poolUi.power + 0.2);
  poolUi.cueAt = performance.now();
  const k = [Math.round(poolUi.spin * 100), Math.round(poolUi.side * 100), poolUi.v?.call ? poolUi.call : -1, poolUi.push ? 1 : 0];
  poolUi.send?.({ op: 'shot', n: Math.round(poolUi.aim * 10000), m: Math.round(poolUi.power * 1000), k });
}

/** The pocket under a point, if any. */
const pocketAt = (p: Pt) => POCKETS.findIndex((q) => Math.hypot(p.x - q.x, p.y - q.y) < q.r + 0.05);
/** Ball in hand, and the point's on the cue ball. */
const onCue = (p: Pt) => { const c = cueBall(); return !!poolUi.v?.hand && !!c && Math.hypot(p.x - (poolUi.drag?.x ?? c[1]), p.y - (poolUi.drag?.y ?? c[2])) < R * 1.8; };

export function bindPool(c: HTMLCanvasElement, toTable: (e: PointerEvent) => Pt): void {
  c.dataset.bound = '1';
  let drag: { kind: 'pull' | 'turn' | 'spin' | 'ball'; x: number; y: number; ang: number; wasLocked: boolean } | null = null;
  const angleTo = (p: { x: number; y: number }) => { const q = cueBall()!; return Math.atan2(p.y - q[2], p.x - q[1]); };
  const setSpin = (p: Pt) => { const s = poolUi.lay && spinAt(poolUi.lay, p.px, p.py, poolUi.bar?.knack); if (s) { poolUi.spin = s.spin; poolUi.side = s.side; } return !!s; };
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => {
    if (!myShot() || poolUi.stroke || poolUi.pending || !cueBall()) return;
    const p = toTable(e);
    if (e.button === 0 && setSpin(p)) { drag = { kind: 'spin', x: p.x, y: p.y, ang: 0, wasLocked: poolUi.locked }; c.setPointerCapture(e.pointerId); return; }
    if (e.button === 0 && poolUi.v?.call && pocketAt(p) >= 0) { poolUi.call = pocketAt(p); poolUi.callSet = true; return; }
    if (e.button === 0 && onCue(p)) {
      drag = { kind: 'ball', x: p.x, y: p.y, ang: 0, wasLocked: poolUi.locked };
      poolUi.drag = { x: p.x, y: p.y };
      c.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button !== 0 && e.button !== 2) return;
    drag = { kind: e.button === 2 ? 'turn' : 'pull', x: p.x, y: p.y, ang: angleTo(p), wasLocked: poolUi.locked };
    poolUi.locked = true;
    poolUi.pull = 0;
    c.setPointerCapture(e.pointerId);
  });
  c.addEventListener('pointermove', (e) => {
    const p = toTable(e);
    poolUi.pointer = p;
    c.style.cursor = drag?.kind === 'ball' ? 'grabbing' : myShot() && onCue(p) ? 'grab' : '';
    if (!myShot() || !cueBall() || poolUi.stroke || poolUi.pending) return;
    if (!drag) { if (!poolUi.locked) poolUi.aim = angleTo(p); return; }
    if (drag.kind === 'spin') { setSpin(p); return; }
    if (drag.kind === 'ball') { poolUi.drag = { x: p.x, y: p.y }; return; }
    if (drag.kind === 'turn') {
      // Round the ball by as much as the pointer went round it since last time.
      const a = angleTo(p);
      poolUi.aim += wrap(a - drag.ang) * (e.shiftKey ? 0.2 : 1);
      drag.ang = a;
      return;
    }
    // Pulling back: how far the pointer's gone back along the cue since the press. Pushed forward
    // again after drawing it, it strikes.
    const back = -((p.x - drag.x) * Math.cos(poolUi.aim) + (p.y - drag.y) * Math.sin(poolUi.aim));
    const pull = Math.max(0, Math.min(1, back / PULL_MAX));
    if (poolUi.pull > 0.08 && pull < poolUi.pull - 0.06) { const power = poolUi.pull; drag = null; stroke(power); return; }
    poolUi.pull = pull;
  });
  const up = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.kind === 'ball') { place(); return; }
    if (d.kind !== 'pull') return;
    if (poolUi.pull > 0.03) { stroke(poolUi.pull); return; }
    // A click without a pull: the aim stays put (or, already held, is freed again).
    poolUi.pull = 0;
    poolUi.locked = !d.wasLocked;
  };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', () => { drag = null; poolUi.pull = 0; poolUi.drag = null; });
  c.addEventListener('pointerleave', () => { poolUi.pointer = null; });
  c.addEventListener('wheel', (e) => { e.preventDefault(); poolUi.power = Math.max(0.03, Math.min(1, poolUi.power - Math.sign(e.deltaY) * 0.04)); }, { passive: false });
}

/** The cue ball let go of: down where it is if it fits (shown there at once), else back where it was. */
function place(): void {
  const d = poolUi.drag, v = poolUi.v;
  poolUi.drag = null;
  if (!d || !v) return;
  const balls = ballsNow().map(([n, x, y]) => ({ n, x, y, on: true }));
  if (!placeable(balls, d.x, d.y, v.hand === 'kitchen')) return;
  poolUi.send?.({ op: 'place', n: Math.round(d.x * 1000), m: Math.round(d.y * 1000) });
  v.balls = v.balls.map((b) => (b[0] === 0 ? [0, d.x, d.y] : b));
}
