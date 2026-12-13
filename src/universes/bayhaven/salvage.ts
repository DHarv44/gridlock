import type { PedArchetype, SalvageStory } from '../../shared/packs/types';
import { PEDS } from './peds';
import { SWIFTY } from './swifties';

const helpers = [
  ['Sprocket', '#fcdb59', 'Why do they call it rush hour if nobody moves?'],
  ['Copper', '#c87840', 'Check the chain. Pure extension cord.'],
  ['Mama Volt', '#f686b6', 'Let me get that dent for you, honey.'],
  ['Wrench', '#54b6e6', 'A door hinge and two washers. We can fix this.'],
  ['Sarge', '#91a574', 'Six wheels on the pavement. Eyes forward.'],
  ['Tank', '#b796f0', 'Careful. I’m made out of a whole SUV. Let me carry that.'],
];
export const SALVAGE: SalvageStory = {
  yard: 'junkyard', keeper: 'lyle_dorsey', keeperVoice: 'lyle', courier: 'swifty', replacement: 'shifty_pro', unit: 'swifty_404',
  parts: 'parcel', songs: ['Little Computer.m4a', 'Any Day Now.m4a'], helpers: helpers.map(h => h[0].toLowerCase()),
  dispatch: 'Swiftbox • Route fault 404. Find the orange star. Talk to the stalled courier to take the disposal job.',
  pickup: 'Swiftbox • Collect faulty courier on foot',
  destination: 'Dorsey Salvage • Talk to Lyle with the faulty courier',
  handoff: 'Another one? Set it by my chair. Hey, that little screen just winked at me.',
  reply: 'I was looking for the returns desk. Can I stay, Lyle?',
  greeting: 'Hubcaps by make, then year. Got a Swiftbox parcel for my parts bin? Bring one over and talk to me.',
  receipt: 'That’ll do nicely. I’ll put it with the spares.',
  follow: 'Lead the way. I’m taking notes.', stay: 'I’ll make my own way back. Slowly.',
  slang: ['Heard this on the dial: keep it greasy, Bayhaven.', 'No static, just hits. Did I say that right?', 'You’re on the air. Please don’t say recycle.'],
};

const base = PEDS.find(p => p.id === SALVAGE.courier)!;
const rover = base.rover!;
const pitch = 'I understand your frustration. Upgrade to Swiftbox Plus?';
export const SALVAGE_CAST: PedArchetype[] = [
  { ...PEDS.find(p => p.id === 'civilian')!, id: SALVAGE.keeper, name: 'Lyle Dorsey', gender: 'male',
    look: { skin: ['#bf8459'], top: ['#996636'], bottom: ['#354451'], hat: ['#6d3423'], hatChance: 1 } },
  { ...base, id: SALVAGE.unit, name: rover.awake!.unit.name, rover: { ...rover, style: 'tracked', model: 'tracked' } },
  { ...base, id: SALVAGE.replacement, name: 'Shifty Pro', rover: { ...rover, style: 'dome', model: 'dome', blink: '#38a3ff', awake: undefined,
    persona: { ...SWIFTY, named: 0, unit: 'Shifty Pro {n}', moods: [{ id: 'sales', chat: [pitch], pickup: ['Order scanned. Add insurance?'],
      drop: ['Delivery complete. Subscribe for eye contact?'], robbed: [pitch], righted: [pitch] }] } } },
  ...helpers.map(([name, trim, line]): PedArchetype => ({ ...base, name, id: name.toLowerCase(), rover: {
    ...rover, style: 'scrap', model: 'scrap', trim, persona: { ...SWIFTY, names: [name], named: 1,
      moods: [{ ...SWIFTY.moods[0], chat: [line], pickup: [line], drop: [line] }] },
  } })),
];
