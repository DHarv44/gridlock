// The console (the ` key, client hud/devConsole.ts): a command line into the game. Each command is a
// word and its arguments; the registry below says what each does, so more can be added beside them.
// `cheat` runs the phone's cheats (systems/cheats.ts) on you, or on another player named at the end:
// "cheat money 100000", "cheat money 100000 Bailey Morales". Who may use it is `consoleAccess`:
// anyone for now, the one place to lock it to the host or an admin password later. It's private:
// what it prints goes only to whoever typed it, and nobody else is told a cheat was used (only what
// the cheat does to the world, the time or the weather, shows to everyone).
import type { Player } from '../entities';
import type { World } from '../world';
import { cheat, cheatList, cheatNames, cheatWords } from './cheats';

/** What the console's for: the world, the player typing, and whether they host the game. */
export interface ConsoleCtx { w: World; pl: Player; host: boolean }
interface Command { args: string; about: string; run: (c: ConsoleCtx, a: string[]) => string[] }

/** Who may use the console. Open for now; lock to `c.host` (or a password) here. */
export const consoleAccess = (_c: ConsoleCtx): boolean => true;

const COMMANDS: Record<string, Command> = {
  help: { args: '[command]', about: 'The commands, or one in full.', run: (_c, [name]) => {
    if (name?.toLowerCase() === 'cheat') return ['cheat <cheat> [args] [player]: on you, or on the player named at the end.', ...cheatList().map((l) => `  ${l}`)];
    const c = name ? command(name.toLowerCase()) : undefined;
    const line = (k: string, c: Command) => `${k}${c.args ? ` ${c.args}` : ''}: ${c.about}`;
    if (c) return [line(name.toLowerCase(), c)];
    return Object.entries(COMMANDS).map(([k, c]) => line(k, c));
  } },
  players: { args: '', about: 'Who\'s in the game.', run: ({ w }) => [...w.players.values()].map((p) => p.name) },
  cheat: { args: '<cheat> [args] [player]', about: 'A cheat on you, or on someone (cheat ? lists them).', run: (c, a) => {
    const { w, pl } = c;
    if (!a.length) return ['Usage: cheat <cheat> [args] [player]. cheat ? lists the cheats.'];
    if (a[0] === '?' || a[0].toLowerCase() === 'help') return COMMANDS.help.run(c, ['cheat']);
    // A player named at the end (names can have spaces: the longest that matches).
    const players = [...w.players.values()];
    for (let k = Math.min(4, a.length - 1); k >= 1; k--) {
      const name = a.slice(-k).join(' ').toLowerCase();
      const who = players.find((p) => p.name.toLowerCase() === name);
      if (who) return [cheat(w, who, a.slice(0, -k).join(' '), pl, true)];
    }
    return [cheat(w, pl, a.join(' '), pl, true)];
  } },
};
/** A command by its word; only the registry's own (a typed `constructor` is no command). */
const command = (word: string): Command | undefined => (Object.hasOwn(COMMANDS, word) ? COMMANDS[word] : undefined);

/** What Tab completes at the console (client hud/devConsole.ts), by the words typed before it: ''
 *  the commands, `help` the commands, `cheat` the cheats, `cheat gun` the weapons, `cheat weather` the
 *  kinds of weather, and so on for every cheat that takes something. Each list in alphabetical order. */
export function consoleWords(c: ConsoleCtx): Record<string, string[]> {
  if (!consoleAccess(c)) return {};
  const abc = (list: string[]) => [...new Set(list)].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const commands = abc(Object.keys(COMMANDS));
  const out: Record<string, string[]> = { '': commands, help: commands, cheat: abc(cheatNames()) };
  for (const [name, list] of Object.entries(cheatWords(c.w))) out[`cheat ${name}`] = abc(list);
  return out;
}

/** Runs a line typed at the console; what it prints back. */
export function runConsole(c: ConsoleCtx, line: string): string[] {
  if (!consoleAccess(c)) return ['The console is locked.'];
  const [word = '', ...args] = line.trim().split(/\s+/);
  if (!word) return [];
  const cmd = command(word === '?' ? 'help' : word.toLowerCase());
  if (!cmd) return [`Unknown command "${word}". Type help.`];
  return cmd.run(c, args);
}
