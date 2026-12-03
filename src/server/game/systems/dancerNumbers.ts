// A dancer's number (an archetype with `digits`): what you spend on one dancer (bills thrown, lap
// dances bought) adds up, kept on her census record per player. Now and then she weighs you up: at
// the end of a dance she gave you, and each RAIN_STEP of bills thrown at her. The odds grow with what
// you've spent but slowly, and never past CAP: CAP × (1 − e^(−spent / EASE)), so $1,000 on her is
// about one in four and $5,000 about three in five. Yes, and she texts you her number: she's in your
// contacts (kept with your character's `met`, like a card-game friend's) and answers when you call.
// Anyone wary of you won't, whatever you spend.
import { PEDS } from '../../../shared/packs';
import type { S2C } from '../../../shared/protocol';
import { isDancerContact } from '../../characters';
import type { Census, Resident } from '../census';
import type { Ped, Player } from '../entities';
import { feel } from '../feelings';
import { textTo } from '../missions/cell';
import type { World } from '../world';
import { inRota } from './stageRota';

/** The best odds, however much you spend; the spend that gets you most of the way there ($). */
const CAP = 0.7, EASE = 2500;
/** Bills thrown between her thinking about it ($). */
const RAIN_STEP = 500;
/** How much she warms to you a dollar. */
const WARMTH = 0.01;

/** Her contact: `dancer:<resident id>:<first name>` (the name kept, so it reads right anywhere). */
const PREFIX = 'dancer:';
const firstName = (r: Resident) => (r.identity?.name ?? '').split(' ')[0];
const contactOf = (r: Resident) => `${PREFIX}${r.id}:${firstName(r)}`;
const has = (pl: Player, r: Resident) => [...pl.met].some((m) => m.startsWith(`${PREFIX}${r.id}:`));
const lines = (p: Ped) => p.spec.digits;
const say = (s: string, r: Resident) => s.replace(/\{name\}/g, firstName(r));

/** Money a player spent on a dancer, `weighed` with what you've spent before (a dance just done);
 *  else she weighs it up each RAIN_STEP thrown. True if she gave you her number: the caller sends
 *  the phone its contacts again (systems/cardInvites.ts sendFriends). */
export function spentOn(w: World, pl: Player, dancer: Ped, amount: number, weigh = false): boolean {
  const r = dancer.resident;
  if (!r?.identity || r.deceased || !lines(dancer)) return false;
  const key = pl.ownerKey, s = (r.spent ??= {});
  const before = s[key] ?? 0, now = (s[key] = before + amount);
  feel(r, key, amount * WARMTH);
  if (!weigh && Math.floor(now / RAIN_STEP) <= Math.floor(before / RAIN_STEP)) return false;
  if (has(pl, r) || (r.feelings?.[key] ?? 0) < 0 || !w.rng.chance(CAP * (1 - Math.exp(-now / EASE)))) return false;
  pl.met.add(contactOf(r));
  textTo(pl, firstName(r), say(w.rng.pick(lines(dancer)!.give), r));
  return true;
}

/** The dancers whose number you have, for the phone's contacts ([id, name]). */
export const dancerContacts = (pl: Player): [string, string][] =>
  [...pl.met].filter(isDancerContact).map((id): [string, string] => [id, id.split(':')[2]]);

/** Calling her: at the club, she's working; otherwise it's her time off. */
export function dialDancer(w: World, census: Census, pl: Player, id: string): void {
  if (!pl.met.has(id) || !isDancerContact(id)) return;
  const rid = Number(id.split(':')[1]), name = id.split(':')[2];
  const r = census.residents[rid]?.id === rid ? census.residents[rid] : census.residents.find((x) => x.id === rid);
  const spec = PEDS.find((p) => p.digits)?.digits;
  if (!spec) return;
  // Not her in this city (another room's), or gone: no answer.
  if (!r || r.deceased || firstName(r) !== name) { pl.send({ t: 'msg', kind: 'info', text: `${name} isn't picking up.` } satisfies S2C); return; }
  let working = false;
  for (const p of w.peds.values()) if (p.resident === r && !p.dead) { const pose = p.ai?.post?.pose; working = pose === 'dance' || pose === 'pole' || pose === 'lap' || inRota(w, p); break; }
  textTo(pl, name, say(w.rng.pick(working ? spec.working : spec.free), r));
}
