// The server's store, chosen at boot: Postgres at DATABASE_URL, always (the live servers, and every
// developer's own local one: `npm run db`, docs/ACCOUNTS-DB.md "Running locally"). The memory store
// is only for the check scripts, which ask for it with GRIDLOCK_STORE=memory. With neither, the
// server refuses to start.
import { memoryStore } from './memoryStore';
import type { Store } from './store';

export async function openStore(): Promise<Store> {
  if (process.env.GRIDLOCK_STORE === 'memory') {
    console.warn('[store] GRIDLOCK_STORE=memory (a check): nothing is kept when the server stops.');
    return memoryStore();
  }
  if (process.env.DATABASE_URL) {
    const { openPostgres } = await import('./pgStore');
    return openPostgres(process.env.DATABASE_URL);
  }
  console.error(`
[store] No database: DATABASE_URL isn't set.
  Running locally? Start Docker Desktop, then run \`npm run db\`: it starts the local Postgres and
  writes this checkout's .env. Then start the server again.
  On Railway, set DATABASE_URL = \${{Postgres.DATABASE_URL}} on the game service.
`);
  process.exit(1);
}
