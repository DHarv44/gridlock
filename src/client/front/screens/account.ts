// The Account area (docs/ACCOUNTS-DB.md): this browser's account, made silently on the first visit.
// Its login, a new recovery code (the old one stops working), and getting another account back with
// its login and code. No email, no password to remember: the recovery code is the one secret.
import { api } from '../../lobby/account';
import { recoverForm, saveCodeForm } from '../accountForm';
import { ago, card, type Front } from '../context';
import type { Screen } from '../menu';

interface About { login?: string; recovery?: number | null; error?: string }

export function accountScreen(f: Front): Screen {
  let about: About | null = null;
  let busy = false;
  const load = () => { void api<About>('/api/account').then((a) => { about = a; f.menu.refresh(); }); };
  return {
    title: 'Account',
    enter: load,
    rows() {
      const login = about?.login ?? (about?.error ? 'Not reachable right now' : '…');
      return [
        {
          label: 'Login', sub: login, off: !about?.login,
          detail: () => card('Your account', [
            'Your characters, their cash, cars and gear are kept on the server, in this account. This browser holds it: there\'s no sign-up and no password.',
            'To play them on another browser, or if this one forgets the account, sign in there with this login and your recovery code.',
            about?.error ?? (about?.recovery ? `Recovery code made ${ago(about.recovery)}.` : ''),
          ].filter(Boolean)),
        },
        {
          label: 'New recovery code', sub: 'Hold: the old code stops working', hold: true, off: !about?.login || busy,
          act: () => {
            busy = true;
            void api<{ login?: string; code?: string }>('/api/account/recovery', 'POST', {}).then(async (r) => {
              busy = false;
              if (!r.login || !r.code) { f.error(r.error ?? 'The server can\'t make a code just now.'); return; }
              await saveCodeForm(f.menu, { login: r.login, code: r.code }, false);
              load();
            });
          },
          detail: () => card('New recovery code', [
            'Lost your code, or want a fresh one? A new code is shown once, to save in your password manager.',
            'The old code stops working at once. Nobody can reset an account whose code is lost.',
          ]),
        },
        {
          label: 'Get an account back', sub: 'Sign in with a login and recovery code',
          act: () => { void recoverForm(f.menu).then((ok) => { if (ok) location.reload(); }); },
          detail: () => card('Get an account back', [
            'Played on another browser, or this one forgot you? Sign in with the login and recovery code you saved.',
            'This browser then plays as that account and its characters.',
          ]),
        },
      ];
    },
  };
}

/** A new account's code, shown once the main menu's up and free (not under the title or the creator). */
export function offerRecovery(f: Front, r: { login: string; code: string } | null): void {
  if (!r) return;
  const when = () => {
    if (f.menu.paused || f.menu.screen?.title !== '') { setTimeout(when, 400); return; }
    void saveCodeForm(f.menu, r, true);
  };
  when();
}
