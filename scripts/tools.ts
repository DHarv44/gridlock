// Where this machine's dev tools are (the transcriber's Python, the voice job runner, Blender), so
// no one has to set environment variables. Each is looked up in order: `tools.local.json` at the
// repo root (gitignored; copy tools.example.json), then its environment variable, then the usual
// install spots, then a plain name on the PATH.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export type Tool = 'whisper' | 'voicePython' | 'voiceJob' | 'blender';

const root = resolve(import.meta.dirname, '..');
const ENV: Record<Tool, string> = { whisper: 'WHISPER_PYTHON', voicePython: 'VOICE_PYTHON', voiceJob: 'VOICE_JOB', blender: 'BLENDER' };
/** What to fall back to when nothing names it: a command on the PATH (none for the job script). */
const PLAIN: Record<Tool, string | undefined> = { whisper: 'python', voicePython: 'python', voiceJob: undefined, blender: 'blender' };

function local(): Partial<Record<Tool, string>> {
  const file = join(root, 'tools.local.json');
  if (!existsSync(file)) return {};
  try { return JSON.parse(readFileSync(file, 'utf8')) as Partial<Record<Tool, string>>; }
  catch (e) { console.warn(`tools.local.json: ${(e as Error).message}`); return {}; }
}

/** The newest Blender in its standard install folder (Windows, macOS). */
function blenderInstalled(): string[] {
  const out: string[] = [];
  for (const base of ['C:/Program Files/Blender Foundation', 'C:/Program Files (x86)/Blender Foundation']) {
    if (!existsSync(base)) continue;
    const versions = readdirSync(base).filter((d) => /^Blender \d/.test(d))
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    out.push(...versions.map((d) => `${base}/${d}/blender.exe`));
  }
  out.push('/Applications/Blender.app/Contents/MacOS/Blender');
  return out;
}

/** A Python virtual environment in the repo (`.venv`), for the transcriber or the voices. */
const venv = (): string[] => [join(root, '.venv/Scripts/python.exe'), join(root, '.venv/bin/python')];

const GUESS: Record<Tool, () => string[]> = { whisper: venv, voicePython: venv, voiceJob: () => [], blender: blenderInstalled };

/** The tool's path or command, or undefined if nothing names it and it has no plain default. */
export function tool(t: Tool): string | undefined {
  return local()[t] || process.env[ENV[t]] || GUESS[t]().find((p) => existsSync(p)) || PLAIN[t];
}

/** How to point at a tool that wasn't found. */
export const toolHint = (t: Tool): string => `set "${t}" in tools.local.json at the repo root (see tools.example.json)`;
