// A deleted game's settlement is published by one last write to its game record. Until then its
// staged files are invisible. Renaming a published file assigns the goods to one destination.
// That room saves a receipt alongside the goods. The character's browser saves the refund
// receipt alongside its balance, since the wallet follows the character between games.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { RULES, type SavedPlaced, UNIVERSE } from '../shared/packs';
import type { Registration } from './game/vehicleRegistry';
import type { Stashes } from './game/items/stashes';
import { loadGrid } from './game/items/gearSave';
import type { World } from './game/world';
import { characterPath, missingFile, readGameRecord, syncDirectory, writeAtomicJson } from './persist';

export interface Handover { refund: number; notes: string[]; stashes: [string, SavedPlaced[]][]; vehicles: Registration[] }
interface Parcel extends Handover { token: string }

export function stageHandover(code: string, id: string, token: string, h: Handover): void {
  const dir = characterPath('handover', id, UNIVERSE.id) + '.d';
  writeAtomicJson(join(dir, code + '.pending'), { ...h, token });
}

function move(from: string, to: string): boolean {
  try { renameSync(from, to); }
  catch (err) { if (!missingFile(err)) throw err; return false; }
  syncDirectory(dirname(to));
  return true;
}

export interface Transfer { receipt: string; parcel: Handover; deposit: boolean; refund: number }

function walletRefund(token: string, amount: number, paid: string, wallet: Set<string>): number {
  if (wallet.delete(token) || !amount) {
    if (!statSync(paid, { throwIfNoEntry: false })) writeAtomicJson(paid, true);
    return 0;
  }
  if (statSync(paid, { throwIfNoEntry: false })) return 0;
  wallet.add(token);
  return amount;
}

/** Pick up committed transfers. A claimed file is retained so an interrupted room save can replay
 *  it. Only confirmation from an incoming browser save can retire its pending wallet receipt. */
export function transfersFor(id: string, room: string, reset: number, wallet: Set<string>, received?: ReadonlySet<string>): Transfer[] {
  const legacy = characterPath('handover', id, UNIVERSE.id), dir = legacy + '.d';
  if (existsSync(legacy)) {
    mkdirSync(dir, { recursive: true });
    move(legacy, join(dir, 'legacy.pending'));
  }
  let files: string[];
  try { files = readdirSync(dir); }
  catch (err) { if (missingFile(err)) return []; throw err; }

  const result: Transfer[] = [];
  for (const file of files) {
    const entry = /^(legacy|[A-Z0-9]+)\.(pending|[A-Z0-9]+)$/.exec(file);
    if (!entry) continue;
    const [, code, owner] = entry;
    const path = join(dir, file);
    let token: string, created: number;
    if (code === 'legacy') {
      const st = statSync(path, { throwIfNoEntry: false });
      if (!st) continue;
      created = st.mtimeMs;
      token = createHash('sha256').update(basename(legacy) + ':' + created).digest('hex');
    } else {
      const record = readGameRecord(code);
      if (!record?.deleted || !record.settlement) continue;
      token = record.settlement;
      created = record.deleted;
    }
    if (created <= reset) continue;

    const receipt = id + '/' + token;
    const paid = join(dir, token + '.paid');
    const previous = owner === room || owner === 'pending' ? null : readGameRecord(owner);
    const canClaim = owner === 'pending' || (previous?.deleted && !previous.receivedTransfers?.includes(receipt));
    const deposit = owner === room || !!canClaim;
    // For a completed transfer the small records suffice. A rolled-back room still needs the
    // parcel when the restored save predates its receipt.
    if ((!deposit || received?.has(receipt)) && statSync(paid, { throwIfNoEntry: false })) {
      wallet.delete(token);
      continue;
    }
    let parcel: Parcel;
    try { parcel = JSON.parse(readFileSync(path, 'utf8')); }
    catch (err) { if (missingFile(err)) continue; throw err; }
    if (code !== 'legacy' && parcel.token !== token) continue; // staged by an abandoned deletion
    if (canClaim && !move(path, join(dir, code + '.' + room))) continue;
    result.push({ receipt, parcel, deposit, refund: walletRefund(token, parcel.refund, paid, wallet) });
  }
  return result;
}

export function depositHandover(w: World, stashes: Stashes, owner: string, h: Handover): void {
  for (const [key, rows] of h.stashes) {
    const m = /\|(\d+)x(\d+)$/.exec(key);
    stashes.deposit(owner, loadGrid(rows, m ? [Number(m[1]), Number(m[2])] : RULES.stashGrid).at.map((p) => p.t));
  }
  w.registry.adopt(h.vehicles.map((r) => ({ ...r, owner: 'player:' + owner })));
}
