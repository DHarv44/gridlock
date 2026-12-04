// How a cabinet's game looks (one file each in client/arcade, listed in client/arcade/index.ts; its
// rules in shared/arcade). `draw` paints the game's state onto its own screen, in its own pixels;
// the cabinet (client/arcade/screen.ts) adds the attract mode, the coin-up and the initials.

export interface ArcadeLook<S = unknown> {
  /** `hi`: the cabinet's top score, for the game's own score line. */
  draw(g: CanvasRenderingContext2D, s: S, hi: number): void;
}
