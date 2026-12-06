// Public and private games (docs/FRONTEND.md), kept by the lobby: each running game's mode, how
// many may play, and who's in it in the order they came (the first is its host, who can make it
// public or private; when they leave, the next longest there takes over). Public games are listed
// in the front end's Multiplayer screen for anyone to join; private ones only by their code. Each
// goes by a name: the one its host gave it, or the host's own ("Ana's game").
import type { RoomListing, S2C } from '../shared/protocol';
import type { RoomHost } from './roomHost';
import { gameName } from '../shared/roomSettings';

export interface Member { name: string; send: (m: S2C) => void }
interface Game { public: boolean; mode: string; slots: number; name: string; since: number; members: Member[] }

export class GameDirectory {
  private games = new Map<string, Game>();

  /** A game starting. One reopened from its save (Continue) comes back as its host last left it
   *  (public unless they made it private: the player's own list of their games remembers, and its
   *  name). */
  open(code: string, opts: { public: boolean; mode: string; slots: number; name: string }): void {
    if (!this.games.has(code)) this.games.set(code, { ...opts, since: Date.now(), members: [] });
  }

  /** No room for another player (its slots taken). */
  full(code: string, players: number): boolean {
    const g = this.games.get(code);
    return !!g && players >= g.slots;
  }

  join(code: string, m: Member): void {
    const g = this.games.get(code);
    if (!g) return;
    g.members.push(m);
    this.tell(g);
  }

  leave(code: string, m: Member): void {
    const g = this.games.get(code);
    if (!g) return;
    const was = g.members[0];
    g.members = g.members.filter((x) => x !== m);
    if (was === m) this.tell(g); // someone else is host now
  }

  /** The host's choice; anyone else's is ignored. Everyone in it is told. */
  setPublic(code: string, m: Member, pub: boolean): void {
    const g = this.games.get(code);
    if (!g || g.members[0] !== m || g.public === pub) return;
    g.public = pub;
    this.tell(g);
    const text = pub ? `${m.name} made this game public: anyone can join it from Multiplayer.`
      : `${m.name} made this game private: only the code or an invite link gets you in.`;
    for (const x of g.members) x.send({ t: 'msg', kind: 'info', text });
  }

  /** Whether `m` hosts their game (the one there longest). */
  isHost(code: string, m: Member): boolean { return this.games.get(code)?.members[0] === m; }

  forget(code: string): void { this.games.delete(code); }

  /** Public games with someone in them; or, given `codes`, those games whatever they are (you
   *  know their codes: your recent games). */
  listing(rooms: Iterable<RoomHost>, codes?: Set<string>): RoomListing[] {
    const out: RoomListing[] = [];
    for (const r of rooms) {
      const g = this.games.get(r.code);
      if (!g || r.size === 0 || (codes ? !codes.has(r.code) : !g.public)) continue;
      out.push({ code: r.code, universe: r.universe, players: r.size, max: g.slots, names: r.names(), mode: g.mode, host: g.members[0]?.name ?? '', since: g.since, public: g.public, name: g.name, ...(r.cheated ? { cheats: true } : {}) });
    }
    return out.sort((a, b) => b.players - a.players || a.since - b.since);
  }

  /** Everyone in it hears whether it's listed, who hosts it, and what it goes by now (its host's
   *  name, if it has none: told again when the host changes). */
  private tell(g: Game): void {
    const name = gameName(g.name, g.members[0]?.name ?? '');
    g.members.forEach((m, i) => m.send({ t: 'privacy', public: g.public, host: i === 0, name, mode: g.mode }));
  }
}
