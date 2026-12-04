// The console: ` (the key under Esc) slides a command line down from the top of the screen. Lines
// go to the server (systems/console.ts), which runs them and sends back what to print: `help`,
// `players`, `cheat money 100000`, `cheat money 100000 Bailey Morales`. Enter sends, ↑/↓ walk back
// through what you typed, Esc or ` closes it. The game's keys are the console's while it's open.
import './devConsole.css';

export interface ConsoleHooks {
  send: (line: string) => void;
  /** The console opened (the game should stop reading keys) and closed (start again). */
  opened: () => void;
  closed: () => void;
}

const KEEP = 200;

export class DevConsole {
  private root: HTMLDivElement;
  private log: HTMLDivElement;
  private input: HTMLInputElement;
  private history: string[] = [];
  private at = 0;
  isOpen = false;

  constructor(parent: HTMLElement, private hooks: ConsoleHooks) {
    this.root = document.createElement('div');
    this.root.className = 'dcon';
    this.log = document.createElement('div');
    this.log.className = 'dcon-log';
    const row = document.createElement('label');
    row.className = 'dcon-row';
    row.textContent = '>';
    this.input = document.createElement('input');
    this.input.spellcheck = false;
    this.input.autocomplete = 'off';
    this.input.maxLength = 200;
    row.append(this.input);
    this.root.append(this.log, row);
    parent.append(this.root);
    this.print(['Type help for the commands.'], 'dim');
    // ` opens it from anywhere in the game, but not while you're typing somewhere else (chat, a form).
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Backquote' || this.isOpen || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.open();
    }, true);
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.code === 'Backquote' || e.key === 'Escape') { e.preventDefault(); this.close(); }
      else if (e.key === 'Enter') this.submit();
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); this.walk(e.key === 'ArrowUp' ? -1 : 1); }
    });
    this.input.addEventListener('keyup', (e) => e.stopPropagation());
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.root.classList.add('on');
    this.hooks.opened();
    this.input.focus();
    this.log.scrollTop = this.log.scrollHeight;
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.classList.remove('on');
    this.input.blur();
    this.hooks.closed();
  }

  /** Lines from the server (or the console itself). */
  print(lines: string[], kind: 'out' | 'in' | 'dim' = 'out'): void {
    for (const l of lines) {
      const d = document.createElement('div');
      d.className = `dcon-line ${kind}`;
      d.textContent = l;
      this.log.append(d);
    }
    while (this.log.childElementCount > KEEP) this.log.firstElementChild!.remove();
    this.log.scrollTop = this.log.scrollHeight;
  }

  private submit(): void {
    const line = this.input.value.trim();
    this.input.value = '';
    if (!line) return;
    if (this.history[this.history.length - 1] !== line) this.history.push(line);
    this.at = this.history.length;
    this.print([`> ${line}`], 'in');
    if (line.toLowerCase() === 'clear') { this.log.replaceChildren(); return; }
    this.hooks.send(line);
  }

  private walk(by: number): void {
    if (!this.history.length) return;
    this.at = Math.max(0, Math.min(this.history.length, this.at + by));
    this.input.value = this.history[this.at] ?? '';
    const n = this.input.value.length;
    this.input.setSelectionRange(n, n);
  }
}
