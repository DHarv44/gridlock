// Tab at the console (hud/devConsole.ts), the way a command prompt does it: the word being typed is
// finished with the first command (or argument) that starts with it, and Tab again steps on to the
// next one (Shift+Tab back), round and round, until you type something else. On an empty line it
// steps through the commands; after `cheat ` (or `cheat` itself) through the cheats. What can follow
// what comes from the server (systems/console.ts consoleWords): '' the commands, then each command's
// first argument.

export class Completer {
  /** '' → the commands; a command → what its first argument can be. */
  words: Record<string, string[]> = {};
  /** The Tabs in a row: the line up to the word, the words it steps through, which one's showing. */
  private cycle: { head: string; list: string[]; i: number } | null = null;

  /** The line after a Tab (`back`: Shift+Tab), or null when nothing completes. */
  tab(line: string, back: boolean): string | null {
    const c = this.cycle;
    if (c) {
      c.i = (c.i + (back ? -1 : 1) + c.list.length) % c.list.length;
      return c.head + c.list[c.i];
    }
    const m = /^(.*?)(\S*)$/.exec(line)!;
    let head = m[1], part = m[2].toLowerCase();
    let list = this.pool(head).filter((w) => w.startsWith(part));
    // A command typed in full, nothing more to finish: on to its arguments.
    if (list.length === 1 && list[0] === part && this.pool(`${head}${part} `).length) {
      head = `${head}${m[2]} `; part = '';
      list = this.pool(head);
    }
    if (!list.length) return null;
    this.cycle = { head, list, i: back ? list.length - 1 : 0 };
    return head + list[this.cycle.i];
  }

  /** Anything but Tab typed: the next Tab starts afresh from what's on the line. */
  reset(): void { this.cycle = null; }

  /** What the next word can be after `head` (the line up to it). */
  private pool(head: string): string[] {
    const before = head.trim().split(/\s+/).filter(Boolean);
    if (!before.length) return this.words[''] ?? [];
    return before.length === 1 ? this.words[before[0].toLowerCase()] ?? [] : [];
  }
}
