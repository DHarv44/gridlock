/** A bounded sliding window. Reject new peers at capacity until stale entries expire. */
export function peerWindow(limit: number, span: number, capacity = 8192) {
  const peers = new Map<string, number[]>();
  return (peer: string, now = Date.now()) => {
    for (const [key, times] of peers) {
      if (times[times.length - 1] > now - span) break;
      peers.delete(key);
    }
    const recent = (peers.get(peer) ?? []).filter(t => t > now - span);
    if (recent.length >= limit || (!peers.has(peer) && peers.size >= capacity)) return true;
    peers.delete(peer);
    peers.set(peer, [...recent, now]);
    return false;
  };
}
