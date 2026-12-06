// How each kind of Bayhaven dash (dashes.ts) draws its instrument cluster from the driver's seat
// (client render/dashFace.ts): which dials, the readout, the colors. Kinds not listed use `standard`.
import type { DashFaceSpec } from '../clientTypes';

const plain = { face: '#0b0f13', ink: '#e9eef2', dim: '#7d8790', needle: '#ff5a1f', accent: '#d8352a' };

export const DASH_FACES: Record<string, DashFaceSpec> = {
  standard: { ...plain, dials: ['speed', 'revs'], revMax: 8, redline: 6.5, readout: true, screen: 'radio' },
  economy: { ...plain, dials: ['speed', 'temp'], readout: true, needle: '#ffb23a', screen: 'radio' },
  sport: { face: '#060606', ink: '#f4f4f4', dim: '#8a8a8a', needle: '#ffd21f', accent: '#ff2a2a', dials: ['revs', 'speed'], revMax: 9, redline: 7.5,
    readout: true, screen: 'radio' },
  hyper: { face: '#02060c', ink: '#9fe8ff', dim: '#2f6c86', needle: '#38d4ff', accent: '#ff3d6e', dials: [], revMax: 10, redline: 8.5,
    readout: true, digital: true, screen: 'radio' },
  luxury: { face: '#14110d', ink: '#f2e6cf', dim: '#9c8f78', needle: '#f2e6cf', accent: '#c9a45c', dials: ['speed', 'revs'], revMax: 7, redline: 6,
    readout: true, font: 'serif', screen: 'radio' },
  classic: { face: '#e9e1c8', ink: '#141210', dim: '#6d655a', needle: '#c2261b', accent: '#c2261b', dials: ['temp', 'speed', 'revs'], revMax: 7,
    redline: 5.5, font: 'serif', radio: 'dial' },
  utility: { ...plain, dials: ['speed', 'revs', 'temp'], revMax: 6, redline: 5, readout: false, screen: 'radio' },
  cab: { ...plain, dials: ['speed', 'revs'], revMax: 7, redline: 6, readout: true, screen: 'FOR HIRE' },
  vendor: { ...plain, dials: ['speed', 'temp'], readout: true, needle: '#ff8fc0', screen: 'radio' },
  transit: { ...plain, dials: ['speed', 'air'], readout: true, screen: 'NOT IN SERVICE' },
  fleet: { ...plain, dials: ['speed', 'revs', 'temp'], revMax: 6, redline: 4.8, readout: false, screen: 'radio' },
  trucker: { ...plain, dials: ['air', 'speed', 'revs'], revMax: 3, redline: 2.4, readout: false, screen: 'radio' },
  mdt: { ...plain, dials: ['speed', 'revs'], revMax: 7, redline: 6, readout: true, needle: '#ffffff', accent: '#3a6bff', screen: 'UNIT 12 · IN SERVICE' },
  rescue: { ...plain, dials: ['speed', 'revs', 'temp'], revMax: 6, redline: 5, readout: false, screen: 'RESPONDING' },
  military: { face: '#1c2016', ink: '#d7d0a8', dim: '#6f6d55', needle: '#ffb000', accent: '#ffb000', dials: ['speed', 'revs', 'temp'], revMax: 4,
    redline: 3.2, readout: false },
  // A bike's clocks: a big rev counter, the speed in figures beside it.
  moto: { face: '#050607', ink: '#f2f4f5', dim: '#80878d', needle: '#ff6a1f', accent: '#ff2a2a', dials: ['revs', 'speed'], revMax: 12, redline: 10.5,
    readout: true, screen: 'radio' },
  marine: { face: '#0b1620', ink: '#e8f0f4', dim: '#6f8796', needle: '#ffffff', accent: '#e23b2b', dials: ['revs', 'temp'], revMax: 6, redline: 5,
    readout: true, screen: 'radio' },
  // A helicopter's panel: airspeed, rotor and engine, and the radio's frequency.
  avionics: { face: '#101214', ink: '#f0f0f0', dim: '#7a7f84', needle: '#f5f5f5', accent: '#38d86a', dials: ['speed', 'revs', 'temp'], revMax: 10,
    redline: 9.6, readout: false, screen: 'radio' },
};
