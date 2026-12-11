// What the compass is centered on in first-person and chase views: the direction
// your character, seat or vehicle faces, not the camera's eased movement or velocity.
// On foot the camera and locomotion use fpYaw directly (game/viewMode.ts). A seated
// character faces the chair; in a vehicle the hull's heading wins over free-look.
export function compassFacing(body: { vid: number; angle: number }, fpYaw: number, seatAngle?: number): number {
  return body.vid ? body.angle : seatAngle ?? fpYaw;
}
