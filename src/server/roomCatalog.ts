import type { RadioListing } from '../shared/radioSchedule';

// Each hosted room runs in its own isolate. Offline scripts have no lobby.
let latest: RadioListing['stations'] | undefined;
export const setRoomCatalog = (stations: RadioListing['stations']) => { latest = stations; };
export const roomCatalog = () => latest;
