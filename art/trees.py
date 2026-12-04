"""Trees (street audit T1): a maple, a plane, a columnar tree and a pine, then an oak, an elm, a
clump birch, a small flowering tree and a spruce, for the city's street and park trees
(render/treeModels.ts picks one per tree by its odds, in the order MODELS lists them, colors it
from that species' own greens and barks, and scales it by the tree's crown radius).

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


def crowns(rng, centers, per, spread, r, col, leaf):
    """Clumps gathered round a few sub-crowns (an oak's or an elm's crown is several heads of
    leaves, not one ball): `per` clumps about each center, `spread` apart, radius about r."""
    balls = []
    for c in centers:
        balls.append(ball("clump", c, r * 1.1, col, leaf))
        for k in range(per):
            a = 2 * math.pi * (k + rng.random() * 0.5) / per
            balls.append(ball("clump", (c[0] + math.cos(a) * spread, c[1] + math.sin(a) * spread,
                                        c[2] + spread * (rng.random() - 0.4)), r * (0.7 + 0.45 * rng.random()), col, leaf))
    return balls


def oak(col):
    """An oak: a stout trunk forking low into three leaders, each carrying a head of leaves; a broad,
    uneven crown with a gap or two in its outline."""
    rng = random.Random(41)
    bark, leaf = M.get("bark"), M.get("leaf")
    out = [kit.lathe("trunk", [(0, 0.19), (0.2, 0.15), (1.1, 0.12), (1.3, 0.0)], col, bark, n=8, axis='Z')]
    fork, centers = (0, 0, 1.1), []
    for k in range(3):
        a = 2 * math.pi * k / 3 + rng.uniform(-0.35, 0.35)
        d = rng.uniform(0.68, 0.82)
        centers.append((math.cos(a) * d, math.sin(a) * d, rng.uniform(2.0, 2.35)))
    for c in centers:  # each leader bends out, then up into its head
        knee = (c[0] * 0.6, c[1] * 0.6, 1.1 + (c[2] - 1.1) * 0.45)
        out += limb("leader", fork, knee, 0.1, 0.075, col, bark)
        out += limb("leader", knee, (c[0] * 0.9, c[1] * 0.9, c[2] - 0.3), 0.07, 0.045, col, bark)
    balls = crowns(rng, centers, 4, 0.42, 0.42, col, leaf)
    balls.append(ball("top", (0, 0, 2.5), 0.6, col, leaf))
    out.append(kit.fuse("canopy", balls, col, voxel=0.07, tris_to=460, smooth=2))
    return out


def elm(col):
    """An elm: the street tree of the old avenues. Leaders splay up out of a short trunk like a
    vase, and the crown spreads wide and flat-bottomed on top of them, so it arches over a street."""
    rng = random.Random(53)
    bark, leaf = M.get("bark"), M.get("leaf")
    out = [kit.lathe("trunk", [(0, 0.15), (0.2, 0.12), (1.2, 0.1), (1.35, 0.0)], col, bark, n=8, axis='Z')]
    tips = []
    for k in range(5):
        a = 2 * math.pi * (k + rng.uniform(-0.2, 0.2)) / 5
        tips.append((math.cos(a) * 0.62, math.sin(a) * 0.62, rng.uniform(2.55, 2.75)))
        out += limb("leader", (0, 0, 1.2), (tips[-1][0] * 0.85, tips[-1][1] * 0.85, tips[-1][2] - 0.15), 0.07, 0.04, col, bark)
    balls = [ball("clump", (t[0] * 1.15, t[1] * 1.15, t[2] + 0.15), rng.uniform(0.4, 0.5), col, leaf) for t in tips]
    for k in range(5):  # between the leaders' heads, and over the middle
        a = 2 * math.pi * (k + 0.5) / 5
        balls.append(ball("clump", (math.cos(a) * 0.62, math.sin(a) * 0.62, 2.95), rng.uniform(0.38, 0.46), col, leaf))
    balls.append(ball("top", (0, 0, 3.05), 0.5, col, leaf))
    out.append(kit.fuse("canopy", balls, col, voxel=0.07, tris_to=500, smooth=2))
    return out


def birch(col):
    """A clump birch: three slim pale stems from one root, leaning apart, with small loose heads of
    leaves up their tops that let the white stems show through."""
    rng = random.Random(67)
    bark, leaf = M.get("bark"), M.get("leaf")
    out, balls = [], []
    for k in range(3):
        a = 2 * math.pi * k / 3 + rng.uniform(-0.3, 0.3)
        lean = rng.uniform(0.45, 0.55)
        top = (math.cos(a) * lean, math.sin(a) * lean, rng.uniform(3.4, 3.8))
        mid = (top[0] * 0.3, top[1] * 0.3, top[2] * 0.45)
        out.append(kit.tube("stem", [(math.cos(a) * 0.05, math.sin(a) * 0.05, 0.0), mid, top], 0.055, col, bark, n=6))
        balls.append(ball("clump", (top[0] * 1.1, top[1] * 1.1, top[2] - 0.1), 0.36, col, leaf, n=8))
    # The crown: clumps scattered through a tall oval round the stems' tops, gaps left between them.
    for k in range(13):
        a, u, h = rng.uniform(0, 2 * math.pi), rng.uniform(0.25, 1.0), rng.uniform(-1, 1)
        w = math.sqrt(1 - 0.7 * h * h)
        balls.append(ball("clump", (math.cos(a) * 0.75 * u * w, math.sin(a) * 0.75 * u * w, 2.85 + 0.9 * h),
                          rng.uniform(0.28, 0.38), col, leaf, n=8))
    out.append(kit.fuse("canopy", balls, col, voxel=0.065, tris_to=460, smooth=2))
    return out


def ornamental(col):
    """A small flowering or purple-leaf tree (a crabapple, a plum) for yards and plazas: a short
    trunk under a low, round dome. The client colors it pink, pale or plum."""
    return deciduous(col, 79, 0.95, (0, 0, 1.75), (0.8, 0.8, 0.32), 10, 0.45)


def bough(name, z0, r, h, col, mat, seed, n=18):
    """One tier of a spruce: a ragged ring of boughs (tips at r, shallow notches between them),
    drooping at the tips, peaked to the trunk h above. Seen from above, a ragged edge, not a disc."""
    rng = random.Random(seed)
    turn = rng.random() * math.pi
    rim = []
    for k in range(n):
        a = turn + 2 * math.pi * k / n
        tip = k % 2 == 0
        rr = r * (rng.uniform(0.92, 1.06) if tip else rng.uniform(0.8, 0.86))
        rim.append((math.cos(a) * rr, math.sin(a) * rr, z0 + (0.0 if tip else 0.08)))
    v = rim + [(0, 0, z0 + h), (0, 0, z0 + 0.22)]
    f = [(k, (k + 1) % n, n) for k in range(n)] + [((k + 1) % n, k, n + 1) for k in range(n)]
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True, sharp=70))


def spruce(col):
    """A spruce: a dense, narrow spire of ragged tiers right down near the ground, darker and
    sharper than the pine."""
    bark, leaf = M.get("bark"), M.get("leaf")
    out = [kit.lathe("trunk", [(0, 0.11), (4.6, 0.03), (4.7, 0.0)], col, bark, n=6, axis='Z')]
    tiers = 10
    for k in range(tiers):
        u = k / (tiers - 1)
        out.append(bough("tier", 0.45 + u * 3.6, 0.82 * (1 - u) ** 0.85 + 0.12, 0.85 - 0.25 * u, col, leaf, 90 + k))
    return out


MODELS = {"tree_round": round_tree, "tree_broad": broad_tree, "tree_tall": tall_tree, "tree_pine": pine,
          "tree_oak": oak, "tree_elm": elm, "tree_birch": birch, "tree_ornamental": ornamental, "tree_spruce": spruce}


def build(mid, col):
    return MODELS[mid](col)
