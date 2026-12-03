// Headless check of being asked along on a crewmate's story mission while busy (game/story/join.ts):
// the call says answering drops what you're on; picking up drops it (your own story run, or a gang
// job) and brings you onto theirs; declining keeps it. `npx tsx scripts/crew-story.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/crew-story';
const { Room } = await import('../src/server/room');
const { MISSIONS, RULES } = await import('../src/shared/packs');
type S2C = import('../src/shared/protocol').S2C;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('CRWS', RULES.citySeed);
room.stop();
const inbox = new Map<string, S2C[]>();
const join = (name: string) => {
  const got: S2C[] = [];
  inbox.set(name, got);
  const pl = room.join(name, { send: (s: string) => got.push(JSON.parse(s)), close: () => {} });
  if (typeof pl === 'string') throw new Error(pl);
  return pl;
};
const host = join('Host'), mate = join('Mate');
room.stop();
const tick = (n = 1) => { for (let i = 0; i < n; i++) room.tick(); };
const ringing = () => [...inbox.get('Mate')!].reverse().find((m) => m.t === 'call' && m.state === 'ring') as Extract<S2C, { t: 'call' }> | undefined;
/** Any other call ringing (the welcome call, a gang) is turned down first: a busy line can't ring. */
const clearCalls = () => {
  if (mate.cell.ringing) room.onMessage(mate, { t: 'call', accept: false });
  inbox.get('Mate')!.length = 0;
};

// One crew.
room.onMessage(host, { t: 'crew', op: 'invite', id: mate.id });
room.onMessage(mate, { t: 'crew', op: 'accept', id: host.id });
check(room.crews.together(host, mate), 'Host and Mate are a crew');
for (const p of [host, mate]) p.met.add('story:1.1');
tick(5);

// A shift is each player's own: Host starting one rings nobody, and Mate can start one too.
clearCalls();
check(room.story.devStart(host, 'shift') === null && host.storyRun?.mission.id === 'shift', 'Host is on a shift');
tick(2);
check(!ringing(), "nobody in Host's crew is rung for it");
room.story.drop(host);
tick(2);

// Mate on a shift of their own, Host starts another story mission: Mate's call says it drops the shift.
const firstOf = (id: string) => room.story.devStart(id === 'shift' ? mate : host, id) ?? '';
check(firstOf('shift') === '' && mate.storyRun?.mission.id === 'shift', 'Mate is on a Swiftbox shift');
const next = room.story.open(host).find((m) => m.id !== 'shift')!;
clearCalls();
check(room.story.devStart(host, next.id) === null, `Host starts ${next.id} "${next.title}"`);
tick(2);
let call = ringing();
check(!!call && /drops your "Swiftbox Shift"/.test(String(call.sub)), `Mate's call says so: "${call?.sub}"`);
room.onMessage(mate, { t: 'call', accept: true });
tick(2);
check(mate.storyRun === host.storyRun && !!host.storyRun, 'picking up drops the shift and puts Mate on Host\'s mission');
check(inbox.get('Mate')!.some((m) => m.t === 'msg' && /left your "Swiftbox Shift"/.test(m.text)), 'Mate is told the shift was dropped');

// Declining keeps your own: Mate on a gang job, Host starts again.
room.story.drop(host);
room.story.drop(mate);
// Off the depot's markers (a shift would start under Mate otherwise).
const far = () => { const p = room.world.peds.get(mate.pid)!; p.body.x = 900; p.body.y = 900; };
far();
tick(30 * 20);
check(!mate.storyRun, `Mate is off it (${mate.storyRun?.mission.id ?? 'nothing'})`);
const job = MISSIONS.findIndex((m) => m.kind === 'courier');
check(room.missions.devJob(mate, MISSIONS[job].id) === null && !!mate.mission, `Mate is on a job ("${MISSIONS[job].title}")`);
clearCalls();
room.story.devStart(host, next.id);
tick(2);
call = ringing();
check(!!call && /drops your job/.test(String(call.sub)), `Mate's call names the job: "${call?.sub}"`);
room.onMessage(mate, { t: 'call', accept: false });
tick(2);
check(!!mate.mission && !mate.storyRun, 'declining keeps the job');

// Busy after the call went out: asked again before anything's dropped.
room.story.drop(host);
room.missions.drop(mate);
far();
tick(30 * 20);
clearCalls();
room.story.devStart(host, next.id);
tick(2);
call = ringing();
check(!!call && !/drops/.test(String(call.sub)), `free when rung: "${call?.sub}"`);
room.missions.devJob(mate, MISSIONS[job].id);
room.onMessage(mate, { t: 'call', accept: true });
tick(2);
call = ringing();
check(!!mate.mission && !mate.storyRun && !!call && /drops your job/.test(String(call.sub)), `got busy meanwhile: asked again ("${call?.sub}")`);
room.onMessage(mate, { t: 'call', accept: true });
tick(2);
check(!mate.mission && mate.storyRun === host.storyRun, 'yes to that: the job dropped, on Host\'s mission');

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
