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
  parts: [...FINISHES],
};
