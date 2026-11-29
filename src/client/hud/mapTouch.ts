// The city map by touch: one finger drags the map, two fingers pinch to zoom (about the point
// between them, which also drags), and a tap that didn't move sets or clears the waypoint, the same
// as a click. Touches are cancelled so the browser never adds the mouse events a tap makes.

export interface MapGestures {
  pan(dx: number, dy: number): void;
  zoomAt(f: number, sx: number, sy: number): void;
  tap(sx: number, sy: number): void;
}

/** A finger counts as having moved (no longer a tap) past this many pixels. */
const SLOP = 8;

export function attachMapTouch(canvas: HTMLCanvasElement, g: MapGestures): void {
  let pts = new Map<number, { x: number; y: number }>();
  let start: { x: number; y: number } | null = null;
  let moved = false;
  const local = (t: Touch) => { const r = canvas.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; };
  const pair = () => { const [a, b] = [...pts.values()]; return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) pts.set(t.identifier, local(t));
    if (pts.size === 1) { start = [...pts.values()][0]; moved = false; } else moved = true; // a second finger is never a tap
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const before = pts.size === 2 ? pair() : null;
    const one = pts.size === 1 ? [...pts.values()][0] : null;
    const next = new Map(pts);
    for (const t of Array.from(e.changedTouches)) if (next.has(t.identifier)) next.set(t.identifier, local(t));
    pts = next;
    if (before && pts.size === 2) {
      const now = pair();
      g.pan(now.mx - before.mx, now.my - before.my);
      if (before.d > 0) g.zoomAt(now.d / before.d, now.mx, now.my);
    } else if (one && pts.size === 1) {
      const p = [...pts.values()][0];
      if (start && Math.hypot(p.x - start.x, p.y - start.y) > SLOP) moved = true;
      if (moved) g.pan(p.x - one.x, p.y - one.y);
    }
  }, { passive: false });

  const end = (e: TouchEvent) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      const p = pts.get(t.identifier);
      pts.delete(t.identifier);
      if (e.type === 'touchend' && p && pts.size === 0 && !moved) g.tap(p.x, p.y);
    }
    if (pts.size === 0) start = null;
  };
  canvas.addEventListener('touchend', end, { passive: false });
  canvas.addEventListener('touchcancel', end, { passive: false });
}
