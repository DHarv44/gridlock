// Riding in the back of a pickup: the seats in its open load bed (VehicleSpec.bed) come after the
// cab's `seats`. Only players take them, and only once the cab's full (server systems/players.ts);
// everyone else fills the cab and no more. Out in the open there, they're seen sitting by everyone
// (client render/seated.ts), shoot by a passenger's rules, kneeling up at the side (shared/sim/
// leanOut.ts), and take what an open top's people take: shots and knocks reach them.
import type { VehicleSpec } from '../packs';

/** The cab's seats (always at least the driver's). */
export const cabSeats = (spec: VehicleSpec): number => Math.max(1, spec.seats);

/** Every seat, the cab's and the bed's. */
export const seatCount = (spec: VehicleSpec): number => cabSeats(spec) + (spec.bed?.length ?? 0);

/** Where seat `seat` is in the bed (undefined: it's in the cab). */
export const bedSpot = (spec: VehicleSpec, seat: number): NonNullable<VehicleSpec['bed']>[number] | undefined =>
  spec.bed && seat >= cabSeats(spec) ? spec.bed[seat - cabSeats(spec)] : undefined;

/** Is seat `seat` out in the open, where shots and knocks reach whoever's in it? */
export const exposed = (spec: VehicleSpec, seat: number): boolean => !!spec.openTop || !!bedSpot(spec, seat);
