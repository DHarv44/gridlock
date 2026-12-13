// The town's kids out in the street (docs/SPRINT.md 24): census children of school age (kidPlaces.ts),
// brought out around each player where their day has them: out front of the school at recess, in
// front of home or in a park after school, on weekends and all summer, out with a parent (who brings
// them: population.ts), and the children's home's kids out front of it. Each is someone: their name,
// their family. What they do out there is kidMinds.ts. They can never be hurt (shared/kids.ts); the
// usual despawn takes them once nobody's near, and they're wherever their day says next time.
import { npcObserved } from '../systems/streamIn';
import { dist } from '../../../shared/math';
import { RULES } from '../../../shared/packs';
import { DIR_VEC, type Dir, type Lot, type Place } from '../../../shared/world/cityTypes';
import { residentView } from '../../censusSnapshot';
import type { Census, Resident } from '../census';
import type { Ped } from '../entities';
import { removePed, spawnPed } from '../factory';
import { inSight } from '../systems/sightLines';
import { roomToWalk } from '../walkers';
import type { World } from '../world';
import { careLot, daytime, inCare, inClass, isKid, kidArch, newHome, placesOf, recess, seedCare } from './kidPlaces';
import { callIn, FELT, grieve, type Kid, scare, stepKid } from './kidMinds';
import { Choir, type KidsOut } from './choir';

/** Around a player (m): where kids are brought out, and at most how many are out there in the
 *  street, in yards and in parks (a school's and the children's home's own kids out front of them
 *  aren't counted: those have their own most). */
const RANGE = 150, MOST = 8;
/** Kids out front of a school at recess, of the children's home, in a park; a family's kids out
 *  playing in front of home (a share of families, changing through the day). */
const AT_SCHOOL = 7, AT_HOME = 4, AT_PARK = 3, OUT_FRONT = 0.3;
/** A parent out walking who has their kid along. */
const ALONG = 0.4;

const hash = (n: number) => { let h = Math.imul(n ^ 0x2c1b3c6d, 0x297a2d39); h ^= h >>> 15; return (Math.imul(h, 0x85ebca6b) ^ (h >>> 13)) >>> 0; };

interface Home { id: number; lot: number; x: number; y: number; kids: Resident[]; school: number }

export class KidLife implements KidsOut {
  /** The children's home's kids out caroling, in season (choir.ts). */
  readonly choir: Choir;
  private kids = new Map<number, Kid>();
  /** Residents out now (a ped each). */
  private out = new Set<Resident>();
  private homes: Home[] = [];
  // Buildings and schools stay put. Membership is still refreshed every game hour.
  private schoolByLot = new Map<number, number>();
  private pupils: Resident[][] = [];
  /** School-age kids by household, and those living at the children's home (as of the hour). */
  private byHouse = new Map<number, Resident[]>();
  private inCare: Resident[] = [];
  private hour = -1;
  /** Deaths already felt (ped ids). */
  private felt = new Set<string>();
  /** Parents already looked at for a kid along (ped ids). */
  private asked = new Set<number>();

  private parks: Lot[];

  constructor(private w: World, private census: Census) {
    seedCare(w, census);
    this.parks = w.city.lots.filter((l) => l.use === 'park');
    this.choir = w.choir = new Choir(w, census, this);
  }

  /** The children's home's kids not out already (choir.ts). */
  carolers(): Resident[] {
    this.index();
    return this.inCare.filter((r) => !this.out.has(r));
  }

  /** One of the Home's kids out at (x, y) (choir.ts), going home to the Home if anything happens. */
  bringOut(r: Resident, x: number, y: number, angle: number): { p: Ped; k: Kid } | undefined {
    const p = this.bring(r, x, y, angle), k = p && this.kids.get(p.id);
    if (!p || !k) return undefined;
    k.safe = careLot(this.w) ?? k.safe;
    return { p, k };
  }

  kidOf(id: number): Kid | undefined { return this.kids.get(id); }

  /** Families with kids, where they live and their nearest school (again each game hour). */
  private index(): void {
    const hour = this.w.gameDay * 24 + Math.floor(this.w.gameMinutes / 60);
    if (hour === this.hour) return;
    this.hour = hour;
    const schools = placesOf(this.w, 'school'), byHouse = new Map<number, Resident[]>();
    for (const r of this.census.residents) {
      const view = residentView(this.census, r);
      if (!isKid(view)) continue;
      const family = byHouse.get(view.household);
      if (family) family.push(r); else byHouse.set(view.household, [r]);
    }
    this.homes = [];
    this.byHouse = byHouse;
    const care = careLot(this.w);
    this.inCare = [];
    this.pupils = schools.map(() => []);
    for (const [id, kids] of byHouse) {
      const h = this.census.households[id - 1];
      if (h.lot === care) { this.inCare.push(...kids); continue; }
      if (h.gone) continue;
      const r = this.w.city.lots[h.lot].rect, x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2;
      let school = this.schoolByLot.get(h.lot);
      if (school === undefined) {
        school = -1;
        let sd = Infinity;
        for (let i = 0; i < schools.length; i++) {
          const d = dist(schools[i].x, schools[i].y, x, y);
          if (d < sd) { sd = d; school = i; }
        }
        this.schoolByLot.set(h.lot, school);
      }
      if (school >= 0) this.pupils[school].push(...kids);
      this.homes.push({ id, lot: h.lot, x, y, kids, school });
    }
  }

  /** Twice a second: each kid's mind, kills felt nearby, and those gone inside let go. */
  update(): void {
    const w = this.w;
    this.choir.update();
    if (!this.kids.size) { this.felt.clear(); return; }
    for (const [id, k] of this.kids) {
      const p = w.peds.get(id);
      const arrived = p?.commute && p.arrivedAt === p.commute.lot;
      if (!p || arrived || !stepKid(w, k, p, () => this.homeFor(k))) {
        if (p && !arrived && npcObserved(w, p.body.x, p.body.y)) {
          callIn(w, k, p);
          continue;
        }
        if (p) removePed(w, p);
        this.kids.delete(id);
        this.out.delete(k.r);
        continue;
      }
      if (k.mode === 'grief') continue;
      if (k.mode === 'play' && !(daytime(w) && (k.recess ? recess(w) : !inClass(w)))) callIn(w, k, p);
      // A death nearby: a parent's, to their side; anyone's, crying and away.
      w.pedsNear(p.body.x, p.body.y, FELT, (o) => {
        const seen = `${o.id}/${id}`;
        if (!o.dead || o.spec.child || this.felt.has(seen)) return;
        this.felt.add(seen);
        if (o.resident?.household === k.r.household && !w.statics.raycast(p.body.x, p.body.y, o.body.x, o.body.y, 1)) grieve(w, k, p, o);
        else if (k.mode !== 'home') scare(w, k, p);
      });
    }
    if (this.felt.size > 4096) this.felt.clear();
  }

  /** Where a kid goes when they get up off a parent's body: home to whoever's left there, else to
   *  their kin or the children's home (kidPlaces.ts newHome). */
  private homeFor(k: Kid): number {
    const h = this.census.households[k.r.household - 1];
    const left = this.census.residents.some((r) => r.household === h.id && !r.deceased && !r.moved && (r.age ?? 18) >= 18);
    const to = left ? h.id : newHome(this.w, this.census, h);
    return to ? this.census.households[to - 1].lot : h.lot;
  }

  /** A parent just out in the street (population.ts): now and then their kid's along. */
  along(parent: Ped): void {
    const w = this.w, r = parent.resident;
    if (!r || this.asked.has(parent.id) || !daytime(w) || inClass(w) || parent.vehicle || parent.collectingVin || parent.busTrip || parent.railTrip) return;
    this.asked.add(parent.id);
    if (this.asked.size > 4096) this.asked.clear();
    if ((r.age ?? 0) < 18 || hash(parent.id) % 1000 >= ALONG * 1000) return;
    this.index();
    const kid = this.byHouse.get(r.household)?.find((o) => isKid(o) && !this.out.has(o));
    if (!kid || !roomToWalk(w)) return;
    const p = this.bring(kid, parent.body.x - Math.cos(parent.body.angle) * 0.7, parent.body.y - Math.sin(parent.body.angle) * 0.7, parent.body.angle);
    if (!p) return;
    const k = this.kids.get(p.id)!;
    k.mode = 'follow';
    k.parent = parent.id;
  }

  /** Around a player at (x, y): their kids out where their day has them. */
  keep(x: number, y: number): void {
    const w = this.w;
    if (!daytime(w) || kidArch(w, false) < 0) return;
    this.index();
    this.choir.keep(x, y);
    if (!roomToWalk(w)) return;
    const slot = Math.floor(w.gameMinutes / 90);
    // At recess, out front of the school: its kids.
    const schools = placesOf(w, 'school'), care = placesOf(w, 'childrens_home')[0];
    if (recess(w)) {
      schools.forEach((s, i) => {
        if (dist(s.x, s.y, x, y) < RANGE) this.fill(s, AT_SCHOOL, this.pupils[i], 6);
      });
      return;
    }
    if (inClass(w)) return;
    // The children's home's kids, out front of it.
    if (care && dist(care.x, care.y, x, y) < RANGE) {
      this.fill(care, AT_HOME, this.inCare, 5);
      // Give a pair a chance to come out together before ambient walkers
      // fill the remaining district capacity. Each spawn still checks sight.
      if (roomToWalk(w) && this.countAt(care.x, care.y, 11, care.lot) < 2) this.fill(care, AT_HOME, this.inCare, 5);
    }
    let near = 0;
    for (const [id, k] of this.kids) {
      const p = w.peds.get(id);
      if (p && dist(p.body.x, p.body.y, x, y) < RANGE && !(care && k.anchor.x === care.x && k.anchor.y === care.y)) near++;
    }
    if (near >= MOST) return;
    // Playing in front of home, a share of families at a time.
    for (const h of this.homes) {
      if ((h.x - x) ** 2 + (h.y - y) ** 2 > RANGE ** 2 || hash(h.id * 31 + slot + w.gameDay * 17) % 1000 >= OUT_FRONT * 1000) continue;
      const kid = h.kids.find((r) => !this.out.has(r));
      if (!kid) continue;
      const lot = w.city.lots[h.lot], b = lot.building?.rect, r = lot.rect;
      // The yard: the lot's open ground between the house and the street.
      const [fx, fy] = lot.front >= 0 ? DIR_VEC[lot.front as Dir] : [0, 0];
      const at = { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, r: 2.5 };
      if (b) {
        at.x = fx > 0 ? (b.x1 + r.x1) / 2 : fx < 0 ? (r.x0 + b.x0) / 2 : at.x;
        at.y = fy > 0 ? (b.y1 + r.y1) / 2 : fy < 0 ? (r.y0 + b.y0) / 2 : at.y;
      }
      if (this.spawnAt(kid, at, h.lot)) return;
    }
    // In the park, the kids from around there.
    for (const lot of this.parks) {
      const cx = (lot.rect.x0 + lot.rect.x1) / 2, cy = (lot.rect.y0 + lot.rect.y1) / 2;
      if (dist(cx, cy, x, y) > RANGE || this.countAt(cx, cy, 25) >= AT_PARK) continue;
      let kid: Resident | undefined;
      for (const home of this.homes) {
        if ((home.x - cx) ** 2 + (home.y - cy) ** 2 >= 500 ** 2) continue;
        kid = home.kids.find(r => !this.out.has(r));
        if (kid) break;
      }
      if (kid && this.spawnAt(kid, { x: cx, y: cy, r: Math.min(8, (lot.rect.x1 - lot.rect.x0) / 3) }, this.census.households[kid.household - 1].lot)) return;
    }
  }

  private countAt(x: number, y: number, r: number, anchorLot?: number): number {
    let n = 0;
    for (const [id, kid] of this.kids) {
      if (anchorLot !== undefined && kid.safe !== anchorLot) continue;
      const p = this.w.peds.get(id);
      if (p && dist(p.body.x, p.body.y, x, y) < r) n++;
    }
    return n;
  }

  /** Kids out front of a place (a school, the children's home): up to `most`, playing about its door
   *  (a few tries: half the ground about a door is the building). */
  private fill(place: Place, most: number, from: Resident[], r: number): void {
    // The home shares its street with other families. Neighbours playing
    // nearby don't fill places reserved for the home's own residents.
    if (this.countAt(place.x, place.y, r + 6, place.verb === 'childrens_home' ? place.lot : undefined) >= most) return;
    const kid = from.find((o) => !this.out.has(o));
    if (!kid) return;
    for (let t = 0; t < 4; t++) {
      const p = this.spawnAt(kid, { x: place.x, y: place.y, r }, place.lot);
      if (p) { this.kids.get(p.id)!.recess = place.verb === 'school'; return; }
    }
  }

  /** A kid out playing around `at`, where nobody sees them appear; `safe`: where they run when scared. */
  private spawnAt(r: Resident, at: { x: number; y: number; r: number }, safe: number): Ped | undefined {
    const w = this.w, a = w.rng.next() * Math.PI * 2, d = w.rng.next() * at.r;
    const x = at.x + Math.cos(a) * d, y = at.y + Math.sin(a) * d;
    if (w.map.isWater(x, y) || w.statics.resolveCircle({ x, y }, 0.3)) return undefined;
    if (w.nearestPlayerDist2(x, y) < RULES.spawnRadius[0] ** 2 && inSight(w, x, y)) return undefined;
    const p = this.bring(r, x, y, a);
    if (p) { const k = this.kids.get(p.id)!; k.anchor = { ...at }; k.safe = safe; }
    return p;
  }

  private bring(r: Resident, x: number, y: number, angle: number): Ped | undefined {
    const w = this.w, care = inCare(w, this.census, r), arch = kidArch(w, care);
    if (arch < 0) return undefined;
    const p = spawnPed(w, arch, x, y, angle);
    p.npcName = r.identity?.name ?? p.npcName;
    p.npcGender = r.identity?.gender ?? p.npcGender;
    const lot = this.census.households[r.household - 1].lot;
    this.kids.set(p.id, { r, mode: 'play', anchor: { x, y, r: 3 }, parent: 0, body: 0, until: 0, safe: lot, side: 0.5 });
    this.out.add(r);
    return p;
  }
}
