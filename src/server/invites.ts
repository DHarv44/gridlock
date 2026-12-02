import type { IncomingMessage } from 'node:http';
import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { hostScope, type InviteAddresses } from '../shared/invites';

export function lanAddresses(): InviteAddresses['lan'] {
  const result: InviteAddresses['lan'] = [];
  try {
    for (const [adapter, list] of Object.entries(networkInterfaces())) {
      const external = (list ?? []).filter(a => !a.internal && hostScope(a.address) !== 'loopback');
      const v4 = external.filter(a => a.family === 'IPv4' && !a.address.startsWith('169.254.'));
      const addresses = v4.length ? v4 : external.filter(a => a.family === 'IPv6' && !a.scopeid && !/^fe[89ab]/i.test(a.address));
      for (const a of addresses) {
        const host = a.family === 'IPv6' ? '[' + a.address + ']' : a.address;
        if (!result.some(entry => entry.host === host)) result.push({ adapter, host });
      }
    }
  } catch { /* Some hosts do not expose network interfaces. */ }
  const rank = (name: string) => /wi-?fi|wireless|^wlan|^wlp/i.test(name) ? 0 :
    /virtual|vethernet|docker|wsl|vpn|tailscale|zerotier|utun|^tun|^br-|^veth/i.test(name) ? 2 : 1;
  const physical = result.filter(a => rank(a.adapter) < 2);
  return (physical.length ? physical : result).sort((a, b) => rank(a.adapter) - rank(b.adapter));
}

export function publicOrigin(value?: string): string | undefined {
  if (!value) return;
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && hostScope(url.hostname) === 'internet' &&
        !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash) return url.origin;
  } catch { /* Invalid public address. */ }
}

export class InviteHost {
  private origin = publicOrigin(process.env.GRIDLOCK_PUBLIC_URL);
  private sharing: InviteAddresses['sharing'] = this.origin ? 'ready' : 'off';

  addresses(req: IncomingMessage): InviteAddresses {
    // Only the host visiting localhost needs adapter discovery. LAN guests already know their route.
    let local = false;
    try {
      local = hostScope(req.socket.remoteAddress ?? '') === 'loopback' &&
        hostScope(new URL('http://' + req.headers.host).hostname) === 'loopback' &&
        !('forwarded' in req.headers || 'x-forwarded-for' in req.headers || 'cf-connecting-ip' in req.headers);
    } catch { /* Unknown request host. */ }
    return { lan: local ? lanAddresses() : [], publicOrigin: this.origin, sharing: this.sharing };
  }

  start(port: number, share: boolean): void {
    if (this.origin) { console.log('Internet invites use ' + this.origin); return; }
    if (process.env.GRIDLOCK_PUBLIC_URL) console.warn('GRIDLOCK_PUBLIC_URL needs a public http(s) origin, for example https://play.example.com');
    if (!share) return;
    this.sharing = 'starting';
    const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:' + port], {
      stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    });
    for (const stream of [tunnel.stdout, tunnel.stderr]) {
      createInterface({ input: stream }).on('line', (line: string) => {
        const match = /\|\s*(https:\/\/[a-z0-9-]+\.trycloudflare\.com)\s*\|/i.exec(line);
        if (match) {
          this.origin = match[1];
          this.sharing = 'ready';
          console.log('Internet invites use ' + this.origin);
        }
        console.log(line);
      });
    }
    tunnel.on('error', (error: NodeJS.ErrnoException) => {
      console.warn('Internet sharing could not start.', error.message);
      if (error.code === 'ENOENT') console.warn(process.platform === 'win32'
        ? 'Install once with winget install --id Cloudflare.cloudflared --exact, then run npm run share in a new terminal.'
        : 'Install cloudflared, then run npm run share again.');
    });
    const stop = () => { tunnel.kill(); };
    const interrupt = () => process.exit(130);
    const terminate = () => process.exit(143);
    process.once('exit', stop);
    process.once('SIGINT', interrupt);
    process.once('SIGTERM', terminate);
    tunnel.once('close', () => {
      this.origin = undefined;
      this.sharing = 'failed';
      console.warn('Internet sharing stopped. The local game is still running.');
      process.off('exit', stop);
      process.off('SIGINT', interrupt);
      process.off('SIGTERM', terminate);
    });
  }
}
