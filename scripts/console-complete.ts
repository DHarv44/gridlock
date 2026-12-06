// Headless check of the console (server systems/console.ts, client hud/consoleComplete.ts): Tab
// completes at every depth from the server's word lists, each in alphabetical order (`cheat` → the
// first cheat, `cheat guns ` → the first gun, then the next, Shift+Tab back; a partly typed word
// narrows the list); the console itself is private (nobody else sees what's typed or printed), but
// every cheat, typed or dialed on the phone, is announced to everyone in the game (who, which, on
// whom), and the game's marked for good: told to whoever joins later, and saved with it.
// `npx tsx scripts/console-complete.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-console-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { Completer } = await import('../src/client/hud/consoleComplete');
const { cheat } = await import('../src/server/game/systems/cheats');
const { WEATHER_KINDS } = await import('../src/shared/world/weather');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const abc = (l: string[]) => l.every((w, i) => i === 0 || l[i - 1].localeCompare(w, 'en', { numeric: true }) <= 0);

const room = new Room('CONSOLE', RULES.citySeed);
room.stop();
const heard: Record<string, any[]> = { a: [], b: [] };
const a = room.join('Typist', { send: (m) => { heard.a.push(JSON.parse(m)); }, close: () => {} });
const b = room.join('Bystander', { send: (m) => { heard.b.push(JSON.parse(m)); }, close: () => {} });
if (typeof a === 'string' || typeof b === 'string') throw new Error('join failed');
const say = (line: string, words = false) => room.onMessage(a, { t: 'console', line, ...(words ? { words: true } : {}) });

// The word lists, as the client asks for them on first opening the console.
heard.a.length = 0;
say('', true);
const words: Record<string, string[]> = heard.a.find((m) => m.t === 'console' && m.words)?.words ?? {};
const lists = Object.entries(words);
check(lists.length > 5 && lists.every(([, l]) => abc(l)), `every list is in alphabetical order (${lists.length} lists)`);
for (const key of ['cheat gun', 'cheat guns', 'cheat car', 'cheat item', 'cheat weather', 'cheat month', 'cheat time', 'cheat tp', 'cheat wanted', 'cheat money'])
  check((words[key]?.length ?? 0) > 1, `\`${key} \` completes (${words[key]?.length ?? 0} words)`);

const c = new Completer();
c.words = words;
const cheats = words.cheat, guns = words['cheat guns'];
check(c.tab('cheat', false) === `cheat ${cheats[0]}`, `\`cheat\` Tab → the first cheat, "${cheats[0]}"`);
check(c.tab('cheat ' + cheats[0], false) === `cheat ${cheats[1]}`, `Tab again → the next, "${cheats[1]}"`);
c.reset();
check(c.tab('cheat guns ', false) === `cheat guns ${guns[0]}` && c.tab('', false) === `cheat guns ${guns[1]}`,
  `\`cheat guns \` Tab → the first gun, "${guns[0]}", then "${guns[1]}"`);
check(c.tab('', true) === `cheat guns ${guns[0]}` && c.tab('', true) === `cheat guns ${guns[guns.length - 1]}`, 'Shift+Tab steps back, round to the last');
c.reset();
check(c.tab('cheat guns', false) === `cheat guns ${guns[0]}`, '`cheat guns` typed in full: on to the guns');
c.reset();
check(c.tab('cheat weather sn', false) === 'cheat weather snow', 'a partly typed word narrows the list (`cheat weather sn` → snow)');
c.reset();
check(c.tab('CHEAT Weather ', false) === `CHEAT Weather ${words['cheat weather'][0]}`, 'what you typed is matched whatever its case');
c.reset();
check(c.tab('cheat zzz ', false) === null, 'nothing to complete: nothing changes');

// The console itself is private (nobody else sees what's typed or what it prints), but every cheat is
// announced to everyone in the game, by whom, which and on whom, and the game's marked for good.
check(!room.world.cheated, 'no cheats yet: the game isn\'t marked');
heard.a.length = heard.b.length = 0;
say('cheat money 5000');
say('cheat weather snow');
say('cheat heal Bystander');
check(!heard.b.some((m) => m.t === 'console'), 'another player sees nothing of the console itself');
const lines = heard.b.filter((m) => m.t === 'msg' && /used a cheat/.test(m.text ?? '')).map((m) => m.text as string);
check(lines.length === 3 && lines.includes('Typist used a cheat: money 5000.') && lines.includes('Typist used a cheat: heal on Bystander.'),
  `everyone else is told each cheat, which and on whom (${JSON.stringify(lines)})`);
check(heard.a.some((m) => m.t === 'msg' && m.text === 'Typist used a cheat: weather snow.'), 'whoever used it sees the same line');
check(WEATHER_KINDS[room.world.weather.to] === 'snow', 'what a console cheat does to the world happens for everyone (it snows)');
check(heard.a.some((m) => m.t === 'console' && m.lines?.some((l: string) => /Healed/.test(l))), 'whoever typed it is told what came of it');
check(room.world.cheated && heard.a.filter((m) => m.t === 'cheats').length === 1 && heard.b.filter((m) => m.t === 'cheats').length === 1,
  'the first cheat marks the game, and everyone in it is told once');

// Dialed on the phone, a cheat is announced the same way.
heard.b.length = 0;
cheat(room.world, a, 'money 10');
check(heard.b.some((m) => m.t === 'msg' && m.text === 'Typist used a cheat: money 10.'), 'a cheat dialed on the phone is announced too');

// The mark is saved with the game: a player joining later, and the game continued, still see it.
const late: any[] = [];
const c2 = room.join('Latecomer', { send: (m) => { late.push(JSON.parse(m)); }, close: () => {} });
check(typeof c2 !== 'string' && late.some((m) => m.t === 'cheats'), 'someone joining later is told cheats were used here');
room.persist();
const again = new Room('CONSOLE', RULES.citySeed);
again.stop();
check(again.world.cheated, 'the mark is saved with the game: continued, it\'s still marked');
const fresh = new Room('CLEAN', RULES.citySeed);
fresh.stop();
check(!fresh.world.cheated, 'another game isn\'t');

console.log(failures ? `${failures} check(s) failed` : 'all console checks passed');
process.exit(failures ? 1 : 0);
