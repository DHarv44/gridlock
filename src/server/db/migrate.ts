// The database's schema: the numbered .sql files in migrations/, each run once, in order, in its own
// transaction, at boot. An advisory lock keeps two servers starting at once (a deploy's overlap) from
// running the same one twice: the second waits, then finds it done.
import { readdirSync, readFileSync } from 'node:fs';
import type { Pool } from './pool';

const LOCK = 0x6772_6964; // 'grid'
const dir = new URL('./migrations/', import.meta.url);

/** The migration files, in order: `0001_init.sql`, `0002_...`. */
export function migrationFiles(): string[] {
  return readdirSync(dir).filter((f) => /^\d{4}_[\w-]+\.sql$/.test(f)).sort();
}

/** Brings the schema up to date; resolves with the migrations it ran. */
export async function migrate(db: Pool): Promise<string[]> {
  const client = await db.pool.connect();
  const ran: string[] = [];
  try {
    await client.query('SET statement_timeout = 0'); // (waiting for the lock, or a long migration)
    await client.query('SELECT pg_advisory_lock($1)', [LOCK]);
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await client.query('SELECT id FROM schema_migrations')).rows.map((r) => r.id as string));
    for (const file of migrationFiles()) {
      if (done.has(file)) continue;
      const sql = readFileSync(new URL(file, dir), 'utf8');
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [file]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw new Error(`migration ${file} failed: ${(err as Error).message}`);
      }
      ran.push(file);
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK]).catch(() => {});
    await client.query('RESET statement_timeout').catch(() => {});
    client.release();
  }
  return ran;
}
