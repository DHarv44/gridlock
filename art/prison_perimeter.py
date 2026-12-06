"""The state prison's perimeter (docs/ARTIST-3.md item 7; Worker D's feature/prison places them).
Each stands on the origin, Z up, its front toward +X (the road), +Y along it:
  prison_fence       one 4 m panel of the double perimeter: chain-link 4.5 m high on galvanized
                     posts, its post at -Y, a coil of razor wire along the top; the outside is +X.
                     Hundreds of them: under 300 triangles, three materials
  prison_fence_post  the post alone, to close the end of a run
  prison_gate_leaf   an 8 m sliding leaf (Y -4 to 4) in the fence's line: a steel tube frame,
                     chain-link, razor wire, two wheels; separate from the booth so it slides
  prison_gate        the gatehouse booth, 4 (X) x 5 (Y) m: concrete below, glass all round, a flat
                     roof with an overhang, the door on -X (inside the gates), CHECKPOINT on the front
  prison_tower       a guard tower, 4 x 4 m: steel legs braced to the floor at 7 m, a cab with
                     windows all round and a catwalk, a ladder up the -X side, a searchlight on the
                     roof; 10.5 m in all
The fabric and the razor coil are role `chain` (render/chainLink.ts cuts the diamonds), so they read
as wire at eye level and as a see-through gray from above."""
import math

import kit
import materials as M
import rural_materials as R
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))
PANEL, FENCE_H, COIL_R = 4.0, 4.5, 0.36
FLOOR, CAB_TOP = 7.0, 9.5


def _coil(out, col, y0, y1, z, loops=4):
    """Razor wire along the top: a wire-mesh roll (role chain) and a few of its loops for the outline."""
    chain, wire = M.get("in_chain"), M.get("in_wire")
    zc = z + COIL_R - 0.06
    out.append(kit.lathe("coil", [(y0, COIL_R), (y1, COIL_R)], col, chain, n=8, axis='Y', at=(0, 0, zc), caps=False, smooth=False))
    for k in range(loops):
        y = y0 + (k + 0.5) * (y1 - y0) / loops
        ring = [(COIL_R * math.cos(a), y + 0.14 * math.sin(a), zc + COIL_R * math.sin(a))
                for a in (2 * math.pi * i / 8 for i in range(9))]
        out.append(kit.tube("coil_loop", ring, 0.012, col, wire, n=3, caps=False))


def _post(out, col, y, h=FENCE_H + 0.15, r=0.05):
    out.append(kit.tube("post", [(0, y, 0.0), (0, y, h)], r, col, M.get("st_galv"), n=6))


def prison_fence(col):
    galv, wire = M.get("st_galv"), M.get("in_wire")
    y0, y1 = -PANEL / 2, PANEL / 2
    out = []
    _post(out, col, y0)
    for z in (FENCE_H - 0.05, FENCE_H / 2):
        out.append(kit.tube("rail", [(0, y0, z), (0, y1, z)], 0.024, col, galv, n=5, caps=False))
    out.append(kit.tube("tension", [(0, y0, 0.08), (0, y1, 0.08)], 0.006, col, wire, n=3, caps=False))
    out.append(kit.mesh("fabric", [(0.0, y0, 0.03), (0.0, y1, 0.03), (0.0, y1, FENCE_H), (0.0, y0, FENCE_H)], [(0, 1, 2, 3)], col, M.get("in_chain")))
    _coil(out, col, y0, y1, FENCE_H)
    return out


def prison_fence_post(col):
    out = []
    _post(out, col, 0.0)
    return out


def prison_gate_leaf(col):
    steel, dark = R.get("ru_pr_steel"), R.get("ru_pr_dark")
    y0, y1, z0, z1 = -4.0, 4.0, 0.2, FENCE_H
    out = []
    frame = [(0, y0, z0), (0, y0, z1), (0, y1, z1), (0, y1, z0), (0, y0, z0)]
    out.append(kit.tube("frame", frame, 0.05, col, steel, n=6, caps=False))
    for ya, yb in ((y0, 0.0), (0.0, y1)):
        out.append(kit.tube("brace", [(0, ya, z0), (0, yb, z1)], 0.03, col, steel, n=4, caps=False))
    out.append(kit.tube("stile", [(0, 0.0, z0), (0, 0.0, z1)], 0.04, col, steel, n=5, caps=False))
    out.append(kit.tube("bar", [(0, y0, FENCE_H / 2), (0, y1, FENCE_H / 2)], 0.03, col, steel, n=5, caps=False))
    out.append(kit.mesh("fabric", [(0.0, y0, z0), (0.0, y1, z0), (0.0, y1, z1), (0.0, y0, z1)], [(0, 1, 2, 3)], col, M.get("in_chain")))
    _coil(out, col, y0, y1, z1)
    for y in (y0 + 0.7, y1 - 0.7):
        out.append(kit.lathe("wheel", [(-0.05, 0.16), (0.05, 0.16)], col, dark, n=8, axis='X', at=(0, y, 0.16), smooth=False))
        out.append(kit.box("truck", -0.08, 0.08, y - 0.2, y + 0.2, 0.16, 0.26, col, dark))
    return out


def _band(out, col, x0, x1, y0, y1, z0, z1, gap):
    """A ribbon of glass all round a box, with steel mullions about `gap` apart on each face."""
    steel = R.get("ru_pr_steel")
    out.append(kit.box("glass", x0 + 0.04, x1 - 0.04, y0 + 0.04, y1 - 0.04, z0, z1, col, R.get("ru_glass")))
    for (a, b) in ((x0, x1), (y0, y1)):
        n = max(1, round((b - a) / gap))
        for k in range(n + 1):
            t = a + k * (b - a) / n
            if (a, b) == (x0, x1):
                for y in (y0, y1):
                    out.append(kit.box("mullion", t - 0.05, t + 0.05, y - 0.02, y + 0.02, z0, z1, col, steel))
            elif 0 < k < n:
                for x in (x0, x1):
                    out.append(kit.box("mullion", x - 0.02, x + 0.02, t - 0.05, t + 0.05, z0, z1, col, steel))


def prison_gate(col):
    tan, gray, steel = R.get("ru_pr_tan"), R.get("ru_pr_gray"), R.get("ru_pr_steel")
    X, Y = 2.0, 2.5
    out = []
    out.append(kit.box("curb", -X - 0.3, X + 0.3, -Y - 0.3, Y + 0.3, 0.0, 0.2, col, gray))
    out.append(kit.box("base", -X, X, -Y, Y, 0.2, 1.1, col, tan))
    _band(out, col, -X, X, -Y, Y, 1.1, 2.5, 1.3)
    out.append(kit.box("head", -X, X, -Y, Y, 2.5, 3.0, col, tan))
    out.append(kit.box("roof", -X - 0.5, X + 0.5, -Y - 0.5, Y + 0.5, 3.0, 3.25, col, steel))
    out.append(kit.box("roof_cap", -X + 0.3, X - 0.3, -Y + 0.3, Y - 0.3, 3.25, 3.35, col, gray))
    # The door on the inside (-X), a step down to the drive; a lamp over it.
    out.append(kit.box("door", -X - 0.04, -X, 0.6, 1.5, 0.2, 2.3, col, steel))
    out.append(kit.box("door_win", -X - 0.05, -X - 0.04, 0.85, 1.25, 1.5, 2.1, col, R.get("ru_glass")))
    out.append(kit.box("lamp", -X - 0.15, -X, 0.95, 1.15, 2.6, 2.75, col, R.get("ru_lamp")))
    # The front: CHECKPOINT on a steel plate, a talk-box on a post for drivers on the +Y side.
    out.append(kit.box("plate", X, X + 0.04, -1.8, 1.8, 0.4, 0.95, col, steel))
    out.append(text("sign", "CHECKPOINT", 0.36, (X + 0.05, 0.0, 0.67), FACE_X, col, "ru_pr_white", depth=0.01))
    out.append(kit.box("talk_post", 1.0, 1.1, Y + 0.9, Y + 1.0, 0.0, 1.1, col, steel))
    out.append(kit.box("talk_box", 0.95, 1.2, Y + 0.8, Y + 1.1, 1.1, 1.45, col, R.get("ru_pr_dark")))
    return out


def prison_tower(col):
    tan, gray, steel, dark = R.get("ru_pr_tan"), R.get("ru_pr_gray"), R.get("ru_pr_steel"), R.get("ru_pr_dark")
    L, C = 1.8, 1.6
    out = []
    # Four legs on footings, braced on each face at two levels.
    for sx in (-1, 1):
        for sy in (-1, 1):
            out.append(kit.box("footing", sx * L - 0.25, sx * L + 0.25, sy * L - 0.25, sy * L + 0.25, 0.0, 0.3, col, gray))
            out.append(kit.box("leg", sx * L - 0.1, sx * L + 0.1, sy * L - 0.1, sy * L + 0.1, 0.3, FLOOR, col, steel))
    for za, zb in ((0.6, 3.7), (3.7, 6.8)):
        for s in (-1, 1):
            for p, q in (((-L, s * L, za), (L, s * L, zb)), ((L, s * L, za), (-L, s * L, zb)),
                         ((s * L, -L, za), (s * L, L, zb)), ((s * L, L, za), (s * L, -L, zb))):
                out.append(kit.tube("brace", [p, q], 0.04, col, steel, n=4, caps=False))
    # The floor, the cab with windows all round, the catwalk's railing, the roof.
    out.append(kit.box("floor", -2.1, 2.1, -2.1, 2.1, FLOOR, FLOOR + 0.25, col, gray))
    zf = FLOOR + 0.25
    out.append(kit.box("cab", -C, C, -C, C, zf, zf + 1.0, col, tan))
    _band(out, col, -C, C, -C, C, zf + 1.0, CAB_TOP, 1.6)
    rail = [(-2.05, -2.05, zf + 1.05), (2.05, -2.05, zf + 1.05), (2.05, 2.05, zf + 1.05), (-2.05, 2.05, zf + 1.05), (-2.05, -1.0, zf + 1.05)]
    out.append(kit.tube("rail", rail, 0.03, col, steel, n=4, caps=False))
    for x, y in ((2.05, -2.05), (2.05, 2.05), (-2.05, 2.05), (-2.05, -2.05), (-2.05, -1.0)):
        out.append(kit.box("rail_post", x - 0.03, x + 0.03, y - 0.03, y + 0.03, zf, zf + 1.05, col, steel))
    out.append(kit.box("roof", -2.25, 2.25, -2.25, 2.25, CAB_TOP, CAB_TOP + 0.22, col, steel))
    out.append(kit.box("roof_cap", -1.3, 1.3, -1.3, 1.3, CAB_TOP + 0.22, CAB_TOP + 0.32, col, gray))
    # The searchlight on the roof, aimed out at the front corner; a floodlight under the eaves.
    zs = CAB_TOP + 0.32
    out.append(kit.box("light_post", -0.06, 0.06, -0.06, 0.06, zs, zs + 0.35, col, dark))
    head = kit.lathe("searchlight", [(-0.25, 0.22), (0.25, 0.22)], col, dark, n=8, axis='X', smooth=False)
    lens = kit.lathe("lens", [(0.25, 0.19), (0.27, 0.19)], col, R.get("ru_lamp"), n=8, axis='X', smooth=False)
    for ob in (head, lens):
        kit.place(ob, (0.0, 0.0, zs + 0.5), (0, math.radians(15), math.radians(-35)))
    out += [head, lens]
    out.append(kit.box("flood", 1.6, 1.75, 1.2, 1.5, CAB_TOP - 0.3, CAB_TOP - 0.1, col, R.get("ru_lamp")))
    # A ladder up the -X side, through the gap in the railing.
    for y in (-1.75, -1.25):
        out.append(kit.box("ladder_rail", -2.2, -2.15, y - 0.03, y + 0.03, 0.0, zf + 1.0, col, steel))
    for k in range(int(zf / 0.35)):
        z = 0.35 * (k + 1)
        out.append(kit.box("rung", -2.2, -2.15, -1.75, -1.25, z - 0.02, z + 0.02, col, steel))
    return out


MODELS = {"prison_fence": prison_fence, "prison_fence_post": prison_fence_post, "prison_gate_leaf": prison_gate_leaf,
          "prison_gate": prison_gate, "prison_tower": prison_tower}
