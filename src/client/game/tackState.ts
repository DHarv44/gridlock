// Your spare horse tack and grooming kit, as the server last said (Profile.tack, .groom): the feed &
// tack store's menu and a ranch's tack room list them (hud/tackRows.ts).
import type { Fitted } from '../../shared/tack';

let room: Fitted[] = [];
let groom = false;

export function setTackRoom(tack: Fitted[] | undefined, kit: boolean | undefined): void {
  room = tack ?? [];
  groom = !!kit;
}

export const tackRoom = (): readonly Fitted[] => room;
export const hasGroomKit = (): boolean => groom;
