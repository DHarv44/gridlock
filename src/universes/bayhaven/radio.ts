// Radio stations you can tune to in vehicles. Tracks are the audio files in each station's folder
// (see server/radio.ts); the order here is the order the radio key cycles through, after Off.
import type { RadioStation, StudioSpec } from '../../shared/packs/types';

export const RADIO: RadioStation[] = [
  // id is the station's folder (content/radio/spa/); name is what players see.
  // Dark country: outlaw ballads, murder and the gallows.
  { id: 'gallows', name: '92.7 The Gallows', color: '#c0463a', font: 'Pirata One' },
  // Alternative rock: flannel, feedback and a bad attitude.
  { id: 'flannel', name: '94.1 Flannel FM', color: '#5fb3a1', font: 'Special Elite' },
  { id: 'newcountry', name: 'New Country 96.3', color: '#4f9be8', font: 'Alfa Slab One' },
  { id: 'eagle', name: '97.1 The Eagle', color: '#d9822b', font: 'Rye' },
  // Classic rock for the truck stops.
  { id: 'lotlizzard', name: '97.9 The Lot Lizzard', color: '#8fd14f', font: 'Righteous' },
  { id: 'spa', name: '98.2 The Spa', color: '#7fd1e8', font: 'Comfortaa' },
  { id: 'jazzy', name: '99.9 Jazzy J', color: '#e8b04c', font: 'Yellowtail' },
  // The 80s: synths, gated drums, big hair.
  { id: 'mullet', name: '100.3 The Mullet', color: '#ff4fd8', font: 'Audiowide' },
  // Rap: the city's own station, named for it.
  { id: 'bayhaven', name: '101.5 Radio Bayhaven', color: '#f5c518', font: 'Permanent Marker' },
  { id: 'trunk', name: '102.2 Funk in the Trunk', color: '#ff5fa2', font: 'Shrikhand' },
  // Talk: a station per show.
  { id: 'linda-live', name: '103.3 Linda Live', color: '#b9a4ff', font: 'Bebas Neue', talk: true },
  { id: 'tyler-brooks', name: '104.5 Tyler Brooks', color: '#7ee0a1', font: 'Bebas Neue', talk: true },
  { id: 'martin', name: '105.3 Martin', color: '#ffc857', font: 'Bebas Neue', talk: true },
  { id: 'kiss', name: '106.1 Neon FM', color: '#ff3b3b', font: 'Monoton' },
  // Anything that doesn't fit anywhere else.
  { id: 'wtf', name: '107.7 WTF', color: '#c86bff', font: 'Rubik Glitch' },
  // Holiday songs, sorted into a folder per holiday (content/radio/holliday/Christmas/), each
  // played only in its months (RADIO_MONTHS): off the dial in a month with no holiday. Last, as
  // the jukebox numbers songs by station order. No studio of its own. Blackletter, like an old
  // Christmas card (The Gallows' font, in green).
  { id: 'holliday', name: '89.3 Holiday FM', color: '#2fae5f', font: 'Pirata One' },
];

/** A holiday's song folder (in any station's folder, or borrowed from one: kiss's "Christmas/Ho")
 *  → the months (1-12) its songs are played in. Add a holiday by adding its folder here. */
export const RADIO_MONTHS: Record<string, number[]> = {
  Christmas: [12],
};

/** Where they broadcast from. The talk shows share one tower downtown; the two country stations
 *  are one company's; the smooth stations share a midtown block; the rest have their own place. */
export const STUDIOS: StudioSpec[] = [
  { name: 'Bayhaven Talk Tower', sign: 'TALK RADIO', stations: ['linda-live', 'tyler-brooks', 'martin'], zones: ['downtown'], color: '#a9b6c8' },
  { name: 'Heartland Broadcasting', sign: 'HEARTLAND', stations: ['newcountry', 'eagle'], zones: ['commercial', 'suburbs'], color: '#d9a05b' },
  { name: 'Skyline Media Building', sign: 'SKYLINE MEDIA', stations: ['spa', 'jazzy', 'kiss'], zones: ['midtown', 'downtown'], color: '#5fb8e8' },
  { name: '92.7 The Gallows', sign: 'THE GALLOWS', stations: ['gallows'], zones: ['industrial', 'docks'] },
  { name: '97.9 The Lot Lizzard', sign: 'LOT LIZZARD', stations: ['lotlizzard'], zones: ['industrial'] },
  { name: '101.5 Radio Bayhaven', sign: 'RADIO BAYHAVEN', stations: ['bayhaven'], zones: ['projects', 'barrio'] },
  { name: '102.2 Funk in the Trunk', sign: 'FUNK 102.2', stations: ['trunk'], zones: ['midtown', 'commercial'] },
  // Last, so adding it moved none of the others.
  { name: '107.7 WTF', sign: '107.7 WTF', stations: ['wtf'], zones: ['docks', 'industrial'] },
  { name: '94.1 Flannel FM', sign: 'FLANNEL FM', stations: ['flannel'], zones: ['midtown', 'commercial'] },
  { name: '100.3 The Mullet', sign: 'THE MULLET', stations: ['mullet'], zones: ['suburbs', 'commercial'] },
];
