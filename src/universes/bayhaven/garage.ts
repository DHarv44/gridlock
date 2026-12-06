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
    tune: { traction: 1.9, grip: 0.93, noise: 0.5 } },
  { id: 'tires_chains', slot: 'tires', name: 'Snow chains', price: 900, blurb: 'The best in deep snow. Slow, loud and skittish on bare pavement.',
    tune: { traction: 2.6, grip: 0.85, topSpeed: 22, noise: 1 } },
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
  parts: [...FINISHES, ...TIRES],
};
