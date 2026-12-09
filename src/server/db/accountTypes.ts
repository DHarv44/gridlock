// Accounts and the characters they own, as the store keeps them (docs/ACCOUNTS-DB.md): both stores
// (memory, Postgres) answer these the same way, checked by scripts/store.ts.
import type { CharacterSave } from '../../shared/packs';
import type { CharacterWrite } from './types';

/** An account: its login (the "username" its recovery code is saved under) and whether it has a code. */
export interface Account { id: string; login: string; recovery: boolean }

/** How claiming a browser's character went: into this account (`claimed`), already this account's
 *  (`mine`), its name taken by another character (`name`: pick a new one and claim again), or another
 *  account's (`taken`). */
export type Claim = 'claimed' | 'mine' | 'name' | 'taken' | 'full' | 'pending';

/** What a player may change about a character themselves: its name, look and voice. */
export interface CharacterEdit { name?: string; look?: CharacterSave['look']; voice?: string; identity?: CharacterSave['identity']; originalName?: string }

/** The reason a name can't be had (unique per universe, ignoring case). */
export const NAME_TAKEN = 'Someone already has a character with that name. Pick another.';

/** Wrong recovery codes an account takes before it's locked for a while (RECOVERY_LOCK_MS). */
export const RECOVERY_TRIES = 5;
export const RECOVERY_LOCK_MS = 15 * 60_000;

/** An account's recovery code as kept (its hash), and how long it's locked after wrong tries. */
export interface RecoveryRecord { account: string; hash: string | null; lockedUntil: number }

export interface AccountStore {
  createAccount(): Promise<{ id: string; key: string; login: string }>;
  /** The account a key opens (and notes it was used); null for an unknown or revoked key. */
  accountFor(key: string): Promise<Account | null>;
  /** A new recovery code's hash for the account (the old one stops working). */
  setRecovery(account: string, hash: string): Promise<void>;
  recoveryOf(login: string): Promise<RecoveryRecord | null>;
  /** A recovery tried: right gives a new key for this browser (failures forgotten); wrong counts
   *  against the account (RECOVERY_TRIES locks it for RECOVERY_LOCK_MS) and gives null. */
  recoveryTried(account: string, right: boolean, expected: string | null): Promise<string | null>;

  /** The account's characters in a universe (not deleted), each with its fate. */
  characters(account: string, universe: string): Promise<CharacterSave[]>;
  /** One of the account's characters (not deleted); null if it isn't theirs. */
  ownedCharacter(account: string, id: string): Promise<CharacterSave | null>;
  /** A new character for the account; NAME_TAKEN (or another reason) if it can't be. */
  createCharacter(account: string, c: CharacterSave): Promise<CharacterSave | string>;
  /** A browser's character, claimed into the account as it is (the first visit after accounts). */
  claimCharacter(account: string, c: CharacterSave): Promise<Claim>;
  editCharacter(account: string, id: string, edit: CharacterEdit): Promise<string | null>;
  /** Deletes the account's character (its name freed); false if it wasn't theirs. */
  deleteCharacter(account: string, id: string): Promise<boolean>;
  /** A start-over's reset of what they'd earned (name, look, rules, fate and play time stay). */
  resetCharacter(id: string, fresh: CharacterSave, at: number): Promise<void>;
  /** A room's progress for a character onto the server's copy, on its own (a world save writes the
   *  characters it carries in its own transaction). */
  writeCharacter(w: CharacterWrite): Promise<void>;
}
