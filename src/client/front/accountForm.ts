// The account's two forms over the menu (docs/ACCOUNTS-DB.md "Getting an account back"). Both are
// real forms, so the browser's password manager does the keeping: the first shows the login and the
// recovery code (once) as a username and a new password, and saving it is the submit; the second
// signs in with them (username and current password), which the saved entry fills in.
import { ACCOUNT_HEADER, accountKey, type Recovery, useAccountKey } from '../lobby/account';
import { el } from './context';
import type { Menu } from './menu';

const LOST = 'Nobody can reset it: lose the code and this account, and its characters, can\'t be got back.';

/** A field: its label over an input. */
function field(label: string, input: HTMLInputElement): HTMLElement {
  const l = el('label', 'fr-field');
  l.append(el('span', '', label), input);
  return l;
}
function input(type: string, name: string, autocomplete: string, value = ''): HTMLInputElement {
  const i = el('input', 'fr-input');
  Object.assign(i, { type, name, value, autocomplete, spellcheck: false });
  i.setAttribute('autocapitalize', 'off');
  return i;
}

/** A form over the menu (paused meanwhile), gone on submit's success, Cancel or Escape. */
function overlay(menu: Pick<Menu, 'paused'>, title: string, lines: string[], build: (form: HTMLFormElement, done: () => void, say: (text: string) => void) => void): Promise<void> {
  return new Promise((resolve) => {
    const was = menu.paused;
    menu.paused = true;
    const back = el('div', 'fr-dialog');
    const form = el('form', 'fr-card fr-form');
    form.append(el('h3', '', title), ...lines.map((t) => el('p', '', t)));
    const error = el('p', 'fr-form-error');
    const done = () => {
      window.removeEventListener('keydown', esc, true);
      back.remove();
      menu.paused = was;
      resolve();
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } };
    window.addEventListener('keydown', esc, true);
    build(form, done, (text) => { error.textContent = text; });
    form.append(error);
    back.append(form);
    document.body.append(back);
    // The first empty field (signing in), else the submit (saving the code shown).
    ([...form.querySelectorAll('input')].find((i) => !i.value) ?? form.querySelector<HTMLElement>('button[type=submit]'))?.focus();
  });
}

function buttons(form: HTMLFormElement, submit: string, cancel: string, done: () => void): HTMLButtonElement {
  const row = el('div', 'fr-form-buttons');
  const go = el('button', 'fr-button fr-primary', submit);
  go.type = 'submit';
  const no = el('button', 'fr-button', cancel);
  no.type = 'button';
  no.addEventListener('click', done);
  row.append(go, no);
  form.append(row);
  return go;
}

/** Shows the login and recovery code once, as a form the browser offers to save as a password. */
export function saveCodeForm(menu: Pick<Menu, 'paused'>, r: Recovery, isNew: boolean): Promise<void> {
  return overlay(menu, isNew ? 'Save your account' : 'Your new recovery code', [
    isNew
      ? 'Your characters are kept on the server, in an account this browser holds. Save its login and recovery code to get them back on another browser, or if this one forgets them.'
      : 'Your old recovery code no longer works. Save this one in its place.',
    'This code is shown only now. Save it with your browser\'s password manager (the button below), or write it down.',
    LOST,
  ], (form, done) => {
    const code = input('password', 'password', 'new-password', r.code);
    form.append(field('Login', input('text', 'username', 'username', r.login)), field('Recovery code', code));
    const tools = el('div', 'fr-form-tools');
    const show = el('button', 'fr-link', 'Show');
    show.type = 'button';
    show.addEventListener('click', () => { code.type = code.type === 'password' ? 'text' : 'password'; show.textContent = code.type === 'password' ? 'Show' : 'Hide'; });
    const copy = el('button', 'fr-link', 'Copy');
    copy.type = 'button';
    copy.addEventListener('click', () => { void navigator.clipboard?.writeText(`${r.login} ${r.code}`).then(() => { copy.textContent = 'Copied'; }, () => {}); });
    tools.append(show, copy);
    form.append(tools);
    buttons(form, 'Save it', 'I\'ve saved it elsewhere', done);
    // Submitting is the save: the password manager sees the form go with its fields filled in.
    form.addEventListener('submit', (e) => { e.preventDefault(); setTimeout(done, 50); });
  });
}

/** Signs this browser into an account with its login and recovery code: true once it has. */
export function recoverForm(menu: Pick<Menu, 'paused'>): Promise<boolean> {
  let ok = false;
  return overlay(menu, 'Get an account back', [
    'Sign in with the login and recovery code you saved. This browser then plays as that account.',
    'The characters on this browser\'s account now stay with it: save its code first if you want them again.',
  ], (form, done, say) => {
    const login = input('text', 'username', 'username');
    login.placeholder = 'GL-XXXX-XXXX';
    const code = input('password', 'password', 'current-password');
    form.append(field('Login', login), field('Recovery code', code));
    const go = buttons(form, 'Sign in', 'Cancel', done);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      go.disabled = true;
      say('');
      void fetch('/api/account/recover', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(accountKey() ? { [ACCOUNT_HEADER]: accountKey() } : {}) },
        body: JSON.stringify({ login: login.value, code: code.value }),
      }).then(async (r) => {
        const m = (await r.json().catch(() => ({}))) as { key?: string; error?: string };
        if (!r.ok || !m.key) { say(m.error ?? 'The server can\'t be reached.'); return; }
        useAccountKey(m.key);
        ok = true;
        done();
      }, () => say('The server can\'t be reached.')).finally(() => { go.disabled = false; });
    });
  }).then(() => ok);
}
