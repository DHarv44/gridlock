// Phone conversations (packs/calls.ts) as comic speech bubbles beside your character. The caller's
// bubble has the jagged lightning tail comics give a voice coming down a phone line, and their line
// plays through a payphone's or a cell's sound (audio/phoneVoice.ts); your turns get a plain tail
// on the other side and play in your character's voice, clean. One bubble at a time; a call that
// comes in during another waits its turn.
import * as THREE from 'three';
import { CALLERS, CALLS, UNIVERSE, PEDS, type CallSituation, DEFAULT_VOICE, FACTIONS, GANG_CALLERS, genderOf, PLAYER_LINES, PLAYER_SAYS, type PlayerSituation, YOU, youLineId } from '../../shared/packs';
import type { S2C, StoryBubble, TalkVia } from '../../shared/protocol';
import type { Line } from '../audio/phoneVoice';
import type { Sound } from '../audio/sound';
import { clipOf } from '../audio/voiceClips';

function keeper(name?: string) {
  const s = UNIVERSE.salvageStory;
  return s && name && PEDS.some(p => p.id === s.keeper && p.name === name) ? s : undefined;
}

/** One bubble: a voiced line (`id` names its clip): the caller's, or yours (`who` empty). A story
 *  line (client/story) names who says it, hangs over their ped and has their color. */
interface Step { who: string; text: string; id?: string; name?: string; color?: string; ped?: number }
type TalkMsg = Extract<S2C, { t: 'talk' }>;

/** Bubble text: escaped, with a line's breaks kept (a blank line shows as one break). */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
  .replace(/\n{2,}/g, '\n');
/** Long enough to read a bubble with no voice to time it. */
const readTime = (text: string) => 0.9 + text.length * 0.055;
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
/** The HUD along the top that a bubble stays under (px; on a phone, screens narrower than NARROW,
 *  measured: Talk.topHud), and how far a bubble's bottom is above its point (style.css `.talk .tb`
 *  bottom). */
const DESK_TOP = 64, NARROW = 700, BUBBLE_DROP = 46;

function colorOf(who: string): string {
  const gang = Object.entries(GANG_CALLERS).find(([, crew]) => crew.includes(who))?.[0];
  return FACTIONS.find((f) => f.id === gang)?.color ?? '#5a6470';
}

const BOLT = '<svg class="tb-bolt" viewBox="0 0 40 46" aria-hidden="true"><path d="M13 0 L30 0 L21 13 L29 14 L13 29 L19 30 L0 46 L7 27 L1 26 L11 12 L5 11 Z"/></svg>';

/** An exchange waiting to play: how it reaches you, and face to face whose ped is speaking. */
interface Exchange { reply?: 'own' | 'nearby'; via: TalkVia; ped: number; steps: Step[]; done?: () => void }

export class Talk {
  private root = document.createElement('div');
  private queue: Exchange[] = [];
  private busy = false;
  private v = new THREE.Vector3();
  /** Face to face: who's speaking now (their ped), so their bubble is drawn over them; 0 you. */
  private speaker = 0;
  /** A call is on the line (who's speaking, and how it came in), or it's over (null). */
  onLine: (who: string | null, via: TalkVia) => void = () => {};
  /** Where a ped's head is (world x, height, y), for bubbles said face to face. */
  locate: (ped: number) => { x: number; h: number; y: number } | null = () => null;
  /** The color of a ped's side (their faction), for their name face to face. */
  pedColor: (ped: number) => string = () => '#5a6470';
  /** Your character's voice (packs/calls.ts PLAYER_VOICES). */
  voice = DEFAULT_VOICE;

  constructor(parent: HTMLElement, private sound: Sound) {
    this.root.className = 'talk';
    parent.appendChild(this.root);
  }

  get active(): boolean { return this.busy; }

  /** The exchange playing now, and whether you've hung up on it. */
  private current: Exchange | null = null;
  private cut = false;

  /** You hang up: the call on the line ends where it is (and any waiting behind it). Face to face
   *  talk goes on. */
  hangUp(): void {
    if (!this.current || this.current.via === 'face') return;
    this.queue = this.queue.filter((q) => q.via === 'face');
    this.cut = true;
    this.sound.hangUp();
  }

  play(m: TalkMsg): void {
    const steps: Step[] = [];
    for (const [who, s, x] of m.parts) {
      // A line of yours on its own (picking up, asking for work).
      if (who === YOU) {
        const key = PLAYER_SAYS[s as PlayerSituation]?.[x];
        if (key) steps.push({ who: '', text: PLAYER_LINES[key].text, id: youLineId(this.voice, key) });
        continue;
      }
      const situation = s as CallSituation;
      const turns = CALLS[who]?.[situation]?.[x];
      if (!turns) continue;
      for (const t of turns) {
        if (t.by === 'you') steps.push({ who: '', text: t.text, id: youLineId(this.voice, t.key) });
        else if (typeof t.text === 'string') steps.push({ who, text: t.text, id: t.clip });
        else {
          const g = genderOf(this.voice);
          steps.push({ who, text: t.text[g], id: `${t.clip}_${g}` });
        }
      }
    }
    if (!steps.length) return;
    this.queue.push({ via: m.via, ped: m.ped ?? 0, steps });
    if (!this.busy) void this.run();
  }

  /** New questions replace stale replies without interrupting story dialogue or a call. */
  reply(name: string, text: string, ped: number, nearby = false): void {
    // Keep one pending nearby line, giving the player’s own dialogue priority.
    this.queue = this.queue.filter(q => !q.reply || (nearby && q.reply === 'own'));
    if (this.current?.reply && (!nearby || this.current.reply === 'nearby')) { this.cut = true; this.next(); }
    this.queue.push({ via: 'face', ped, reply: nearby ? 'nearby' : 'own', steps: [{ who: 'resident', name, text, ped, color: this.pedColor(ped) }] });
    if (!this.busy) void this.run();
  }

  /** Story lines (client/story): in person, each over whoever says it (ped 0: beside you), unvoiced
   *  for now. Resolves once they've all been said. */
  say(lines: StoryBubble[]): Promise<void> {
    if (!lines.length) return Promise.resolve();
    return new Promise((done) => {
      const steps = lines.map(([name, text, ped, color]): Step => {
        const s = keeper(name);
        const key = s && (['handoff', 'greeting', 'receipt', 'pickup'] as const).find(k => s[k] === text);
        return { who: name ? 'story' : '', name, text, ped, color, id: s && key ? s.keeperVoice + '_' + key : undefined };
      });
      this.queue.push({ via: 'face', ped: 0, steps, done });
      if (!this.busy) void this.run();
    });
  }

  /** Clear only scripted story dialogue, leaving calls and street talk alone. */
  stopStory(): void {
    this.queue = this.queue.filter(call => {
      if (!call.done) return true;
      call.done();
      return false;
    });
    if (this.current?.done) { this.cut = true; this.next(); }
  }

  /** Skips to the next bubble (a click or a key through a story scene). */
  next(): void { this.skip?.(); }
  private skip: (() => void) | null = null;
  private pause(s: number): Promise<void> {
    return new Promise((r) => {
      const t = setTimeout(() => { this.skip = null; r(); }, s * 1000);
      this.skip = () => { clearTimeout(t); this.skip = null; r(); };
    });
  }

  private async run(): Promise<void> {
    this.busy = true;
    while (this.queue.length) {
      const call = this.queue.shift()!;
      this.current = call;
      this.cut = false;
      this.onLine(call.steps.find((s) => s.who)?.who ?? null, call.via);
      for (const s of call.steps) {
        const face = call.via === 'face';
        this.speaker = face && s.who ? s.ped ?? call.ped : 0;
        this.show(s, face ? s.color ?? this.pedColor(call.ped) : null);
        // The caller comes down the line; you're speaking where you stand, as is anyone in person.
        const spoke = await this.sound.line(s.id ? clipOf(s.id) : undefined, s.who && !face ? call.via as Line : 'local');
        if (this.cut) break;
        await this.pause(spoke > 0 ? 0.45 : readTime(s.text));
        if (this.cut) break;
      }
      call.done?.();
      this.current = null;
      this.cut = false;
      this.hide();
      this.onLine(null, call.via);
      await sleep(0.25);
    }
    this.busy = false;
  }

  /** `face`: said in person (a plain tail, over them), in their side's color; null on the phone. */
  private show(s: Step, face: string | null): void {
    const name = s.name ?? (s.who ? CALLERS.find((c) => c.id === s.who)?.name ?? s.who : '');
    this.root.innerHTML = !s.who
      ? `<div class="tb tb-you"><span>${esc(s.text)}</span></div>`
      : face !== null
        // Side colors can be pale (townsfolk's tan): darkened so the name reads on the bubble.
        ? `<div class="tb tb-face"><b class="tb-name" style="color:color-mix(in srgb, ${face} 60%, #121417)">${esc(name)}</b><span>${esc(s.text)}</span></div>`
        : `<div class="tb tb-them">${BOLT}<b class="tb-name" style="color:${colorOf(s.who)}">${esc(name)}</b><span>${esc(s.text)}</span></div>`;
    if (keeper(s.name)) {
      const portrait = document.createElement('canvas');
      portrait.width = portrait.height = 48;
      portrait.style.cssText = 'float:left;margin-right:8px;border-radius:50%;background:#ffc561';
      const ctx = portrait.getContext('2d')!;
      ctx.scale(3, 3);
      for (const [i, row] of ['     bbbbbb','    bbbbbbbb','   bbbbbbbbbb','  dddddddddddd','  hsssssssssh','  hshhhsshhhs','  hsdsssssdsh','  hssssssssh','  hhsssssssh','  hhhhhhhhhh','   hhddddhh','    hhhhhh','   bbshhsbb',' bbbbssssbbbb','bbbbbddddbbbbb','bbbbbddddbbbbb'].entries()) {
        [...row].forEach((k, j) => {
          if (k === ' ') return;
          ctx.fillStyle = k === 'b' ? '#8e4128' : k === 'h' ? '#efe5cf' : k === 's' ? '#c98855' : '#252b39';
          ctx.fillRect(j + 1, i, 1, 1);
        });
      }
      this.root.firstElementChild?.prepend(portrait);
    }
    this.root.classList.add('on');
  }

  private hide(): void {
    this.root.classList.remove('on');
  }

  /** Every frame: keeps the bubbles beside your character's head (`you`: world x, height, y), or
   *  over whoever's talking to you face to face. */
  update(camera: THREE.Camera, you: { x: number; h: number; y: number } | null): void {
    const at = (this.speaker && this.locate(this.speaker)) || you;
    if (!this.busy || !at) return;
    this.v.set(at.x, at.h, at.y).project(camera);
    const w = window.innerWidth, h = window.innerHeight;
    // The bubble sits to one side of the head (yours to the left, theirs to the right): slid along
    // so all of it stays on screen, however narrow (a phone held upright).
    const tb = this.root.firstElementChild as HTMLElement | null;
    const room = (tb?.offsetWidth ?? 0) + 18 + 8;
    let sx = (this.v.x * 0.5 + 0.5) * w;
    sx = tb?.classList.contains('tb-you') ? Math.max(sx, room) : Math.min(sx, w - room);
    sx = Math.min(w - 40, Math.max(40, sx));
    // A head off the top of the screen (close up in first person) leaves the bubble as high as it
    // goes: all of it under the HUD along the top (deeper on a phone held upright: map, buttons,
    // job, cash, clock and bars stack there, so measured: whatever's over the bubble's span). It
    // hangs BUBBLE_DROP above the point.
    let top = DESK_TOP;
    if (w < NARROW && tb) {
      const left = tb.classList.contains('tb-you') ? sx - 18 - tb.offsetWidth : sx + 18, right = left + tb.offsetWidth;
      for (const e of this.topHud(h)) {
        const r = e.getBoundingClientRect();
        if (r.left < right && r.right > left) top = Math.max(top, r.bottom + 8);
      }
    }
    const sy = Math.min(h - 40, Math.max(160, top + (tb?.offsetHeight ?? 0) + BUBBLE_DROP, (-this.v.y * 0.5 + 0.5) * h));
    this.root.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
  }

  /** The HUD's pieces along the top of the screen: the HUD's own blocks, and each piece of the
   *  right-hand column (clock, cash, stars, the respect bars: in touch play its top block is
   *  display: contents, so measured piece by piece), that start in its top third and aren't a whole
   *  side of it. */
  private topHud(h: number): HTMLElement[] {
    const hud = this.root.parentElement;
    if (!hud) return [];
    const blocks = [...hud.children, ...hud.querySelectorAll('.hud-right > *, .hud-tr > *')] as HTMLElement[];
    return blocks.filter((e) => {
      if (e === this.root) return false;
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top < h / 3 && r.height < h / 2;
    });
  }
}
