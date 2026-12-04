// The racer cabinet's four stadium circuits, raced in turn (from MUDLINE's core pack,
// the mudline repo, src/packs/core/tracks.ts, at three laps each).
import type { TrackDef } from './track';

export const TRACKS: TrackDef[] = [
  {
    id: 'rookie', name: 'ROOKIE BOWL', theme: 'stadium', laps: 3, half: 15,
    points: [[240, 236], [70, 228], [45, 150], [70, 70], [160, 62], [240, 105], [320, 62], [410, 70], [435, 150], [410, 228]],
    features: [{ type: 'jump', at: 0.1 }, { type: 'mud', at: 0.3 }, { type: 'whoops', at: 0.88, len: 50 }],
  },
  {
    id: 'doubledip', name: 'DOUBLE DIP', theme: 'clay', laps: 3, half: 15,
    points: [[240, 238], [60, 225], [50, 140], [65, 62], [130, 55], [195, 70], [200, 120], [215, 165], [240, 172], [265, 165], [280, 120], [285, 70], [350, 55], [415, 62], [430, 140], [420, 225]],
    features: [{ type: 'jump', at: 0.08 }, { type: 'water', at: 0.2 }, { type: 'mud', at: 0.72 }, { type: 'jump', at: 0.9 }],
  },
  {
    id: 'rattler', name: 'RATTLER', theme: 'dusk', laps: 3, half: 15,
    points: [[240, 58], [400, 62], [432, 88], [400, 116], [240, 116], [140, 116], [108, 144], [140, 172], [240, 172], [400, 172], [432, 200], [400, 230], [240, 234], [80, 230], [48, 200], [46, 130], [48, 84], [72, 60]],
    features: [{ type: 'whoops', at: 0.24, len: 56 }, { type: 'jump', at: 0.46 }, { type: 'mud', at: 0.68 }, { type: 'water', at: 0.87, len: 26 }],
  },
  {
    id: 'horseshoe', name: 'HORSESHOE FLATS', theme: 'clay', laps: 3, half: 15,
    points: [[240, 242], [370, 236], [432, 190], [432, 110], [404, 70], [376, 110], [372, 150], [320, 182], [240, 188], [160, 182], [108, 150], [104, 110], [76, 70], [48, 110], [48, 190], [110, 236]],
    features: [{ type: 'jump', at: 0.17 }, { type: 'mud', at: 0.47 }, { type: 'whoops', at: 0.82, len: 50 }],
  },
];
