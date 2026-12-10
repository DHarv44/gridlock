"""Bayhaven coastal ornamental shrubs & grasses (Phase 2 Batch 2C, exported in trees.glb).

Four low-poly Mid-Atlantic / New England coastal landscape models:
- shrub_boxwood:   grounded sculpted evergreen boxwood cushion hugging right to the soil
- shrub_hydrangea: lush coastal hydrangea bush crowned with 10 plump rounded pom-pom flower clusters
- shrub_azalea:    broad spreading layered azalea shrub dusted with abundant tiered blossom clusters
- shrub_grass:     smoothly arching coastal ornamental fountain grass / dune reed clump

Origin sits flush on the ground (z = 0), Z up. Materials: `leaf` (tinted green/seasonal by client),
`bloom` (tinted coastal hydrangea/azalea palette by client & sunk out of season), `bark` (tucked base).
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector

import kit
import materials as M
from tree_shapes import bezier_pts, cloud, fuse_canopy


def _bloom_puff(name, pos, radius, squash, col, mat, n=8, rings=4):
    """Smooth rounded flower head cluster (hydrangea mophead or azalea cluster)."""
    prof = [(-radius * squash * math.cos(math.pi * j / rings),
             radius * math.sin(math.pi * j / rings)) for j in range(rings + 1)]
    ob = kit.lathe(name, prof, col, mat, n=n, axis='Z', at=pos)
    ob.data.set_sharp_from_angle(angle=math.radians(179))
    return ob


def _base_mulch_stems(col, bark, r):
    """Low grounded woody crown collar flush at ground level (z = -0.02..0.09)."""
    ob = kit.lathe("base_crown", [(-0.02, r * 0.92), (0.04, r), (0.09, r * 0.72), (0.11, 0.0)],
                   col, bark, n=7, axis='Z')
    return [ob]


def shrub_boxwood(col):
    """Grounded coastal boxwood cushion: lush overlapping organic evergreen lobes (~210 tris)."""
    rng = random.Random(301)
    leaf, bark = M.get("leaf"), M.get("bark")
    blobs = [
        cloud("core", (0.0, 0.0, 0.25), 0.49, 0.47, 0.31, col, leaf, n=8, flat_bot=0.36, seed=310),
        cloud("top", (0.03, -0.02, 0.46), 0.37, 0.35, 0.24, col, leaf, n=8, flat_bot=0.16, seed=311),
    ]
    for k in range(6):
        a = 2 * math.pi * (k + rng.uniform(-0.10, 0.10)) / 6
        r = rng.uniform(0.26, 0.35)
        blobs.append(cloud(f"side{k}", (math.cos(a) * r, math.sin(a) * r, rng.uniform(0.16, 0.25)),
                           rng.uniform(0.29, 0.35), rng.uniform(0.27, 0.33), rng.uniform(0.22, 0.27),
                           col, leaf, n=7, flat_bot=0.44, seed=320 + k))
    foliage = fuse_canopy("boxwood_leaf", blobs, col, voxel=0.048, tris_to=195, smooth=1)
    return [foliage] + _base_mulch_stems(col, bark, 0.24)


def shrub_hydrangea(col):
    """Coastal New England hydrangea: grounded lush leafy mound + 9 plump mophead flower clusters."""
    rng = random.Random(401)
    leaf, bloom, bark = M.get("leaf"), M.get("bloom"), M.get("bark")
    blobs = [
        cloud("hcore", (0.0, 0.0, 0.29), 0.56, 0.54, 0.35, col, leaf, n=8, flat_bot=0.40, seed=410),
    ]
    for k in range(6):
        a = 2 * math.pi * (k + rng.uniform(-0.12, 0.12)) / 6
        r = rng.uniform(0.32, 0.40)
        blobs.append(cloud(f"hside{k}", (math.cos(a) * r, math.sin(a) * r, rng.uniform(0.18, 0.27)),
                           rng.uniform(0.32, 0.38), rng.uniform(0.30, 0.36), rng.uniform(0.25, 0.30),
                           col, leaf, n=7, flat_bot=0.46, seed=420 + k))
    foliage = fuse_canopy("hyd_leaf", blobs, col, voxel=0.052, tris_to=175, smooth=1)
    ring = [
        (0.05, -0.04, 0.67, 0.185),
        (-0.22, 0.18, 0.62, 0.175),
        (0.28, 0.22, 0.57, 0.170),
        (0.46, -0.06, 0.48, 0.170),
        (-0.46, 0.02, 0.49, 0.165),
        (0.14, -0.44, 0.49, 0.175),
        (-0.26, -0.38, 0.48, 0.165),
        (0.02, 0.45, 0.47, 0.165),
        (0.36, -0.34, 0.40, 0.155),
    ]
    heads = [_bloom_puff(f"hb{i}", (bx, by, bz), br, 0.86, col, bloom, n=6, rings=3)
             for i, (bx, by, bz, br) in enumerate(ring)]
    return [foliage] + heads + _base_mulch_stems(col, bark, 0.28)


def shrub_azalea(col):
    """Spreading layered coastal azalea: grounded wide foliage tiers + abundant nestled blossoms."""
    rng = random.Random(501)
    leaf, bloom, bark = M.get("leaf"), M.get("bloom"), M.get("bark")
    blobs = [
        cloud("acore", (0.0, 0.0, 0.22), 0.62, 0.58, 0.27, col, leaf, n=8, flat_bot=0.46, seed=510),
        cloud("atop", (-0.03, 0.02, 0.42), 0.44, 0.40, 0.22, col, leaf, n=8, flat_bot=0.24, seed=511),
    ]
    for k in range(6):
        a = 2 * math.pi * (k + rng.uniform(-0.14, 0.14)) / 6
        r = rng.uniform(0.38, 0.48)
        blobs.append(cloud(f"askirt{k}", (math.cos(a) * r, math.sin(a) * r, rng.uniform(0.13, 0.21)),
                           rng.uniform(0.32, 0.40), rng.uniform(0.30, 0.36), rng.uniform(0.19, 0.25),
                           col, leaf, n=7, flat_bot=0.50, seed=520 + k))
    foliage = fuse_canopy("azalea_leaf", blobs, col, voxel=0.052, tris_to=175, smooth=1)
    spots = [
        (0.06, 0.04, 0.61, 0.150),
        (-0.22, 0.14, 0.53, 0.145),
        (0.24, -0.18, 0.52, 0.140),
        (0.42, 0.12, 0.41, 0.145),
        (-0.46, -0.10, 0.39, 0.140),
        (0.08, -0.46, 0.38, 0.145),
        (-0.24, -0.40, 0.37, 0.135),
        (0.28, 0.40, 0.38, 0.135),
        (-0.34, 0.34, 0.39, 0.135),
    ]
    heads = [_bloom_puff(f"ab{i}", (bx, by, bz), br, 0.68, col, bloom, n=6, rings=3)
             for i, (bx, by, bz, br) in enumerate(spots)]
    return [foliage] + heads + _base_mulch_stems(col, bark, 0.30)


def shrub_grass(col):
    """Coastal ornamental fountain grass / dune reed clump: smooth arching lush ribbon blades."""
    rng = random.Random(601)
    leaf = M.get("leaf")
    bm = bmesh.new()
    # Three lush concentric tiers filling the center cleanly & arching smoothly outward
    tiers = [
        (5, 0.01, 0.22, 0.98, 0.072, 0.88),   # tall center plume (no hole from top-down!)
        (8, 0.06, 0.48, 0.84, 0.078, 0.62),   # mid arching crown
        (10, 0.11, 0.68, 0.64, 0.082, 0.34),  # wide sweeping coastal skirt
    ]
    for count, r0, reach, height, base_w, tip_frac in tiers:
        for k in range(count):
            a = 2 * math.pi * (k + rng.uniform(-0.20, 0.20)) / count
            ca, sa = math.cos(a), math.sin(a)
            tx, ty = -sa, ca
            h = height * rng.uniform(0.86, 1.14)
            rc = reach * rng.uniform(0.84, 1.16)
            p0 = Vector((ca * r0, sa * r0, -0.02))
            p1 = Vector((ca * (r0 + rc * 0.24), sa * (r0 + rc * 0.24), h * 0.72))
            p2 = Vector((ca * (r0 + rc * 0.68), sa * (r0 + rc * 0.68), h * 1.04))
            p3 = Vector((ca * (r0 + rc), sa * (r0 + rc), h * tip_frac))
            pts = bezier_pts(p0, p1, p2, p3, steps=5)
            # Flat double-sided curved blade ribbon (2 verts per ring + pointed tip; clean smooth shading!)
            rings = []
            for j, pt in enumerate(pts):
                t = j / (len(pts) - 1)
                w = base_w * (1.0 - t * 0.84)
                if j == len(pts) - 1:
                    rings.append((bm.verts.new(pt),))
                else:
                    vl = bm.verts.new(pt + Vector((tx * w, ty * w, 0.0)))
                    vr = bm.verts.new(pt - Vector((tx * w, ty * w, 0.0)))
                    rings.append((vl, vr))
            for j in range(len(rings) - 1):
                ra, rb = rings[j], rings[j + 1]
                if len(rb) == 1:
                    bm.faces.new((ra[0], ra[1], rb[0]))
                else:
                    bm.faces.new((ra[0], ra[1], rb[1], rb[0]))
    # Duplicate faces reversed so blades are clean double-sided with crisp outward normals (zero dark folds!)
    orig = list(bm.faces)
    for f in orig:
        vs = [bm.verts.new(v.co + f.normal * -0.004) for v in reversed(f.verts)]
        bm.faces.new(vs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("shrub_grass")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new("shrub_grass", mesh)
    ob.data.materials.append(leaf)
    col.objects.link(ob)
    return [ob]


MODELS = {
    "shrub_boxwood": shrub_boxwood,
    "shrub_hydrangea": shrub_hydrangea,
    "shrub_azalea": shrub_azalea,
    "shrub_grass": shrub_grass,
}
