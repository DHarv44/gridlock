// The Postgres connection pool (main thread only: rooms' threads post to it). Short timeouts, so a
// database that's gone answers "saving is down" quickly instead of piling up waits; `healthy` follows
// the last queries and a ping every few seconds (/api/health, the lobby's refusals).
import pg from 'pg';

// bigint columns (money, epoch milliseconds) as numbers: every value the game keeps fits a double.
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));

export type Query = (text: string, values?: unknown[]) => Promise<pg.QueryResult>;

export class Pool {
  readonly pool: pg.Pool;
  private ok = true;
  private ping?: NodeJS.Timeout;

  constructor(url: string, opts: { max?: number } = {}) {
    this.pool = new pg.Pool({
      connectionString: url, max: opts.max ?? 10, connectionTimeoutMillis: 5_000, idleTimeoutMillis: 30_000,
      statement_timeout: 5_000, query_timeout: 8_000, application_name: 'gridlock',
    });
    // An idle client losing its connection (the database restarting) is reported here, not thrown.
    this.pool.on('error', (err) => { this.ok = false; console.warn('[db] idle connection lost:', err.message); });
  }

  get healthy(): boolean { return this.ok; }

  /** Pings every `ms` so health recovers (and fails) without waiting for a game's save. */
  watch(ms = 5_000): void {
    this.ping = setInterval(() => { void this.query('SELECT 1').catch(() => {}); }, ms);
    this.ping.unref();
  }

  query: Query = async (text, values) => {
    try {
      const r = await this.pool.query(text, values);
      this.ok = true;
      return r;
    } catch (err) {
      if (lostConnection(err)) this.ok = false;
      throw err;
    }
  };

  /** Runs `work` in one transaction: committed if it resolves, rolled back if it throws. */
  async tx<T>(work: (q: Query) => Promise<T>): Promise<T> {
    let client: pg.PoolClient;
    try { client = await this.pool.connect(); } catch (err) { this.ok = false; throw err; }
    try {
      await client.query('BEGIN');
      const out = await work((text, values) => client.query(text, values));
      await client.query('COMMIT');
      this.ok = true;
      return out;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      if (lostConnection(err)) this.ok = false;
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    if (this.ping) clearInterval(this.ping);
    await this.pool.end();
  }
}

/** A failure of the connection rather than of the statement (a constraint, a refusal). */
function lostConnection(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  if (/^(08|57P0|53)/.test(code)) return true; // connection exceptions, shutdown, out of resources
  if (/^E[A-Z]+$/.test(code)) return true; // the network's (ECONNREFUSED, ETIMEDOUT, ...)
  const msg = (err as Error)?.message ?? '';
  return !code && /connect|terminat|timeout|ECONN|ETIMEDOUT|EPIPE|socket/i.test(msg);
}
