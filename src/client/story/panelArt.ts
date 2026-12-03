// Drawings for story comic panels (shared/story/types.ts StoryPanel.art), by name. Flat, bold, inked
// like the talk bubbles; `currentColor` is the mission's colour. Generic on purpose: what a panel is
// about comes from its caption and text (the content), so one drawing serves many missions.
const INK = 'stroke="#121417" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';

const ART: Record<string, string> = {
  /** A phone held up, an app on its screen (the panel's text goes on the screen). */
  phone: `<rect x="110" y="18" width="140" height="244" rx="22" fill="#2a2e35" ${INK}/>
    <rect x="124" y="46" width="112" height="176" rx="6" fill="#fbf8ef"/>
    <rect x="124" y="46" width="112" height="34" fill="currentColor"/>
    <rect x="140" y="176" width="80" height="28" rx="14" fill="currentColor" ${INK}/>
    <circle cx="180" cy="240" r="9" fill="#545a63"/>
    <path d="M80 270 Q96 200 112 190 L118 250 Z" fill="#c98f6a" ${INK}/>`,
  /** A wall clock, its hands a few minutes on. */
  clock: `<circle cx="180" cy="140" r="104" fill="#fbf8ef" ${INK}/>
    <path d="M180 140 L180 62" ${INK}/><path d="M180 140 L226 166" ${INK}/>
    <path d="M180 140 L180 36 A104 104 0 0 1 252 66 Z" fill="currentColor" opacity="0.35"/>
    <circle cx="180" cy="140" r="9" fill="#121417"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => { const a = (k / 12) * Math.PI * 2; return `<circle cx="${(180 + Math.sin(a) * 86).toFixed(1)}" cy="${(140 - Math.cos(a) * 86).toFixed(1)}" r="5" fill="#121417"/>`; }).join('')}`,
  /** Confetti over an opened letter. */
  confetti: `<rect x="80" y="110" width="200" height="130" fill="#fbf8ef" ${INK}/>
    <path d="M80 110 L180 182 L280 110" fill="none" ${INK}/>
    <rect x="120" y="40" width="120" height="90" fill="#fff" ${INK}/>
    ${[[60, 50, '#ffd21f'], [300, 70, '#3d7fb8'], [90, 20, '#e8433a'], [270, 26, '#6fe08a'], [40, 120, '#ffd21f'], [318, 140, '#e8433a'], [150, 18, 'currentColor'], [220, 30, '#3d7fb8']]
      .map(([x, y, c], k) => `<rect x="${x}" y="${y}" width="14" height="8" fill="${c}" transform="rotate(${k * 37} ${x} ${y})"/>`).join('')}`,
  /** A TV on a stand, a grinning cartoon box on it. */
  screen: `<rect x="40" y="30" width="280" height="190" rx="12" fill="#2a2e35" ${INK}/>
    <rect x="58" y="46" width="244" height="158" fill="#bfe3f5"/>
    <rect x="130" y="80" width="100" height="90" fill="currentColor" ${INK}/>
    <path d="M130 100 L230 100" ${INK}/>
    <circle cx="160" cy="125" r="7" fill="#121417"/><circle cx="200" cy="125" r="7" fill="#121417"/>
    <path d="M155 145 Q180 168 205 145" fill="none" ${INK}/>
    <path d="M130 140 L100 120 M230 140 L262 112" ${INK}/>
    <path d="M150 220 L130 262 M210 220 L230 262" ${INK}/>`,
  /** A lanyard badge, a name on it (the panel's text). */
  badge: `<path d="M150 0 L180 70 L210 0" fill="none" stroke="currentColor" stroke-width="12"/>
    <rect x="100" y="70" width="160" height="200" rx="10" fill="#fbf8ef" ${INK}/>
    <rect x="100" y="70" width="160" height="40" rx="10" fill="currentColor" ${INK}/>
    <circle cx="180" cy="156" r="32" fill="#c8ccd2" ${INK}/>
    <rect x="166" y="64" width="28" height="16" rx="4" fill="#545a63"/>`,
  /** A cardboard box, taped. */
  box: `<path d="M70 110 L180 70 L290 110 L290 230 L180 270 L70 230 Z" fill="#c89a5b" ${INK}/>
    <path d="M70 110 L180 150 L290 110 M180 150 L180 270" fill="none" ${INK}/>
    <path d="M125 90 L235 130" stroke="currentColor" stroke-width="16"/>`,
};

/** A panel's drawing as SVG (an empty frame when it has none, or its name's unknown). */
export function panelArt(name: string | undefined): string {
  const body = (name && ART[name]) ?? '';
  return `<svg viewBox="0 0 360 280" aria-hidden="true">${body}</svg>`;
}

/** The drawings there are (the story lint checks content against these). */
export const PANEL_ART = Object.keys(ART);
