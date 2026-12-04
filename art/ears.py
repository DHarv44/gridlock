"""An African elephant's ear (animal_parts.elephant): a broad sheet the shape of its outline (side
view), thick where it hangs from the head and thinning to its edge, cupped so its outer face bulges
and its back curls in round the shoulder, its edge a little wavy, and the top and back margins
rolled over into a thick rim, as a real one's are.

`ear` style (specs/animals.json elephant extra): `outline` [[x, z]] from the hinge at the head
round the top, down the back to the hanging lobe and up the front; `y` out from the middle; `thick`;
`cup` (how far the middle bulges out), `dish` (how much the back curls in), `wave`, `rim` (how much
of the outline, from the hinge, is rolled), `flare` (degrees swung out from the head), `lean`.
"""
import math

from mathutils import Matrix, Vector

import kit
import materials as M
from beast import tube3

RINGS = (0.0, 0.3, 0.58, 0.8, 0.93, 1.0)


def _resample(poly, k):
    """`k` points evenly round a closed outline, starting at its first point."""
    pts = [Vector((x, z)) for x, z in poly]
    segs = [(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))]
    total = sum((b - a).length for a, b in segs)
    out, d, i, run = [], 0.0, 0, 0.0
    for n in range(k):
        d = total * n / k
        while run + (segs[i][1] - segs[i][0]).length < d:
            run += (segs[i][1] - segs[i][0]).length
            i += 1
        a, b = segs[i]
        out.append(a + (b - a) * ((d - run) / ((b - a).length or 1.0)))
    return out


def ear(b, e, sd, mat):
    """One ear on side sd (+1 = +y), built in place, swung out from its hinge; returns its parts."""
    su, col, K = b.su, b.col, 36
    poly = [b.P(x, z) for x, z in e["outline"]]
    rim = _resample(poly, K)
    c = sum(rim, Vector((0, 0))) / K
    hx, hy = poly[0][0], b.ay + sd * e["y"] * b.sy
    t = e["thick"] * su

    def at(k, f, side):
        p = c + (rim[k % K] - c) * f
        back = max(0.0, hx - p.x)
        off = e.get("cup", 0.0) * su * (1 - f * f) - e.get("dish", 0.0) * back * back * su
        off += e.get("wave", 0.0) * su * math.sin(2 * math.pi * 7 * k / K) * f ** 4
        return (p.x, hy + sd * (off + side * t * (1 - 0.7 * f) / 2), p.y)

    verts, faces = [], []
    for side in (1, -1):
        base = len(verts)
        verts.append(at(0, 0.0, side))
        for f in RINGS[1:]:
            verts.extend(at(k, f, side) for k in range(K))
        ring = lambda r, k: base + 1 + (r - 1) * K + k % K  # noqa: E731
        for k in range(K):
            faces.append((base, ring(1, k), ring(1, k + 1)))
            for r in range(1, len(RINGS) - 1):
                faces.append((ring(r, k), ring(r + 1, k), ring(r + 1, k + 1), ring(r, k + 1)))
        if side < 0:
            faces[-(K * (len(RINGS) - 1)):] = [tuple(reversed(fc)) for fc in faces[-(K * (len(RINGS) - 1)):]]
    # The edge: the two sheets' outer rings joined.
    n = len(RINGS) - 1
    o1, o2 = 1 + (n - 1) * K, (len(verts) // 2) + 1 + (n - 1) * K
    for k in range(K):
        faces.append((o1 + k, o1 + (k + 1) % K, o2 + (k + 1) % K, o2 + k))
    sheet = kit.recalc(kit.mesh("ear", verts, faces, col, M.get(mat), smooth=True, sharp=70))
    out = [sheet]
    # The rolled rim over the top and down the back.
    m = int(K * e.get("rim", 0.45))
    pts = [at(k, 1.0, 0) for k in range(m + 1)]
    pts = [(x, y - sd * t * 0.25, z) for x, y, z in pts]
    radii = [t * (0.55 + 0.45 * math.sin(math.pi * k / m)) for k in range(m + 1)]
    out.append(tube3("ear_rim", pts, radii, col, mat, n=8, squash=(1.0, 0.8)))
    turn = (Matrix.Translation((hx, hy, 0)) @ Matrix.Rotation(-sd * math.radians(e["flare"]), 4, 'Z')
            @ Matrix.Rotation(-sd * math.radians(e.get("lean", 0)), 4, 'X') @ Matrix.Translation((-hx, -hy, 0)))
    for o in out:
        o.data.transform(turn)
    return out
