// Print a candidate digest only. The host verifies the underlying save independently.
import { readFileSync } from 'node:fs';
import { importDigest } from '../src/server/accountRoutes';
import { sanitizeCharacter } from '../src/server/characters';

const [login, path, id] = process.argv.slice(2);
if (!/^GL-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(login) || !path || !id)
  throw Error('Usage: node --import tsx scripts/review-import.ts GL-XXXX-XXXX pending.json character-id');
const list = JSON.parse(readFileSync(path, 'utf8'));
if (!Array.isArray(list)) throw Error('Expected the pending character array');
const matches = list.filter(c => c?.id === id);
if (matches.length !== 1 || matches[0].universe !== 'bayhaven' || !sanitizeCharacter(matches[0]))
  throw Error('Expected one valid Bayhaven character with that ID');
const { games, claim, ...raw } = matches[0];
console.log(importDigest(login, raw));
