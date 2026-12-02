// The ice cream van's music box (VehicleSpec.songs; played by client audio/vendorMusic.ts). Two old
// favourites in the public domain, Joplin's The Entertainer (1902) and Greensleeves (traditional),
// and two of Bayhaven's own. Notes as "E5:2" (pitch: length in units), r a rest.
import type { VendorSong } from '../../shared/packs/types';

export const ICE_CREAM_SONGS: VendorSong[] = [
  {
    name: 'The Entertainer', bpm: 76, unit: 16,
    melody: 'D4:1 D#4:1 E4:1 C5:2 E4:1 C5:2 E4:1 C5:5 C5:1 D5:1 D#5:1 E5:1 C5:1 D5:1 E5:2 B4:1 D5:2 C5:5 r:2 '
      + 'D4:1 D#4:1 E4:1 C5:2 E4:1 C5:2 E4:1 C5:5 A4:1 G4:1 F#4:1 A4:1 C5:1 E5:2 D5:1 C5:1 A4:1 D5:6 r:2 '
      + 'D4:1 D#4:1 E4:1 C5:2 E4:1 C5:2 E4:1 C5:5 C5:1 D5:1 D#5:1 E5:1 C5:1 D5:1 E5:2 B4:1 D5:2 C5:5 r:2',
    bass: 'r:2 C3:4 G2:4 C3:4 G2:4 G2:4 D3:4 C3:4 G2:4 C3:4 G2:4 C3:4 D3:4 D3:4 A2:4 G2:4 D3:4 '
      + 'C3:4 G2:4 C3:4 G2:4 G2:4 D3:4 C3:6',
  },
  {
    name: 'Greensleeves', bpm: 92, unit: 8,
    melody: 'A4:2 C5:4 D5:2 E5:3 F#5:1 E5:2 D5:4 B4:2 G4:3 A4:1 B4:2 C5:4 A4:2 A4:3 G#4:1 A4:2 B4:4 G#4:2 E4:4 '
      + 'A4:2 C5:4 D5:2 E5:3 F#5:1 E5:2 D5:4 B4:2 G4:3 A4:1 B4:2 C5:3 B4:1 A4:2 G#4:3 F#4:1 G#4:2 A4:6 '
      + 'G5:6 G5:3 F#5:1 E5:2 D5:4 B4:2 G4:3 A4:1 B4:2 C5:4 A4:2 A4:3 G#4:1 A4:2 B4:4 G#4:2 E4:6 '
      + 'G5:6 G5:3 F#5:1 E5:2 D5:4 B4:2 G4:3 A4:1 B4:2 C5:3 B4:1 A4:2 G#4:3 F#4:1 G#4:2 A4:4',
  },
  {
    name: 'Sprinkles', bpm: 116, unit: 8,
    melody: 'C5:1 E5:1 G5:2 E5:1 G5:1 C6:2 B5:1 A5:1 G5:2 E5:2 G5:2 F5:1 A5:1 C6:2 A5:1 F5:1 A5:2 G5:3 F5:1 E5:2 D5:2 '
      + 'C5:1 E5:1 G5:2 E5:1 G5:1 C6:2 D6:1 C6:1 B5:2 A5:2 B5:2 C6:2 G5:2 E5:2 D5:2 C5:4 r:4',
    bass: 'C3:4 G2:4 C3:4 E3:4 F2:4 C3:4 G2:4 B2:4 C3:4 G2:4 G2:4 D3:4 C3:4 G2:4 C3:8',
  },
  {
    name: 'Cone Zone', bpm: 132, unit: 8,
    melody: 'F5:2 A5:2 C6:2 A5:4 F5:2 G5:2 A5:2 A#5:2 C6:6 D6:2 C6:2 A#5:2 A5:2 G5:2 F5:2 G5:2 A5:1 G5:1 E5:2 F5:6 '
      + 'A5:2 C6:2 F6:2 E6:4 C6:2 D6:2 A#5:2 G5:2 C6:6 A#5:2 A5:2 G5:2 A5:2 F5:2 D5:2 C5:2 E5:2 G5:2 F5:6',
    bass: 'F2:6 F2:6 C3:6 C3:6 A#2:6 F2:6 C3:6 F2:6 F2:6 C3:6 G2:6 C3:6 C3:6 D3:6 C3:6 F2:6',
  },
];
