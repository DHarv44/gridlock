"""Trees (street audit T1): a few species in place of one lollipop, for the city's street and park
trees (render/cityMeshes.ts picks one per tree and scales it by the tree's crown radius).

Each is built at crown radius about 1 m, standing on the origin, Z up: a trunk that forks into
branches you see from under the canopy, and a canopy fused from clumps into one lumpy shell. Leaves
are material `leaf` (white: the client tints each tree a green of its own), wood `bark`."""
import math
import random

import kit
import materials as M


def ball(name, c, r, col, mat, n=10):
    """A rough sphere (a lathe round Z), radius r about c."""
    prof = [(-r * math.cos(math.pi * k / 6), r * math.sin(math.pi * k / 6)) for k in range(7)]
    return kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c)


def limb(name, a, b, r0, r1, col, mat):
    """A branch from a to b, tapering r0 to r1 (in a few lengths, each a little thinner)."""
    out = []
    steps = 3
    for k in range(steps):
        p = [a[i] + (b[i] - a[i]) * k / steps for i in range(3)]
        q = [a[i] + (b[i] - a[i]) * (k + 1) / steps for i in range(3)]
        out.append(kit.tube(name, [p, q], r0 + (r1 - r0) * (k + 0.5) / steps, col, mat, n=6))
    return out


def deciduous(col, seed, trunk_h, crown_c, spread, clumps, clump_r):
    """A broadleaf: the trunk up to trunk_h, branches out to the clumps, the clumps fused into one
    canopy round crown_c (spread: its half-size along x, y, z)."""
    rng = random.Random(seed)
    bark, leaf = M.get("bark"), M.get("leaf")
    out = [kit.lathe("trunk", [(0, 0.13), (0.25, 0.1), (trunk_h, 0.075), (trunk_h + 0.15, 0.0)], col, bark, n=8, axis='Z')]
    balls, tips = [], []
    for k in range(clumps):
        a = 2 * math.pi * (k + rng.random() * 0.6) / clumps
        u = 0.45 + 0.55 * rng.random()
        c = (crown_c[0] + math.cos(a) * spread[0] * u, crown_c[1] + math.sin(a) * spread[1] * u,
             crown_c[2] + spread[2] * (rng.random() * 1.6 - 0.7))
        balls.append(ball("clump", c, clump_r * (0.75 + 0.5 * rng.random()), col, leaf))
        tips.append(c)
    balls.append(ball("core", (crown_c[0], crown_c[1], crown_c[2] + spread[2] * 0.3), clump_r * 1.2, col, leaf))
    # About 450 tris: a city has hundreds of trees, every one drawn again for the shadows.
    out.append(kit.fuse("canopy", balls, col, voxel=0.07, tris_to=450, smooth=2))
    # Branches: from the fork up and out toward the lower clumps, so they show under the canopy.
    fork = (0, 0, trunk_h)
    for c in sorted(tips, key=lambda p: p[2])[:5]:
        mid = (c[0] * 0.55, c[1] * 0.55, trunk_h + (c[2] - trunk_h) * 0.55)
        out += limb("branch", fork, mid, 0.06, 0.035, col, bark)
    return out


def round_tree(col):
    """A maple: a round crown on a short trunk."""
    return deciduous(col, 11, 1.5, (0, 0, 2.35), (0.75, 0.75, 0.45), 9, 0.5)


def broad_tree(col):
    """A plane tree: a wide, flattish spreading crown, branches showing beneath."""
    return deciduous(col, 23, 1.7, (0, 0, 2.45), (1.0, 0.95, 0.3), 11, 0.48)


def tall_tree(col):
    """A columnar tree (a hornbeam, a poplar): narrow and tall."""
    rng = random.Random(37)
    bark, leaf = M.get("bark"), M.get("leaf")
    out = [kit.lathe("trunk", [(0, 0.12), (0.3, 0.09), (1.3, 0.07), (1.45, 0.0)], col, bark, n=8, axis='Z')]
    balls = []
    for k in range(10):
        z = 1.5 + 2.3 * k / 9
        r = 0.55 * math.sin(math.pi * (0.15 + 0.85 * k / 9)) + 0.15
        a = rng.random() * 2 * math.pi
        balls.append(ball("clump", (math.cos(a) * 0.12, math.sin(a) * 0.12, z), r, col, leaf))
    out.append(kit.fuse("canopy", balls, col, voxel=0.07, tris_to=400, smooth=2))
    return out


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


MODELS = {"tree_round": round_tree, "tree_broad": broad_tree, "tree_tall": tall_tree, "tree_pine": pine}


def build(mid, col):
    return MODELS[mid](col)
