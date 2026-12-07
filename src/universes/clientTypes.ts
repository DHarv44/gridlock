/** A universe's browser-only assets (its folder's client.ts exports one as ASSETS). */
export interface ClientAssets {
  /** Draco glb of its vehicles / weapons (art/build.py); without one the packs' box models are drawn. */
  vehiclesGlb?: string;
  weaponsGlb?: string;
  /** Voiced lines: an import.meta.glob of its *.ogg clips (file name = line id) to their URLs. */
  voice: Record<string, string>;
  /** How each kind of dash (VehicleSpec.dash) draws its instrument cluster (client render/dashFace.ts). */
  dashFaces?: Record<string, DashFaceSpec>;
}

/** An instrument cluster: its dials left to right (`speed` in the selected units to past the top speed, `revs` to
 *  `revMax` thousand with the red from `redline`, `temp` the engine's heat, `air` a truck's brake
 *  air), a digital readout in the middle or not, and its colors. `digital`: no needles at all, just
 *  the readout and a bar for the revs. `screen`: a line along the bottom (the radio, or a fixed
 *  legend such as a taxi's FOR HIRE). */
export interface DashFaceSpec {
  dials: ('speed' | 'revs' | 'temp' | 'air')[];
  revMax?: number; redline?: number;
  readout?: boolean; digital?: boolean;
  face: string; ink: string; dim: string; needle: string; accent: string;
  font?: string;
  screen?: 'radio' | string;
  /** The head unit (render/radioFace.ts): a screen with the station's name (the default), or an old
   *  radio's lit `dial` with the needle on the station. */
  radio?: 'screen' | 'dial';
}
