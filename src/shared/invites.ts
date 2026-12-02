export interface InviteAddresses {
  lan: { adapter: string; host: string }[];
  publicOrigin?: string;
  sharing: 'off' | 'starting' | 'ready' | 'failed';
}

/** Classify URL hostnames so an invite can never send a friend back to their own computer. */
export function hostScope(hostname: string): 'loopback' | 'lan' | 'internet' {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (host.startsWith('::ffff:')) {
    const parts = host.slice(7).split(':');
    if (parts.length === 1) return hostScope(parts[0]);
    const [hi, lo] = parts.map(n => parseInt(n, 16));
    return hostScope([hi >> 8, hi & 255, lo >> 8, lo & 255].join('.'));
  }
  if (host === 'localhost' || host.endsWith('.localhost') || /^127\./.test(host) ||
      host === '0.0.0.0' || host === '::1' || host === '::') return 'loopback';
  if (host.includes(':')) return /^(?:f[cd]|fe[89ab])/.test(host) ? 'lan' : 'internet';
  if (!host.includes('.') || /\.(?:local|localdomain|lan|internal|home|home\.arpa)$/.test(host)) return 'lan';
  const [a, b] = host.split('.').map(Number);
  if (a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127)) return 'lan';
  return 'internet';
}

export function roomLink(origin: string, code: string, universe: string): string {
  const link = new URL('/', origin);
  link.searchParams.set('u', universe);
  link.hash = code;
  return link.href;
}
