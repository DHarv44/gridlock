"""Armor kits for the cars that take armor (garage_parts.py lists them as `<vehicle id>_armor`): built
on the car itself, so every kit fits its own body. The car is built (car.py, truck.py...) only to be
measured and is thrown away; the kit is in the car's model space (x forward, y left, z up, meters),
so the game draws it on the car's root as it is.

- Window grilles: steel bars across every pane of glass, a few centimeters off it. A grid of bars
  is intersected with a shell grown out of the car's glass, so the bars stop at each window's edge:
  upright on the side windows, across the windshield and back glass.
- Door plates: steel plates bolted over the sides between the wheels, from the sill to the window
  line, each a slab grown out of the body there; seams between them.
- A bull bar on the front (garage_parts.armor_pushbar), stretched to the car's width.
"""
import importlib
import json
import os

import bmesh
import bpy
from mathutils import Vector

import kit
import materials as M

ART = os.path.dirname(os.path.abspath(__file__))
# The pack's armorable vehicles (VehicleSpec.armorable).
ARMORED = ["sedan", "pickup", "suv", "van", "limo", "police_suv", "humvee"]


def _spec(name):
    with open(os.path.join(ART, "specs", name + ".json")) as f:
        return json.load(f)


def _merged(base, over):
    out = dict(base)
    for k, v in over.items():
        out[k] = _merged(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


def _car(vid, col):
    """The car's own parts, as build.py makes them (style merged with its overrides)."""
    game, looks = _spec("game")["vehicles"], _spec("vehicles")
    look = looks["vehicles"][vid]
    st = _merged(looks["styles"][look["style"]], look.get("over", {})) if "style" in look else look
    for sub in ("cab", "horse", "shell"):
        if isinstance(st.get(sub), dict) and "style" in st[sub]:
            st[sub] = _merged(looks["styles"][st[sub]["style"]], st[sub])
    mod = importlib.import_module(st.get("kind", "car"))
    return mod.build(vid, st, game[vid], col), game[vid]


def _faces(name, objs, mat, col, keep=None):
    """One mesh of every face in material `mat` (None: any) on the car's static parts, as authored
    (no modifiers: the cabin's inner skin is a modifier), in model space; `keep(face)` filters."""
    bm = bmesh.new()
    for ob in objs:
        if ob.type != 'MESH' or ob.get("anim"):
            continue
        slots = [i for i, s in enumerate(ob.material_slots) if s.material and (mat is None or s.material.name == mat)]
        if not slots:
            continue
        me = ob.data.copy()
        me.transform(ob.matrix_world)
        part = bmesh.new()
        part.from_mesh(me)
        bmesh.ops.delete(part, geom=[f for f in part.faces if f.material_index not in slots or (keep and not keep(f))], context='FACES')
        tmp = bpy.data.meshes.new("tmp")
        part.to_mesh(tmp)
        part.free()
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    return ob


def _shell(ob, lift, thick):
    """Grows a sheet into a slab `thick` deep, starting `lift` off its outside."""
    if lift:
        d = ob.modifiers.new("Lift", 'DISPLACE')
        d.strength, d.mid_level, d.direction = lift, 0.0, 'NORMAL'
        kit.bake(ob)
    s = ob.modifiers.new("Shell", 'SOLIDIFY')
    s.thickness, s.offset, s.use_even_offset = thick, 1.0, True
    kit.bake(ob)
    return ob


def _intersect(ob, other):
    m = ob.modifiers.new("Keep", 'BOOLEAN')
    m.operation, m.object, m.solver = 'INTERSECT', other, 'EXACT'
    kit.bake(ob)
    bpy.data.objects.remove(other, do_unlink=True)
    return ob


def _grille(glass, L, H, col, pitch=0.11, lift=0.025, r=0.011):
    """Bars where planes across the car every `pitch` meters cut its glass: each pane's piece of a
    cut, lifted `lift` off the glass along the pane's outward normal, as a square bar `2r` thick.
    Upright on the side windows, across the windshield and back glass."""
    me = glass.data
    v, f = [], []
    xs = [-L / 2 + k * pitch for k in range(int(L / pitch) + 1)]
    for p in me.polygons:
        if p.center.z < H * 0.45:
            continue  # lamp covers and the like: windows are up in the cabin
        pts = [me.vertices[i].co.copy() for i in p.vertices]
        n = p.normal.copy()
        c = p.center
        if n.dot(c - Vector((0, 0, H * 0.5))) < 0:
            n = -n
        for x in xs:
            hit = []
            for i in range(len(pts)):
                a, b = pts[i], pts[(i + 1) % len(pts)]
                if (a.x - x) * (b.x - x) < 0:
                    t = (x - a.x) / (b.x - a.x)
                    hit.append(a + (b - a) * t)
            if len(hit) != 2 or (hit[1] - hit[0]).length < 0.01:
                continue
            a, b = hit[0] + n * lift, hit[1] + n * lift
            along = (b - a).normalized()
            side = n.cross(along).normalized() * r
            up = n * r
            base = len(v)
            for q in (a, b):
                v += [q - side - up, q + side - up, q + side + up, q - side + up]
            for k in range(4):
                k2 = (k + 1) % 4
                f.append((base + k, base + k2, base + 4 + k2, base + 4 + k))
    bpy.data.objects.remove(glass, do_unlink=True)
    return kit.recalc(kit.mesh("grille", v, f, col, M.get("gp_bar")))


def build(vid, col):
    objs, dims = _car(vid, col)
    L, W, H = dims["length"], dims["width"], dims["height"]
    glass = _faces("glass", objs, "glass", col)
    # The body shell (the builders' first part), whatever its livery: plates go over all of it.
    # Only its outside flanks: faces looking out sideways from the outer third of the width.
    flank = lambda f: abs(f.normal.y) > 0.6 and f.calc_center_median().y * f.normal.y > W * 0.3  # noqa: E731
    body = _faces("skin", [next(o for o in objs if o.type == 'MESH')], None, col, flank)
    # The window line: the lowest side glass.
    zs = [v.co.z for v in glass.data.vertices] or [H * 0.6]
    belt = min(zs) - 0.02
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
    grille = _grille(glass, L, H, col)
    # Door plates: the body skin, grown out 1.5 cm, kept between the wheels and from the sill up.
    plates = _shell(body, 0.004, 0.016)
    cutters = []
    for x0, x1 in ((-0.3, -0.06), (-0.05, 0.12), (0.13, 0.28)):
        cutters.append(kit.box("plate", x0 * L, x1 * L, -W, W, 0.32, belt, col, M.get("gp_armor")))
    keep = kit.join("plate_box", cutters, col)
    plates = _intersect(plates, keep)
    plates.data.materials.clear()
    plates.data.materials.append(M.get("gp_armor"))
    # The bull bar: armor_pushbar stretched to the car's width, its back on the front bumper.
    import garage_parts
    bar = garage_parts.armor_pushbar(col)
    bar = kit.join("bullbar", bar, col)
    bar.scale = (1.0, W * 0.92, 1.0)
    bar.location = (L / 2 - 0.12, 0, 0.0)
    return [grille, plates, bar]
