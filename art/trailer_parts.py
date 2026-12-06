"""Pieces the trailer homes (trailers.py) are made of. A home's frame: its body runs along X from x0
to x1 (+X is the narrow end, toward the lane), half as wide as it is (hw) either side of Y = 0, its
floor at zb above the ground. A side is named by the way it faces: '+x', '-x', '+y', '-y'."""
import math

import kit
import rural_materials as R


def along_x(name, prof, x0, x1, col, mat):
    """A cross-section [(y, z)] extruded along X from x0 to x1 (roofs, gables, a tarp)."""
    ob = kit.prism(name, prof, -x1, -x0, col, mat)
    return kit.place(ob, rot=(0, 0, math.pi / 2))


def _slab(name, face, plane, along, half, out0, out1, z0, z1, col, mat):
    """A box on a wall: `along` +- half across the wall, out0..out1 off its plane, z0..z1 up."""
    s = 1 if face[0] == "+" else -1
    a, b = sorted((plane + s * out0, plane + s * out1))
    if face[1] == "x":
        return kit.box(name, a, b, along - half, along + half, z0, z1, col, mat)
    return kit.box(name, along - half, along + half, a, b, z0, z1, col, mat)


def window(out, col, face, plane, along, z0, z1, w, trim="ru_tr_trim", glass="ru_glass"):
    """A window unit: a frame proud of the wall, the glass set inside it."""
    out.append(_slab("win_trim", face, plane, along, w / 2 + 0.07, -0.01, 0.035, z0 - 0.07, z1 + 0.07, col, R.get(trim)))
    out.append(_slab("win_glass", face, plane, along, w / 2, -0.01, 0.045, z0, z1, col, R.get(glass)))


def shutters(out, col, face, plane, along, z0, z1, w):
    for d in (-1, 1):
        out.append(_slab("shutter", face, plane, along + d * (w / 2 + 0.28), 0.2, -0.01, 0.04, z0, z1, col, R.get("ru_tr_shutter")))


def door(out, col, face, plane, along, zb, skin="ru_tr_trim"):
    """An entry door 0.9 m wide with a small window in it, in a frame."""
    out.append(_slab("door_trim", face, plane, along, 0.53, -0.01, 0.03, zb, zb + 2.08, col, R.get("ru_tr_trim")))
    out.append(_slab("door", face, plane, along, 0.45, -0.01, 0.045, zb, zb + 2.0, col, R.get(skin)))
    out.append(_slab("door_win", face, plane, along, 0.2, -0.01, 0.06, zb + 1.35, zb + 1.8, col, R.get("ru_glass")))


def lamp(out, col, face, plane, along, z):
    """A porch light beside a door: lit at night (role lamp)."""
    out.append(_slab("lamp_back", face, plane, along, 0.08, 0.0, 0.04, z - 0.12, z + 0.12, col, R.get("ru_tr_dark")))
    out.append(_slab("lamp", face, plane, along, 0.06, 0.04, 0.14, z - 0.09, z + 0.09, col, R.get("ru_lamp")))


def steps(out, col, face, plane, along, top, n, run, w, mat="ru_tr_wood"):
    """n steps down from a doorway at height `top`, out from the wall `face` at `plane`."""
    rise = top / (n + 0.4)
    for k in range(n):
        out.append(_slab("step", face, plane, along, w / 2, k * run, (k + 1) * run, 0.0, top - (k + 0.4) * rise, col, R.get(mat)))


def lap(out, col, mat, x0, x1, hw, z0, z1, gap=0.22):
    """Lap siding: a shadow line every `gap` up both long walls."""
    z = z0 + gap
    while z < z1 - 0.05:
        for s in (-1, 1):
            out.append(kit.box("lap", x0, x1, s * hw - 0.012, s * hw + 0.012, z - 0.012, z + 0.012, col, R.get(mat)))
        z += gap


def ribs(out, col, mat, x0, x1, hw, z0, z1, gap=0.6):
    """Ribbed metal siding: an upright rib every `gap` along both long walls."""
    n = int((x1 - x0) / gap)
    for k in range(1, n):
        x = x0 + k * (x1 - x0) / n
        for s in (-1, 1):
            out.append(kit.box("rib", x - 0.02, x + 0.02, s * hw - 0.014, s * hw + 0.014, z0, z1, col, R.get(mat)))


def skirt(out, col, x0, x1, hw, top, mat="ru_tr_skirt"):
    """Skirting from the ground to the floor, two vents a side."""
    out.append(kit.box("skirt", x0 + 0.02, x1 - 0.02, -hw + 0.02, hw - 0.02, 0.0, top, col, R.get(mat)))
    for s in (-1, 1):
        for f in (0.3, 0.7):
            x = x0 + f * (x1 - x0)
            out.append(kit.box("vent", x - 0.2, x + 0.2, s * (hw - 0.04), s * (hw + 0.0), 0.18, 0.36, col, R.get("ru_tr_dark")))


def crown_roof(out, col, x0, x1, hw, zt, mat, crown=0.24, over=0.07):
    """A low crowned metal roof, with its drip edge."""
    y, t = hw + over, 0.08
    out.append(along_x("roof", [(-y, zt - 0.02), (0, zt + crown), (y, zt - 0.02), (y, zt + t), (0, zt + crown + t), (-y, zt + t)],
                       x0 - over, x1 + over, col, R.get(mat)))
    out.append(along_x("crown", [(-hw, zt - 0.02), (hw, zt - 0.02), (0, zt + crown)], x0, x1, col, R.get(mat)))


def seams(out, col, x0, x1, hw, zt, crown=0.24, gap=1.5, over=0.07):
    """Lapped joints across a metal roof, following its crown: light stripes from above."""
    y, t = hw + over, 0.08
    n = int((x1 - x0) / gap)
    for k in range(1, n):
        x = x0 + k * (x1 - x0) / n
        out.append(along_x("seam", [(-y, zt + t - 0.01), (0, zt + crown + t - 0.01), (y, zt + t - 0.01), (y, zt + t + 0.025), (0, zt + crown + t + 0.025), (-y, zt + t + 0.025)],
                           x - 0.04, x + 0.04, col, R.get("ru_tr_trim")))


def vents(out, col, pts, mat="ru_tr_trim"):
    """Roof vents: plumbing stacks and a turbine-capped vent, at [(x, y, z)] on the roof."""
    for k, (x, y, z) in enumerate(pts):
        if k % 2:
            out.append(kit.lathe("vent_stack", [(0.0, 0.05), (0.45, 0.05), (0.45, 0.0)], col, R.get("ru_tr_dark"), n=6, axis='Z', at=(x, y, z - 0.1)))
        else:
            out.append(kit.lathe("vent", [(0.0, 0.16), (0.22, 0.16), (0.26, 0.2), (0.34, 0.2), (0.42, 0.0)], col, R.get(mat), n=8, axis='Z', at=(x, y, z - 0.08)))


def meter(out, col, face, plane, along, z=1.5):
    """The electric meter on the wall, its conduit down into the ground."""
    out.append(_slab("meter_box", face, plane, along, 0.15, 0.0, 0.12, z - 0.22, z + 0.2, col, R.get("ru_tr_block")))
    out.append(_slab("meter_glass", face, plane, along, 0.07, 0.12, 0.17, z - 0.07, z + 0.07, col, R.get("ru_glass")))
    out.append(_slab("conduit", face, plane, along, 0.025, 0.03, 0.08, 0.0, z - 0.22, col, R.get("ru_tr_dark")))


def awning(out, col, face, plane, along, w, z, depth=0.65):
    """A sloped metal awning over a door on a long wall, on two struts."""
    s = 1 if face[0] == "+" else -1
    out.append(kit.prism("awning", [(along - w / 2, 0), (along + w / 2, 0), (along + w / 2, 0.05), (along - w / 2, 0.05)],
                         0, 1, col, R.get("ru_tr_trim")))
    out[-1].scale = (1, depth * s, 1)
    kit.place(out[-1], (0, plane, z), (s * math.radians(-14), 0, 0))
    for d in (-1, 1):
        x = along + d * (w / 2 - 0.08)
        out.append(kit.tube("strut", [(x, plane, z - 0.55), (x, plane + s * (depth - 0.05), z - 0.14)], 0.015, col, R.get("ru_tr_trim"), n=4))


def gable_roof(out, col, x0, x1, hw, zt, zr, mat, skin, over=0.3, front=0.3):
    """A pitched roof, its ridge along X; the gable ends filled in the siding."""
    y, t = hw + over, 0.12
    drop = (zr - zt) * over / hw
    out.append(along_x("roof", [(-y, zt - drop), (0, zr), (y, zt - drop), (y, zt - drop + t), (0, zr + t), (-y, zt - drop + t)],
                       x0 - over, x1 + front, col, R.get(mat)))
    out.append(along_x("gable", [(-hw, zt), (hw, zt), (0, zr)], x0, x1, col, R.get(skin)))
    # The ridge cap: a dark line down the middle, so a low roof shows its pitch from straight above.
    z = zr + t
    out.append(along_x("ridge", [(-0.2, z - 0.04), (0, z + 0.04), (0.2, z - 0.04), (0.2, z - 0.01), (0, z + 0.07), (-0.2, z - 0.01)],
                       x0 - over, x1 + front, col, R.get("ru_tr_ridge")))
    out.append(along_x("fascia", [(-y, zt - drop - 0.14), (0, zr - 0.14), (y, zt - drop - 0.14), (y, zt - drop), (0, zr), (-y, zt - drop)],
                       x1 + front - 0.04, x1 + front, col, R.get("ru_tr_trim")))


def corners(out, col, x0, x1, hw, z0, z1):
    for x in (x0, x1):
        for s in (-1, 1):
            out.append(kit.box("corner", x - 0.06, x + 0.06, s * hw - 0.06, s * hw + 0.06, z0, z1, col, R.get("ru_tr_trim")))


def tongue(out, col, x1, z):
    """The towing A-frame at the front end: two rails to a coupler, a jack post down to a block."""
    tip = x1 + 1.05
    for s in (-1, 1):
        out.append(kit.tube("tongue", [(x1 - 0.2, s * 0.95, z), (tip, 0, z - 0.06)], 0.06, col, R.get("ru_tr_dark"), n=6))
    out.append(kit.box("coupler", tip - 0.12, tip + 0.1, -0.08, 0.08, z - 0.16, z, col, R.get("ru_tr_dark")))
    out.append(kit.tube("jack", [(tip - 0.35, 0, z), (tip - 0.35, 0, 0.18)], 0.045, col, R.get("ru_tr_dark"), n=6))
    out.append(kit.box("jack_block", tip - 0.55, tip - 0.15, -0.2, 0.2, 0.0, 0.18, col, R.get("ru_tr_block")))


def chassis(out, col, x0, x1, top, axles=(-1.4, -2.4)):
    """No skirting: the steel frame on cinder-block piers, the axles and tires still under it."""
    for y in (-1.3, 1.3):
        out.append(kit.box("beam", x0 + 0.1, x1 - 0.1, y - 0.06, y + 0.06, top - 0.26, top, col, R.get("ru_tr_dark")))
        n = int((x1 - x0) / 2.4)
        for k in range(n + 1):
            x = x0 + 0.4 + k * (x1 - x0 - 0.8) / n
            out.append(kit.box("pier", x - 0.2, x + 0.2, y - 0.2, y + 0.2, 0.0, top - 0.26, col, R.get("ru_tr_block")))
    for x in axles:
        out.append(kit.tube("axle", [(x, -1.9, 0.4), (x, 1.9, 0.4)], 0.04, col, R.get("ru_tr_dark"), n=6))
        for s in (-1, 1):
            t = kit.lathe("tire", [(-0.1, 0.2), (-0.1, 0.36), (0.1, 0.36), (0.1, 0.2)], col, R.get("ru_tr_dark"), n=10, axis='Y')
            out.append(kit.place(t, (x, s * 1.95, 0.4)))


def dish(out, col, x, y, z, yaw):
    """A satellite dish on a short mast, tipped up toward the southern sky."""
    out.append(kit.tube("dish_mast", [(x, y, z), (x, y, z + 0.5)], 0.03, col, R.get("ru_tr_dark"), n=6))
    d = kit.lathe("dish", [(0.0, 0.02), (0.06, 0.2), (0.1, 0.34), (0.08, 0.34), (0.04, 0.2), (-0.02, 0.02)], col, R.get("ru_tr_trim"), n=12, axis='Z')
    out.append(kit.place(d, (x, y, z + 0.6), (math.radians(55), 0, yaw)))
    out.append(kit.tube("dish_arm", [(x, y, z + 0.55), (x + 0.32 * math.sin(yaw), y - 0.32 * math.cos(yaw), z + 0.82)], 0.012, col, R.get("ru_tr_dark"), n=4))


def ac_unit(out, col, face, plane, along, z):
    """A window air conditioner hanging out of the wall."""
    out.append(_slab("ac", face, plane, along, 0.33, 0.0, 0.42, z, z + 0.42, col, R.get("ru_tr_trim")))
    out.append(_slab("ac_grille", face, plane, along, 0.28, 0.42, 0.43, z + 0.05, z + 0.37, col, R.get("ru_tr_dark")))


def rail(out, col, pts, top, mat="ru_tr_wood"):
    """A deck railing through level points [(x, y)]: square posts, a top rail and a mid rail."""
    for x, y in pts:
        out.append(kit.box("post", x - 0.05, x + 0.05, y - 0.05, y + 0.05, 0.0, top + 0.95, col, R.get(mat)))
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        for h in (0.5, 0.92):
            out.append(kit.tube("rail", [(ax, ay, top + h), (bx, by, top + h)], 0.035, col, R.get(mat), n=4))
