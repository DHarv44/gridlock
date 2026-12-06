"""The crash site when Nicky Claus is shot down (docs/SANTA.md, "Shooting him down"): `sleigh_wreck`, in
the `park` prop set. His sleigh (north_pole.py) slid to a stop on its right side, nose down, the dash
scroll snapped off and lying ahead, the near runner torn away and bent, the sack burst behind it and
the boxes scattered, the traces trailing off where the reindeer broke loose, a furrow of plowed snow
behind it, his hat in the snow. He walked away; the reindeer are the loose `reindeer` and `blitzen`
vehicles. On the origin (the sleigh's middle on the ground), +X the way it was flying, about 7 x 4 m."""
import math
import random

from mathutils import Matrix, Vector

import kit
import materials as M
from north_pole import gift, sleigh
from sleigh import strip

DROP = {"sack", "tie", "gift", "twine", "stamp", "dash", "dash_trim"}


def move(obs, m):
    for ob in obs:
        ob.matrix_world = m @ ob.matrix_world


def bounds_z(obs):
    import bpy
    bpy.context.view_layer.update()
    return min((ob.matrix_world @ Vector(c)).z for ob in obs for c in ob.bound_box)


def wreck(col):
    import bpy
    parts = sleigh(0.0, col)
    keep = []
    for ob in parts:
        base = ob.name.split(".")[0]
        near_runner = base in ("runner", "pay_later") and ob.type == 'MESH' and max(c[1] for c in ob.bound_box) > 0.3
        if base in DROP or near_runner:
            bpy.data.objects.remove(ob, do_unlink=True)
        else:
            keep.append(ob)
    # On its right side, nose down a little, slewed round from where it slid.
    tilt = Matrix.Rotation(math.radians(-6), 4, 'Z') @ Matrix.Rotation(math.radians(9), 4, 'Y') @ Matrix.Rotation(math.radians(84), 4, 'X')
    move(keep, tilt)
    move(keep, Matrix.Translation((0, 0.35, -bounds_z(keep) - 0.06)))
    out = list(keep)
    rng = random.Random(25)
    snow = M.get("wk_snow")
    # The furrow it plowed: mounds either side of its track and a bank where it stopped.
    for sd, w in ((1, 0.4), (-1, 0.34)):
        pts = [(-4.6 + 0.45 * i, sd * (0.95 + 0.06 * math.sin(1.3 * i)), 0.0) for i in range(10)]
        h = [0.02, 0.04, 0.06, 0.07, 0.08, 0.09, 0.1, 0.11, 0.12, 0.13]
        prof = [(-w, -0.01), (-w * 0.3, 0.1), (w * 0.4, 0.08), (w, -0.01)]
        rings = [[(p[0], p[1] + o * sd, p[2] + u * hh / 0.1) for o, u in prof] for p, hh in zip(pts, h)]
        v, f = kit.loft(rings, closed=False)
        out.append(kit.recalc(kit.mesh("furrow", v, f, col, snow, smooth=True, sharp=70)))
    out.append(kit.lathe("bank", [(0.0, 0.9), (0.15, 0.8), (0.32, 0.45), (0.38, 0.0)], col, snow, n=10, axis='Z', at=(1.45, -0.55, -0.02)))
    # The dash scroll, snapped off and lying ahead on its side.
    scroll = [(0.0, 0.0), (0.08, 0.28), (0.14, 0.54), (0.22, 0.72), (0.34, 0.8), (0.44, 0.76), (0.46, 0.66), (0.4, 0.6)]
    dash = kit.prism("dash", strip(scroll, 0.05), -0.5, 0.5, col, M.get("wood_dark"), bev=0.01)
    move([dash], Matrix.Translation((3.0, 0.9, 0.03)) @ Matrix.Rotation(math.radians(35), 4, 'Z') @ Matrix.Rotation(math.radians(-90), 4, 'Y'))
    out.append(dash)
    # The near runner, torn off and bent, lying alongside.
    out.append(kit.tube("runner", [(-1.8, 1.7, 0.03), (-0.6, 1.85, 0.03), (0.3, 2.1, 0.05), (0.75, 2.5, 0.2), (0.7, 2.75, 0.45), (0.5, 2.7, 0.55)],
                        0.032, col, M.get("chrome"), n=6))
    out.append(kit.box("pay_later", -0.2, -0.02, 1.96, 2.04, 0.02, 0.1, col, M.get("rd_ad"), bev=0.008))
    # The traces where the reindeer tore loose, trailing ahead from the front.
    for sd in (1, -1):
        out.append(kit.tube("trace", [(1.5, sd * 0.25, 0.05), (2.4, sd * 0.4, 0.02), (3.3, sd * 0.2, 0.02), (3.9, sd * 0.45, 0.02)], 0.018, col,
                            M.get("leather_black"), n=4))
    out.append(kit.tube("evener", [(3.9, 0.75, 0.03), (3.85, -0.1, 0.03)], 0.022, col, M.get("wood_dark"), n=6))
    # The sack burst open behind the sleigh, the boxes spilled round it.
    sack = kit.lathe("sack", [(0.0, 0.0), (0.0, 0.55), (0.12, 0.62), (0.3, 0.5), (0.4, 0.32), (0.42, 0.0)], col, M.get("np_sack"), n=10, axis='Z')
    move([sack], Matrix.Translation((-2.1, -0.4, 0.0)) @ Matrix.Rotation(0.4, 4, 'Z') @ Matrix.Diagonal((1.0, 0.7, 1.0, 1.0)))
    out.append(sack)
    spots = [(-2.9, 0.3), (-1.4, 1.1), (-2.5, -1.4), (-0.9, -1.6), (1.0, 1.4), (2.0, -1.1), (-3.4, -0.6), (0.2, 2.0), (2.9, 0.1)]
    for i, (x, y) in enumerate(spots):
        sx, sy, sz = 0.1 + 0.08 * rng.random(), 0.09 + 0.08 * rng.random(), 0.07 + 0.08 * rng.random()
        box = gift("gift", 0.0, 0.0, 0.0, sx, sy, sz, col)
        lie = Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Translation((0, 0, -sz)) if i % 3 == 0 else Matrix()
        move(box, Matrix.Translation((x, y, sy if i % 3 == 0 else 0.0)) @ Matrix.Rotation(rng.random() * math.pi, 4, 'Z') @ lie)
        out += box
    # His hat, in the snow where he climbed out.
    hat = [kit.lathe("hat", [(0.0, 0.0), (0.0, 0.14), (0.16, 0.1), (0.3, 0.04), (0.34, 0.0)], col, M.get("fh_red"), n=10, axis='Z'),
           kit.lathe("hat_band", [(-0.02, 0.15), (0.05, 0.155)], col, M.get("rd_ruff"), n=10, axis='Z', caps=False),
           kit.lathe("pompom", [(0.3, 0.0), (0.33, 0.04), (0.37, 0.03), (0.39, 0.0)], col, M.get("rd_ruff"), n=8, axis='Z')]
    move(hat, Matrix.Translation((0.6, -1.9, 0.08)) @ Matrix.Rotation(math.radians(80), 4, 'Y') @ Matrix.Rotation(0.6, 4, 'X'))
    out += hat
    return out


MODELS = {"sleigh_wreck": wreck}
