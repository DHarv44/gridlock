import { hostScope, roomLink, type InviteAddresses } from '../../shared/invites';
import type { MenuRow } from './menuModal';

/** Puts `text` on the clipboard (false: the browser wouldn't, and it was shown to copy by hand). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* Clipboard permission may be denied. */ }
  // Plain HTTP on a LAN may only support the older clipboard command.
  const field = document.createElement('textarea');
  field.value = text;
  field.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
  const previous = document.activeElement;
  document.body.append(field);
  try {
    field.select();
    if (document.execCommand('copy')) return true;
  } catch { /* Manual copy below. */ }
  finally { field.remove(); if (previous instanceof HTMLElement) previous.focus({ preventScroll: true }); }
  window.prompt('Copy this', text);
  return false;
}

/** An invite row, with the link it copies. */
export type InviteRow = MenuRow & { url?: string };

/** The Online page's invite rows: a link to copy for each way in (same Wi-Fi, the internet), or
 *  where one isn't there what's happening with it. A menu instance keeps its links and copy
 *  feedback between menu refreshes. */
export function inviteRows(code: string, universe: string): () => InviteRow[] {
  const page = new URL(location.origin);
  const scope = hostScope(page.hostname);
  let data: InviteAddresses | undefined;
  let failed = false, nextRead = 0, copied = '', copiedUntil = 0;
  let rows: InviteRow[] = [];
  const group = 'Invite friends';
  const linkRow = (name: string, origin: string): InviteRow => {
    const url = roomLink(origin, code, universe);
    return { group, name, url, fixed: copied === url ? 'Copied' : 'Copy link',
      onClick: async () => {
        copied = await copyText(url) ? url : '';
        copiedUntil = Date.now() + 3000;
        rebuild();
      } };
  };
  const status = (name: string, fixed: string): InviteRow => ({ group, name, fixed, disabled: true });
  function rebuild(): void {
    rows = [];
    if (scope === 'lan') rows.push(linkRow('Same Wi-Fi invite', page.origin));
    if (scope === 'loopback') {
      const adapters = data?.lan ?? [];
      for (const { host, adapter } of adapters) {
        const base = new URL(page.origin);
        base.hostname = host;
        rows.push(linkRow('Same Wi-Fi invite' + (adapters.length > 1 ? ` (${adapter})` : ''), base.origin));
      }
      if (!adapters.length) rows.push(status('Same Wi-Fi invite', data || failed ? 'Unavailable' : 'Finding…'));
    }
    const internet = data?.publicOrigin ?? (scope === 'internet' ? page.origin : undefined);
    if (internet) rows.push(linkRow('Internet invite', internet));
    else if (data?.sharing === 'starting') rows.push(status('Internet invite', 'Starting…'));
    else if (data?.sharing === 'failed') rows.push(status('Internet invite', 'Stopped'));
    else if (failed) rows.push(status('Internet invite', 'Checking…'));
    else if (data) rows.push(status('Internet invite', 'Off'));
  }
  async function read(): Promise<void> {
    try {
      const response = await fetch('/api/invites', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error('Invite addresses unavailable');
      data = await response.json() as InviteAddresses;
      failed = false;
    } catch { data = undefined; failed = true; }
    nextRead = Date.now() + (failed || data?.sharing === 'starting' ? 2000 : 15000);
    rebuild();
  }
  rebuild();
  return () => {
    const now = Date.now();
    if (now >= nextRead) { nextRead = Infinity; void read(); }
    if (copied && now >= copiedUntil) { copied = ''; rebuild(); }
    return rows;
  };
}
