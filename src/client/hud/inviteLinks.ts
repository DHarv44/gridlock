import { hostScope, roomLink, type InviteAddresses } from '../../shared/invites';
import type { MenuRow } from './menuModal';

async function copyInvite(url: string): Promise<boolean> {
  try {
    if (navigator.clipboard) { await navigator.clipboard.writeText(url); return true; }
  } catch { /* Clipboard permission may be denied. */ }
  // Plain HTTP on a LAN may only support the older clipboard command.
  const field = document.createElement('textarea');
  field.value = url;
  field.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
  const previous = document.activeElement;
  document.body.append(field);
  try {
    field.select();
    if (document.execCommand('copy')) return true;
  } catch { /* Manual copy below. */ }
  finally { field.remove(); if (previous instanceof HTMLElement) previous.focus({ preventScroll: true }); }
  window.prompt('Copy this room invite', url);
  return false;
}

/** A menu instance keeps its links and copy feedback between menu refreshes. */
export function inviteRows(code: string, universe: string): () => MenuRow[] {
  const page = new URL(location.origin);
  const scope = hostScope(page.hostname);
  let data: InviteAddresses | undefined;
  let failed = false, nextRead = 0, copied = '', copiedUntil = 0;
  let rows: MenuRow[] = [];
  const linkRow = (name: string, origin: string): MenuRow => {
    const url = roomLink(origin, code, universe);
    return { group: 'Invite friends', name, sub: url, price: copied === url ? 'Copied ✓' : undefined,
      onClick: async () => {
        copied = await copyInvite(url) ? url : '';
        copiedUntil = Date.now() + 3000;
        rebuild();
      } };
  };
  const hint = (name: string, sub?: string): MenuRow => ({ group: 'Invite friends', name, sub, disabled: true });
  function rebuild(): void {
    rows = [];
    if (scope === 'lan') rows.push(linkRow('Copy same Wi-Fi invite', page.origin));
    if (scope === 'loopback') {
      const adapters = data?.lan ?? [];
      for (const { host, adapter } of adapters) {
        const base = new URL(page.origin);
        base.hostname = host;
        rows.push(linkRow('Copy same Wi-Fi invite' + (adapters.length > 1 ? ' · ' + adapter : ''), base.origin));
      }
      if (!adapters.length) rows.push(data || failed
        ? hint('Wi-Fi address unavailable', 'Open the game using the host PC’s Wi-Fi address and reopen this menu.')
        : hint('Finding Wi-Fi address…'));
    }
    const internet = data?.publicOrigin ?? (scope === 'internet' ? page.origin : undefined);
    if (internet) rows.push(linkRow('Copy internet invite', internet));
    else if (data?.sharing === 'starting') rows.push(hint('Starting internet sharing…'));
    else if (data?.sharing === 'failed') rows.push(hint('Internet sharing stopped', 'Check the host terminal for details.'));
    else if (failed) rows.push(hint('Checking internet sharing…', 'Could not reach the server. Retrying.'));
    else if (data) rows.push(hint('Internet sharing is off', 'The host can start Gridlock with npm run share.'));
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
