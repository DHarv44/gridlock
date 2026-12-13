// Bayhaven's story missions (docs/STORY.md, docs/ACT1-MISSIONS.md): one JSON file each under
// content/story/, in the order they're played. How to write one: docs/MISSIONS.md.
import type { StoryMission } from '../../shared/story/types';
import fourMinutes from '../../../content/story/act1/1.1.json';
import shift from '../../../content/story/act1/shift.json';
import timeOffTask from '../../../content/story/act1/1.2.json';
import leaveWithNeighbour from '../../../content/story/act1/1.3.json';
import specialHandling from '../../../content/story/act1/1.4.json';
import gravity from '../../../content/story/act1/1.5.json';
import howsMyDriving from '../../../content/story/act1/1.6.json';

export const STORY: StoryMission[] = [
  fourMinutes,
  timeOffTask,
  leaveWithNeighbour,
  specialHandling,
  gravity,
  howsMyDriving,
  // Swiftbox shifts: open after the first, again and again, until you're fired (1.6).
  shift,
].map(m => ({ ...m, portrait: m.giver === 'Benny' ? 'driver' : 'courier' })) as StoryMission[];
