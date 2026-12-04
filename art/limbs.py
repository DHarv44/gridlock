"""Jointed legs for the zoo's quadrupeds (beast.py, run by animals.py once everything is on the
leg). Each leg, lofted whole from shoulder or hip to the ground, is cut at its knee (the front
leg's carpus) or its hock into the upper leg (anim leg_fl / leg_fr / leg_rl / leg_rr, pivoting at
the shoulder or hip) and the lower (anim shin_fl ..., pivoting at the joint). The two halves
overlap a little and a ball of the leg's own skin sits round the joint, so it stays closed as the
lower leg folds. Whatever else rides the leg below the joint (hooves, paws, claws, nails, stripes,
knee pads) goes with the lower leg. The game swings the upper leg by gait and folds the lower one
back as the foot comes through (src/client/render/legs.ts).

Style: `joints` [front, hind], the joint heights in the leg paths' own units (specs/animals.json).
"""
import bmesh
import bpy

from beast import ellipsoid


def _at(pts, z):
    """x, half-size fore and aft, half-size across of a leg path (rows down the leg) at height z."""
    for a, b in zip(pts, pts[1:]):
        if min(a[1], b[1]) <= z <= max(a[1], b[1]):
            f = (z - a[1]) / ((b[1] - a[1]) or 1.0)
            return tuple(p + (q - p) * f for p, q in ((a[0], b[0]), (a[2], b[2]), (a[3], b[3])))
    p = pts[-1]
    return p[0], p[2], p[3]


def _half(ob, z, above, name):
    """A copy of `ob` with everything below (above=True) or above height z cut away, the cut closed."""
    me = ob.data.copy()
    bm = bmesh.new()
    bm.from_mesh(me)
    res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1),
                                 clear_inner=above, clear_outer=not above)
    cut = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    if cut:
        bmesh.ops.holes_fill(bm, edges=cut, sides=0)
    bm.to_mesh(me)
    bm.free()
    new = bpy.data.objects.new(name, me)
    for c in ob.users_collection:
        c.objects.link(new)
    new.matrix_world = ob.matrix_world.copy()
    return new


def _centre_z(ob):
    vs = ob.data.vertices
    return sum((ob.matrix_world @ v.co).z for v in vs) / max(1, len(vs))


def joint(b):
    js = b.st.get("joints")
    if not js:
        return
    mat = b.st.get("leg_mat", b.coat)
    for tag, (limb, pv, y, pts) in list(b.legs.items()):
        jz = js[0 if tag.startswith("leg_f") else 1] * b.sz
        jx, hu, hs = _at(pts, jz)
        shin, spv = "shin" + tag[3:], (jx, y, jz)
        ov = hu * 0.6
        upper, lower = _half(limb, jz - ov, True, tag), _half(limb, jz + ov, False, shin)
        # Where the two overlap, the lower half sits just inside the upper's skin (no flicker
        # between two copies of one surface); it shows only as the leg folds.
        for v in lower.data.vertices:
            if v.co.z > jz - ov:
                v.co.x, v.co.y = jx + (v.co.x - jx) * 0.95, y + (v.co.y - y) * 0.95
        part = limb.get("part")
        for o, t, p in ((upper, tag, pv), (lower, shin, spv)):
            o["anim"], o["pivot"] = t, p
            if part:
                o["part"] = part.replace(tag, t, 1)
        # The rest of the leg: below the joint it folds with the lower leg.
        for o in b.out:
            if o is not limb and o.get("anim") == tag and _centre_z(o) < jz:
                o["anim"], o["pivot"] = shin, spv
                if o.get("part"):
                    o["part"] = o["part"].replace(tag, shin, 1)
        b.out[b.out.index(limb)] = upper
        b.out.append(lower)
        # Just inside the skin while the leg is straight (no ridge), filling the bend as it folds.
        b.add(ellipsoid("joint", spv, (hu * 0.93, hs * 0.93, hu * 0.88), b.col, mat, n=12, rows=6), shin, spv)
        if part:
            b.out[-1]["part"] = part.replace(tag, shin, 1)
        bpy.data.objects.remove(limb, do_unlink=True)
        b.legs[tag] = (upper, pv, y, pts)
