"""Trees (street audit T1): a few species in place of one lollipop, for the city's street and park
trees (render/cityMeshes.ts picks one per tree and scales it by the tree's crown radius).

Each is built at crown radius about 1 m, standing on the origin, Z up: a trunk that forks into
limbs, branches and fine wood out to the crown's edge (all you see of a broadleaf in winter, so it
reads as a tree from above and from the street, and casts a tree's shadow), and a canopy fused from
clumps into one lumpy shell. The round and broad trees come in two each (another seed). Leaves are
material `leaf` (white: the client tints each tree a green of its own), wood `bark`; the client adds
the twigs (render/twigCards.ts)."""
import math
import random

from mathutils import Quaternion, Vector

import kit
import materials as M


def ball(name, c, r, col, mat, n=10):
    """A rough sphere (a lathe around Z), radius r about c."""
    prof = [(-r * math.cos(math.pi * k / 6), r * math.sin(math.pi * k / 6)) for k in range(7)]
    return kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c)


def taper(name, pts, r0, r1, col, mat, n):
    """An open tube along pts, its radius going from r0 to r1 (a limb: no caps, it's always joined
    to something or too thin to see the end of)."""
    pts = [Vector(p) for p in pts]
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(len(pts) - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        s = t.cross(up).normalized()
        u = s.cross(t).normalized()
        r = r0 + (r1 - r0) * i / (len(pts) - 1)
        rings.append([p + s * (r * math.cos(2 * math.pi * k / n)) + u * (r * math.sin(2 * math.pi * k / n)) for k in range(n)])
    v, f = kit.loft(rings, cap0=False, cap1=False)
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True))


def turned(d, rng, lo, hi):
    """d turned away from itself by an angle between lo and hi (radians), about a random axis."""
    d = Vector(d).normalized()
    side = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((1, 0, 0))).normalized()
    side.rotate(Quaternion(d, rng.random() * 2 * math.pi))
    return (Quaternion(side, lo + (hi - lo) * rng.random()) @ d).normalized()


def grow(out, rng, col, bark, a, d, length, r, depth, form):
    """A limb from a along d, then its own branches (form: how the species branches). Each level
    is shorter and thinner; the last are a few sides only, nearly lines from the street."""
    lift = form["lift"]
    # Each limb bows a little and turns up toward the light (a broad crown less, a column more).
    d = (d + Vector((0, 0, lift))).normalized()
    b = a + d * length
    mid = a + d * (length * 0.5) + turned(d, rng, 1.2, 1.6) * (length * 0.06)
    r1 = r * 0.62
    n = (6, 5, 4, 3)[min(depth, 3)]
    out.append(taper("limb", [a, mid, b] if depth < 2 else [a, b], r, r1, col, bark, n))
    if depth >= form["depth"]:
        return
    kids = form["kids"][depth]
    for k in range(kids):
        # One carries on more or less straight; the others fork off it, some from partway along.
        lead = k == 0
        at = b if lead or rng.random() < 0.5 else a + (b - a) * (0.55 + 0.3 * rng.random())
        nd = turned(d, rng, *(form["lead"] if lead else form["fork"]))
        grow(out, rng, col, bark, at, nd, length * form["shrink"] * (1.0 if lead else 0.9), r1 * (1.0 if lead else 0.85), depth + 1, form)


def branches(col, seed, trunk_h, limbs, form):
    """A bare tree's wood: the trunk to its fork at trunk_h, then `limbs` main limbs out and up,
    each branching again to the fine wood at the crown's edge (a winter silhouette, not sticks)."""
    rng = random.Random(seed * 7 + 1)
    bark = M.get("bark")
    out = [kit.lathe("trunk", [(0, 0.14), (0.25, 0.105), (trunk_h, 0.08), (trunk_h + 0.12, 0.0)], col, bark, n=8, axis='Z')]
    for k in range(limbs):
        az = 2 * math.pi * (k + 0.35 * rng.random()) / limbs
        tilt = form["spread"][0] + (form["spread"][1] - form["spread"][0]) * rng.random()
        d = Vector((math.cos(az) * math.sin(tilt), math.sin(az) * math.sin(tilt), math.cos(tilt)))
        at = Vector((0, 0, trunk_h - 0.25 * rng.random() * (k % 2)))
        grow(out, rng, col, bark, at, d, form["length"] * (0.85 + 0.3 * rng.random()), 0.068, 1, form)
    return out


# How each kind branches: main limbs' angle off the vertical (radians), their length (m), the
# angles the leader and the forks turn by, each level's shrink, children per level, and how far.
ROUND = {"spread": (0.65, 0.95), "length": 0.72, "lead": (0.15, 0.4), "fork": (0.45, 0.8), "shrink": 0.68,
         "kids": {1: 3, 2: 2}, "depth": 3, "lift": 0.18}
BROAD = {"spread": (0.85, 1.1), "length": 0.86, "lead": (0.1, 0.3), "fork": (0.5, 0.85), "shrink": 0.66,
         "kids": {1: 3, 2: 2}, "depth": 3, "lift": 0.08}
COLUMN = {"spread": (0.2, 0.38), "length": 0.95, "lead": (0.05, 0.2), "fork": (0.3, 0.55), "shrink": 0.62,
          "kids": {1: 3, 2: 2}, "depth": 3, "lift": 0.35}


def deciduous(col, seed, trunk_h, crown_c, spread, clumps, clump_r, form, limbs=4):
    """A broadleaf: the trunk up to trunk_h, its limbs branching out to the crown, and the canopy:
    clumps fused into one shell around crown_c (spread: its half-size along x, y, z)."""
    rng = random.Random(seed)
    leaf = M.get("leaf")
    balls = []
    for k in range(clumps):
        a = 2 * math.pi * (k + rng.random() * 0.6) / clumps
        u = 0.45 + 0.55 * rng.random()
        c = (crown_c[0] + math.cos(a) * spread[0] * u, crown_c[1] + math.sin(a) * spread[1] * u,
             crown_c[2] + spread[2] * (rng.random() * 1.6 - 0.7))
        balls.append(ball("clump", c, clump_r * (0.75 + 0.5 * rng.random()), col, leaf))
    balls.append(ball("core", (crown_c[0], crown_c[1], crown_c[2] + spread[2] * 0.3), clump_r * 1.2, col, leaf))
    # About 450 tris: a city has hundreds of trees, every one drawn again for the shadows.
    out = [kit.fuse("canopy", balls, col, voxel=0.07, tris_to=450, smooth=2)]
    return out + branches(col, seed, trunk_h, limbs, form)


def round_tree(col, seed=11):
    """A maple: a round crown on a short trunk."""
    return deciduous(col, seed, 1.5, (0, 0, 2.35), (0.75, 0.75, 0.45), 9, 0.5, ROUND)


def broad_tree(col, seed=23):
    """A plane tree: a wide, flattish spreading crown, branches showing beneath."""
    return deciduous(col, seed, 1.7, (0, 0, 2.45), (1.0, 0.95, 0.3), 11, 0.48, BROAD, limbs=5)


def tall_tree(col):
    """A columnar tree (a hornbeam, a poplar): narrow and tall, its limbs swept up."""
    rng = random.Random(37)
    leaf = M.get("leaf")
    balls = []
    for k in range(10):
        z = 1.5 + 2.3 * k / 9
        r = 0.55 * math.sin(math.pi * (0.15 + 0.85 * k / 9)) + 0.15
        a = rng.random() * 2 * math.pi
        balls.append(ball("clump", (math.cos(a) * 0.12, math.sin(a) * 0.12, z), r, col, leaf))
    out = [kit.fuse("canopy", balls, col, voxel=0.07, tris_to=400, smooth=2)]
    return out + branches(col, 37, 1.3, 4, COLUMN)


def pine(col):
    """A conifer: a straight trunk and tiers of drooping boughs narrowing to the tip."""
    bark, leaf = M.get("bark"), M.get("leaf")
    out = [kit.lathe("trunk", [(0, 0.12), (3.9, 0.04), (4.0, 0.0)], col, bark, n=8, axis='Z')]
    tiers = 5
    for k in range(tiers):
        z0 = 0.9 + k * 0.62
        r = 0.95 * (1 - k / (tiers + 0.6))
        # A skirt: wide and low at its edge, up to the trunk at its top; ragged by alternating radii.
        out.append(kit.lathe("tier", [(z0 - 0.05, 0.0), (z0, r), (z0 + 0.12, r * 0.92), (z0 + 0.95, 0.05), (z0 + 1.0, 0.0)],
                             col, leaf, n=11, axis='Z'))
    return out


MODELS = {"tree_round": round_tree, "tree_round_b": lambda col: round_tree(col, 12),
          "tree_broad": broad_tree, "tree_broad_b": lambda col: broad_tree(col, 29),
          "tree_tall": tall_tree, "tree_pine": pine}


def build(mid, col):
    return MODELS[mid](col)
