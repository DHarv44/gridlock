// Grow is a room business. The phone only selects actions the server currently offers.
// Batches travel between placed stations. Inventory products are ordinary contraband.
import { type Batch, type GrowPack, type GrowReply, type GrowRequest, type GrowRow, packId } from '../../shared/grow';
import { ITEMS, itemIndex, PROPERTIES, UNIVERSE } from '../../shared/packs';
import { Mode } from '../../shared/protocol';
import { type Census, type Resident, canWork, onShift, shiftsClash } from './census';
import { homeDoor } from './housing';
import type { Player } from './entities';
import { carried, everything, isGun, stowItem, takeOff } from './items/gear';
import type { Kept, Placements } from './items/placements';
import { textTo } from './missions/cell';
import type { Crews } from './systems/crews';
import { addHeat } from './systems/wanted';
import type { World } from './world';
import { roomAt } from './ai/doors';

const roles = ['Grower', 'Trimmer', 'Runner', 'Guard'] as const;
type Role = typeof roles[number];
interface Hire { id: number; role: Role; k: number; paid: number }
interface Order { id: number; count: number; price: number; until: number; accepted: boolean; min: number }
interface Book {
  owner: string; stock: number[]; staff: Hire[]; crew: boolean; cut: number; price: number;
  regulars: number[]; order?: Order; next: number; sales: number; risk: number; alert?: number;
  float: number; last: number;
}
export type GrowSave = Book[];
type Point = { x: number; y: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const kind = (p: Kept) => ITEMS[p.i].id;
const pot = (p: Kept) => ITEMS[p.i].place?.tag === 'pot';
const day = 1440;
const name = (r: Resident) => r.identity?.name ?? 'Resident ' + r.id;
const available = (r: Resident) => !r.deceased && !r.moved && (r.age ?? 30) >= 21;
const stages = ['Seed', 'Seedling', 'Leafy', 'Flowering', 'Ready'];
const cost = (pl: Player, n: number) => {
  if (pl.cash + pl.bank < n) return false;
  const cash = Math.min(n, pl.cash);
  pl.cash -= cash; pl.bank -= n - cash;
  return true;
};
const noMoney = 'Not enough money.';
const point = (p: Point): [number, number] => [p.x, p.y];
const keyOf = (h: Hire) => 'grow/' + h.k + '/' + h.role;
const shift = (r: Resident, h: Hire) => r.side?.post === keyOf(h) ? r.side : r.job?.post === keyOf(h) ? r.job : undefined;
const clock = (m: number) => (Math.floor(m / 60) % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (m < 720 ? ' AM' : ' PM');

export class Grow {
  private books = new Map<string, Book>();
  private seq = 0;
  private sessions = new WeakMap<Player, { token: number; page: string; owner: string; actions: Set<string> }>();
  private selected = new WeakMap<Player, string>();
  private lastMinute = -1;
  private readonly spec: GrowPack | undefined = UNIVERSE.grow;
  private readonly shops;
  changed: (p: Player) => void = () => {};
  staffChanged: (r: Resident) => void = () => {};

  constructor(private w: World, private places: Placements, private census: Census, private crews: Crews, save?: GrowSave) {
    this.shops = w.city.properties.filter(p => PROPERTIES[p.spec].id === this.spec?.shop);
    for (const b of save ?? []) this.books.set(b.owner, structuredClone(b));
    places.onVacate = (owner, k) => {
      const b = this.books.get(owner);
      if (b) for (const h of [...b.staff]) if (h.k === k) this.fire(b, h);
    };
    if (this.spec) this.display();
  }

  /** Older saves can have workers left behind in a room the player gave up. */
  reconcile(owners: ReadonlyMap<number, string>) {
    for (const b of this.books.values()) {
      const homes = this.places.housing?.homesOf(b.owner) ?? [];
      for (const h of [...b.staff]) {
        const room = this.w.city.interiors[h.k];
        if (room?.property && owners.get(room.place.id) === b.owner) continue;
        if (room?.generic && homes.some(home => home.lot === room.place.lot)) continue;
        this.fire(b, h);
      }
    }
  }

  save(): GrowSave | undefined { return this.books.size ? structuredClone([...this.books.values()]) : undefined; }
  reset(key: string) {
    const b = this.books.get(key);
    if (b) for (const h of [...b.staff]) this.fire(b, h);
    this.books.delete(key);
  }
  private get now() { return this.w.gameDay * day + Math.floor(this.w.gameMinutes); }
  private online(key: string) { return [...this.w.players.values()].find(p => p.ownerKey === key); }
  private resident(id: number) {
    const r = this.census.residents[id - 1];
    return r?.id === id ? r : this.census.residents.find(t => t.id === id);
  }
  private fire(b: Book, h: Hire) {
    const r = this.resident(h.id);
    if (r?.side?.post === keyOf(h)) r.side = null;
    else if (r?.job?.post === keyOf(h)) { r.job = r.side ?? null; r.side = null; }
    if (r) this.staffChanged(r);
    b.staff = b.staff.filter(t => t !== h);
  }
  private working(b: Book, role: Role, k?: number) {
    return b.staff.some(h => {
      const r = this.resident(h.id);
      const job = r && shift(r, h);
      return h.role === role && (k === undefined || k === h.k) && r && job &&
        !r.deceased && !r.moved && !r.ward && onShift(job, this.w.gameMinutes, false);
    });
  }
  private stage(c: Batch) { return Math.min(4, Math.floor(4 * c.progress / this.spec!.varieties[c.seed].minutes)); }
  private display() {
    let dirty = false;
    for (const p of this.places.placed) {
      const c = p.crop;
      const stage = !c ? undefined : c.phase === 'plant' ? this.stage(c) : c.phase === 'packed' ? 6 : 5;
      const wilt = c?.phase === 'plant' && !c.water && stage !== 4 || undefined;
      if (p.stage !== stage || p.wilt !== wilt) { dirty = true; p.stage = stage; p.wilt = wilt; }
    }
    if (dirty) this.places.sendAll();
  }
  private sow(b: Book, p: Kept, seed: number) {
    const v = this.spec!.varieties[seed];
    b.stock[seed]--;
    p.crop = { seed, name: v.name, phase: 'plant', progress: 0, water: 0, thirst: 0, grade: v.grade,
      units: v.yield + (kind(p) === 'fabric_pot' ? 2 : 0), mix: 0 };
  }
  private water(p: Kept) { p.crop!.water = this.spec!.water * (kind(p) === 'fabric_pot' ? 2 : 1); }
  private harvest(c: Batch) {
    c.phase = 'fresh'; c.progress = 0;
    c.grade = Math.max(0, Math.min(4, c.grade - Math.floor(c.thirst / 120)));
  }
  private move(from: Kept, to: Kept, phase: Batch['phase']) {
    to.crop = { ...from.crop!, phase, progress: 0 };
    delete from.crop;
  }
  private roomWork(b: Book, list: Kept[], dt: number) {
    const spec = this.spec!, k = list[0].k;
    const grower = this.working(b, 'Grower', k), trimmer = this.working(b, 'Trimmer', k);
    const lamps = new Map(list.filter(p => p.on !== undefined).map(p => [p.on, p]));
    const R = this.w.city.interiors[k].room;
    for (const p of list) {
      const lamp = lamps.get(p.id);
      if (grower && !p.crop && pot(p) && lamp) {
        const seed = b.stock.findIndex(n => n > 0);
        if (seed >= 0) this.sow(b, p, seed);
      }
      const c = p.crop;
      if (!c) continue;
      if (c.phase === 'plant') {
        const bright = lamp && kind(lamp) === 'grow_panel';
        const window = Math.min(p.x - R.x0, R.x1 - p.x, p.y - R.y0, R.y1 - p.y) <= 1.5;
        const rate = lamp ? (bright ? 1.5 : 1) : window && this.w.gameMinutes >= 360 && this.w.gameMinutes < 1080 ? 0.5 : 0;
        const target = spec.varieties[c.seed].minutes;
        if (c.progress < target) {
          if (grower && c.water <= dt) this.water(p);
          const wet = Math.min(dt, c.water);
          c.water -= wet; c.thirst += dt - wet;
          c.progress = Math.min(target, c.progress + rate * wet);
          if (c.thirst >= spec.wilt) { delete p.crop; continue; }
          if (c.progress === target) {
            if (bright) c.grade = Math.min(4, c.grade + 1);
            const owner = this.online(b.owner);
            if (owner) textTo(owner, 'Grow', c.name + ' is ready at ' + this.w.city.interiors[k].place.name + '.');
          }
        }
        if (grower && c.progress >= target) this.harvest(c);
      } else if (c.phase === 'drying' && (c.progress += dt) >= spec.dry) c.phase = 'dry';
    }
    if (trimmer) for (const p of list) {
      const c = p.crop;
      if (!c || (c.phase !== 'fresh' && c.phase !== 'dry')) continue;
      const fresh = c.phase === 'fresh';
      const to = list.find(t => !t.crop && kind(t) === (fresh ? 'dry_rack' : 'trim_table'));
      if (to) this.move(p, to, fresh ? 'drying' : 'packed');
    }
    return list.some(p => p.crop?.phase === 'plant' && this.stage(p.crop) >= 3) &&
      !list.some(p => kind(p) === 'air_filter') && !this.working(b, 'Guard', k);
  }

  private raid(b: Book) {
    const rooms = new Set<number>();
    for (const p of this.places.placed) if (p.owner === b.owner && p.crop) {
      delete p.crop;
      rooms.add(p.k);
    }
    for (const pl of this.w.players.values()) {
      const me = this.w.peds.get(pl.pid);
      const room = me && roomAt(this.w, me.body.x, me.body.y);
      if (room && rooms.has(this.w.city.interiors.indexOf(room))) addHeat(pl, 15);
    }
    const pl = this.online(b.owner);
    if (pl) textTo(pl, 'Grow', 'Police seized the crops and stock on your equipment. Your gear is still there.');
    b.risk = 0; delete b.alert;
  }
  private runner(book: Book, list: readonly Kept[]) {
    const o = book.order;
    if (!o || o.accepted || this.now < o.until - 450 || this.now >= o.until) return;
    return list.find(p => p.owner === book.owner && p.crop?.phase === 'packed' &&
      p.crop.grade >= o.min && p.crop.units >= o.count && this.working(book, 'Runner', p.k));
  }
  private schedule(b: Book, pl: Player, list: Kept[]) {
    const now = this.now;
    b.regulars = b.regulars.filter(id => { const r = this.resident(id); return r && available(r); });
    if (b.order && !b.regulars.includes(b.order.id)) delete b.order;
    if (b.order && now >= b.order.until) {
      textTo(pl, 'Grow', 'The pickup window closed. Your customer went elsewhere.');
      delete b.order; b.next = now + 120;
    }
    if (!b.order && b.regulars.length && now >= b.next) {
      const r = this.resident(this.w.rng.pick(b.regulars))!;
      const h = this.census.households[r.household - 1];
      const min = Math.min(3, h.means ?? 0);
      const count = b.sales % 3 === 2 ? 3 : 1;
      const price = Math.min(b.price, 95 + min * 30);
      b.order = { id: r.id, count, price, min, accepted: false, until: now + 480 };
      textTo(pl, name(r), 'Can you bring ' + count + ' to my door? $' + price + ' each. Accept in Grow within 8 game hours.');
    }
    const o = b.order;
    if (!o || o.accepted || now < o.until - 420) return;
    const p = this.runner(b, list);
    if (p?.crop) {
      const c = p.crop;
      const paid = this.sale(b, pl, pl, c.grade, c.mix);
      if (!(c.units -= o.count)) delete p.crop;
      textTo(pl, 'Grow', 'Runner delivered for $' + paid + '.');
      this.changed(pl);
    }
  }
  private sale(b: Book, owner: Player, pl: Player, grade: number, mix: number) {
    const o = b.order!, m = this.spec!.mixes[mix];
    const total = (o.price + grade * 7 + m.bonus) * o.count;
    const cut = owner === pl ? 0 : Math.floor(total * b.cut / 100);
    pl.cash += cut; owner.cash += total - cut;
    b.sales++; delete b.order;
    b.next = this.now + [180, 60, 300, 90][mix];
    if (mix === 3 && b.regulars.length < 8) {
      const friend = this.census.residents.find(r => available(r) && !b.regulars.includes(r.id) && r.identity &&
        this.w.city.lots[this.census.households[r.household - 1]?.lot]?.door);
      if (friend) b.regulars.push(friend.id);
    }
    if (owner !== pl) this.changed(owner);
    return total;
  }

  tick() {
    if (!this.spec || this.lastMinute === this.now) return;
    this.lastMinute = this.now;
    if (!this.books.size) return;
    for (const b of this.books.values()) {
      const dt = Math.min(60, Math.max(0, this.now - b.last));
      b.last = this.now;
      const owner = this.online(b.owner);
      for (const h of [...b.staff]) {
        const r = this.resident(h.id);
        if (!r || !available(r) || !shift(r, h)) { this.fire(b, h); continue; }
        if (h.paid < this.w.gameDay) {
          if (b.float < this.spec.wage) {
            this.fire(b, h);
            if (owner) textTo(owner, 'Grow', name(r) + ' quit after missing payroll.');
          } else { b.float -= this.spec.wage; h.paid = this.w.gameDay; }
        }
      }
      const list = this.places.placed.filter(p => p.owner === b.owner);
      const rooms = new Map<number, Kept[]>();
      for (const p of list) { if (!rooms.has(p.k)) rooms.set(p.k, []); rooms.get(p.k)!.push(p); }
      let exposed = false;
      for (const ps of rooms.values()) if (this.roomWork(b, ps, dt)) exposed = true;
      b.risk = Math.min(360, Math.max(0, b.risk + (exposed ? dt : -dt)));
      if (!list.some(p => p.crop)) { delete b.alert; b.risk = 0; }
      if (owner) {
        if (b.risk >= 360 && !b.alert) {
          b.alert = this.now + 120;
          textTo(owner, 'Grow', 'Neighbors called in a complaint. Check Grow to deal with it before the raid.');
        }
        if (b.alert && this.now >= b.alert) this.raid(b);
        this.schedule(b, owner, list);
      }
    }
    this.display();
  }

  handle(pl: Player, m: GrowRequest, result = '') {
    const spec = this.spec, w = this.w, me = w.peds.get(pl.pid);
    if (!spec || !me || me.dead || pl.jailed || pl.down || typeof m.page !== 'string' || (m.action != null && typeof m.action !== 'string')) return;
    const mates = this.crews.mates(pl).filter(t => this.books.get(t.ownerKey)?.crew);
    const owner = mates.find(t => t.ownerKey === this.selected.get(pl)) ?? pl;
    const b = this.books.get(owner.ownerKey), own = owner === pl;
    const page = ['room', 'supplies', 'orders', 'staff', 'crew', 'rivals'].includes(m.page) ? m.page : 'home';
    const session = this.sessions.get(pl);
    const valid = session && session.page === page && session.owner === owner.ownerKey &&
      session.token === m.token && m.action && session.actions.has(m.action);
    const rows: GrowRow[] = [];
    let heading = 'Grow', note = '', perform: (() => string) | undefined;
    const add = (action: string, title: string, detail: string, fn?: () => string, pin?: Point, rename?: boolean) => {
      rows.push({ action, title, detail, pin: pin && point(pin), rename });
      if (valid && action === m.action) perform = fn;
    };
    const pin = (title: string, to: Point) => add('pin', title, Math.round(distance(me.body, to)) + ' m · Set waypoint', undefined, to);
    const foot = pl.mode === Mode.Foot && !me.vehicle;
    const room = foot ? roomAt(w, me.body.x, me.body.y) : undefined;
    const k = room ? w.city.interiors.indexOf(room) : -1;
    const here = this.places.placed.filter(p => p.owner === owner.ownerKey && p.k === k);
    const nearby = here.filter(p => distance(me.body, p) <= 3);
    const site = !!room && (room.property ? owner.owned.includes(room.place.id) :
      room.generic && this.places.rooms(owner).includes(k));
    const all = this.places.placed.filter(p => p.owner === owner.ownerKey && p.crop);
    const start = () => {
      const book: Book = { owner: pl.ownerKey, stock: spec.varieties.map(() => 0), staff: [], crew: false,
        cut: 25, price: 95, regulars: [], next: 0, sales: 0, float: 0, last: this.now, risk: 0 };
      this.books.set(pl.ownerKey, book);
      return 'Operation started. Get gear at a corner store and seeds through Supplies.';
    };
    if (page === 'home' || (!b && page !== 'crew')) {
      if (!b) {
        note = 'Filter Sellow by Can place gear. Start for free, then open Supplies.';
        add('start', 'Start an operation', 'No story mission required', start);
      } else {
        const ready = all.filter(p => p.stage === 4).length;
        note = (own ? 'Your operation' : owner.name + '’s crew') + ' · ' + all.length + ' batches · ' + ready + ' ready';
        add('go:room', 'Workroom', site ? 'Plant, tend and process nearby batches' : 'Enter a room belonging to the operation');
        add('go:supplies', 'Supplies', b.stock.reduce((a,v) => a + v, 0) + ' seeds · Hardware and night market');
        add('go:orders', 'Customers', b.order ? 'Order waiting · ' + (b.order.until - this.now) + ' min left' : b.regulars.length + ' regulars · ' + b.sales + ' sales');
        if (own) add('go:staff', 'Staff', b.staff.length + ' hired · $' + b.float + ' payroll');
        if (own) add('go:rivals', 'Rivals', b.alert ? 'Raid in ' + (b.alert - this.now) + ' min' : 'Exposure ' + Math.floor(b.risk / 3.6) + '%');
        if (all.length) {
          const p = all.find(t => t.stage === 4) ?? all[0];
          pin('Find workroom', w.city.interiors[p.k].place);
        }
      }
      add('go:crew', 'Crew', own ? 'Share or join an operation' : 'Switch back to your operation');
    }
    if (page === 'crew') {
      heading = 'Crew';
      note = 'Invite players from Contacts. Shared work requires the founder in town.';
      if (!own) add('leave', 'Return to my operation', 'Stay in the crew', () => { this.selected.delete(pl); return 'Switched back.'; });
      if (own && b) {
        add('share', b.crew ? 'Close crew access' : 'Open crew access', 'Members can tend crops, take stock and sell', () => {
          b.crew = !b.crew; return b.crew ? 'Crew access enabled.' : 'Access closed.';
        });
        add('cut', 'Crew cut · ' + b.cut + '%', 'Cycle the seller’s share', () => { b.cut = (b.cut + 25) % 125; return 'Crew share changed.'; });
      }
      for (const mate of mates) if (mate !== owner) add('join' + mate.id, 'Join ' + mate.name, 'Work their operation', () => {
        this.selected.set(pl, mate.ownerKey); return 'Working with ' + mate.name;
      });
    } else if (page === 'supplies' && b) {
      heading = 'Supplies';
      const shops = [...this.shops].sort((a, z) => distance(me.body, a) - distance(me.body, z));
      const dealer = this.shops[(w.gameDay + (w.gameMinutes < 360 ? -1 : 0) + this.shops.length) % this.shops.length];
      const open = w.gameMinutes >= 1080 || w.gameMinutes < 360;
      note = 'Buy gear at a corner store. Use Bag to place a pot, lamp, rack and trimming table. Meet the seed dealer outside after 6 PM.';
      if (shops[0]) pin('Hardware · ' + shops[0].name, shops[0]);
      if (dealer) pin((open ? 'Night market' : 'Tonight') + ' · ' + dealer.name, dealer);
      spec.varieties.forEach((v, i) => {
        const can = open && dealer && foot && distance(me.body, dealer) <= 7;
        add('seed' + i, v.name + ' · ' + b.stock[i], '$' + v.price + ' · ' + v.minutes / 60 + 'h · ' + v.yield + ' buds', () => {
          if (!can) return 'Visit the marked door on foot from 6 PM to 6 AM.';
          if (!cost(pl, v.price)) return noMoney;
          b.stock[i]++; return 'Seed added to the operation.';
        });
      });
    } else if (page === 'room' && b) {
      heading = 'Workroom';
      note = !site ? 'Enter a rented or owned interior.' : 'Stand within 3 m. Place gear from Bag. Water pauses when the room server stops.';
      if (site) for (const p of nearby) {
        const c = p.crop, tag = '#' + p.id + ' ', id = String(p.id);
        const station = (type: string) => here.find(q => kind(q) === type && !q.crop);
        if (!c) {
          if (pot(p)) {
            for (const [i, v] of spec.varieties.entries()) if (b.stock[i]) add('sow' + id + '-' + i, tag + 'Plant ' + v.name, b.stock[i] + ' seeds left', () => {
              this.sow(b, p, i); return 'Planted. Water it now.';
            });
            if (!b.stock.some(Boolean)) add('go:supplies', tag + 'Empty pot', 'Get seeds from Supplies');
          }
          continue;
        }
        const grade = spec.grades[c.grade], label = tag + c.name;
        if (c.phase === 'plant') {
          const n = this.stage(c), lamp = here.some(q => q.on === p.id);
          const R = room!.room, window = Math.min(p.x-R.x0,R.x1-p.x,p.y-R.y0,R.y1-p.y) <= 1.5;
          const light = lamp ? 'Lit' : window ? 'Daylight only' : 'Needs lamp';
          if (n < 4) {
            add('water' + id, label + ' · Water', stages[n] + ' · ' + Math.floor(c.progress / spec.varieties[c.seed].minutes * 100) + '% · ' + light + ' · ' + (c.water ? c.water + 'm wet' : 'DRY'), () => {
              this.water(p); return 'Water topped up.';
            });
            if (!c.fed) add('feed' + id, 'Boost ' + tag + '· $15', 'One use · extra yield and grade', () => {
              if (!cost(pl, 15)) return noMoney;
              c.fed = true; c.grade = Math.min(4, c.grade + 1); c.units++; return 'Boosted.';
            });
          } else add('harvest' + id, 'Harvest ' + label, c.units + ' buds', () => { this.harvest(c); return 'Fresh harvest. Move it to an empty rack.'; });
        } else if (c.phase === 'fresh' || c.phase === 'dry') {
          const fresh = c.phase === 'fresh';
          const dest = station(fresh ? 'dry_rack' : 'trim_table');
          add('move' + id, (fresh ? 'Hang ' : 'Trim and bag ') + label, grade + ' · ' + c.units + ' buds', () => {
            if (!dest) return fresh ? 'Place an empty rack in this room.' : 'Place an empty trimming table here.';
            this.move(p, dest, fresh ? 'drying' : 'packed'); return fresh ? 'Drying on the rack.' : 'Packed. Take stock or mix at the table.';
          });
        } else if (c.phase === 'drying') add('refresh', label, 'Drying · ' + (spec.dry - c.progress) + ' game min left');
        else {
          const mix = spec.mixes[c.mix];
          for (const n of [1, 3]) if (c.units >= n) add('take' + id + '-' + n, 'Take ' + (n === 1 ? 'bag' : 'jar') + ' · ' + c.name,
            c.units + ' left · ' + grade + ' · ' + mix.effect, () => {
              if (!stowItem(carried(pl.gear), itemIndex(packId(c.grade, c.mix, n === 3)), 1)) return 'Free a slot in your bag.';
              c.units -= n; if (!c.units) delete p.crop;
              return 'Stock added to Bag. Sell through Customers or visit a pawn shop.';
            });
          if (!c.mix && station('mix_bench')) spec.mixes.forEach((mixer, i) => {
            if (!i) return;
            add('mix' + id + '-' + i, mixer.name + ' · $20', mixer.effect + ' · Name your strain', () => {
              const custom = typeof m.name === 'string' ? m.name.trim().replace(/[^a-zA-Z0-9 '-]/g, '').slice(0, 22) : '';
              if (!custom) return 'Choose a name using letters or numbers.';
              if (!cost(pl, 20)) return noMoney;
              c.mix = i; c.name = custom; return custom + ' · ' + mixer.effect;
            }, undefined, true);
          });
          if (!station('mix_bench') && !c.mix) note = 'Place a mixing bench to create a named strain before collecting bags.';
        }
        add('clear' + id, 'Discard ' + label, 'Permanently clear this batch', () => { delete p.crop; return 'Batch discarded.'; });
      }
      if (site && !rows.length) note = 'Approach a pot or a working station. Buy gear at a corner store and place it from Bag.';
    }
    if (page === 'orders' && b) {
      heading = 'Customers';
      note = 'Give a sample at a resident’s door, then watch Messages. Bags and jars also sell at pawn shops.';
      if (own) add('price', 'Asking price · $' + b.price, 'Cycle price · buyers have budgets', () => {
        b.price = b.price >= 155 ? 75 : b.price + 20; return 'Applies to new orders.';
      });
      const stock = [...everything(pl.gear)].flatMap(({ t }) => {
        if (isGun(t)) return [];
        const match = /^crop_(\d+)_(\d+)(_jar)?$/.exec(ITEMS[t.i].id);
        return match ? [{ t, grade: +match[1], mix: +match[2], size: match[3] ? 3 : 1 }] : [];
      });
      const o = b.order;
      const door = (r: Resident) => homeDoor(w, this.census.households[r.household - 1]);
      const at = (r: Resident) => foot && distance(me.body, door(r)) < 6;
      if (o) {
        const r = this.resident(o.id);
        if (r && available(r) && o.until > this.now) {
          const detail = o.count + ' × $' + o.price + ' · ' + spec.grades[o.min] + '+ · ' + (o.until - this.now) + 'm left';
          if (!o.accepted) add('accept' + o.until, 'Accept · ' + name(r), detail, () => { o.accepted = true; return 'Bring the order to the marked door.'; });
          pin(name(r) + ' · ' + detail, door(r));
          if (o.accepted) add('deliver' + o.until, 'Hand over order', detail, () => {
            if (!at(r)) return 'Approach the door on foot.';
            const product = stock.find(t => t.grade >= o.min && t.size * t.t.n >= o.count && t.size <= o.count);
            if (!product) return 'Bring enough matching bags or a jar of the requested grade.';
            if (!takeOff(pl.gear, product.t.u, o.count / product.size)) return 'Check your bag.';
            const total = this.sale(b, owner, pl, product.grade, product.mix);
            return 'Delivered · $' + total + (own ? '' : ' · your cut ' + b.cut + '%');
          });
        }
      } else if (b.regulars.length) note = 'Next request in ' + Math.max(0, b.next - this.now) + ' game minutes.';
      if (b.regulars.length < 8) {

        // Keep the same leads while travelling. One customer per household.
        const homes = new Set<number>();
        const claimed = new Set([...w.players.values()].flatMap(p => this.books.get(p.ownerKey)?.regulars ?? []));
        for (const r of this.census.residents) {
          if (!available(r) || !r.identity || b.regulars.includes(r.id) || claimed.has(r.id) || !w.city.lots[this.census.households[r.household - 1]?.lot]?.door) continue;
          if (homes.has(r.household)) continue;
          homes.add(r.household);
          if (homes.size > 3) break;
          if (!at(r)) pin('Sample · ' + name(r), door(r));
          else add('sample' + r.id, 'Give one bag · ' + name(r), 'Free sample for a new regular', () => {
            const sample = stock.find(t => t.size === 1);
            if (!sample || !takeOff(pl.gear, sample.t.u, 1)) return 'Bring a bag from your trimming table.';
            b.regulars.push(r.id); this.schedule(b, owner, all);
            return 'New regular · ' + name(r);
          });
        }
      }
    }
    if (page === 'staff' && b && own) {
      heading = 'Staff';
      note = 'Hire in your workroom. Shifts last 8 game hours. Fund wages before midnight.';
      add('fund', 'Payroll · $' + b.float, 'Deposit $120 · $' + spec.wage + ' daily per hire', () => {
        if (!cost(pl, 120)) return noMoney;
        b.float += 120; return 'Wages funded.';
      });
      for (const h of b.staff) {
        const r = this.resident(h.id);
        if (r) add('fire' + h.id, 'Dismiss ' + name(r), h.role + ' · ' + clock(shift(r, h)?.start ?? 0) + (this.working(b,h.role,h.k) ? ' · working' : ' · off duty'),
          () => { this.fire(b,h); return 'Employment ended.'; });
      }
      if (site && here.some(pot)) {
        // In a full-employment city, offer a non-overlapping second shift without replacing anyone's job.
        const job = { lot: room!.place.lot, start: Math.floor(w.gameMinutes), duration: 480, travelMinutes: 30 };
        let r: Resident | undefined, delay = day;
        for (const t of this.census.residents) {
          if (!delay && r) break;
          if (!available(t) || t.side || !t.identity || t.ward || t.job?.role || t.job?.post || (t.age ?? 30) >= 65) continue;
          if (canWork(t)) { r = t; delay = 0; break; }
          if (!t.job) continue;
          const wait = shiftsClash(t.job, job) ? (t.job.start + t.job.duration + 60 - job.start + day) % day : 0;
          if (wait < delay && !shiftsClash(t.job, { ...job, start: (job.start + wait) % day })) {
            r = t; delay = wait;
          }
        }
        job.start = (job.start + delay) % day;
        const duties = ['Tend lit pots and harvest', 'Dry and pack automatically', 'Fill unanswered orders from tables', 'Block sabotage and complaints'];
        if (r) roles.forEach((role, i) => {
          if (b.staff.some(h => h.k === k && h.role === role)) return;
          add('hire' + role + r.id + '-' + k, role + ' · ' + name(r), clock(job.start) + ' · ' + duties[i] + ' · $' + spec.wage, () => {
            if (!cost(pl, spec.wage)) return noMoney;
            const h = { id: r.id, role, k, paid: w.gameDay };
            b.staff.push(h);
            const post = { ...job, title: role, post: keyOf(h) };
            if (r.job) r.side = post; else r.job = post;
            this.staffChanged(r); return name(r) + ' joined as ' + role + '.';
          });
        });
        else note = 'No eligible residents available.';
      }
    }
    if (page === 'rivals' && own && b) {
      heading = 'Rivals';
      note = 'Guard your workroom or install a filter. Visit rivals’ customers to undercut their prices or intercept a delivery.';
      for (const victim of w.players.values()) {
        const target = this.books.get(victim.ownerKey);
        if (victim === pl || !target || this.crews.together(pl, victim)) continue;
        for (const id of target.regulars) {
          const r = this.resident(id);
          if (!r || !available(r)) continue;
          const door = homeDoor(w, this.census.households[r.household-1]);
          const near = foot && distance(me.body, door) < 6;
          const o = target.order;
          const source = o?.id === id ? this.runner(target, this.places.placed) : undefined;
          const poach = b.price < target.price && b.regulars.length < 8 && !b.regulars.includes(id);
          if (!near) {
            if (source || poach) pin((source ? 'Runner · ' : 'Undercut · ') + name(r), door);
            continue;
          }
          if (source?.crop && o && !this.working(target, 'Guard', source.k)) {
            const c = source.crop;
            add('intercept' + victim.id + '-' + o.until, 'Intercept ' + victim.name + '’s delivery', 'Take the shipment · risk a wanted level', () => {
              if (!stowItem(carried(pl.gear), itemIndex(packId(c.grade, c.mix, o.count === 3)), 1)) return 'Bag full.';
              c.units -= o.count;
              if (!c.units) delete source.crop;
              delete target.order;
              target.next = this.now + 180;
              addHeat(pl, 15);
              textTo(victim, 'Grow', 'A rival took your runner’s delivery.');
              return 'Shipment intercepted.';
            });
          }
          if (poach) add('poach' + victim.id + '-' + id, 'Win over ' + name(r), 'Give one bag at your lower asking price', () => {
            const bag = [...everything(pl.gear)].find(({t}) => !isGun(t) && /^crop_\d+_\d+$/.test(ITEMS[t.i].id));
            if (!bag || !takeOff(pl.gear, bag.t.u, 1)) return 'Bring a sample bag.';
            target.regulars = target.regulars.filter(n => n !== id);
            if (target.order?.id === id) delete target.order;
            b.regulars.push(id);
            textTo(victim, 'Grow', name(r) + ' switched to a cheaper supplier.');
            return 'New regular · ' + name(r);
          });
        }
      }
      if (b.alert) add('protect', 'Secure room · $100', 'Raid in ' + (b.alert - this.now) + ' min', () => {
        if (!cost(pl, 100)) return noMoney;
        b.risk = 0; delete b.alert; return 'Complaint resolved.';
      });
      if (foot) for (const p of this.places.placed) {
        if (p.k !== k || !p.crop || p.owner === pl.ownerKey || distance(p, me.body) > 3) continue;
        const target = this.books.get(p.owner), victim = this.online(p.owner);
        if (!target || !victim || this.crews.together(pl, victim) || this.working(target, 'Guard', k)) continue;
        const c = p.crop;
        if (!target.alert) add('tip' + p.id, 'Report ' + victim.name, 'Starts a raid countdown', () => {
          target.alert = this.now + 120;
          textTo(victim, 'Grow', 'Someone reported your operation. Open Rivals to respond.'); return 'Tip sent.';
        });
        add('raid' + p.id, c.phase === 'packed' ? 'Take a rival bag' : 'Sabotage batch', 'Risk a wanted level', () => {
          if (c.phase === 'packed') {
            if (!stowItem(carried(pl.gear), itemIndex(packId(c.grade, c.mix)), 1)) return 'Bag full.';
            if (!--c.units) delete p.crop;
          } else delete p.crop;
          addHeat(pl, 15); textTo(victim, 'Grow', 'A rival hit your workroom.'); return 'Rival operation hit.';
        });
      }
    }
    if (m.action) {
      this.sessions.delete(pl);
      const feedback = perform ? perform() : 'That action changed. Check your location and refresh.';
      if (perform) { this.display(); this.changed(pl); }
      const next = /^(join|leave|start)/.test(m.action) ? 'home' : page;
      this.handle(pl, { t: 'grow', page: next }, feedback);
      return;
    }
    add('refresh', 'Refresh', 'Update location and timers');
    const token = ++this.seq;
    this.sessions.set(pl, { token, page, owner: owner.ownerKey, actions: new Set(rows.map(r => r.action)) });
    pl.send({ t: 'grow', page, heading, note: result || note, rows, token } satisfies GrowReply);
  }
}
