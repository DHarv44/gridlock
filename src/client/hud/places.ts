// What each place's menu offers (hud/menuModal.ts). Content comes from the packs; this only maps verbs to rows.
import { speedText } from '../game/units';
import { counterClosed } from '../../shared/shopHours';
import { FACTIONS, GANGS, PROPERTIES, RESPECT, RULES, SERVICES, TACK, VEHICLES, WEAPONS, vehicleIndex, weaponIndex } from '../../shared/packs';
import { type BuyKind, type GearView, Mode, type Profile, type YouState } from '../../shared/protocol';
import type { Place } from '../../shared/world/cityTypes';
import { ownedOf } from '../game/ownedState';
import { verbOf } from '../../shared/verbs';
import { bailCounter } from './bailRows';
import { raceCounter } from './raceRows';
import { fenceRows, shopRows } from './itemRows';
import type { MenuContent, MenuRow } from './menuModal';
import { saddleryContent, tackRoomRows } from './tackRows';

export type Buy = (kind: BuyKind, id: string, place: number) => void;

const $ = (n: number) => `$${n.toLocaleString('en-US')}`;

/** An ATM or a bank's counter: your balance, deposit, withdraw. */
function bankContent(place: Place, you: YouState, buy: Buy): MenuContent {
  const rows: MenuRow[] = [
    { name: 'Deposit all cash', sub: 'Banked money is safe if you die or get busted', price: $(you.cash), disabled: you.cash <= 0, group: 'Deposit', onClick: () => buy('deposit', 'all', place.id) },
  ];
  for (const n of [100, 500, 1000, 5000]) {
    rows.push({ name: `Withdraw ${$(n)}`, disabled: you.bank < n, group: 'Withdraw', onClick: () => buy('withdraw', String(n), place.id) });
  }
  rows.push({ name: 'Withdraw everything', price: $(you.bank), disabled: you.bank <= 0, group: 'Withdraw', onClick: () => buy('withdraw', 'all', place.id) });
  return { title: place.name, subtitle: `Cash ${$(you.cash)} · Bank ${$(you.bank)}`, rows };
}

/** A tower's elevator or an apartment block's stairs (game/interact.ts: id is the interior index,
 *  `spec` how many floors are above the lobby, `lot` the floor this stop is on). */
function liftContent(place: Place, buy: Buy): MenuContent {
  // Up to the roof: back into a helicopter you set down there (not from a barn's ladder).
  const rows: MenuRow[] = place.floors ? [] : [{ name: 'Roof', sub: 'Helicopter', onClick: () => buy('floor', 'roof', place.id) }];
  for (let f = place.spec; f >= 0; f--) {
    rows.push({ name: place.floors?.[f] ?? (f === 0 ? 'Lobby' : `Floor ${f + 1}`), sub: f === place.lot ? 'You are here' : undefined, disabled: f === place.lot,
      onClick: () => buy('floor', String(f), place.id) });
  }
  return { title: place.name, rows };
}

export function serviceContent(place: Place, you: YouState, buy: Buy, minute: number, bag: GearView | null = null): MenuContent {
  const service = SERVICES[place.spec];
  const closed = service?.verb === place.verb && counterClosed(service.counterHours, minute);
  if (closed) return { title: place.name, subtitle: closed, rows: [] };
  if (place.verb === 'atm' || place.verb === 'bank') return bankContent(place, you, buy);
  if (place.verb === 'lift') return liftContent(place, buy);
  const spec = SERVICES[place.spec];
  if (verbOf(spec.verb)?.bail) return bailCounter(place, you); // who's doing time (hud/bailRows.ts)
  if (verbOf(spec.verb)?.races) return raceCounter(place); // a race office (hud/raceRows.ts)
  const cash = you.cash + you.bank; // shops take cash first, then the bank
  const rows: MenuRow[] = [];
  const driving = you.mode === Mode.Driver;
  switch (spec.verb) {
    case 'gunshop': {
      rows.push({ name: 'Body Armor', sub: 'Full armor plate', price: $(RULES.armorPrice), affordable: cash >= RULES.armorPrice, group: 'Protection', onClick: () => buy('armor', '', place.id) });
      for (const id of spec.stock ?? []) {
        const wi = weaponIndex(id), w = WEAPONS[wi];
        const owned = you.w.some((h) => h[0] === wi && h[3]); // bought (one picked up can be bought outright)
        const group = ['Melee', 'Pistols', 'SMGs', 'Shotguns', 'Rifles', 'Sniper', 'Heavy', 'Heavy', 'Throwables', 'Launchers'][w.slot];
        if (owned && w.clip === 0) { rows.push({ name: w.name, sub: 'Owned', group, disabled: true }); continue; }
        const price = owned ? w.ammoPrice : w.price;
        rows.push({ name: w.name, sub: owned ? `+${w.ammoBundle} ammo` : `${w.damage ? `${w.damage}${w.pellets ? `×${w.pellets}` : ''} dmg` : 'explosive'}${w.clip ? ` · ${w.clip} rnd` : ''}`,
          price: $(price), affordable: cash >= price, group, onClick: () => buy(owned ? 'ammo' : 'weapon', id, place.id) });
      }
      break;
    }
    case 'dealer':
      for (const id of spec.stock ?? []) {
        const v = VEHICLES[vehicleIndex(id)];
        rows.push({ name: v.name, sub: `${speedText(v.maxSpeed)} · ${v.seats} seats`, price: $(v.price), affordable: cash >= v.price, onClick: () => buy('vehicle', id, place.id) });
      }
      return { title: place.name, subtitle: 'Bought vehicles go to your garage and are delivered here.', rows };
    case 'ranch':
      if (place.counter) {
        for (const [at, number, type] of you.stalls ?? []) if (at === place.id)
          rows.push({ name: VEHICLES[type].name, sub: 'Whistle to call it back', price: 'Stall ' + number, group: 'Stabled here' });
        rows.push({ name: 'Stable your horse', sub: 'Leave your horse in the aisle and come to this counter on foot',
          group: 'Tack room', onClick: () => buy('stable', '', place.id) });
      }
      // Horses: their gallop and how long they keep it up (stamina.gallop, seconds).
      for (const id of spec.stock ?? []) {
        const v = VEHICLES[vehicleIndex(id)];
        rows.push({ name: v.name, sub: `Gallops ${speedText(v.maxSpeed)} for ${Math.round(v.stamina?.gallop ?? 0)} s`, price: $(v.price), affordable: cash >= v.price, group: 'Horses', onClick: () => buy('vehicle', id, place.id) });
      }
      rows.push(...ownedRows(place, cash, buy));
      // The barn's tack room: swap what's on the horse you've brought (hud/tackRows.ts).
      if (TACK.length) rows.push(...tackRoomRows(place, you, buy));
      return { title: place.name, subtitle: TACK.length ? 'A horse you buy is yours for good, in a plain bridle in the yard, and it comes to your whistle. Saddles at the feed & tack store.'
        : 'A horse you buy is yours for good: saddled in the yard, and it comes to your whistle.', rows };
    case 'saddlery': return saddleryContent(place, you, buy, cash);
    case 'knacker': {
      // Ride an animal up to the gate and they'll take it off you (server systems/knacker.ts).
      const k = spec.knacker, v = driving && you.vt >= 0 ? VEHICLES[you.vt] : undefined;
      rows.push(k && v?.grazes && v.material === 'flesh'
        ? { name: `Sell this ${v.name.toLowerCase()}`, sub: `Paid by its condition, ${k.stolen}× for one that isn't yours. No questions asked.`,
          price: `~${$(Math.round(v.price * k.value * Math.max(0.3, you.vhp)))}`, onClick: () => buy('knacker', '', place.id) }
        : { name: 'Ride an animal up to the gate', sub: 'They buy horses for what\'s in them', disabled: true });
      return { title: place.name, subtitle: 'Glue · tallow · bone meal', rows };
    }
    case 'hospital':
      rows.push({ name: 'Patch me up', sub: 'Restore full health', price: $(RULES.healPrice), affordable: cash >= RULES.healPrice, onClick: () => buy('heal', '', place.id) });
      break;
    case 'respray':
      rows.push(driving
        ? { name: 'Paint & bodywork', sub: 'New paint, dents knocked out, wanted level cleared', price: $(spec.price ?? 500), affordable: cash >= (spec.price ?? 500), onClick: () => buy('respray', '', place.id) }
        : { name: 'Drive a vehicle onto the pad', disabled: true });
      break;
    case 'mechanic': // stopping on the pad opens the garage (hud/mechanicShop.ts)
      rows.push({ name: 'Drive a vehicle onto the pad', disabled: true });
      break;
    case 'chopshop':
      rows.push(driving && you.vt >= 0
        ? { name: `Sell this ${VEHICLES[you.vt].name}`, sub: 'Cash for stolen vehicles, paid by condition', price: `~${$(Math.round(VEHICLES[you.vt].price * RULES.chopValue * Math.max(0.2, you.vhp)))}`, onClick: () => buy('chop', '', place.id) }
        : { name: 'Bring us a vehicle', disabled: true });
      break;
  }
  // Items for your bag, and a fence for your goods (packs ITEMS, RULES.fenceAt).
  const tag = `verb:${spec.verb}`;
  rows.push(...shopRows(tag, you, bag, (k, id) => buy(k, id, place.id), 'item'), ...fenceRows(tag, bag, (k, id) => buy(k, id, place.id)));
  if (!rows.length) rows.push({ name: 'Nothing for sale here', disabled: true });
  return { title: place.name, rows };
}

/** A service a player can own (ServiceSpec.owned: a ranch): buy it, or who owns it, or (yours) its
 *  till and staff (client game/ownedState.ts). */
function ownedRows(place: Place, cash: number, buy: Buy): MenuRow[] {
  const spec = SERVICES[place.spec].owned, v = ownedOf(place.id);
  if (!spec || !v) return [];
  const staff = `${v.staff} staff, ${v.on} on shift now`;
  if (!v.owner) return [{ name: `Buy ${place.name}`, sub: `Earns ${$(spec.income)} a game hour while staff are on, and ${Math.round(spec.cut * 100)}% of each sale · ${staff}`,
    price: $(spec.price), affordable: cash >= spec.price, group: 'The business', onClick: () => buy('own', '', place.id) }];
  if (!v.mine) return [{ name: `Owned by ${v.owner}`, sub: staff, group: 'The business', disabled: true }];
  const till = v.till ?? 0;
  return [
    ...(SERVICES[place.spec].livestock ? [{ name: 'Raise livestock', sub: 'Visit the first round pen across from the barn.', group: 'The business', disabled: true }] : []),
    { name: 'You own this', sub: `${staff} · wages are settled at midnight, from the till first`, group: 'The business', disabled: true },
    { name: till < 0 ? 'The till owes wages' : 'Empty the till', sub: till < 0 ? 'Paid off from what comes in' : undefined, price: $(Math.abs(till)),
      disabled: till <= 0, group: 'The business', onClick: () => buy('till', '', place.id) },
  ];
}

/** Your business: the safe, any crew at the door, and what the place does for you (packs `perk`). */
function businessRows(place: Place, you: YouState, profile: Profile, buy: Buy): MenuRow[] {
  const spec = PROPERTIES[place.spec];
  const rows: MenuRow[] = [];
  const trouble = profile.trouble?.find((t) => t[0] === place.id);
  if (trouble) {
    const price = spec.income * RULES.payoffHours;
    const gang = FACTIONS.find((f) => f.id === trouble[1])?.name ?? trouble[1];
    rows.push({ name: `Pay off the ${gang}`, sub: 'Or deal with them yourself before they hit the safe', price: $(price), affordable: you.cash + you.bank >= price, group: 'Trouble', onClick: () => buy('payoff', '', place.id) });
  }
  const safe = profile.safes?.find((s) => s[0] === place.id)?.[1] ?? 0;
  rows.push({ name: 'Empty the safe', sub: `Holds up to ${$(spec.income * RULES.safeHours)}. Left at midnight, it goes to your bank less ${Math.round(RULES.safeSweepFee * 100)}%`,
    price: $(safe), disabled: safe <= 0 || !!trouble, group: 'Safe', onClick: () => buy('collect', '', place.id) });
  if (spec.perk === 'club') {
    GANGS.forEach((g, i) => {
      if ((you.rs[i] ?? 0) < RESPECT.noWorkBelow) return;
      const name = FACTIONS.find((f) => f.id === g)?.name ?? g;
      rows.push({ name: `Meet the ${name}`, sub: 'They have work, paid like a phone job', group: 'In the back room', onClick: () => buy('meet', g, place.id) });
    });
  }
  if (spec.perk === 'wash') rows.push({ name: 'Drive onto the wash bay', sub: 'Your own wash takes the heat off', group: 'Perk', disabled: true });
  if (spec.perk === 'fence') rows.push({ name: 'Drive a stolen car into the loading bay', sub: `Sold at ${RULES.fenceMul}× what the chop shop pays`, group: 'Perk', disabled: true });
  return rows;
}

/** `desk`: at the business's desk in the back room, where its owner keeps the books (where it has one,
 *  that's the only place they're kept; the counter just sells). */
export function propertyContent(place: Place, you: YouState, profile: Profile, owner: string | null, buy: Buy, bag: GearView | null = null, minute = 0, desk = false): MenuContent {
  const spec = PROPERTIES[place.spec];
  const mine = profile.owned.includes(place.id);
  // Its counter's stock first, whoever owns it, while it's open.
  const open = !desk && !counterClosed(spec.counterHours, minute);
  const rows: MenuRow[] = open ? shopRows(`property:${spec.id}`, you, bag, (k, id) => buy(k, id, place.id), 'goods') : [];
  // A club's private dance: a dancer comes over and dances for you.
  const lap = spec.lapDance;
  if (open && lap) rows.unshift({ name: 'Lap dance', sub: `One of the girls dances for you · ${lap.seconds}s`, price: $(lap.price),
    affordable: you.cash + you.bank >= lap.price, onClick: () => buy('lapdance', '', place.id) });
  const info = spec.kind === 'home'
    ? `Home · garage for ${spec.garage} · respawn point`
    : `Business · earns ${$(spec.income)} every game hour`;
  if (!owner) {
    rows.push({ name: `Buy ${spec.name}`, sub: info, price: $(spec.price), affordable: you.cash + you.bank >= spec.price, onClick: () => buy('property', '', place.id) });
  } else if (!mine) {
    rows.push({ name: `Owned by ${owner}`, sub: info, disabled: true });
  } else {
    rows.push({ name: 'You own this', sub: info, disabled: true });
    if (spec.kind === 'business') rows.push(...(place.desk && !desk ? [{ name: 'The safe and the books', sub: 'At the desk in the back room', disabled: true }] : businessRows(place, you, profile, buy)));
    if (spec.kind === 'home') {
      const seen = new Set<number>();
      for (const vi of profile.garage) {
        if (seen.has(vi)) continue;
        seen.add(vi);
        rows.push({ name: VEHICLES[vi].name, sub: 'Bring it out', group: 'Garage', onClick: () => buy('garage', String(vi), place.id) });
      }
      if (!seen.size) rows.push({ name: 'Garage is empty', sub: 'Buy vehicles at a dealer', group: 'Garage', disabled: true });
    }
  }
  return { title: place.name, subtitle: spec.kind === 'home' ? 'Residence' : 'Business', rows };
}
