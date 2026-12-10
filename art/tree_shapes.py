"""Shared organic geometry builders for GRIDLOCK's Temperate Atlantic trees (art/trees.py).

Every species stays under 900 triangles and uses two materials (`leaf` and `bark`).
Every deciduous tree has a continuous tapered central leader rising into the upper crown with
staggered, smoothly arched limbs and secondary forks — no abrupt flat trunk cutoffs or sharp
V-elbows in winter. Conifers use layered needle shelves or deeply notched drooping whorls.
"""
import math
import random

from mathutils import Quaternion, Vector

import kit
import materials as M


def bezier_pts(p0, p1, p2, p3=None, steps=5):
    """Smooth quadratic or cubic Bezier sample points (eliminates sharp angular limb elbows)."""
    a, b, c = Vector(p0), Vector(p1), Vector(p2)
    d = Vector(p3) if p3 is not None else None
    out = []
    for i in range(steps):
        t = i / max(1, steps - 1)
        u = 1.0 - t
        if d is None:
            out.append(a * (u * u) + b * (2 * u * t) + c * (t * t))
        else:
            out.append(a * (u ** 3) + b * (3 * u * u * t) + c * (3 * u * t * t) + d * (t ** 3))
    return out


def taper(name, pts, r0, r1, col, mat, n=6, cap1=False):
    """Smooth tapered limb tube along `pts` from radius `r0` to `r1`."""
    pts = [Vector(p) for p in pts]
    rings = []
    m = max(1, len(pts) - 1)
    for i, p in enumerate(pts):
        t = (pts[min(m, i + 1)] - pts[max(0, i - 1)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        s = t.cross(up).normalized()
        u = s.cross(t).normalized()
        r = r0 + (r1 - r0) * (i / m)
        rings.append([p + s * (r * math.cos(2 * math.pi * k / n)) + u * (r * math.sin(2 * math.pi * k / n))
                      for k in range(n)])
    v, f = kit.loft(rings, cap0=False, cap1=cap1)
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True, sharp=65))


def continuous_trunk(name, h_top, r_root, r_mid, r_tip, col, bark, n=9, lean=(0.0, 0.0), roots=4, seed=1):
    """Continuous tapered central trunk rising from flared roots at z=0 up into the crown heart
    (no flat cap at the fork, so winter snow never makes a white collar ring on the trunk!)."""
    rng = random.Random(seed)
    phase = rng.random() * 2 * math.pi
    us = [0.0, 0.09, 0.28, 0.52, 0.76, 1.0]
    rs = [r_root, r_mid * 1.15, r_mid, r_mid * 0.72, r_mid * 0.42, r_tip]
    rings, spine = [], []
    for i, (u, r) in enumerate(zip(us, rs)):
        z = h_top * u
        cx = lean[0] * (u ** 1.4) + math.sin(u * math.pi) * lean[1] * 0.35
        cy = lean[1] * (u ** 1.4) - math.sin(u * math.pi) * lean[0] * 0.35
        spine.append(Vector((cx, cy, z)))
        flute = max(0.0, 1.0 - i * 0.55)
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            rr = r * (1.0 + flute * 0.22 * math.cos(roots * a + phase))
            ring.append((cx + rr * math.cos(a), cy + rr * math.sin(a), z))
        rings.append(ring)
    v, f = kit.loft(rings, cap0=False, cap1=False)
    return kit.recalc(kit.mesh(name, v, f, col, bark, smooth=True, sharp=70)), spine


def spine_at(spine, u):
    """Sample point along a continuous trunk spine at normalized height u in [0, 1]."""
    u = max(0.0, min(1.0, u))
    f = u * (len(spine) - 1)
    i = min(len(spine) - 2, int(f))
    return spine[i].lerp(spine[i + 1], f - i)


def turned(d, rng, lo, hi):
    """Turn direction `d` by a random angle in [lo, hi] radians about a random orthogonal axis."""
    d = Vector(d).normalized()
    side = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((1, 0, 0))).normalized()
    side.rotate(Quaternion(d, rng.random() * 2 * math.pi))
    return (Quaternion(side, lo + (hi - lo) * rng.random()) @ d).normalized()


def grow(out, rng, col, bark, a, d, length, r, depth, form):
    """Smoothly curved recursive limb + secondary + fine branch generator."""
    lift = form["lift"]
    d1 = (d + Vector((0, 0, lift))).normalized()
    b = a + d1 * length
    bow = form.get("bow", 0.10)
    ctrl = a + d * (length * 0.48) + Vector((0, 0, length * bow * 0.6)) + turned(d1, rng, 1.1, 1.6) * (length * bow * 0.5)
    r1 = r * form.get("taper", 0.56)
    n = (5, 4, 3, 3)[min(depth, 3)]
    pts = bezier_pts(a, ctrl, b, steps=3 if depth == 1 else 2)
    out.append(taper("limb", pts, r, r1, col, bark, n))
    if depth >= form["depth"]:
        return
    kids = form["kids"][depth]
    for k in range(kids):
        lead = k == 0
        t = 1.0 if lead else 0.52 + 0.34 * rng.random()
        at = bezier_pts(a, ctrl, b, steps=5)[min(4, int(t * 4))]
        nd = turned(d1, rng, *(form["lead"] if lead else form["fork"]))
        grow(out, rng, col, bark, at, nd,
             length * form["shrink"] * (0.95 if lead else 0.85),
             r1 * (0.96 if lead else 0.78), depth + 1, form)


def skeleton(col, seed, fork_h, crown_top_h, r_root, r_mid, limbs, form, lean=(0.0, 0.0), roots=4):
    """Deciduous wood skeleton: continuous tapered central trunk up into the crown + staggered
    curved limbs branching outward at multiple heights (natural winter silhouette!)."""
    rng = random.Random(seed * 7 + 3)
    bark = M.get("bark")
    trunk_ob, spine = continuous_trunk("trunk", crown_top_h, r_root, r_mid, 0.018, col, bark,
                                       n=8, lean=lean, roots=roots, seed=seed)
    out = [trunk_ob]
    # Stagger primary limbs along the upper bole from fork_h up to ~86% of crown_top_h
    u0 = fork_h / max(crown_top_h, 0.5)
    for k in range(limbs):
        u = u0 + (0.86 - u0) * (k / max(1, limbs - 1)) * 0.88 + rng.uniform(-0.03, 0.03)
        at = spine_at(spine, u)
        az = 2 * math.pi * (k * 0.6180339 + rng.uniform(-0.06, 0.06))  # golden-angle spiral avoids symmetry
        # Lower limbs spread wider, upper limbs ascend steeper toward the sun
        t_height = (u - u0) / max(0.1, 0.86 - u0)
        tilt = (form["spread"][1] * (1 - 0.38 * t_height)) + rng.uniform(-0.10, 0.10)
        d = Vector((math.cos(az) * math.sin(tilt), math.sin(az) * math.sin(tilt), math.cos(tilt)))
        l_scale = (1.0 - 0.28 * t_height) * rng.uniform(0.88, 1.12)
        r_start = r_mid * (0.62 - 0.24 * t_height)
        grow(out, rng, col, bark, at, d, form["length"] * l_scale, r_start, 1, form)
    # Crown apex forks off the top of the central leader
    top_p = spine[-1]
    for k in range(2):
        az = rng.random() * 2 * math.pi
        d = Vector((math.cos(az) * 0.35, math.sin(az) * 0.35, 0.94)).normalized()
        out.append(taper(f"apex{k}", [top_p, top_p + d * 0.34], 0.022, 0.010, col, bark, n=3))
    return out


def cloud(name, c, rx, ry, rz, col, mat, n=9, flat_bot=0.22, seed=0):
    """Flattened, subtly irregular foliage cloud (wider than tall, softly cushioned beneath)."""
    rng = random.Random(seed)
    rings = []
    segs = 6
    for i in range(segs + 1):
        phi = math.pi * i / segs
        cz = -math.cos(phi)
        if cz < 0:
            cz *= (1.0 - flat_bot)
        sr = math.sin(phi)
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            j = 1.0 if i in (0, segs) else 0.90 + 0.20 * rng.random()
            ring.append((c[0] + rx * sr * math.cos(a) * j,
                         c[1] + ry * sr * math.sin(a) * j,
                         c[2] + rz * cz * j))
        rings.append(ring)
    v, f = kit.loft(rings, cap0=False, cap1=False)
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True, sharp=179))


def fuse_canopy(name, blobs, col, voxel=0.06, tris_to=440, smooth=1):
    """Voxel-fuse foliage clouds into one crisp, sculptural multi-lobe crown under triangle budget."""
    ob = kit.fuse(name, blobs, col, voxel=voxel, tris_to=tris_to, smooth=smooth)
    ob.data.validate(clean_customdata=False)
    ob.data.set_sharp_from_angle(angle=math.radians(179))
    ob.data.update()
    return ob


def bough_whorl(name, z0, r, h, droop, lobes, col, mat, seed):
    """Deeply notched, asymmetric conifer bough whorl (reads jagged from top-down and chase)."""
    rng = random.Random(seed)
    turn = rng.random() * 2 * math.pi
    n = lobes * 2
    rim, mid = [], []
    for k in range(n):
        a = turn + 2 * math.pi * k / n + rng.uniform(-0.07, 0.07)
        tip = (k % 2 == 0)
        rr = r * (rng.uniform(0.92, 1.10) if tip else rng.uniform(0.56, 0.68))
        dz = (-droop * rng.uniform(0.75, 1.2) if tip else droop * 0.25)
        rim.append((math.cos(a) * rr, math.sin(a) * rr, z0 + dz))
        mid.append((math.cos(a) * rr * 0.52, math.sin(a) * rr * 0.52, z0 + h * (0.48 if tip else 0.56)))
    top, bot = (0.0, 0.0, z0 + h), (0.0, 0.0, z0 + h * 0.14)
    v = rim + mid + [top, bot]
    top_i, bot_i = 2 * n, 2 * n + 1
    f = []
    for k in range(n):
        k2 = (k + 1) % n
        f.append((k, k2, n + k2, n + k))
        f.append((n + k, n + k2, top_i))
        f.append((k2, k, bot_i))
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True, sharp=68))


def willow_drape(name, top, r_out, length, w0, w1, az, col, mat, seed):
    """Soft, softly rounded cascading weeping-willow foliage veil."""
    rng = random.Random(seed)
    tx, ty = -math.sin(az), math.cos(az)
    rx, ry = math.cos(az), math.sin(az)
    steps = [0.0, 0.24, 0.56, 0.84, 1.0]
    ws = [w0 * 0.78, w0, w0 * 1.02, w1, w1 * 0.62]
    th = [w0 * 0.52, w0 * 0.60, w0 * 0.54, w1 * 0.44, w1 * 0.24]
    rings = []
    for u, w, d in zip(steps, ws, th):
        out = r_out * math.sin(min(1.0, u * 1.35) * math.pi * 0.5)
        sway = rng.uniform(-0.04, 0.04) * u
        cx = top[0] + rx * out + tx * sway
        cy = top[1] + ry * out + ty * sway
        cz = top[2] - length * (u ** 1.08)
        rings.append([(cx + tx * (w * math.cos(2 * math.pi * k / 6)) + rx * (d * math.sin(2 * math.pi * k / 6)),
                       cy + ty * (w * math.cos(2 * math.pi * k / 6)) + ry * (d * math.sin(2 * math.pi * k / 6)),
                       cz) for k in range(6)])
    v, f = kit.loft(rings, cap0=True, cap1=True)
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True, sharp=179))


def coastal_pine(col):
    """Eastern White / Coastal Pine: curved reddish bole + lush overlapping stepped needle shelves."""
    rng = random.Random(97)
    bark, leaf = M.get("bark"), M.get("leaf")
    trunk_ob, _ = continuous_trunk("trunk", 3.92, 0.21, 0.125, 0.025, col, bark, n=8, lean=(0.05, -0.03), roots=4, seed=97)
    wood = [trunk_ob]
    blobs = []
    for k, z in enumerate((1.18, 1.42)):
        a = 0.8 + k * 2.5
        p0 = Vector((0.03, -0.02, z))
        p1 = p0 + Vector((math.cos(a) * 0.32, math.sin(a) * 0.32, -0.05))
        wood.append(taper(f"pstub{k}", [p0, p1], 0.034, 0.014, col, bark, n=4, cap1=True))
    tiers = [
        (1.76, 0.66, 0.2, 0.72, 0.30), (1.94, 0.68, 2.3, 0.70, 0.30), (2.14, 0.66, 4.3, 0.70, 0.30),
        (2.42, 0.62, 1.2, 0.68, 0.30), (2.68, 0.60, 3.3, 0.66, 0.30), (2.96, 0.56, 5.3, 0.64, 0.30),
        (3.24, 0.48, 0.8, 0.62, 0.30), (3.52, 0.40, 2.9, 0.58, 0.30),
    ]
    for i, (z, dist, ang, rx, rz) in enumerate(tiers):
        a = ang + rng.uniform(-0.18, 0.18)
        ca, sa = math.cos(a), math.sin(a)
        wood.append(taper(f"pb{i}", [(0.03, 0.0, z - 0.10), (ca * dist * 0.78, sa * dist * 0.78, z - 0.02)],
                          0.042 - i * 0.002, 0.016, col, bark, n=4))
        blobs.append(cloud(f"pp{i}", (ca * dist * 0.85, sa * dist * 0.85, z + 0.06),
                           rx, rx * rng.uniform(0.84, 1.02), rz, col, leaf, n=8, flat_bot=0.40, seed=970 + i * 11))
        a2 = a + rng.uniform(-0.55, 0.55)
        blobs.append(cloud(f"pt{i}", (math.cos(a2) * (dist * 1.06), math.sin(a2) * (dist * 1.06), z + 0.08),
                           rx * 0.74, rx * 0.68, rz * 0.88, col, leaf, n=7, flat_bot=0.38, seed=990 + i * 7))
    blobs.append(cloud("pcore1", (0.0, 0.0, 2.55), 0.54, 0.52, 0.44, col, leaf, n=8, flat_bot=0.25, seed=995))
    blobs.append(cloud("pcore2", (0.0, 0.0, 3.25), 0.56, 0.54, 0.42, col, leaf, n=8, flat_bot=0.25, seed=997))
    blobs.append(cloud("ptop", (0.04, -0.02, 3.84), 0.78, 0.72, 0.38, col, leaf, n=9, flat_bot=0.30, seed=999))
    return [fuse_canopy("canopy", blobs, col, voxel=0.06, tris_to=520, smooth=1)] + wood


def coastal_spruce(col):
    """Coastal / Blue Spruce: dense narrow spire of 9 deeply notched, drooping evergreen whorls."""
    bark, leaf = M.get("bark"), M.get("leaf")
    trunk_ob, _ = continuous_trunk("trunk", 4.55, 0.16, 0.085, 0.020, col, bark, n=7, roots=4, seed=107)
    out = [trunk_ob]
    for k in range(9):
        u = k / 8
        out.append(bough_whorl(f"tier{k}", 0.44 + u * 3.45, 1.00 * ((1.0 - u) ** 0.80) + 0.18,
                               0.86 - 0.24 * u, 0.15 * (1.0 - u * 0.60),
                               7 if k < 4 else 6 if k < 7 else 5, col, leaf, 110 + k * 17))
    return out
