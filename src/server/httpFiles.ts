// Shared filesystem boundaries for static assets and streamed audio.
import { createReadStream, existsSync, realpathSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';

function inside(root: string, file: string): boolean {
  const rel = relative(root, file);
  return rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel);
}

/** Null for escapes, including a sibling with the same prefix or an existing external symlink.
 *  Invalid URL encoding throws to the HTTP boundary, which answers 400. */
export function staticFile(root: string, pathname: string): string | null {
  root = resolve(root);
  const file = resolve(join(root, decodeURIComponent(pathname)));
  if (!inside(root, file)) return null;
  if (existsSync(file) && !inside(realpathSync(root), realpathSync(file))) return null;
  return file;
}

/** A vanished/unreadable file or an aborted client destroys only this stream and response.
 *  pipeline installs error listeners on both ends, including errors after headers were sent. */
export function pipeFile(res: ServerResponse, file: string, range?: { start: number; end: number }): void {
  pipeline(createReadStream(file, range), res, () => { /* the response is already destroyed on error */ });
}
