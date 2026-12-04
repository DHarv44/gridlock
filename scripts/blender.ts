// Runs Blender with the arguments given, wherever it's installed ("blender" in tools.local.json,
// see scripts/tools.ts): `npm run blender -- -b --factory-startup -P art/build.py -- --export`.
import { spawnSync } from 'node:child_process';
import { tool } from './tools';

const r = spawnSync(tool('blender')!, process.argv.slice(2), { stdio: 'inherit' });
if (r.error) console.error(`Blender didn't start (${r.error.message}): set "blender" in tools.local.json at the repo root (see tools.example.json)`);
process.exit(r.status ?? 1);
