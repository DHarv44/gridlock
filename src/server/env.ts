// This checkout's .env (scripts/db.mjs writes it: DATABASE_URL), read before anything else looks at
// the environment (main.ts imports this first). Node's own loader: a variable already set (Railway's,
// a check's) wins over the file.
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
