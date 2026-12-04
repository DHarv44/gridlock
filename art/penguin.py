"""The zoo's penguin (a gentoo): an upright body lofted up a slightly forward-leaning spine, black
back and head, white front from the upper breast down (the faces split by material along the
loft's own edges, so the line between them is clean), the white flash over each eye, an orange
bill, flippers held a little off the sides and a stiff tail. The two orange feet are its legs:
anim leg_fl (+y) / leg_fr, pivoting at the hip, so the walk swings them in turn.

Style (specs/animals.json "penguin"): `ref` [length, width, height], `body` [x, z, hu, hs] up the
spine, `white` [[z, half-angle deg]] the belly's reach round the front by height, `bill`, `flipper`,
`foot`, `hip`, `tail`, `eye`, `flash`.
"""
import math

import kit
import materials as M
from beast import bvh_of, ellipsoid, patch, smooth_path, tube3


def _white_angle(rows, z):
    if z <= rows[0][0]:
        return rows[0][1]
    for (z0, a0), (z1, a1) in zip(rows, rows[1:]):
        if z0 <= z <= z1:
            return a0 + (a1 - a0) * (z - z0) / ((z1 - z0) or 1)
    return rows[-1][1]


def build(st, dims, col):
    rl, rw, rh = st["ref"]
    sx, sy, sz = dims["length"] / rl, dims["width"] / rw, dims["height"] / rh
    su = (sx + sz) / 2
    S = lambda x, y, z: (x * sx, y * sy, z * sz)  # noqa: E731
    out = []
    # The body: rings up the spine, each square to it in the side view.
    pts = smooth_path([(x * sx, z * sz, hu * su, hs * sy) for x, z, hu, hs in st["body"]], 2)
    n = 28
    rings, zs = [], []
    for i, (x, z, hu, hs) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        tx, tz = b[0] - a[0], b[1] - a[1]
        tl = math.hypot(tx, tz) or 1.0
        ux, uz = -tz / tl, tx / tl
        rings.append([(x + ux * hu * math.cos(2 * math.pi * k / n), hs * math.sin(2 * math.pi * k / n), z + uz * hu * math.cos(2 * math.pi * k / n)) for k in range(n)])
        zs.append(z)
    v, f = kit.loft(rings, cap0=True, cap1=True)
    white = [(z * sz, a) for z, a in st["white"]]
    mats = []
    for i in range(len(rings) - 1):
        zm = (zs[i] + zs[i + 1]) / 2
        half = math.radians(_white_angle(white, zm))
        for k in range(n):
            # The ring's k = n/2 point faces forward (+x): the path runs up, its `up` side is back.
            t = 2 * math.pi * (k + 0.5) / n
            mats.append(1 if half > 0 and abs(t - math.pi) < half else 0)
    mats += [1, 0]  # bottom cap white (the belly's underside), top cap black
    body = kit.recalc(kit.mesh("body", v, f, col, [M.get("penguin_black"), M.get("penguin_white")], face_mats=mats, smooth=True, sharp=80))
    out.append(body)
    bvh = bvh_of(body)
    # Bill, eyes and the white flash over each eye.
    bl = st["bill"]
    out.append(tube3("bill", [S(*p) for p in bl["path"]], [r * su for r in bl["r"]], col, "penguin_orange", n=8, squash=(0.75, 1.0)))
    for sd in (1, -1):
        ex, ey, ez = st["eye"]
        out.append(ellipsoid("eye", S(ex, sd * ey, ez), (0.007 * su, 0.006 * su, 0.007 * su), col, "eye", n=6, rows=3))
        fx, fy, fz, fr = st["flash"]
        out.append(patch("flash", bvh, S(fx, sd * fy, fz), [fr * su * k for k in (1.0, 0.8, 0.55, 0.6, 0.9, 1.1)], col, "penguin_white", 0.002 * su))
        fl = st["flipper"]
        out.append(tube3("flipper", [S(x, sd * y, z) for x, y, z in fl["path"]], [r * su for r in fl["r"]], col, "penguin_black", n=10, squash=(0.22, 1.0)))
    tl = st["tail"]
    out.append(tube3("tail", [S(*p) for p in tl["path"]], [r * su for r in tl["r"]], col, "penguin_black", n=6, squash=(1.0, 0.45)))
    # Legs: a short stub out of the belly and a webbed foot, swinging from the hip.
    hx, hy, hz = st["hip"]
    ft = st["foot"]
    for sd in (1, -1):
        tag = "leg_fl" if sd > 0 else "leg_fr"
        pv = S(hx, sd * hy, hz)
        ob = tube3("leg", [pv, S(hx + 0.01, sd * hy, ft["z"] + 0.01)], [ft["leg_r"] * su, ft["leg_r"] * su * 0.8], col, "penguin_orange", n=6)
        ob["anim"], ob["pivot"] = tag, pv
        out.append(ob)
        foot = ellipsoid("foot", S(hx + ft["fwd"], sd * (hy + ft.get("out", 0.0)), ft["z"]), (ft["len"] * su, ft["wide"] * sy, ft["thick"] * su), col, "penguin_orange", n=10, rows=4)
        foot["anim"], foot["pivot"] = tag, pv
        out.append(foot)
    return out
