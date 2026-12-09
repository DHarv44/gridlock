// Who a hello is (docs/ACCOUNTS-DB.md): the account its key opens, and one of that account's
// characters, read from the store (the server's copy: what the browser holds is only a cache, so
// editing it changes nothing). No guests: a join needs a character.
import type { CharacterSave } from '../shared/packs';
import { cleanKey } from './db/keys';
import type { Store } from './db/store';
import { SAVING_DOWN } from './db/types';
import { characterKey, writesDone } from './db/writeQueue';

export type Hello = { key?: unknown; charId?: unknown };

/** The character the hello plays as, or why it can't join. `claim(id)`, once it's theirs: the lobby
 *  takes the character for this connection (a game it's still in lets it go) and gives back the
 *  game it's leaving, if any, settling what it left with. Then it's read again, as that left it (so
 *  a character never carries one game's older copy into the next). */
export async function characterFor(store: Store, msg: Hello, universe: string,
  claim: (id: string) => Promise<void> | undefined): Promise<{ char: CharacterSave } | { error: string }> {
  const key = cleanKey(msg.key);
  const id = String(msg.charId ?? '').replace(/[^\w-]/g, '').slice(0, 40);
  if (!key) return { error: 'This browser has no account yet. Reload the page.' };
  if (!id) return { error: 'Pick a character first.' };
  try {
    const account = await store.accountFor(key);
    if (!account) return { error: 'This browser\'s account isn\'t known here. Reload the page, or recover your account.' };
    let char = await store.ownedCharacter(account.id, id);
    if (!char) return { error: 'That character isn\'t one of yours (or was deleted). Reload the page.' };
    if (char.universe !== universe) return { error: 'That character lives in another universe.' };
    const leaving = claim(id);
    if (leaving) {
      await leaving;
      await writesDone(characterKey(universe, id));
      char = await store.ownedCharacter(account.id, id);
      if (!char) return { error: 'That character is no longer available.' };
    }
    return { char };
  } catch (err) {
    console.error('[lobby] reading a joining character failed:', err);
    return { error: SAVING_DOWN };
  }
}
