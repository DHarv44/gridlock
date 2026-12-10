"""Bayhaven Temperate Atlantic trees (Phase 2, art/trees.py -> src/client/models/trees.glb).

Ten Mid-Atlantic / New England coastal species (12 models including `_b` maple & plane seeds),
every species strictly under 900 triangles and two materials (`leaf`, `bark`).
Every deciduous species features a continuous tapered central trunk rising into the upper crown
with staggered, smoothly curved primary & secondary branches for authentic bare winter silhouettes.
"""
import math
import random

from mathutils import Vector

import materials as M
import shrubs
from tree_shapes import (bezier_pts, cloud, coastal_pine, coastal_spruce, continuous_trunk,
                         fuse_canopy, skeleton, spine_at, taper, willow_drape)

# Recursive branching recipes (spread rad, length m, lead/fork turn rad, shrink, kids, depth, lift)
MAPLE = {"spread": (0.55, 0.92), "length": 0.68, "lead": (0.14, 0.34), "fork": (0.44, 0.76),
         "shrink": 0.66, "kids": {1: 2, 2: 2}, "depth": 3, "lift": 0.22, "bow": 0.10}
PLANE = {"spread": (0.72, 1.08), "length": 0.78, "lead": (0.12, 0.28), "fork": (0.46, 0.78),
         "shrink": 0.65, "kids": {1: 2, 2: 2}, "depth": 3, "lift": 0.14, "bow": 0.10}
COLUMN = {"spread": (0.18, 0.38), "length": 0.84, "lead": (0.06, 0.20), "fork": (0.28, 0.52),
          "shrink": 0.62, "kids": {1: 2, 2: 2}, "depth": 3, "lift": 0.42, "bow": 0.06}
CHERRY = {"spread": (0.72, 1.12), "length": 0.62, "lead": (0.12, 0.32), "fork": (0.44, 0.74),
          "shrink": 0.65, "kids": {1: 2, 2: 2}, "depth": 3, "lift": 0.08, "bow": 0.11}


def _tiered_canopy(rng, col, leaf, heads, rx, rz, crown_top, tris_to=440, voxel=0.06):
    """Build layered foliage pads centered on actual limb heads + an upper sunlit dome."""
    blobs = []
    for i, h in enumerate(heads):
        s = 0.86 + 0.30 * rng.random()
        blobs.append(cloud(f"c{i}", (h[0], h[1], h[2] + rz * 0.12),
                           rx * s, rx * s * rng.uniform(0.90, 1.12), rz * s,
                           col, leaf, n=9, flat_bot=0.26, seed=100 + i * 13))
    blobs.append(cloud("top", crown_top[:3], crown_top[3], crown_top[3] * 0.96, crown_top[4],
                       col, leaf, n=10, flat_bot=0.16, seed=901))
    return fuse_canopy("canopy", blobs, col, voxel=voxel, tris_to=tris_to, smooth=1)


def sugar_maple(col, seed=11):
    """Sugar Maple: continuous ascending trunk, staggered spreading limbs, lush full dome."""
    rng = random.Random(seed)
    leaf = M.get("leaf")
    lean = (rng.uniform(-0.04, 0.04), rng.uniform(-0.04, 0.04))
    wood = skeleton(col, seed, 1.28, 2.95, 0.21, 0.12, 5, MAPLE, lean=lean, roots=4)
    heads = []
    for k in range(7):
        a = 2 * math.pi * (k + rng.uniform(-0.16, 0.16)) / 7
        r = rng.uniform(0.58, 0.78)
        heads.append((math.cos(a) * r, math.sin(a) * r, rng.uniform(1.88, 2.26)))
    for k in range(5):
        a = 2 * math.pi * (k + 0.4 + rng.uniform(-0.18, 0.18)) / 5
        r = rng.uniform(0.36, 0.56)
        heads.append((math.cos(a) * r, math.sin(a) * r, rng.uniform(2.48, 2.86)))
    canopy = _tiered_canopy(rng, col, leaf, heads, 0.52, 0.42, (0, 0, 3.00, 0.70, 0.54), tris_to=440)
    return [canopy] + wood


def london_plane(col, seed=23):
    """London Plane / Sycamore: tall continuous mottled bole, broad layered shade canopy."""
    rng = random.Random(seed)
    leaf = M.get("leaf")
    lean = (rng.uniform(-0.04, 0.04), rng.uniform(-0.04, 0.04))
    wood = skeleton(col, seed, 1.50, 3.05, 0.22, 0.125, 5, PLANE, lean=lean, roots=5)
    heads = []
    for k in range(7):
        a = 2 * math.pi * (k + rng.uniform(-0.16, 0.16)) / 7
        r = rng.uniform(0.70, 0.94)
        heads.append((math.cos(a) * r, math.sin(a) * r, rng.uniform(2.14, 2.48)))
    for k in range(5):
        a = 2 * math.pi * (k + 0.4 + rng.uniform(-0.18, 0.18)) / 5
        r = rng.uniform(0.40, 0.62)
        heads.append((math.cos(a) * r, math.sin(a) * r, rng.uniform(2.68, 3.00)))
    canopy = _tiered_canopy(rng, col, leaf, heads, 0.52, 0.38, (0, 0, 3.06, 0.74, 0.48), tris_to=430)
    return [canopy] + wood


def american_elm(col):
    """American Elm: continuous trunk rising into 5 smooth fountain-arch cathedral vase leaders."""
    rng = random.Random(53)
    bark, leaf = M.get("bark"), M.get("leaf")
    trunk_ob, spine = continuous_trunk("trunk", 3.10, 0.22, 0.13, 0.022, col, bark, n=9, lean=(0.03, -0.02), roots=5, seed=53)
    wood, heads = [trunk_ob], []
    for k in range(5):
        a = 2 * math.pi * (k + rng.uniform(-0.14, 0.14)) / 5
        ca, sa = math.cos(a), math.sin(a)
        p0 = spine_at(spine, 0.40 + (k % 2) * 0.07)
        c1 = p0 + Vector((ca * 0.18, sa * 0.18, 0.72))
        c2 = Vector((ca * 0.58, sa * 0.58, 2.66 + rng.uniform(-0.08, 0.10)))
        p3 = Vector((ca * 0.96, sa * 0.96, 2.86 + rng.uniform(-0.10, 0.08)))
        pts = bezier_pts(p0, c1, c2, p3, steps=5)
        wood.append(taper(f"vase{k}", pts, 0.076, 0.020, col, bark, n=5))
        for side in (-1, 1):
            fa = a + side * rng.uniform(0.28, 0.45)
            f0 = pts[3]
            f1 = f0 + Vector((math.cos(fa) * 0.22, math.sin(fa) * 0.22, 0.28))
            f2 = f0 + Vector((math.cos(fa) * 0.48, math.sin(fa) * 0.48, rng.uniform(0.32, 0.50)))
            wood.append(taper(f"fork{k}_{side}", bezier_pts(f0, f1, f2, steps=3), 0.036, 0.012, col, bark, n=4))
        heads.append((p3.x * 0.96, p3.y * 0.96, p3.z - 0.08))
        a2 = a + math.pi / 5
        heads.append((math.cos(a2) * 0.68, math.sin(a2) * 0.68, 2.98 + rng.uniform(-0.08, 0.10)))
        heads.append((ca * 0.42, sa * 0.42, 3.24 + rng.uniform(-0.08, 0.08)))
    canopy = _tiered_canopy(rng, col, leaf, heads, 0.48, 0.36, (0, 0, 3.42, 0.72, 0.48), tris_to=450)
    return [canopy] + wood


def coastal_oak(col):
    """Coastal / White Oak: heavy buttressed continuous trunk + 5 staggered crooked spreading boughs."""
    rng = random.Random(41)
    bark, leaf = M.get("bark"), M.get("leaf")
    trunk_ob, spine = continuous_trunk("trunk", 2.75, 0.27, 0.165, 0.028, col, bark, n=8, lean=(-0.04, 0.03), roots=5, seed=41)
    wood, blobs = [trunk_ob], []
    for k in range(5):
        a = 2 * math.pi * k / 5 + rng.uniform(-0.22, 0.22)
        ca, sa = math.cos(a), math.sin(a)
        u = 0.38 + (k / 4) * 0.36
        p0 = spine_at(spine, u)
        r_out = rng.uniform(0.74, 0.96) * (1.0 - 0.18 * (k / 4))
        z_top = p0.z + rng.uniform(0.76, 1.12)
        c1 = p0 + Vector((ca * r_out * 0.48, sa * r_out * 0.48, rng.uniform(0.18, 0.36)))
        c2 = Vector((ca * r_out * 0.82, sa * r_out * 0.82, z_top - 0.14))
        tip = Vector((ca * r_out, sa * r_out, z_top))
        pts = bezier_pts(p0, c1, c2, tip, steps=5)
        wood.append(taper(f"oak_b{k}", pts, 0.092 - k * 0.008, 0.024, col, bark, n=5))
        for j, side in enumerate((-1, 1)):
            sa2 = a + side * rng.uniform(0.40, 0.64)
            f0 = pts[2 + j]
            sp = f0 + Vector((math.cos(sa2) * 0.46, math.sin(sa2) * 0.46, rng.uniform(0.32, 0.56)))
            wood.append(taper(f"oak_s{k}_{j}", bezier_pts(f0, (f0 + sp) * 0.5 + Vector((0, 0, 0.12)), sp, steps=3),
                              0.044, 0.015, col, bark, n=4))
            if j == 0:
                blobs.append(cloud(f"os{k}", (sp.x, sp.y, sp.z + 0.10), 0.44, 0.42, 0.32,
                                   col, leaf, n=8, flat_bot=0.28, seed=410 + k * 9))
        blobs.append(cloud(f"oh{k}", (tip.x * 0.98, tip.y * 0.98, tip.z + 0.12), 0.52, 0.48, 0.36,
                           col, leaf, n=9, flat_bot=0.26, seed=450 + k * 7))
    blobs.append(cloud("otop1", (0.14, -0.08, 2.74), 0.66, 0.60, 0.46, col, leaf, n=9, flat_bot=0.20, seed=491))
    blobs.append(cloud("otop2", (-0.22, 0.18, 2.62), 0.56, 0.52, 0.40, col, leaf, n=9, flat_bot=0.22, seed=499))
    canopy = fuse_canopy("canopy", blobs, col, voxel=0.06, tris_to=450, smooth=1)
    return [canopy] + wood


def columnar_hornbeam(col):
    """Columnar Hornbeam / Poplar: continuous tall spire trunk + ascending tight branches."""
    rng = random.Random(37)
    leaf = M.get("leaf")
    wood = skeleton(col, 37, 1.15, 3.60, 0.17, 0.10, 5, COLUMN, lean=(0.02, 0.0), roots=4)
    blobs = []
    for k in range(11):
        u = k / 10
        z = 1.38 + 2.52 * u
        r = 0.60 * math.sin(math.pi * (0.16 + 0.82 * u)) + 0.16
        a = k * 2.35 + rng.uniform(-0.3, 0.3)
        off = 0.13 * (1.0 - abs(2 * u - 1.0))
        blobs.append(cloud(f"col{k}", (math.cos(a) * off, math.sin(a) * off, z),
                           r, r * rng.uniform(0.90, 1.08), r * 0.76,
                           col, leaf, n=8, flat_bot=0.18, seed=370 + k))
    canopy = fuse_canopy("canopy", blobs, col, voxel=0.06, tris_to=410, smooth=1)
    return [canopy] + wood


def clump_birch(col):
    """Clump Paper Birch: 3 graceful curved pale stems with fine ascending forks & airy plumes."""
    rng = random.Random(67)
    bark, leaf = M.get("bark"), M.get("leaf")
    wood, blobs = [], []
    for k in range(3):
        a = 2 * math.pi * k / 3 + rng.uniform(-0.22, 0.22)
        ca, sa = math.cos(a), math.sin(a)
        h = rng.uniform(3.45, 3.85)
        lean = rng.uniform(0.44, 0.56)
        pts = bezier_pts((ca * 0.07, sa * 0.07, 0.0), (ca * lean * 0.28, sa * lean * 0.28, h * 0.36),
                         (ca * lean * 0.76, sa * lean * 0.76, h * 0.74), (ca * lean, sa * lean, h), steps=6)
        wood.append(taper(f"bstem{k}", pts, 0.074, 0.016, col, bark, n=6))
        for j in range(4):
            ba = a + (j - 1.5) * 0.72 + rng.uniform(-0.20, 0.20)
            base = pts[2 + min(2, j // 1)] if j < 3 else pts[4]
            btip = base + Vector((math.cos(ba) * 0.44, math.sin(ba) * 0.44, rng.uniform(0.28, 0.48)))
            mid = (base + btip) * 0.5 + Vector((0, 0, 0.12))
            wood.append(taper(f"bbr{k}_{j}", bezier_pts(base, mid, btip, steps=3), 0.026, 0.010, col, bark, n=4))
            if j < 3:
                blobs.append(cloud(f"bl{k}_{j}", (btip.x * 0.92, btip.y * 0.92, btip.z + 0.06),
                                   0.46, 0.42, 0.34, col, leaf, n=8, flat_bot=0.22, seed=670 + k * 7 + j))
        blobs.append(cloud(f"btop{k}", (pts[-1].x * 0.96, pts[-1].y * 0.96, pts[-1].z - 0.06),
                           0.52, 0.48, 0.38, col, leaf, n=8, flat_bot=0.18, seed=690 + k))
    blobs.append(cloud("bmid", (0.0, 0.0, 2.86), 0.58, 0.54, 0.48, col, leaf, n=9, flat_bot=0.20, seed=699))
    canopy = fuse_canopy("canopy", blobs, col, voxel=0.06, tris_to=450, smooth=1)
    return [canopy] + wood


def ornamental_cherry(col):
    """Flowering Cherry / Crabapple: low spreading continuous trunk & wide layered blossom clouds."""
    rng = random.Random(79)
    leaf = M.get("leaf")
    wood = skeleton(col, 79, 0.90, 2.20, 0.18, 0.105, 5, CHERRY, lean=(0.06, -0.04), roots=4)
    heads = []
    for k in range(7):
        a = 2 * math.pi * (k + rng.uniform(-0.18, 0.18)) / 7
        r = rng.uniform(0.56, 0.86)
        heads.append((math.cos(a) * r, math.sin(a) * r, rng.uniform(1.48, 1.84)))
    for k in range(4):
        a = 2 * math.pi * (k + 0.3) / 4
        heads.append((math.cos(a) * 0.38, math.sin(a) * 0.38, rng.uniform(1.98, 2.22)))
    canopy = _tiered_canopy(rng, col, leaf, heads, 0.48, 0.30, (0.04, -0.02, 2.28, 0.62, 0.36), tris_to=440)
    return [canopy] + wood


def weeping_willow(col):
    """Weeping Willow: continuous arching trunk, graceful fountain-curve boughs (zero V-elbows!)
    and a lush cascading weeping veil for inland parks & freshwater ponds."""
    rng = random.Random(83)
    bark, leaf = M.get("bark"), M.get("leaf")
    trunk_ob, spine = continuous_trunk("trunk", 2.80, 0.27, 0.16, 0.026, col, bark, n=8, lean=(0.06, -0.04), roots=5, seed=83)
    wood, blobs = [trunk_ob], []
    # Six smoothly arched fountain-curve limbs (cubic Bezier — soft graceful arch, zero spider elbows!)
    for k in range(6):
        a = 2 * math.pi * (k + rng.uniform(-0.12, 0.12)) / 6
        ca, sa = math.cos(a), math.sin(a)
        p0 = spine_at(spine, 0.44 + (k % 3) * 0.11)
        c1 = p0 + Vector((ca * 0.36, sa * 0.36, 0.78))
        c2 = Vector((ca * 0.88, sa * 0.88, 2.66 + rng.uniform(-0.08, 0.08)))
        p3 = Vector((ca * 1.06, sa * 1.06, 2.08 + rng.uniform(-0.12, 0.10)))
        pts = bezier_pts(p0, c1, c2, p3, steps=5)
        wood.append(taper(f"wb{k}", pts, 0.072, 0.018, col, bark, n=5))
        # Fine ascending + gently weeping secondary fork off the arch crest
        sa2 = a + (0.34 if k % 2 else -0.34)
        crest = pts[2]
        f1 = crest + Vector((math.cos(sa2) * 0.22, math.sin(sa2) * 0.22, 0.18))
        f2 = crest + Vector((math.cos(sa2) * 0.44, math.sin(sa2) * 0.44, -0.18))
        wood.append(taper(f"ww{k}", bezier_pts(crest, f1, f2, steps=3), 0.032, 0.012, col, bark, n=3))
    blobs.append(cloud("wtop", (0.02, -0.02, 2.94), 0.78, 0.74, 0.44, col, leaf, n=9, flat_bot=0.14, seed=830))
    for k in range(6):
        a = 2 * math.pi * k / 6 + rng.uniform(-0.15, 0.15)
        blobs.append(cloud(f"wsh{k}", (math.cos(a) * 0.62, math.sin(a) * 0.62, 2.60 + rng.uniform(-0.10, 0.12)),
                           0.52, 0.48, 0.36, col, leaf, n=8, flat_bot=0.14, seed=840 + k))
    for k in range(13):
        a = 2 * math.pi * (k + rng.uniform(-0.10, 0.10)) / 13
        r_top = rng.uniform(0.70, 0.86)
        top = (math.cos(a) * r_top, math.sin(a) * r_top, rng.uniform(2.38, 2.58))
        length = rng.uniform(1.28, 1.72)
        blobs.append(willow_drape(f"wdr{k}", top, 0.26, length,
                                  rng.uniform(0.36, 0.44), rng.uniform(0.26, 0.34), a, col, leaf, seed=860 + k))
    canopy = fuse_canopy("canopy", blobs, col, voxel=0.062, tris_to=460, smooth=1)
    return [canopy] + wood


MODELS = {
    "tree_round": sugar_maple,
    "tree_round_b": lambda col: sugar_maple(col, 19),
    "tree_broad": london_plane,
    "tree_broad_b": lambda col: london_plane(col, 29),
    "tree_elm": american_elm,
    "tree_oak": coastal_oak,
    "tree_tall": columnar_hornbeam,
    "tree_birch": clump_birch,
    "tree_ornamental": ornamental_cherry,
    "tree_willow": weeping_willow,
    "tree_pine": coastal_pine,
    "tree_spruce": coastal_spruce,
    **shrubs.MODELS,
}


def build(mid, col):
    return MODELS[mid](col)
