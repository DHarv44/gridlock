// The simulation holds references to individuals for their whole life. Install
// write barriers once, before any system gets those references. Reads go straight
// through to the records. An in-flight save only copies a row if it changes
// before the incremental encoder reaches it.
import type { Census } from './game/census';

type Frame = Map<object, string>;
interface Tracker {
  active: Set<Frame>;
  raw: WeakMap<object, object>;
}
const trackers = new WeakMap<Census, Tracker>();

export function trackCensus(census: Census): void {
  if (trackers.has(census)) return;
  const tracker: Tracker = { active: new Set(), raw: new WeakMap() };
  trackers.set(census, tracker);
  function track<T extends object>(row: T): T {
    const seen = new WeakMap<object, object>();
    const before = () => {
      for (const frame of tracker.active) {
        if (!frame.has(row)) frame.set(row, JSON.stringify(row));
      }
    };
    function wrap(value: unknown): unknown {
      if (!value || typeof value !== 'object') return value;
      const known = seen.get(value);
      if (known) return known;
      const proxy = new Proxy(value, handler);
      seen.set(value, proxy);
      seen.set(proxy, proxy);
      for (const key of Object.keys(value)) {
        const child = Reflect.get(value, key);
        if (child && typeof child === 'object') Reflect.set(value, key, wrap(child));
      }
      return proxy;
    }
    const handler: ProxyHandler<object> = {
      set(target, key, next) {
        if (Reflect.get(target, key) === next && Object.hasOwn(target, key)) return true;
        before();
        return Reflect.set(target, key, wrap(next));
      },
      deleteProperty(target, key) {
        if (Object.hasOwn(target, key)) before();
        return Reflect.deleteProperty(target, key);
      },
    };
    const proxy = wrap(row) as T;
    tracker.raw.set(proxy, row);
    return proxy;
  }
  // Keep the arrays themselves ordinary arrays for tight loops. New arrivals
  // can have aliases outside the census and take the eager snapshot path.
  census.residents = census.residents.map(track);
  census.households = census.households.map(track);
}

export function snapshotCensus(census: Census) {
  const tracker = trackers.get(census);
  if (!tracker) return;
  const frame: Frame = new Map();
  tracker.active.add(frame);
  return {
    rows<T extends object>(list: T[], copy: (row: T) => T): object[] {
      return list.map(row => tracker.raw.get(row) ?? copy(row));
    },
    encode(row: object): string {
      return frame.get(row) ?? JSON.stringify(row);
    },
    close() { tracker.active.delete(frame); frame.clear(); },
  };
}
