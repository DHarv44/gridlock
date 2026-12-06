// Tab at the console (hud/devConsole.ts), the way a command prompt does it: the word being typed is
// finished with the first command (or argument) that starts with it, and Tab again steps on to the
// next one (Shift+Tab back), round and round, until you type something else. Every list is in
// alphabetical order. On an empty line it steps through the commands; after `cheat ` (or `cheat`
// itself) through the cheats; after `cheat gun ` through the weapons, and so on at any depth. What
// can follow what comes from the server (systems/console.ts consoleWords), keyed by the words before
// it: '' the commands, `cheat` the cheats, `cheat weather` the kinds of weather.

export class Completer {
  /** The words typed so far (lowercase, one space between) → what the next word can be. */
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
    let list = this.pool(head).filter((w) => w.toLowerCase().startsWith(part));
    // A word typed in full, nothing more to finish: on to what can follow it.
    if (list.length === 1 && list[0].toLowerCase() === part && this.pool(`${head}${part} `).length) {
      head = `${head}${m[2]} `; part = '';
      list = this.pool(head);
    }
    if (!list.length) return null;
    this.cycle = { head, list, i: back ? list.length - 1 : 0 };
    return head + list[this.cycle.i];
  }

  /** Anything but Tab typed: the next Tab starts afresh from what's on the line. */
  reset(): void { this.cycle = null; }

  /** What the next word can be after `head` (the line up to it), in alphabetical order. */
  private pool(head: string): string[] {
    const key = head.trim().split(/\s+/).filter(Boolean).join(' ').toLowerCase();
    return [...(this.words[key] ?? [])].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  }
}
