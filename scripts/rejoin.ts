// Headless check that a character can come back after its connection died without a goodbye (a VPN
// switched off): joining again takes it over from the dead line, which is dropped from the room, and
// the old line closing late doesn't free the character from under the new one. `npx tsx scripts/rejoin.ts`
import { EventEmitter } from 'node:events';
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/rejoin';
const { Lobby } = await import('../src/server/lobby');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol');
const { UNIVERSE } = await import('../src/shared/packs');
const { hi } = await import('./players');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

/** A socket stand-in: records what the server sends and whether it cut the line. */
class FakeWs extends EventEmitter {
  OPEN = 1; readyState = 1; bufferedAmount = 0; got: { t: string; reason?: string }[] = []; cut = false;
  send(d: string) { this.got.push(JSON.parse(d)); }
  ping() {}
  close() { this.cut = true; }
  terminate() { this.cut = true; this.readyState = 3; }
}

const lobby = new Lobby();
const char = { id: 'rejoin-1', universe: UNIVERSE.id, name: 'Vee', created: 1, lastPlayed: 1, cash: 100 };
const hello = (ws: FakeWs) => ws.emit('message', JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, universe: UNIVERSE.id, room: 'RJNA', create: true, ...hi(char) }));

const first = new FakeWs();
lobby.attach(first as never);
hello(first);
await new Promise((r) => setTimeout(r, 50));
check(first.got.some((m) => m.t === 'welcome'), `the first connection joins (${first.got.map((m) => m.t).join(', ')})`);

// The line goes dead: no close. The same character joins from a new one.
const second = new FakeWs();
lobby.attach(second as never);
hello(second);
await new Promise((r) => setTimeout(r, 50));
check(second.got.some((m) => m.t === 'welcome'), `joining again takes the character over (${second.got.map((m) => m.reason ?? m.t).join(', ')})`);
check(first.cut, 'the dead connection is cut');

// The old socket's close turning up late leaves the new one holding the character.
first.emit('close');
check((lobby as unknown as { active: Map<string, unknown> }).active.has(char.id), 'a late close from the old line leaves the character held by the new one');
const third = new FakeWs();
lobby.attach(third as never);
hello(third);
await new Promise((r) => setTimeout(r, 50));
check(second.cut && third.got.some((m) => m.t === 'welcome'), 'a third join takes it from the second in turn');

console.log(failures ? `${failures} check(s) failed` : 'all rejoin checks passed');
process.exit(failures ? 1 : 0);
