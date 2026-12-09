// The local database (docs/ACCOUNTS-DB.md "Running locally"): one Postgres container in Docker for
// every checkout, and a database in it for each checkout or worktree, named after its folder, so
// parallel worktrees never touch each other's games and characters.
//   npm run db           start the container, make this checkout's database, write .env
//   npm run db -- stop   stop the container (every checkout's database with it)
//   npm run db -- reset  empty this checkout's database (drop and make it again)
//   npm run db -- url    print this checkout's DATABASE_URL
//   node scripts/db.mjs check   fail unless DATABASE_URL is set (npm run play runs it first)
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const CONTAINER = 'gridlock-pg', PORT = 55432, USER = 'gridlock';
const root = resolve(import.meta.dirname, '..');
const folder = basename(root).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
/** The main checkout (folder "gridlock") uses "gridlock"; a worktree "accounts-db-4f5434" uses
 *  "gridlock_accounts_db_4f5434". */
const DB = (folder === 'gridlock' ? 'gridlock' : `gridlock_${folder}`).slice(0, 63);
const URL = `postgres://${USER}:${USER}@localhost:${PORT}/${DB}`;

const run = (cmd, args, quiet = false) => spawnSync(cmd, args, { encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit', cwd: root });
const fail = (why) => { console.error(`\n[db] ${why}\n`); process.exit(1); };
const psql = (sql, db = 'postgres') => run('docker', ['exec', CONTAINER, 'psql', '-U', USER, '-d', db, '-tAc', sql], true);

function dockerUp() {
  const v = run('docker', ['version', '--format', '{{.Server.Version}}'], true);
  if (v.error) fail('Docker isn\'t installed. Install Docker Desktop (on Windows, with a current WSL: `wsl --update`), start it, and run `npm run db` again.');
  if (v.status !== 0) fail('Docker isn\'t running. Start Docker Desktop and run `npm run db` again.');
}

function start() {
  dockerUp();
  // A container of that name already (made by hand, or by another checkout): use it as it is.
  const have = run('docker', ['inspect', '-f', '{{.State.Running}}', CONTAINER], true);
  const up = have.status === 0
    ? run('docker', ['start', CONTAINER], true)
    : run('docker', ['compose', 'up', '-d', 'db']);
  if (up.status !== 0) fail(`The database container wouldn't start.${up.stderr ? `\n${up.stderr.trim()}` : ''}`);
  for (let i = 0; i < 60; i++) {
    if (run('docker', ['exec', CONTAINER, 'pg_isready', '-U', USER, '-q'], true).status === 0) return;
    spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 500)']);
  }
  fail('The database container started but Postgres isn\'t answering. See `docker logs gridlock-pg`.');
}

function ensureDb() {
  const there = psql(`SELECT 1 FROM pg_database WHERE datname = '${DB}'`);
  if (there.status !== 0) fail(`Couldn't ask Postgres for its databases.\n${there.stderr}`);
  if (there.stdout.trim() !== '1') {
    const made = psql(`CREATE DATABASE "${DB}"`);
    if (made.status !== 0) fail(`Couldn't make the database ${DB}.\n${made.stderr}`);
    console.log(`[db] Made the database ${DB} for this checkout.`);
  }
}

function writeEnv() {
  const file = resolve(root, '.env');
  const line = `DATABASE_URL=${URL}`;
  const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
  if (/^DATABASE_URL=/m.test(text)) {
    const now = /^DATABASE_URL=(.*)$/m.exec(text)[1].trim();
    if (now !== URL) console.warn(`[db] .env already sets DATABASE_URL=${now}; left as it is (this checkout's own is ${URL}).`);
    return;
  }
  writeFileSync(file, `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`);
  console.log('[db] Wrote DATABASE_URL to .env.');
}

const cmd = process.argv[2] ?? 'start';
if (cmd === 'url') console.log(URL);
else if (cmd === 'check') {
  // Before `npm run play` builds anything: no database, no server.
  if (existsSync(resolve(root, '.env'))) process.loadEnvFile(resolve(root, '.env'));
  if (!process.env.DATABASE_URL) fail('No database: DATABASE_URL isn\'t set. Start Docker Desktop, run `npm run db`, then try again.');
}
else if (cmd === 'stop') { dockerUp(); run('docker', ['stop', CONTAINER]); }
else if (cmd === 'reset') {
  start();
  const drop = psql(`DROP DATABASE IF EXISTS "${DB}" WITH (FORCE)`);
  if (drop.status !== 0) fail(`Couldn't drop ${DB}.\n${drop.stderr}`);
  ensureDb();
  console.log(`[db] ${DB} is empty again: the server makes its tables when it starts.`);
} else if (cmd === 'start') {
  start();
  ensureDb();
  writeEnv();
  console.log(`[db] Ready: ${URL}\n[db] Now \`npm run dev\` (or \`npm run play\`).`);
} else fail(`Unknown command "${cmd}": start, stop, reset or url.`);
