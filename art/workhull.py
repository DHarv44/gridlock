"""A working boat's hull, shared by the fishing boats afloat (workboat.py) and the one hauled out in
the boatyard (fishing.py): stern (-X, a transom) to bow (+X), Z up from the keel, round-bilged
sections that fine to the stem, the keel cut away under the bow, the sheer sweeping up forward and
the stem raked. `H` holds its proportions:
  L  length overall; B  half-breadth at the widest; D  keel to gunwale amidships;
  sheer  how far the gunwale rises at the bow; lift  how far its keel stands above Z = 0;
  forefoot  how far the keel rises under the stem; rake  how far the stem leans out at the top;
  x0  where its middle lies along X."""
import math

import kit


class H:
    def __init__(self, L, B, D, sheer=0.55, lift=0.0, forefoot=0.9, rake=1.2, x0=0.0):
        self.L, self.B, self.D, self.sheer, self.lift, self.forefoot, self.rake_ = L, B, D, sheer, lift, forefoot, rake
        self.x0 = x0

    def x(self, t, z=0.0):
        """Where the hull's section at t lies along X, at height z (the bow's lean forward)."""
        return self.x0 + t * self.L / 2 + self.rake(t, z)

    def breadth(self, t):
        """Half-breadth at t (-1 stern .. 1 bow): full aft to the transom, fining to the stem."""
        return self.B * (1.0 - max(0.0, t) ** 2.4) * (0.86 + 0.14 * min(1.0, (t + 1.0) * 2.5)) + 0.04

    def top(self, t):
        """The gunwale's height over the keel line at t."""
        return self.D + self.sheer * max(0.0, t) ** 2

    def keel(self, t):
        return self.forefoot * max(0.0, t) ** 3

    def rake(self, t, z):
        """How far forward the bow's sections lean at height z: the stem raked, the forefoot cut away."""
        return self.rake_ * max(0.0, t) ** 3 * z / (self.D + self.sheer)

    def section(self, t, n=2.6, m=9):
        """Half a section at t: [(y, z)] from the keel on the centerline out and up to the gunwale."""
        b, k = self.breadth(t), self.keel(t)
        d = self.top(t) - k
        pts = []
        for i in range(m):
            phi = (math.pi / 2) * (1 - i / (m - 1))
            pts.append((b * abs(math.cos(phi)) ** (2 / n), k + d - d * abs(math.sin(phi)) ** (2 / n)))
        return pts


def body(h, col, name, mat, z_top=99.0, grow=0.0):
    """A closed loft of the hull up to z_top over the keel (its waterline, or the gunwale), `grow` m proud."""
    rings, m = [], 9
    for k in range(17):
        t = -1.0 + 2.0 * k / 16
        half = h.section(t, m=m)
        # Clip the half-section at z_top, its last point brought down onto the line.
        clipped = []
        for i, (y, z) in enumerate(half):
            if z <= z_top:
                clipped.append((y, z))
            else:
                y0, z0 = half[i - 1]
                f = (z_top - z0) / (z - z0) if z != z0 else 0.0
                clipped.append((y0 + (y - y0) * f, z_top))
                break
        while len(clipped) < m:
            clipped.append(clipped[-1])
        lift = h.lift - grow * 0.5
        rings.append([(h.x(t, z), -(y + grow), z + lift) for y, z in reversed(clipped)]
                     + [(h.x(t, z), y + grow, z + lift) for y, z in clipped])
    v, f = kit.loft(rings, cap0=True, cap1=True, closed=True)
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True))


def deck(h, col, mat, inset=0.12, t1=0.5):
    """The working deck inside the gunwale from the transom to `t1`; forward of that it runs under
    the raised bow."""
    ts = [-1.0 + 0.1 * k for k in range(int((t1 + 1.0) / 0.1) + 1)]
    side = [(h.x(t), h.breadth(t) - inset) for t in ts]
    z = h.D + h.lift
    return kit.plan_prism("deck", side + [(x, -y) for x, y in reversed(side)], z - 0.4, z + 0.03, col, mat)


def strakes(h, col, mat):
    """A rubbing strake along each gunwale, stem to transom (swept with its outside to the right)."""
    prof = [(-0.02, -0.2), (0.07, -0.2), (0.07, 0.04), (-0.02, 0.04)]
    out = []
    for s in (-1, 1):
        ts = [1.0 - 0.1 * k for k in range(21)]
        path = [(h.x(t, h.top(t)), s * h.breadth(t), h.top(t) + h.lift) for t in ts]
        out.append(kit.sweep("strake", path if s > 0 else list(reversed(path)), prof, col, mat))
    return out


def painted(h, col, topsides, antifoul, boot, wl):
    """The hull in its paint: topsides, the antifouling below the waterline `wl`, a boot-top over it."""
    return [body(h, col, "topsides", topsides),
            body(h, col, "antifoul", antifoul, wl, grow=0.015),
            body(h, col, "boottop", boot, wl + 0.12, grow=0.008)]
