// Tire tracks in the snow, as the ground's shader sees them: the track buffer's texture
// (render/snowTracks.ts lays them down) and the look of a rut and of slush. A ground material
// that shows them defines SNOW_TRACKS before SEASON_GLSL (seasonLook.ts) and puts these uniforms
// on its shader; snowGround then packs the snow down along the wheel paths.
import * as THREE from 'three';

/** The track buffer (r: a fresh rut, a: wear, how many wheels have been over it). */
export const trackMap: { value: THREE.Texture | null } = { value: null };
/** The buffer's window: its center (x, z), its size (m), and w 1 while there are tracks to show. */
export const trackWindow = { value: new THREE.Vector4(0, 0, 1, 0) };

/** Puts the track uniforms on a shader (in an onBeforeCompile). */
export function trackUniforms(sh: THREE.WebGLProgramParametersWithUniforms): void {
  sh.uniforms.uTracks = trackMap;
  sh.uniforms.uTrackWin = trackWindow;
}

/** GLSL (inside SEASON_GLSL, after snNoise and SNOW). Inside the buffer's window the roads hold
 *  their snow (the traffic there wears its own lanes in it, rather than every road being worn the
 *  same); out past it they're as before, kept clear. */
export const TRACK_GLSL = /* glsl */ `
  uniform sampler2D uTracks;
  uniform vec4 uTrackWin;
  // Linear colors: slush (gray-brown, wet).
  const vec3 SLUSH = vec3(0.15, 0.12, 0.085);
  // How much the tracks show at p: all of them, fading out toward the buffer's edge.
  float trackWeight(vec2 p) {
    if (uTrackWin.w <= 0.0) return 0.0;
    vec2 d = abs(p - uTrackWin.xy);
    return 1.0 - smoothstep(uTrackWin.z * 0.5 - 18.0, uTrackWin.z * 0.5 - 3.0, max(d.x, d.y));
  }
  // The ground with its snow (col; s how much is lying, ground the ground bare) and the tracks
  // in it (k: trackWeight).
  vec3 snowTracked(vec3 col, vec3 ground, vec2 p, float s, float k) {
    if (k <= 0.0 || s <= 0.0) return col;
    vec4 t = texture2D(uTracks, p / uTrackWin.z);
    float rut = t.r * k, wear = smoothstep(0.0, 0.7, t.a) * k;
    // A rut: the snow pressed down, grayer; thin snow pressed through to the wet ground.
    vec3 pressed = mix(ground * 0.6, SNOW * vec3(0.47, 0.5, 0.55), s * smoothstep(0.2, 0.8, uSnowCover));
    col = mix(col, pressed, rut * 0.9);
    // Worn by the traffic: the wheel paths go to slush, mottled.
    vec3 slush = mix(SLUSH, ground * 0.55, 0.15) * (0.8 + 0.4 * snNoise(p * 1.7));
    return mix(col, slush, wear * s * 0.95);
  }`;
