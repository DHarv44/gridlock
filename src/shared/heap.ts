/** Minimal binary heap of (id, priority). */
export class Heap {
  private ids: number[] = [];
  private ps: number[] = [];
  get size(): number { return this.ids.length; }

  push(id: number, p: number): void {
    const { ids, ps } = this;
    ids.push(id); ps.push(p);
    for (let i = ids.length - 1; i > 0;) {
      const up = (i - 1) >> 1;
      if (ps[up] <= ps[i]) break;
      [ids[up], ids[i]] = [ids[i], ids[up]]; [ps[up], ps[i]] = [ps[i], ps[up]];
      i = up;
    }
  }

  pop(): [number, number] {
    const { ids, ps } = this;
    const top: [number, number] = [ids[0], ps[0]];
    const li = ids.pop()!, lp = ps.pop()!;
    if (ids.length) {
      ids[0] = li; ps[0] = lp;
      for (let i = 0; ;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < ids.length && ps[l] < ps[m]) m = l;
        if (r < ids.length && ps[r] < ps[m]) m = r;
        if (m === i) break;
        [ids[m], ids[i]] = [ids[i], ids[m]]; [ps[m], ps[i]] = [ps[i], ps[m]];
        i = m;
      }
    }
    return top;
  }
}
