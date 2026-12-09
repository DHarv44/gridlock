// Getting an account back without email (docs/ACCOUNTS-DB.md "Getting an account back"): every
// account has a login and a recovery code, shown once, which the browser offers to save as a
// password. A new code voids the old one; the code otherwise stays good after a recovery (the player
// keeps the one they saved). Wrong codes lock the account for a while, and a peer gets only so many
// tries an hour whatever account it names.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { cleanLogin, cleanRecoveryCode, hashRecovery, newRecoveryCode, recoveryMatches } from './db/keys';
import type { Store } from './db/store';
import { accountOf, answer, guarded, readJson } from './http';

/** Recovery tries a peer gets an hour, right or wrong. */
const TRIES_PER_PEER = 20;
const tried = new Map<string, number[]>();
const peerOut = (peer: string, now = Date.now()) => {
  const recent = (tried.get(peer) ?? []).filter((t) => now - t < 3_600_000);
  tried.set(peer, recent);
  if (recent.length >= TRIES_PER_PEER) return true;
  recent.push(now);
  return false;
};
const WRONG = 'That login and recovery code don\'t match an account.';

/** A new code for the account (the old one stops working): shown to the player once. */
export async function freshRecovery(store: Store, account: string): Promise<string> {
  const code = newRecoveryCode();
  await store.setRecovery(account, await hashRecovery(code));
  return code;
}

export function recoveryRoute(req: IncomingMessage, res: ServerResponse, url: URL, store: Store): boolean {
  const p = url.pathname;
  if (p !== '/api/account/recovery' && p !== '/api/account/recover') return false;
  if (req.method !== 'POST') { answer(res, 405, { error: 'POST only.' }); return true; }
  if (p === '/api/account/recovery') {
    guarded(res, 'making a recovery code', async () => {
      const a = await accountOf(req, res, store);
      if (!a) return;
      answer(res, 200, { login: a.login, code: await freshRecovery(store, a.id) });
    });
    return true;
  }
  guarded(res, 'recovering an account', async () => {
    if (peerOut(req.socket.remoteAddress ?? 'unknown')) { answer(res, 429, { error: 'Too many tries from here. Wait an hour and try again.' }); return; }
    const b = (await readJson(req, 1024)) as { login?: unknown; code?: unknown } | null;
    const login = cleanLogin(b?.login), code = cleanRecoveryCode(b?.code);
    if (!login || code.length < 8) { answer(res, 400, { error: WRONG }); return; }
    const rec = await store.recoveryOf(login);
    if (rec && rec.lockedUntil > Date.now()) {
      const minutes = Math.ceil((rec.lockedUntil - Date.now()) / 60_000);
      answer(res, 429, { error: `Too many wrong codes for that account. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` });
      return;
    }
    // Checked even with no such account (against nothing), so a wrong login takes as long as a wrong code.
    const right = await recoveryMatches(code, rec?.hash ?? 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$AAAA');
    const key = rec ? await store.recoveryTried(rec.account, right && !!rec.hash) : null;
    if (!key) { answer(res, 401, { error: WRONG }); return; }
    answer(res, 200, { key, login });
  });
  return true;
}
