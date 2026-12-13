// One batch per species per ranch. A completed pair of chores earns exactly one
// growth stage, even if the owner comes back several game days later.
import { RESERVES, SERVICES } from './packs';
import type { City, Place } from './world/cityTypes';
import { frame } from './world/walledSite';

export type Buyer = 'auction' | 'plant';
export interface StockSpec {
  kind: 'cattle' | 'sheep' | 'chickens';
  young: string; count: number; price: number; feed: number; hours: number; stages: number; value: number;
}
export interface Batch {
  stage: number; fed?: boolean; clean?: boolean; due?: number;
  shipment?: { buyer: Buyer; arrives: number; value: number };
}
export interface Herd { revision: number; batches: Partial<Record<StockSpec['kind'], Batch>> }
export interface StockStop extends Place { buyer?: Buyer }
export const buyers = { auction: 'Livestock auction', plant: 'Packing plant' };
export const freight = 100;
export const stockHour = (day: number, minutes: number) => day * 24 + minutes / 60;
export const stageOf = (b: Batch, now: number) => b.stage + Number(b.due !== undefined && now >= b.due);
export function offer(s: StockSpec, buyer: Buyer, day: number) {
  // Daily auction bids vary by species. Lock the bid when booking transport.
  return buyer === 'plant' ? s.value : Math.round(s.value * (90 + (day * 17 + s.count * 11) % 36) / 100);
}

export function stockStops(city: City): StockStop[] {
  const stops: StockStop[] = [];
  for (const g of city.grounds ?? []) {
    const p = city.services[g.place], gate = g.work?.[0];
    if (!g.ranch || !gate || !SERVICES[p.spec].livestock) continue;
    stops.push({ id: p.id, lot: g.lot, spec: -1, verb: 'livestock', name: p.name + ' · Livestock', x: gate.x + Math.cos(gate.angle) * 0.7, y: gate.y + Math.sin(gate.angle) * 0.7 });
  }
  for (const site of city.sites ?? []) {
    const { buyer, site: layout } = RESERVES[site.reserve];
    if (!buyer || !layout) continue;
    const f = frame(city.lots[site.lot].rect, site.front), [u, v] = layout.buildings[0].at;
    const [x, y] = f.pt(f.L / 2 + u, v - 1.5);
    stops.push({ id: site.reserve, lot: site.lot, spec: -1, verb: 'livestock', name: buyers[buyer], x, y, buyer });
  }
  return stops;
}
