// Both browser entry points explicitly load and install the selected universe.
// Don't synchronously import a second city's packs before that selection.
import type { Universe } from '../shared/packs/types';
export const BAYHAVEN: Universe | undefined = undefined;
