// Rooms' progress onto characters in Postgres (pgStore.ts): every character a world save carries in
// two statements, all locked (by id, the order every transaction locks characters in) and read in
// one, all written in one. A document that hasn't changed isn't sent: the row keeps the one it has
// (no rewrite of its stored copy). Only this server's characters are written: one that another
// server holds now (a deploy's overlap, or this server lost the lease) keeps what that one writes.
import { toRow, withProgress, fromRow, type CharacterRow } from './characterRows';
import { rowOf, SELECT } from './pgAccounts';
import type { Query } from './pool';
import type { CharacterWrite } from './types';

/** The same JSON value (objects' keys in any order: jsonb gives them back in its own). */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === (b as unknown[]).length && a.every((v, i) => sameJson(v, (b as unknown[])[i]));
  const ka = Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
  const kb = Object.keys(b).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => sameJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

const DOCS = ['look', 'progress', 'garage', 'gear'] as const;
/** A document's JSON to write, or null: the same as the row has (kept as it is). */
const docOf = (prev: CharacterRow, row: CharacterRow, k: (typeof DOCS)[number]) => (sameJson(prev[k], row[k]) ? null : JSON.stringify(row[k]));

/** `writes` onto their characters (inside a world save's transaction, or on their own); `instance`:
 *  this server. A write older than what's kept is skipped, as is a character not this server's. */
export async function writeCharactersIn(q: Query, instance: string, writes: CharacterWrite[]): Promise<void> {
  if (!writes.length) return;
  const ids = [...new Set(writes.map((w) => w.id))].sort();
  const rows = (await q(`${SELECT} WHERE id = ANY($1) AND account_id IS NOT NULL AND deleted_at IS NULL
    AND (held_by IS NULL OR held_by = $2) ORDER BY id FOR NO KEY UPDATE`, [ids, instance])).rows;
  const kept = new Map(rows.map((r) => [r.id as string, rowOf(r)]));
  const out: { prev: CharacterRow; row: CharacterRow }[] = [];
  for (const w of writes) {
    const prev = out.find((o) => o.row.id === w.id)?.row ?? kept.get(w.id);
    if (!prev) {
      if (ids.includes(w.id)) console.warn(`[store] not keeping ${w.id}'s progress here: deleted, unclaimed, or held by another server`);
      continue;
    }
    if (w.at !== undefined && prev.lastPlayed > w.at) continue; // older than what's kept
    const row = toRow(withProgress(fromRow(prev), w.progress, w.at ?? Date.now(), w.played), prev);
    const at = out.findIndex((o) => o.row.id === w.id);
    if (at >= 0) out[at].row = row; else out.push({ prev: kept.get(w.id)!, row });
  }
  if (!out.length) return;
  const col = <T>(f: (o: { prev: CharacterRow; row: CharacterRow }) => T) => out.map(f);
  await q(`UPDATE characters c SET name = u.name, voice = u.voice, created_at = to_timestamp(u.created / 1000.0),
      last_played_at = to_timestamp(u.last / 1000.0), played_seconds = u.played, days_played = u.days, cash = u.cash, bank = u.bank,
      xp = u.xp, deaths = u.deaths, rules = COALESCE(u.rules::jsonb, c.rules),
      look = COALESCE(u.look::jsonb, c.look), progress = COALESCE(u.progress::jsonb, c.progress),
      garage = COALESCE(u.garage::jsonb, c.garage), gear = COALESCE(u.gear::jsonb, c.gear),
      row_version = c.row_version + 1, updated_at = now()
    FROM unnest($1::text[], $2::text[], $3::text[], $4::float8[], $5::float8[], $6::bigint[], $7::int[], $8::bigint[], $9::bigint[],
      $10::bigint[], $11::int[], $12::text[], $13::text[], $14::text[], $15::text[], $16::text[])
      AS u(id, name, voice, created, last, played, days, cash, bank, xp, deaths, rules, look, progress, garage, gear)
    WHERE c.id = u.id`, [
    col((o) => o.row.id), col((o) => o.row.name), col((o) => o.row.voice ?? null), col((o) => o.row.created), col((o) => o.row.lastPlayed),
    col((o) => o.row.played), col((o) => o.row.days), col((o) => o.row.cash), col((o) => o.row.bank), col((o) => o.row.xp), col((o) => o.row.deaths),
    col((o) => (o.row.rules ? JSON.stringify(o.row.rules) : null)),
    ...DOCS.map((k) => col((o) => docOf(o.prev, o.row, k))),
  ]);
}
