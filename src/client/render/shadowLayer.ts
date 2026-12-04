// A layer only the sun's shadow camera sees (render/scene.ts): stand-ins that cast a shadow for
// something drawn in more pieces (a far-off ped's figure, render/pedMesh.ts) and are never drawn
// themselves. (xray.ts uses layer 5.)
export const SHADOW_ONLY = 6;
