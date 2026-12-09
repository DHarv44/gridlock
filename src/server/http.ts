// The small things every JSON route does: answer, read a body, and find the account a request's key
// opens (the browser sends it in a header: client lobby/account.ts).
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Account } from './db/accountTypes';
import { cleanKey } from './db/keys';
import type { Store } from './db/store';
import { SAVING_DOWN } from './db/types';

export const ACCOUNT_HEADER = 'x-gridlock-key';

export function answer(res: ServerResponse, code: number, body: object): void {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** The request's JSON body (at most `limit` bytes); null if it isn't JSON or is too big. */
export function readJson(req: IncomingMessage, limit = 4096): Promise<unknown> {
  return new Promise((done) => {
    let body = '', over = false;
    req.setEncoding('utf8');
    req.on('data', (d: string) => { body += d; if (body.length > limit) { over = true; req.destroy(); done(null); } });
    req.on('end', () => { if (over) return; try { done(JSON.parse(body)); } catch { done(null); } });
    req.on('error', () => done(null));
  });
}

/** The account the request's key opens; answered (401, or 503 with the database down) when none. */
export async function accountOf(req: IncomingMessage, res: ServerResponse, store: Store): Promise<Account | null> {
  const key = cleanKey(req.headers[ACCOUNT_HEADER]);
  if (!key) { answer(res, 401, { error: 'This browser has no account yet. Reload the page.' }); return null; }
  try {
    const a = await store.accountFor(key);
    if (!a) answer(res, 401, { error: 'This browser\'s account key isn\'t known here. Reload the page, or recover your account by email.' });
    return a;
  } catch (err) {
    console.error('[account] looking up a key failed:', err);
    answer(res, 503, { error: SAVING_DOWN });
    return null;
  }
}

/** Runs a route's work, answering 503 (saving is down) if the store fails. */
export function guarded(res: ServerResponse, what: string, work: () => Promise<void>): void {
  work().catch((err) => {
    console.error(`[api] ${what} failed:`, err);
    if (!res.headersSent) answer(res, 503, { error: SAVING_DOWN });
  });
}
