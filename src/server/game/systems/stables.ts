// Behind closed stall fronts the horse is shown to nearby players but isn't a loose
// physics body. Its VIN, condition, tack and owner stay in the room's vehicle registry.
import { VEHICLES } from '../../../shared/packs';
import { EK, Mode } from '../../../shared/protocol';
import { tackCode } from '../../../shared/tack';
import { barnStalls } from '../../../shared/world/barnLayout';
import type { Place } from '../../../shared/world/cityTypes';
import type { GroundsRoom } from '../../../shared/world/grounds';
import type { Player, Vehicle } from '../entities';
import { removeVehicle } from '../factory';
import type { Registration } from '../vehicleRegistry';
import type { World } from '../world';
import { horseWithYou } from './tackStore';

export interface Stall {
  x: number; y: number; angle: number;
  ownerHorse?: Registration;
  overnight?: Vehicle;
  row?: number[];
}
interface Barn { room: GroundsRoom; stalls: Stall[] }

export class Stables {
  readonly barns = new Map<number, Barn>();
  private order = 0;

  constructor(private w: World) {
    for (const g of w.city.grounds ?? []) {
      const room = g.rooms?.find(r => r.layout === 'barn');
      if (g.kind === 'ranch' && room) this.barns.set(g.place, { room, stalls: barnStalls(room) });
    }
  }

  private display(s: Stall, type: number, color: number, tack?: Registration['tack']): void {
    // A separate snapshot id prevents interpolation through a closed stall door.
    s.row = [this.w.id(), EK.Veh, type, s.x, s.y, s.angle, color, 0, 0, s.angle, 0, 0, 0, 0];
    if (tack) s.row.push(tackCode(tack));
  }

  /** Reconnect the saved VIN to the exact bay. Invalid old assignments remain ordinary storage. */
  restore(r: Registration): void {
    if (!r.stable) return;
    const { place, bay, order } = r.stable, s = this.barns.get(place)?.stalls[bay];
    const type = VEHICLES.findIndex(v => v.id === r.model);
    if (!s || !Number.isInteger(bay) || s.ownerHorse || !r.stored || r.boxedIn || !r.owner.startsWith('player:') ||
        !VEHICLES[type]?.comesWhenCalled || !Number.isSafeInteger(order)) { delete r.stable; return; }
    this.order = Math.max(this.order, order);
    s.ownerHorse = r;
    delete s.overnight;
    this.display(s, type, r.color, r.tack);
  }

  release(r: Registration): void {
    if (!r.stable) return;
    const s = this.barns.get(r.stable.place)?.stalls[r.stable.bay];
    if (s?.ownerHorse === r) { delete s.ownerHorse; delete s.row; }
    delete r.stable;
  }

  board(pl: Player, place: Place): string | null {
    const w = this.w, p = w.peds.get(pl.pid), barn = this.barns.get(place.id);
    if (!barn || !place.counter || !p || p.dead || pl.down || p.vehicle || pl.mode !== Mode.Foot ||
        Math.hypot(p.body.x - place.counter.x, p.body.y - place.counter.y) > 3.5) return 'Visit the tack counter on foot.';
    const v = horseWithYou(w, pl, p, place), r = v && w.registry.get(v);
    if (!v || !r || r.owner !== 'player:' + pl.ownerKey || r.taken || r.holder || v.wrecked ||
        v.seats.some(Boolean) || (v.ledBy && v.ledBy !== pl.id)) return 'Bring your own unridden horse to the barn.';
    const { x, y, along, out } = barn.room, dx = v.body.x - x, dy = v.body.y - y;
    if (Math.abs(dx * along.x + dy * along.y) > 12.9 || Math.abs(dx * out.x + dy * out.y) > 1.9)
      return 'Leave your horse in the barn aisle, then return to the tack counter.';
    const bay = barn.stalls.findIndex(s => !s.ownerHorse);
    if (bay < 0) return 'Every stall here is taken.';
    const s = barn.stalls[bay];
    removeVehicle(w, v, true);
    w.registry.clearParking(r);
    r.stored = true;
    r.stable = { place: place.id, bay, order: ++this.order };
    r.at = { x: s.x, y: s.y };
    r.angle = s.angle;
    this.restore(r);
    pl.mount = 0;
    if (pl.garageCar === v.id) pl.garageCar = 0;
    w.notify('info', v.spec.name + ' · ' + place.name + ' · Stall ' + (bay + 1) + '. Whistle to call it back.', pl);
    return null;
  }

  /** Hold the paddock's actual animal overnight. Its fixed spawn returns it at dawn. */
  overnight(place: number, v: Vehicle): Stall | undefined {
    const stalls = this.barns.get(place)?.stalls;
    if (!stalls) return;
    for (let i = stalls.length - 1; i >= 0; i--) {
      const s = stalls[i];
      if (s.row) continue;
      s.overnight = v;
      this.display(s, v.type, v.color);
      return s;
    }
  }
}
