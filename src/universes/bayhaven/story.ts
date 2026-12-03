// Bayhaven's story missions (docs/STORY.md, docs/ACT1-MISSIONS.md): one JSON file each under
// content/story/, in the order they're played. How to write one: docs/MISSIONS.md.
import type { StoryMission } from '../../shared/story/types';
import fourMinutes from '../../../content/story/act1/1.1.json';

export const STORY: StoryMission[] = [
  fourMinutes,
] as StoryMission[];
