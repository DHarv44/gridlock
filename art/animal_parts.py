"""What each zoo animal has on top of the Beast (beast.py): the lion's mane, the elephant's ears
and tusks, the giraffe's ossicones and patches, the rhino's horns and folds, the bear's claws and
muzzle, the camel's knees. Zebra stripes are in stripes.py; the penguin is penguin.py.
Each takes the built Beast and its style (`extra` in specs/animals.json) and adds parts to it.
"""
import math
import random

from mathutils import Matrix, Vector

import kit
import materials as M
from beast import bvh_of, ellipsoid, patch, shag, strip, tube3
from horse import loft_path


def path_point(pts, t, a, y=0.0, lift=1.0):
    """A point on a lofted path's skin: `t` 0..1 along it, `a` round from its top (radians,
    + toward +y), `lift` x its half-sizes (1 = on the analytic surface)."""
    segs = [math.dist(p[:2], q[:2]) for p, q in zip(pts, pts[1:])]
    d, tot = t * sum(segs), 0.0
    for i, s in enumerate(segs):
        if tot + s >= d or i == len(segs) - 1:
            f = min(1.0, (d - tot) / (s or 1.0))
            p, q = pts[i], pts[i + 1]
            x, z, hu, hs = [u + (v - u) * f for u, v in zip(p, q)]
            tx, tz = q[0] - p[0], q[1] - p[1]
            tl = math.hypot(tx, tz) or 1.0
            ux, uz = -tz / tl, tx / tl
            return (x + ux * hu * lift * math.cos(a), y + hs * lift * math.sin(a), z + uz * hu * lift * math.cos(a))
        tot += s


def lion(b, ex):
    """A full mane: a ruff round the face, a crest down the neck, a bib on the chest, in a darker
    brown than the coat, shaggy; a paler chin and muzzle."""
    col, su = b.col, b.su
    # Masses from the ruff framing the face back over the neck to the withers, and the bib.
    parts = []
    for x, z, rx, ry, rz in ex["masses"]:
        px, pz = b.P(x, z)
        parts.append(ellipsoid("mane", (px, b.ay, pz), (rx * su, ry * b.sy, rz * su), col, "lion_mane", n=28, rows=14))
    b.add(shag("mane", parts, col, ex.get("voxel", 0.02) * su, ex.get("tris", 1100), ex.get("shag", 0.05) * su, ex.get("shag_size", 0.06) * su))
    # The pale muzzle and chin.
    x, y, z = b.head_point(0.88, -0.35, 0)
    b.add(ellipsoid("chin", (x, y, z), (0.06 * su, 0.07 * su, 0.045 * su), col, "lion_pale", n=10, rows=5))


def elephant(b, ex):
    """Tusks out of the upper lip, curving forward and up; the great ears, hinged at the side of
    the head and spread from the shoulders; a lower lip under the trunk."""
    col, su = b.col, b.su
    for sd in (1, -1):
        pts = [(*b.P(x, z), r * su) for x, z, r in ex["tusk"]]
        y = b.ay + sd * ex["tusk_y"] * b.sy
        b.add(tube3("tusk", [(x, y + sd * k * ex.get("tusk_in", 0.0), z) for k, (x, z, _) in enumerate(pts)], [p[2] for p in pts], col, "ivory", n=10))
        # The ear: its outline (x, z, side view) as a thick plate, hinged at its front edge and
        # swung out by `flare`, a little dished.
        e = ex["ear"]
        poly = [b.P(x, z) for x, z in e["outline"]]
        hx, hy = poly[0][0], b.ay + sd * e["y"] * b.sy
        t = e["thick"] * su
        ear = kit.prism("ear", poly, hy - t / 2, hy + t / 2, col, M.get(b.coat), bev=t * 0.45, seg=2)
        kit.bake(ear)
        # Dished: the back of the ear curls in toward the body, the lower lobe a little more.
        for v in ear.data.vertices:
            d = max(0.0, hx - v.co.x)
            v.co.y -= sd * e.get("dish", 0.0) * d * d * su
        ear.data.polygons.foreach_set("use_smooth", [True] * len(ear.data.polygons))
        ear.data.set_sharp_from_angle(angle=math.radians(50))
        ang = -sd * math.radians(e["flare"])
        tilt = Matrix.Rotation(-sd * math.radians(e.get("lean", 0)), 4, 'X')
        ear.data.transform(Matrix.Translation((hx, hy, 0)) @ Matrix.Rotation(ang, 4, 'Z') @ tilt @ Matrix.Translation((-hx, -hy, 0)))
        b.add(ear)
    x, z = b.P(*ex["lip"][:2])
    b.add(ellipsoid("lip", (x, b.ay, z), tuple(v * su for v in ex["lip"][2:]), col, b.coat, n=10, rows=5))


def giraffe(b, ex):
    """Two ossicones with black tufts, a short upright mane, and the patches: rounded polygons laid
    over the body, neck and upper legs with cream lines between them."""
    col, su, rng = b.col, b.su, random.Random(7)
    for sd in (1, -1):
        x, y, z = b.head_point(ex["oss_t"], 0.9, sd * ex["oss_side"])
        h, r = ex["oss"][0] * su, ex["oss"][1] * su
        top = (x - h * 0.15, y + sd * h * 0.08, z + h)
        b.add(tube3("ossicone", [(x, y, z - 0.03), ((x + top[0]) / 2, (y + top[1]) / 2, (z + top[2]) / 2), top], [r * 1.2, r, r * 0.9], col, b.coat, n=8))
        b.add(ellipsoid("oss_tuft", top, (r * 1.3, r * 1.3, r * 1.1), col, "tuft_black", n=8, rows=4))
    b.crest("giraffe_patch", ex["mane"][0], ex["mane"][1])
    lift, cell, fill = ex["lift"] * su, ex["cell"], ex["fill"]

    def blot(bvh, p, size, tag=None, pv=None):
        k = 8
        radii = [size * fill * (0.86 + 0.24 * rng.random()) for _ in range(k)]
        ob = patch("patch", bvh, p, radii, col, "giraffe_patch", lift, spin=rng.random())
        b.add(ob, tag, pv)
    # The barrel: rows along it, round it from the spine to low on the flank.
    xs = [r[0] for r in b.barrel]
    x0, x1 = min(xs) + 0.12, max(xs) - 0.08
    n = int((x1 - x0) / cell) + 1
    for i in range(n):
        x = x1 - (i + 0.5) * (x1 - x0) / n
        _, hu, hs = b.section(x)
        ring = (hu + hs) * 0.5 * math.pi * 1.6
        m = max(3, int(ring / cell))
        for j in range(m):
            a = -2.2 + 4.4 * (j + 0.5 + (rng.random() - 0.5) * 0.4 + (i % 2) * 0.5) / m
            blot(b.bvh, b.on_barrel(x + (rng.random() - 0.5) * cell * 0.25, a), cell)
    # The neck, the patches smaller toward the head.
    neck = b.neck
    for i in range(ex["neck_rows"]):
        t = 0.06 + 0.9 * (i + 0.5) / ex["neck_rows"]
        sz = cell * (1.0 - 0.45 * t)
        for j in range(ex["neck_round"]):
            a = -2.4 + 4.8 * (j + 0.5 + (i % 2) * 0.5) / ex["neck_round"]
            blot(b.bvh, path_point(neck, t, a, b.ay), sz)
    # Upper legs (to the knee and hock): the patches ride with the leg.
    for tag, (limb, pv, y, pts) in b.legs.items():
        bvh = bvh_of(limb)
        for i in range(ex["leg_rows"]):
            t = 0.08 + 0.32 * i / max(1, ex["leg_rows"] - 1)
            for j in range(4):
                a = math.pi * 2 * (j + 0.5 * (i % 2)) / 4
                blot(bvh, path_point(pts, t, a, y), cell * 0.55, tag, pv)


def rhino(b, ex):
    """Two horns on the nose, the front one long and swept back at the tip; folds of hide behind
    the head, at the shoulder and in front of the thigh."""
    col, su = b.col, b.su
    for t, ln, r, lean in ex["horns"]:
        x, y, z = b.head_point(t, 1.0, 0)
        ln, r = ln * su, r * su
        pts = [(x, y, z - r * 0.4), (x + ln * 0.12, y, z + ln * 0.35), (x + ln * 0.08 * lean, y, z + ln * 0.7), (x - ln * 0.12 * lean, y, z + ln)]
        b.add(tube3("horn", pts, [r, r * 0.72, r * 0.42, 0.004], col, "rhino_horn", n=10, squash=(0.8, 1.0)))
    for x, a0, a1, hw in ex["folds"]:
        xs = b.P(x, 0)[0]
        cs = [b.on_barrel(xs, a0 + (a1 - a0) * k / 10) for k in range(11)]
        b.add(strip("fold", b.bvh, cs, [hw * su * math.sin(math.pi * (0.1 + 0.8 * k / 10)) for k in range(11)], col, b.coat, ex["fold_lift"] * su))
        cs = [(p[0], 2 * b.ay - p[1], p[2]) for p in cs]
        b.add(strip("fold", b.bvh, cs, [hw * su * math.sin(math.pi * (0.1 + 0.8 * k / 10)) for k in range(11)], col, b.coat, ex["fold_lift"] * su))
    for t in ex.get("neck_folds", []):
        cs = [path_point(b.neck, t, a, b.ay, 1.05) for a in [-2.0 + 4.0 * k / 12 for k in range(13)]]
        b.add(strip("fold", b.bvh, cs, [0.03 * su] * 13, col, b.coat, ex["fold_lift"] * su))


def bear(b, ex):
    """A paler, grizzled muzzle, a stub of a tail."""
    col, su = b.col, b.su
    t, across, r = ex["muzzle"]
    x, y, z = b.head_point(t, across, 0)
    b.add(ellipsoid("muzzle", (x, y, z), (r[0] * su, r[1] * su, r[2] * su), col, "bear_grizzle", n=12, rows=6))
    x, z = b.P(*ex["tail"][:2])
    b.add(ellipsoid("tail", (x, b.ay, z), tuple(v * su for v in ex["tail"][2:]), col, b.coat, n=8, rows=4))


def camel(b, ex):
    """Hard pads of callus on the knees."""
    col, su = b.col, b.su
    for tag, (limb, pv, y, pts) in b.legs.items():
        if tag.startswith("leg_f"):
            # The front of the knee: whichever side of the near-vertical leg faces forward.
            p, q = path_point(pts, ex["knee_t"], math.pi, y), path_point(pts, ex["knee_t"], 0.0, y)
            front = p if p[0] > q[0] else q
            b.add(ellipsoid("knee", front, (0.03 * su, 0.045 * su, 0.05 * su), col, "camel_pad", n=8, rows=4), tag, pv)


BUILD = {"lion": lion, "elephant": elephant, "giraffe": giraffe, "rhino": rhino, "bear": bear, "camel": camel}
