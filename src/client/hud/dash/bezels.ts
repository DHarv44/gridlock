// The dash screen's bezels (a pack picks one per vehicle: VehicleSpec.dash): what the CarPal screen
// is set into in that kind of vehicle, from a cheap car's small head unit to a police cruiser's
// rugged laptop or a helicopter's cockpit display. Each is a frame (dash.css `bz-<id>`), a screen
// shape, and the hardware around it: knobs, a status strip (lamps and readouts, not buttons).

/** The screen's shape and size: a small head unit, a wide dash screen, a very wide floating one, a
 *  4:3 tablet on a mount, a phone clamped to handlebars, a squarish cockpit display. */
export type ScreenShape = 'compact' | 'wide' | 'ultra' | 'tablet' | 'phone' | 'mfd';

export interface Bezel {
  shape: ScreenShape;
  /** Printed on the frame. */
  badge?: string;
  /** Knobs either side (volume, tune), as a head unit has. */
  knobs?: boolean;
  /** Soft keys along the sides (a cockpit display). */
  softkeys?: boolean;
  /** A strip of lamps and readouts under the screen: [label, lit][] (a taxi's HIRED, an ambulance's EN ROUTE). */
  strip?: [string, boolean][];
}

export const BEZELS: Record<string, Bezel> = {
  economy: { shape: 'compact', knobs: true },
  standard: { shape: 'wide' },
  sport: { shape: 'wide', badge: 'GT' },
  hyper: { shape: 'ultra' },
  luxury: { shape: 'wide', knobs: true },
  classic: { shape: 'compact', knobs: true, badge: 'BASSLINE 2000' },
  utility: { shape: 'wide', knobs: true },
  fleet: { shape: 'tablet', badge: 'FLEET UNIT 14' },
  trucker: { shape: 'tablet', strip: [['ON DUTY', true], ['DRIVING', true], ['HOS 6:40', false]] },
  mdt: { shape: 'tablet', badge: 'MDT', strip: [['LIGHTS', false], ['SIREN', false], ['RADIO', true], ['GPS', true]] },
  rescue: { shape: 'wide', strip: [['EN ROUTE', true], ['ON SCENE', false], ['TRANSPORT', false], ['AVAILABLE', false]] },
  cab: { shape: 'compact', strip: [['HIRED', false], ['FARE $0.00', true], ['EXTRAS $0.00', true]] },
  transit: { shape: 'wide', strip: [['ROUTE 7', true], ['STOP REQUESTED', false]] },
  military: { shape: 'tablet', badge: 'MIL-STD-810', strip: [['BLACKOUT', false], ['COMMS', true]] },
  vendor: { shape: 'compact', badge: '♥ SOFT SERVE ♥' },
  moto: { shape: 'phone' },
  marine: { shape: 'mfd', badge: 'CHARTMASTER 9', knobs: true },
  avionics: { shape: 'mfd', badge: 'MFD 1', softkeys: true },
};
