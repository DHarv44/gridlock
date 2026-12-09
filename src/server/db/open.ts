// The server's store, chosen at boot: Postgres when DATABASE_URL is set (the live servers); memory
// only when asked for (GRIDLOCK_STORE=memory or --memory: `npm run dev` and `npm run play` without a
// database),
// said loudly, since nothing then outlives the process. Anything else refuses to start.
import { memoryStore } from './memoryStore';
import type { Store } from './store';

export async function openStore(): Promise<Store> {
  if (process.env.DATABASE_URL) {
    const { openPostgres } = await import('./pgStore');
    return openPostgres(process.env.DATABASE_URL);
  }
  if (process.env.GRIDLOCK_STORE === 'memory' || process.argv.includes('--memory')) {
    console.warn('[store] No DATABASE_URL: games, characters and accounts are kept in memory only, and are gone when the server stops.');
    return memoryStore();
  }
  console.error('[store] DATABASE_URL is not set. Set it to the Postgres database (on Railway: ${{Postgres.DATABASE_URL}}),'
    + ' or GRIDLOCK_STORE=memory for a local game that keeps nothing.');
  process.exit(1);
}
