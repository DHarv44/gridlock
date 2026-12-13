// Only the fault location, outcome and donated parts belong in the room save.
// A carrier is a live connection. If it goes away the job returns to its pickup.
import { dist } from '../../../shared/math';
import { itemIndex, pedIndex, RADIO, SERVICES, UNIVERSE } from '../../../shared/packs';
import type { SalvageMark } from '../../../shared/protocol';
import type { Ped, Player } from '../entities';
import { removePed, spawnPed } from '../factory';
import { everything, takeOff } from '../items/gear';
import { setTask } from '../ai/tasks';
import { interruptCommute } from '../ai/commute';
import type { World } from '../world';
import { unitOf, wake } from './roverMinds';
import { speak } from './roverTalk';

interface Run {
  stalled?: Ped; carrier?: Player; keeper?: Ped; yard?: { x: number; y: number };
  keeperBack?: number;
}
const runs = new WeakMap<World, Run>();
function run(w: World): Run {
  let r = runs.get(w);
  if (!r) {
    const place = w.city.services.find(p => SERVICES[p.spec].id === UNIVERSE.salvageStory?.yard);
    runs.set(w, r = { yard: place });
  }
  return r;
}
function stand(p: Ped, x: number, y: number, doing: string) {
  interruptCommute(p);
  delete p.commute;
  p.ai!.post = { x, y, angle: p.body.angle, doing };
  setTask(p, 'stand');
}
export function stallCourier(w: World, p: Ped) {
  const s = UNIVERSE.salvageStory;
  if (!s || w.salvage || !run(w).yard) return;
  const { x, y } = p.body;
  w.salvage = { phase: 'pickup', x, y, deliveries: 0 };
  removePed(w, p);
  keepSalvage(w);
  w.notify('info', s.dispatch);
  w.onSalvage();
}
export function salvageMark(w: World, pl: Player): SalvageMark | undefined {
  const s = UNIVERSE.salvageStory, state = w.salvage;
  if (!s || state?.phase !== 'pickup') return;
  const r = run(w);
  if (!r.carrier) return { x: state.x, y: state.y, label: s.pickup };
  if (r.carrier === pl && r.yard) return { x: r.yard.x, y: r.yard.y, label: s.destination };
}

export function keepSalvage(w: World) {
  const s = UNIVERSE.salvageStory, state = w.salvage;
  if (!s || !state) return;
  const r = run(w), yard = r.yard;
  if (!yard) return;
  if (state.phase === 'pickup') {
    const pl = r.carrier, me = pl && w.peds.get(pl.pid);
    if (pl && (w.players.get(pl.id) !== pl || !me || me.dead || pl.jailed || pl.down)) delete r.carrier;
    if (r.stalled?.dead) { r.stalled.persistent = false; delete r.stalled; }
    if (!r.carrier && (!r.stalled || !w.peds.has(r.stalled.id))) {
      const p = r.stalled = spawnPed(w, pedIndex(s.unit), state.x, state.y);
      p.persistent = true;
      p.npcName = p.spec.name;
      stand(p, state.x, state.y, s.pickup);
    }
  }
  if (r.keeper?.dead) { r.keeper.persistent = false; delete r.keeper; r.keeperBack = w.time + 30; }
  if ((!r.keeper || !w.peds.has(r.keeper.id)) && w.time >= (r.keeperBack ?? 0)) {
    const p = r.keeper = spawnPed(w, pedIndex(s.keeper), yard.x, yard.y);
    p.npcName = p.spec.name;
    p.persistent = true;
    stand(p, yard.x, yard.y, p.spec.name);
  }
  if (r.keeper && (r.keeper.ai?.task === 'wander' || r.keeper.ai?.task === 'none')) stand(r.keeper, yard.x, yard.y, r.keeper.spec.name);
  if (state.phase !== 'awake') return;
  const u = unitOf(w), p = u.id && w.peds.get(u.id);
  if (!p || p.dead) { delete u.following; return; }
  for (const player of w.players.values()) {
    const rider = w.peds.get(player.pid);
    const car = rider?.vehicle && w.vehicles.get(rider.vehicle);
    if (car && car.radio !== undefined && car.radio >= 0 && car.radio < RADIO.length &&
        dist(car.body.x, car.body.y, p.body.x, p.body.y) < 12) u.phrase = s.slang[car.radio % s.slang.length];
  }
  const pl = u.following;
  if (!pl) return;
  const me = w.peds.get(pl.pid);
  if (w.players.get(pl.id) !== pl || !me || me.dead || me.vehicle || dist(me.body.x, me.body.y, p.body.x, p.body.y) > 32) {
    delete u.following;
    p.persistent = false;
    return;
  }
  if (dist(me.body.x, me.body.y, p.body.x, p.body.y) > 2.4) stand(p, me.body.x, me.body.y, s.follow);
}

export function salvageTalk(w: World, pl: Player, p: Ped): boolean {
  const s = UNIVERSE.salvageStory, state = w.salvage;
  if (!s || !state) return false;
  const r = run(w);
  if (p === r.stalled && state.phase === 'pickup' && !r.carrier) {
    r.carrier = pl;
    delete r.stalled;
    removePed(w, p);
    w.notify('info', s.destination, pl);
    return true;
  }
  if (p === r.keeper) {
    const say = (line: string) => speak(w, p, line, undefined, '#f6bc62');
    if (state.phase === 'pickup' && pl === r.carrier) {
      delete r.carrier;
      w.salvage = { ...state, phase: 'awake' };
      const gate = w.city.grounds?.find(g => g.kind === 'junkyard')?.gate ?? p.body;
      const q = spawnPed(w, pedIndex(s.unit), gate.x, gate.y);
      q.npcName = q.spec.name;
      unitOf(w).id = q.id;
      wake(q);
      stand(q, p.body.x, p.body.y, s.reply);
      say(s.handoff);
      // All witnesses hear the exchange in order, even if the gate is out of earshot.
      for (const witness of w.players.values()) {
        const t = w.peds.get(witness.pid);
        if (t && dist(t.body.x, t.body.y, p.body.x, p.body.y) < 15)
          witness.send({ t: 'storyLines', lines: [[q.spec.name, s.reply, q.id, q.spec.rover!.awake!.blink]] });
      }
      w.onSalvage();
    } else if (state.phase === 'awake') {
      const part = [...everything(pl.gear)].find(({ t }) => 'i' in t && t.i === itemIndex(s.parts));
      if (part && takeOff(pl.gear, part.t.u, 1)) {
        w.salvage = { ...state, deliveries: state.deliveries + 1 };
        w.onGear(pl);
        w.onSalvage();
        say(s.receipt);
      } else say(s.greeting);
    } else say(s.pickup);
    return true;
  }
  const u = unitOf(w);
  if (unitOf(w).id !== p.id || p.down > 0 || state.phase !== 'awake') return false;
  if (u.following && u.following !== pl) { speak(w, p, s.follow, pl); return true; }
  const follow = !u.following;
  u.following = follow ? pl : undefined;
  p.persistent = follow;
  stand(p, p.body.x, p.body.y, follow ? s.follow : s.stay);
  speak(w, p, follow ? s.follow : u.phrase ?? s.stay, pl);
  return true;
}
