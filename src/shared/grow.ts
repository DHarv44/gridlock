// Simulation units are game minutes. Only the server sees crop records and business books.
export interface GrowPack {
  shop: string;
  varieties: { name: string; minutes: number; yield: number; grade: number; price: number }[];
  grades: string[];
  mixes: { name: string; effect: string; bonus: number }[];
  dry: number; water: number; wilt: number; wage: number;
}
export interface Batch {
  seed: number; name: string; phase: 'plant' | 'fresh' | 'drying' | 'dry' | 'packed';
  progress: number; water: number; thirst: number; grade: number; units: number; mix: number;
  fed?: boolean;
}
export interface GrowRow { title: string; detail: string; action: string; pin?: [number, number]; rename?: boolean }
export type GrowRequest = { t: 'grow'; page: string; action?: string; name?: string; token?: number };
export type GrowReply = { t: 'grow'; page: string; heading: string; note: string; rows: GrowRow[]; token: number };
export const packId = (grade: number, mix: number, jar = false) => 'crop_' + grade + '_' + mix + (jar ? '_jar' : '');
