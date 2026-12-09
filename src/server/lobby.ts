// Lobby: creates/joins rooms by short code and routes socket messages. Each room belongs to one
// universe: the creator's, or its save's. The server hosts every room in a worker thread of its own
// with that universe installed (workerRoom.ts); headless scripts host them in-process (roomHost.ts).
import { createHash, timingSafeEqual } from 'node:crypto';
import { type IntervalHistogram, monitorEventLoopDelay } from 'node:perf_hooks';
import type { WebSocket } from 'ws';
import { DEFAULT_RULES } from '../shared/packs/defaults';
import { cleanName, MODES, RULES, UNIVERSE, type Universe } from '../shared/packs';
import { type C2S, PROTOCOL_VERSION, type RoomListing, type S2C } from '../shared/protocol';
import { settleForDelete } from './deleteGame';
import type { Conn } from './room';
import { LocalRoom, type RoomHost, type Seat } from './roomHost';
import { WorkerRoom } from './workerRoom';
import type { Store } from './db/store';
import { memoryStore } from './db/memoryStore';
import { directStorage } from './db/roomStorage';
import { gzBytes } from './db/saveBody';
import { SAVING_DOWN, type JoinPass, type WorldRecord } from './db/types';
import { characterKey, writesDone } from './db/writeQueue';
import { GameDirectory, type Member } from './gameDirectory';
import { cleanGameName } from '../shared/roomSettings';
import { cleanDays, cleanMonth, realMonth } from '../shared/calendar';
import { RoomAdmission, type RoomLimits } from './roomAdmission';
import { socketConnection } from './socketSafety';
import { missingRoomMessage, RoomRecoveryError } from './roomRecovery';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const ROOM_IDLE_MS = 10 * 60 * 1000;

export interface LobbyOptions {
  /** Every universe the server offers; rooms then run in worker threads. Without it, rooms run
   *  in-process in the installed universe only (headless scripts). */
  universes?: Map<string, Universe>;
  /** Tests and embedded hosts may supply explicit bounds; production defaults come from the environment. */
  limits?: RoomLimits;
  /** Where games and characters are kept (db/store.ts); none: the process's memory store (checks). */
  store?: Store;
}

/** Whether `key` is the server's MONITOR_KEY (headless monitors, scripts/monitor.ts). Without one
 *  set, nobody can watch. */
function monitorKeyOk(key: unknown): boolean {
  const want = process.env.MONITOR_KEY;
  if (!want || typeof key !== 'string') return false;
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(key), hash(want));
}

/** The main thread's longest event-loop stall over the last second or so (ms): it carries every
 *  socket, so a busy one holds back all the rooms' packets. Measured only while a monitor watches. */
let loop: IntervalHistogram | null = null;
let lastLag = 0;
function mainLag(): number {
  if (!loop) {
    loop = monitorEventLoopDelay({ resolution: 10 });
    loop.enable();
    setInterval(() => { lastLag = Math.round(loop!.max / 1e6); loop!.reset(); }, 1000).unref();
  }
  return lastLag;
}

/** What the lobby needs from a character before the room checks the rest. */
function peekCharacter(raw: unknown): { id: string; name: string; universe: string } | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const id = String(c.id ?? '').replace(/[^\w-]/g, '').slice(0, 40);
  const name = cleanName(c.name);
  return id && name && typeof c.universe === 'string' ? { id, name, universe: c.universe } : null;
}

export class Lobby {
  private rooms = new Map<string, RoomHost>();
  private admission: RoomAdmission;
  /** Which games are public, their modes and slots, and their hosts. */
  private games = new GameDirectory();
  /** Character ids currently in (or joining) a game, one game at a time each, and how to drop that
   *  connection: joining again takes the character over (the old line went dead, or another tab). */
  private active = new Map<string, () => void>();
  private universes: Map<string, Universe> | null;
  /** Games being deleted right now: nobody joins them. */
  private shuttingDown = false;
  private closing = new Map<string, Promise<void>>();
  private deleting = new Set<string>();
  /** Games being opened right now (their saves read, their thread starting): one opening each. */
  private opening = new Map<string, Promise<RoomHost | { error: string; universe?: string }>>();
  /** Openings let through admission and not yet running: they hold a room's place meanwhile. */
  private admitted = new Set<string>();
  readonly store: Store;

  constructor(opts: LobbyOptions = {}) {
    this.store = opts.store ?? memoryStore();
    this.universes = opts.universes ?? null;
    this.admission = new RoomAdmission(opts.limits);
    setInterval(() => this.reap(), 60 * 1000).unref();
  }

  private maxPlayers(universe: string): number {
    const u = this.universes?.get(universe);
    return u ? u.rules.maxPlayers ?? DEFAULT_RULES.maxPlayers : RULES.maxPlayers;
  }

  private nameOf = (universe: string): string => this.universes?.get(universe)?.name ?? (universe === UNIVERSE.id ? UNIVERSE.name : universe);

  /** Whether a character is in (or joining) a game right now. */
  playing(id: string): boolean { return this.active.has(id); }

  /** Public games (the Multiplayer screen); with `codes`, those games, public or not. */
  list(codes?: string[]): RoomListing[] {
    return this.games.listing(this.rooms.values(), codes ? new Set(codes.map((c) => c.toUpperCase())) : undefined);
  }

  /** Deletes a saved game for its host (server/deleteGame.ts), once everyone's left: a running empty
   *  game is closed (and saved) first. Null when it's done; or why not. */
  async deleteGame(code: string, id: string, name: string): Promise<string | null> {
    if (this.deleting.has(code)) return 'That game is being deleted.';
    if (this.closing.has(code) || this.opening.has(code)) return 'That game is saving. Try again shortly.';
    const r = this.rooms.get(code);
    if (r && r.size > 0) return `${r.size === 1 ? 'Someone is' : `${r.size} players are`} in it right now. It can be deleted once everyone has left.`;
    this.deleting.add(code);
    try {
      const rec = await this.store.world(code);
      if (rec?.deleted) return null;
      if (!rec) return 'That game isn\'t saved on this server.';
      if (rec.host !== id) return 'Only its host can delete it. You can remove it from your games.';
      if (r) await this.closeRoom(code, r);
      return await this.store.deleteWorld(code, name, settleForDelete(name));
    } finally { this.deleting.delete(code); }
  }

  stats(): { rooms: number; players: number; tickMs: number[] } {
    const rooms = [...this.rooms.values()];
    return { rooms: rooms.length, players: rooms.reduce((a, r) => a + r.size, 0), tickMs: rooms.map((r) => Math.round(r.tickMs * 100) / 100) };
  }

  private async newCode(): Promise<string> {
    for (;;) {
      let c = '';
      for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      if (!this.rooms.has(c) && !this.opening.has(c) && !await this.store.codeTaken(c)) return c;
    }
  }

  /** The room under `code` for a page running `universe`: running, reopened from its save, or new
   *  (`host`: who starts it). One opening at a time per code. */
  private getRoom(code: string, create: boolean, universe: string, host: string | null, mode?: string, month?: number, days?: number, peer = 'unknown'): Promise<RoomHost | { error: string; universe?: string }> {
    const existing = this.rooms.get(code);
    // A room whose thread died isn't kept: this join opens it afresh (from its save, if it has one).
    if (existing && 'failed' in existing && existing.failed) this.rooms.delete(code);
    else if (existing) return Promise.resolve(existing.universe === universe ? existing : { error: `${code} is a game in ${this.nameOf(existing.universe)}.`, universe: existing.universe });
    const pending = this.opening.get(code);
    if (pending) return pending;
    const opening = this.openRoom(code, create, universe, host, mode, month, days, peer).finally(() => this.opening.delete(code));
    this.opening.set(code, opening);
    return opening;
  }

  private async openRoom(code: string, create: boolean, universe: string, host: string | null, mode?: string, month?: number, days?: number, peer = 'unknown'): Promise<RoomHost | { error: string; universe?: string }> {
    const rec = await this.store.world(code);
    if (rec?.deleted) return { error: 'That game was deleted by its host.' };
    const where = rec?.universe ?? (create ? universe : null);
    if (!where) return { error: missingRoomMessage(code) };
    if (where !== universe) return { error: `${code} is a game in ${this.nameOf(where)}.`, universe: where };
    if (this.universes ? !this.universes.has(universe) : universe !== UNIVERSE.id) return { error: 'This server has no such universe.' };
    // Check before allocating a world. Idle and closing rooms still consume capacity; joining
    // an existing room above does not spend a new-room allowance, even when the server is full.
    // Others admitted and still opening (waiting on the store) count as rooms, and as starting ones.
    const admitted = this.admitted.size;
    const starting = [...this.rooms.values()].filter((r) => r instanceof WorkerRoom && r.starting).length + admitted;
    const denied = this.admission.admit(peer, this.rooms.size + admitted, starting);
    if (denied) return { error: denied };
    this.admitted.add(code);
    try { return await this.openAdmitted(code, rec, universe, host, mode, month, days); } finally { this.admitted.delete(code); }
  }

  private async openAdmitted(code: string, rec: WorldRecord | null, universe: string, host: string | null, mode?: string, month?: number, days?: number): Promise<RoomHost | { error: string }> {
    if (!rec && !await this.store.createWorld(code, universe, host)) return { error: 'That code was just taken. Try again.' };
    if (!await this.store.leaseWorld(code)) return { error: 'That game is still being saved by the server before this one. Try again in a few seconds.' };
    const fresh = !rec;
    let room: RoomHost;
    try {
      const [saves, startOvers] = await Promise.all([this.store.loadSaves(code), this.store.startOversIn(code)]);
      room = this.universes
        ? new WorkerRoom({ code, universe, mode, month, days, requireSave: !fresh, startOvers, saves: saves.map((s) => ({ slot: s.slot, gz: gzBytes(s.body) })) }, this.store)
        : new LocalRoom(code, RULES.citySeed, mode, month, days, !fresh, { saves, startOvers, storage: directStorage(this.store, code) });
    } catch (err) {
      void this.store.releaseWorld(code).catch(() => {});
      console.error(`[server] could not open ${code}:`, err);
      return { error: err instanceof RoomRecoveryError ? err.message : `${code} couldn't be opened just now. Its save has not been replaced.` };
    }
    this.rooms.set(code, room);
    return room;
  }

  /** What the room needs to seat this character, read (and its handovers claimed) before the join
   *  reaches it, once their last game's writes have landed. */
  private async passFor(id: string, universe: string, code: string): Promise<JoinPass> {
    await writesDone(characterKey(universe, id));
    return this.store.joinPass(id, universe, code);
  }

  attach(ws: WebSocket, peer = 'unknown'): void {
    const conn: Conn = socketConnection(ws);
    let room: RoomHost | null = null;
    let seat: Seat | null = null;
    let charId: string | null = null;
    let closed = false;
    /** This player in their game's list (games.ts: who's host), and that game's code. */
    let member: Member | null = null;
    let joined = '';
    const unlist = () => { if (member) this.games.leave(joined, member); member = null; };
    const send = (m: S2C) => conn.send(JSON.stringify(m));
    /** Lets the character go (only if it's still this connection's: a takeover moved it on). */
    const release = () => {
      if (charId && this.active.get(charId) === drop) this.active.delete(charId);
      charId = null;
    };
    const reject = (reason: string, universe?: string) => {
      send({ t: 'reject', reason, ...(universe ? { universe } : {}) });
      release();
      room = null;
    };
    /** Out of the game now and the socket cut: the same character joining from a new connection. */
    const drop = () => {
      send({ t: 'reject', reason: 'This character joined from another connection.' });
      closed = true;
      release();
      unlist();
      if (room && seat !== null) room.leave(seat);
      room = null;
      seat = null;
      ws.terminate();
    };
    // A connection that vanished (a VPN switched off, a laptop shut) sends nothing, not even a close:
    // the browser answers pings by itself, so one that misses a ping is gone.
    let alive = true;
    ws.on('pong', () => { alive = true; });
    const heartbeat = setInterval(() => {
      if (ws.readyState !== ws.OPEN) return;
      if (!alive) { ws.terminate(); return; }
      alive = false;
      try { ws.ping(); } catch { ws.terminate(); }
    }, 15_000);
    // A message that isn't an object with a string `t` (`null`, a number) is dropped; one that
    // throws anyway is logged and dropped, and the server and the socket carry on.
    ws.on('message', (raw) => {
      if (closed || ws.readyState !== ws.OPEN) return;
      let msg: C2S;
      try { msg = JSON.parse(String(raw)) as C2S; } catch { return; }
      if (!msg || typeof msg !== 'object' || typeof (msg as { t?: unknown }).t !== 'string') return;
      try { receive(msg); } catch (e) { console.error(`[lobby] message ${String(msg.t).slice(0, 24)} failed:`, e); }
    });
    /** A hello being answered (the store's reads in between): nothing else is taken meanwhile. */
    let joining = false;
    const receive = (msg: C2S) => {
      if (seat === null) {
        if (room || joining || msg.t !== 'hello') return; // still joining, or not a hello
        if (this.shuttingDown) { reject('The server is saving its rooms. Try again shortly.'); return; }
        if (msg.v !== PROTOCOL_VERSION) { send({ t: 'reject', reason: 'Version mismatch: refresh the page.' }); return; }
        if (msg.watch !== undefined) {
          // A headless monitor: into a running room only (watching doesn't open one), with the key.
          if (!monitorKeyOk(msg.watch)) { send({ t: 'reject', reason: 'Watching needs the server\'s monitor key.' }); return; }
          const code = String(msg.room ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
          const host = this.rooms.get(code);
          if (!host || ('failed' in host && host.failed)) { send({ t: 'reject', reason: `No game running in ${code}.` }); return; }
          room = host;
          // Its beats are stamped as this thread sends them (where the time goes: protocol 'beat').
          seat = host.watch({
            send: (data: string) => conn.send(data.startsWith('{"t":"beat"')
              ? `${data.slice(0, -1)},"mt":${Date.now()},"buf":${ws.bufferedAmount},"lag":${mainLag()}}` : data),
            close: conn.close,
          });
          send({ t: 'watching', room: code, universe: host.universe, players: host.names() });
          return;
        }
        const universe = String(msg.universe ?? '');
        let name = String(msg.name ?? '').replace(/[^\w \-.]/g, '').trim().slice(0, 16);
        if (msg.char !== undefined) {
          const peek = peekCharacter(msg.char);
          if (!peek) { send({ t: 'reject', reason: 'That character could not be read.' }); return; }
          if (peek.universe !== universe) { send({ t: 'reject', reason: 'That character lives in another universe.' }); return; }
          this.active.get(peek.id)?.();
          name = peek.name;
          charId = peek.id;
          this.active.set(peek.id, drop);
        }
        if (!name) { send({ t: 'reject', reason: 'Pick a name.' }); return; }
        joining = true;
        void enter(msg, universe, name).catch((err) => {
          console.error('[lobby] join failed:', err);
          if (!closed) reject(this.store.healthy() ? 'The game could not seat you. Please try joining again.' : SAVING_DOWN);
        }).finally(() => { joining = false; });
        return;
      }
      // The host making the game public or private: the lobby's business, not the room's.
      if (msg.t === 'privacy') { if (member) this.games.setPublic(joined, member, !!msg.public); return; }
      // Server settings: the host's only; anyone else's never reaches the room.
      if (msg.t === 'settings' && !(member && this.games.isHost(joined, member))) return;
      // A console line goes with whether its sender hosts (whatever the client claimed).
      if (msg.t === 'console') { room!.onMessage(seat, { ...msg, host: !!(member && this.games.isHost(joined, member)) }); return; }
      room!.onMessage(seat, msg);
    };
    /** Into a game: found, reopened or started (the store read first), then seated. */
    const enter = async (msg: Extract<C2S, { t: 'hello' }>, universe: string, name: string): Promise<void> => {
      const wanted = String(msg.room ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      // Continue: back into that room if it's running, or open it again under the same code.
      const resume = !!msg.resume && wanted.length === 4;
      // A new game under the code it asked for, unless a running or deleted game has it (one saved
      // under it opens as itself: it's never replaced).
      const asked = !resume && !!msg.create && wanted.length === 4 && !this.rooms.has(wanted) && !(await this.store.world(wanted))?.deleted;
      const code = resume ? wanted : msg.create ? (asked ? wanted : await this.newCode()) : wanted;
      if (closed) return;
      // A deleted game is never opened again (server/deleteGame.ts), nor joined while it's going.
      if (this.closing.has(code)) { reject('That game is saving. Try again shortly.'); return; }
      if (this.deleting.has(code)) { reject('That game was deleted by its host.'); return; }
      // A brand-new game's host is whoever started it.
      const fresh = !!msg.create && !resume && !this.rooms.has(code) && !this.opening.has(code) && !await this.store.codeTaken(code);
      // Only a mode there is (every member keeps it with their list of games): anything else, none.
      const mode = MODES.some((m) => m.id === msg.mode) ? msg.mode as string : undefined;
      // A brand-new game starts on the 1st of a month of its host's choosing (systems/startingMonth.ts):
      // the real month unless they picked another (a browser sends the host's; none sent, the server's).
      // Only an explicitly new game gets that default. Continue must find a live room or a
      // recoverable save; older layouts retain their calendar through Room's recovery path.
      const got = await this.getRoom(code, fresh, universe, charId, mode, fresh ? cleanMonth(msg.month) ?? realMonth() : undefined,
        fresh ? cleanDays(msg.settings?.daysPerMonth) ?? cleanDays(msg.days) : undefined, peer);
      if (closed) return;
      if ('error' in got) { reject(got.error, got.universe); return; }
      const host = got;
      const max = this.maxPlayers(universe);
        this.games.open(code, {
          // Started or continued, a game's listed unless its host said private (a Continue says what
          // it was last time); opened by someone joining with its code, it's theirs to share.
          public: (!!msg.create || resume) && msg.public !== false,
          mode: mode ?? 'free',
          slots: Math.max(2, Math.min(max, Math.floor(Number(msg.slots) || max))),
          // (No name: it goes by whoever hosts it, roomSettings.ts gameName.)
          name: cleanGameName(msg.gameName),
        });
      if (this.games.full(code, host.size)) { reject('That game is full.'); return; }
      const pass = charId ? await this.passFor(charId, universe, code) : undefined;
      if (closed) return;
      room = host;
      const res = await host.join(name, conn, msg.char, pass);
      if ('error' in res) { reject(res.error); return; }
      if (closed) { host.leave(res.seat); return; }
      seat = res.seat;
      member = { name, send };
      joined = code;
      this.games.join(code, member);
      // A new game starts with its creator's settings (a reopened one keeps its saved ones).
      if (fresh && msg.settings && this.games.isHost(code, member)) host.onMessage(seat, { t: 'settings', settings: msg.settings });
    };
    ws.on('close', () => {
      clearInterval(heartbeat);
      closed = true;
      release();
      unlist();
      if (room && seat !== null) room.leave(seat);
      room = null;
      seat = null;
    });
  }

  private async closeRoom(code: string, host: RoomHost): Promise<void> {
    const pending = this.closing.get(code);
    if (pending) return pending;
    const closing = host.close();
    this.closing.set(code, closing);
    try { await closing; } finally { this.closing.delete(code); }
    // Saved: another server may have it now (a deploy's new one).
    await this.store.releaseWorld(code).catch((err) => console.warn(`[server] releasing ${code}:`, err));
    this.rooms.delete(code);
    this.games.forget(code);
  }

  /** Finish every room, keeping any that could not be saved available for retry. */
  async closeAll(): Promise<void> {
    this.shuttingDown = true;
    const results = await Promise.allSettled([...this.rooms].map(([code, host]) => this.closeRoom(code, host)));
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length) {
      this.shuttingDown = false;
      throw new AggregateError(failed.map((r) => (r as PromiseRejectedResult).reason), 'Could not save every room');
    }
  }

  private reap(): void {
    const now = Date.now();
    for (const [code, r] of this.rooms) {
      if (r.size === 0 && now - r.emptySince > ROOM_IDLE_MS) {
        void this.closeRoom(code, r).catch((err) => console.warn(`[server] saving idle room ${code}:`, err));
      }
    }
  }
}
