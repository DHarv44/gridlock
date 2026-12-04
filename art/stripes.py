"""The zebra's stripes (animals.py, on a Beast from beast.py): black bands laid on the white skin a
few millimetres proud, so they read from the street camera above and up close alike.

Over the barrel they stand upright, crossing the spine and tapering toward the belly; on the haunch
they swing back into the nested arcs that run level across the thigh; round the neck, the face and
down every leg they are rings. The muzzle is black and the upright mane striped (`extra` in
specs/animals.json: lift, hw, body_x, lean, haunch, neck_t, head_t, leg_t, leg_hw, mane).
"""
import math

from animal_parts import path_point
from beast import bvh_of, ellipsoid, strip

BLACK = "zebra_black"


def _taper(k, m, lo=0.25):
    """Half-width factor along a band of m points: full in the middle, thinning to its ends."""
    f = k / (m - 1)
    return lo + (1 - lo) * math.sin(math.pi * (0.04 + 0.92 * f)) ** 0.6


def zebra(b, ex):
    col, su = b.col, b.su
    lift, hw = ex["lift"] * su, ex["hw"] * su
    # Over the barrel: upright bands from belly to belly across the spine.
    amax, m = ex.get("amax", 2.9), 21
    for band in ex["body_x"]:
        x, w = band[:2]
        xs = b.P(x, 0)[0]
        # [x, w, a0]: a band on each flank only, from a0 round from the spine down (the shoulder's).
        spans = [(-amax, amax)] if len(band) < 3 else [(band[2], amax), (-amax, -band[2])]
        for a0, a1 in spans:
            angs = [a0 + (a1 - a0) * k / (m - 1) for k in range(m)]
            cs = [b.on_barrel(xs + ex["lean"] * b.sx * (1 - math.cos(a)), a) for a in angs]
            b.add(strip("stripe", b.bvh, cs, [hw * w * _taper(k, m) for k in range(m)], col, BLACK, lift))
    # The haunch: arcs about a point behind the top of the rump, from the spine down and back to
    # level across the thigh, each side on its own.
    cx, cz = ex["haunch"]["c"]
    for r, w in ex["haunch"]["r"]:
        n = 14
        for sd in (1, -1):
            cs = []
            for k in range(n):
                th = -math.pi / 2 * k / (n - 1)
                x, z = b.P(cx + r * math.cos(th), cz + r * math.sin(th))
                zc, hu, hs = b.section(x)
                # Near the spine at the top, out on the flank further down.
                f = min(1.0, max(0.0, (zc + hu - z) / (hu or 1.0)))
                cs.append((x, b.ay + sd * hs * min(1.0, 0.2 + 1.2 * f), z))
            b.add(strip("stripe", b.bvh, cs, [hw * w * _taper(k, n, 0.5) for k in range(n)], col, BLACK, lift))
    # Rings round the neck (the upright mane carries its own).
    for t, w in ex["neck_t"]:
        cs = [path_point(b.neck, t, -math.pi + 2 * math.pi * k / 16, b.ay) for k in range(16)]
        b.add(strip("stripe", b.bvh, cs, [hw * w] * 16, col, BLACK, lift, closed=True))
    # The face: narrow bands over the forehead and down the cheeks, the muzzle black.
    head = b.path(b.st["head"], b.b["head"])
    for t, w in ex["head_t"]:
        cs = [path_point(head, t, -1.9 + 3.8 * k / 10, b.ay) for k in range(11)]
        b.add(strip("stripe", b.bvh, cs, [hw * w * _taper(k, 11, 0.4) for k in range(11)], col, BLACK, lift))
    x, y, z = b.head_point(ex["muzzle"][0], 0, 0)
    mz = ex["muzzle"][1:]
    b.add(ellipsoid("muzzle", (x, y, z), (mz[0] * su, mz[1] * su, mz[2] * su), col, BLACK, n=12, rows=6))
    # Rings down every leg to the hoof, riding with the leg.
    for tag, (limb, pv, y, pts) in b.legs.items():
        bvh = bvh_of(limb)
        for t in ex["leg_t"]:
            cs = [path_point(pts, t, -math.pi + 2 * math.pi * k / 12, y) for k in range(12)]
            b.add(strip("stripe", bvh, cs, [ex["leg_hw"] * su] * 12, col, BLACK, lift * 0.7, closed=True), tag, pv)
    h, w, segs = ex["mane"]
    b.crest("zebra_white", h, w, segs=segs, alt=BLACK)
