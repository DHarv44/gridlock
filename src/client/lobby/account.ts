// This browser's account (docs/ACCOUNTS-DB.md): made silently on the first visit, no sign-up. The
// server hands out a random key, the browser keeps it, and every character call carries it. The
// account's login and recovery code (shown once, saved as a password: front/accountForm.ts) get it
// back on another browser.
const KEY = 'gridlock.account.v1';
export const ACCOUNT_HEADER = 'x-gridlock-key';

const read = (): string => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
const write = (key: string) => { try { localStorage.setItem(KEY, key); } catch { /* private window: this visit only */ } };
let memo = '';

/** The key, if this browser has one yet. */
export const accountKey = (): string => memo || (memo = read());

/** Replaces this browser's key (an account recovered with its code). */
export function useAccountKey(key: string): void { memo = key; write(key); }

/** A login and recovery code to show the player once (a new account's, until it's been shown). */
export interface Recovery { login: string; code: string }
let fresh: Recovery | null = null;
/** The new account's recovery code, once: the next call has none. */
export function takeFreshRecovery(): Recovery | null { const r = fresh; fresh = null; return r; }

let making: Promise<string> | null = null;
/** This browser's key, made on the server the first time (once, however many ask at once). */
export function ensureAccount(): Promise<string> {
  const have = accountKey();
  if (have) return Promise.resolve(have);
  return making ??= (async () => {
    const r = await fetch('/api/account', { method: 'POST' });
    const m = (await r.json().catch(() => ({}))) as { key?: string; login?: string; code?: string; error?: string };
    if (!r.ok || !m.key) throw new Error(m.error ?? 'The server could not make an account just now.');
    useAccountKey(m.key);
    if (m.login && m.code) fresh = { login: m.login, code: m.code };
    return m.key;
  })().finally(() => { making = null; });
}

/** A call to the server's API as this account: its answer, or `{ error }` saying why not. */
export async function api<T = Record<string, unknown>>(path: string, method = 'GET', body?: unknown): Promise<T & { error?: string; status: number }> {
  try {
    const key = await ensureAccount();
    const r = await fetch(path, {
      method, headers: { [ACCOUNT_HEADER]: key, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const m = (await r.json().catch(() => ({}))) as T & { error?: string };
    return { ...m, status: r.status, ...(!r.ok && !m.error ? { error: `The server answered ${r.status}.` } : {}) };
  } catch (err) {
    return { error: (err as Error).message || 'The server can\'t be reached.', status: 0 } as T & { error: string; status: number };
  }
}
