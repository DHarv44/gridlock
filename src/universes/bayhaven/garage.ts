// Bayhaven's tuning garage (the body shops: Quick Coat Paint & Body): its menu and parts
// (packs/garageTypes.ts). Which vehicles take armor or a lift kit is marked on them (vehicles.ts
// `armorable`, `liftable`). A heading shows once a car has a part to pick under it.
import type { CarPart, GarageCatalog } from '../../shared/packs/garageTypes';

/** Paint finishes, on top of the color: how the coat takes the light. */
const FINISHES: CarPart[] = [
  { id: 'finish_gloss', slot: 'finish', name: 'Gloss', price: 0, stock: true, blurb: 'Factory clear coat.',
    paint: { metalness: 0.35, roughness: 0.38 } },
  { id: 'finish_metallic', slot: 'finish', name: 'Metallic', price: 1200, blurb: 'Fine metal flake that sparkles in the sun.',
    paint: { metalness: 0.75, roughness: 0.3, clearcoat: 0.6 } },
  { id: 'finish_pearl', slot: 'finish', name: 'Pearlescent', price: 2200, blurb: 'Shifts color as you walk around it.',
    paint: { metalness: 0.5, roughness: 0.22, clearcoat: 1, pearl: 1 } },
  { id: 'finish_satin', slot: 'finish', name: 'Satin', price: 1500, blurb: 'A soft sheen, halfway to matte.',
    paint: { metalness: 0.25, roughness: 0.6 } },
  { id: 'finish_matte', slot: 'finish', name: 'Matte', price: 1800, blurb: 'Flat, no shine at all.',
    paint: { metalness: 0.05, roughness: 0.92 } },
  { id: 'finish_chrome', slot: 'finish', name: 'Chrome', price: 9500, blurb: 'A mirror on wheels. Hard to miss.',
    paint: { metalness: 1, roughness: 0.12 } },
];

/** Tires: how they hold in snow (traction, × the car's own) against how they hold on a dry road
 *  (grip). Chains are best in deep snow and studs next, both worse and louder on bare pavement;
 *  chains can't be driven fast. */
const TIRES: CarPart[] = [
  { id: 'tires_stock', slot: 'tires', name: 'Factory tires', price: 0, stock: true, blurb: 'What it came with.' },
  { id: 'tires_allseason', slot: 'tires', name: 'All-season', price: 600, blurb: 'A little better in snow, no worse on a dry road.',
    tune: { traction: 1.3 } },
  { id: 'tires_performance', slot: 'tires', name: 'Performance', price: 2400, blurb: 'Sticky on dry pavement, poor in snow.',
    tune: { grip: 1.12, turnRate: 1.04, traction: 0.75 } },
  { id: 'tires_offroad', slot: 'tires', name: 'Off-road', price: 1600, blurb: 'Deep tread for dirt and snow; a bit vague on pavement.',
    tune: { traction: 1.5, grip: 0.95, turnRate: 0.97, noise: 0.2 } },
  { id: 'tires_studded', slot: 'tires', name: 'Studded', price: 1400, blurb: 'Steel studs that bite into ice and packed snow. Loud and slippery on a dry road.',
    tune: { traction: 1.9, grip: 0.93, noise: 0.5 }, tread: 'studs' },
  { id: 'tires_chains', slot: 'tires', name: 'Snow chains', price: 900, blurb: 'The best in deep snow. Slow, loud and skittish on bare pavement.',
    tune: { traction: 2.6, grip: 0.85, topSpeed: 22, noise: 1 }, tread: 'chains' },
];

/** Engine stages: more pull, a little more top speed. */
const ENGINE: CarPart[] = [
  { id: 'engine_stock', slot: 'engine', name: 'Factory engine', price: 0, stock: true, blurb: 'As it left the factory.' },
  { id: 'engine_1', slot: 'engine', name: 'Stage 1', price: 3500, blurb: 'Intake, exhaust and a tune.', tune: { accel: 1.12, maxSpeed: 1.04 } },
  { id: 'engine_2', slot: 'engine', name: 'Stage 2', price: 8000, blurb: 'Cams, a bigger throttle body, a hotter tune.', tune: { accel: 1.25, maxSpeed: 1.08 } },
  { id: 'engine_3', slot: 'engine', name: 'Stage 3', price: 16000, blurb: 'Built internals and forced induction.', tune: { accel: 1.4, maxSpeed: 1.12 } },
];

/** Suspension: sharper handling, sitting lower; a lift kit (trucks and SUVs) the other way. */
const SUSPENSION: CarPart[] = [
  { id: 'suspension_stock', slot: 'suspension', name: 'Factory suspension', price: 0, stock: true, blurb: 'Soft and sensible.' },
  { id: 'suspension_sport', slot: 'suspension', name: 'Sport suspension', price: 2500, blurb: 'Stiffer springs: it turns in sharper and holds the road.',
    tune: { grip: 1.06, turnRate: 1.06, turnIn: -0.03 }, stance: { ride: -0.05 } },
  { id: 'suspension_lowered', slot: 'suspension', name: 'Lowered', price: 4000, blurb: 'Slammed. Corners flat, scrapes in snow.',
    tune: { grip: 1.1, turnRate: 1.08, turnIn: -0.05, traction: 0.85 }, stance: { ride: -0.11 } },
  { id: 'lift_none', slot: 'lift', name: 'No lift kit', price: 0, stock: true, needs: 'liftable', blurb: 'Sits as it came.' },
  { id: 'lift_kit', slot: 'lift', name: 'Lift kit', price: 5000, needs: 'liftable', blurb: 'Taller springs and bigger tires: better in snow and off the road, rolls in the corners.',
    tune: { traction: 1.35, grip: 0.95, turnRate: 0.92, turnIn: 0.08 }, stance: { ride: 0.28, wheels: 1.2 } },
];

/** Nitrous: a few seconds of shove, held on the gallop action; the bottle's refilled here. */
const NITROUS: CarPart[] = [
  { id: 'nitrous_none', slot: 'nitrous', name: 'No nitrous', price: 0, stock: true, blurb: 'Nothing in the trunk.' },
  { id: 'nitrous_kit', slot: 'nitrous', name: 'Nitrous kit', price: 6000, blurb: 'Six seconds of hard push per bottle, refilled here.',
    nitro: { seconds: 6, accel: 1.9, maxSpeed: 1.22, refill: 250 } },
];

/** Decals: the shop's own designs, over whatever paint the car has. */
const DECALS: CarPart[] = [
  { id: 'decal_none', slot: 'decal', name: 'No decals', price: 0, stock: true, blurb: 'Clean paint.' },
  { id: 'decal_stripes', slot: 'decal', name: 'Twin stripes', price: 800, blurb: 'Two white stripes, nose to tail.', decal: { pattern: 'stripes', colors: [0xf4f4f0] } },
  { id: 'decal_flames', slot: 'decal', name: 'Side flames', price: 1500, blurb: 'Hot-rod flames licking back from the front wheels.',
    decal: { pattern: 'flames', colors: [0xffd23a, 0xff7a1a, 0xd42a1a] } },
  { id: 'decal_checker', slot: 'decal', name: 'Checkered band', price: 1000, blurb: 'A black-and-white check down each side.', decal: { pattern: 'checker', colors: [0x161616, 0xf4f4f0] } },
  { id: 'decal_bolt', slot: 'decal', name: 'Lightning bolt', price: 1200, blurb: 'A yellow bolt down each side.', decal: { pattern: 'bolt', colors: [0xffe14a, 0x1a1a1a] } },
  { id: 'decal_number', slot: 'decal', name: 'Race number', price: 700, blurb: 'Number 77 in a roundel on each door.', decal: { pattern: 'roundel', colors: [0xf4f4f0, 0x161616], text: '77' } },
];

/** Armor: only on the cars built to carry it (VehicleSpec.armorable). */
const ARMOR: CarPart[] = [
  { id: 'armor_none', slot: 'armor', name: 'No armor', price: 0, stock: true, needs: 'armorable', blurb: 'Sheet metal and glass.' },
  { id: 'armor_plate', slot: 'armor', name: 'Armor plating', price: 14000, needs: 'armorable',
    blurb: 'Steel plate, bullet-resistant glass and run-flat tires. Heavy and slower.',
    tune: { mass: 1.45, accel: 0.85, maxSpeed: 0.93, brake: 0.9, turnRate: 0.95 }, armor: { hull: 0.5, runFlats: true } },
];

export const GARAGE: GarageCatalog = {
  menu: [
    { name: 'Paint', slots: ['finish'], paint: true },
    { name: 'Tires', slots: ['tires'] },
    { name: 'Engine', slots: ['engine'] },
    { name: 'Suspension', slots: ['suspension', 'lift'] },
    { name: 'Nitrous', slots: ['nitrous'] },
    { name: 'Decals', slots: ['decal'] },
    { name: 'Armor', slots: ['armor'] },
  ],
  parts: [...FINISHES, ...TIRES, ...ENGINE, ...SUSPENSION, ...NITROUS, ...DECALS, ...ARMOR],
};
