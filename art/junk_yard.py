"""The junkyard's buildings and fence (world/junkyard.ts; Rusty's Salvage Yard), each on the origin,
Z up, its front toward +X:
  junk_shack       the office: a rusty corrugated shed 9 m along the road (Y) and 5 deep, a low
                   shed roof; on the road side a hand-painted SALVAGE board; on the yard side (-X,
                   where the game's window is) the service window under an awning with a counter,
                   the door, a bulb over it; a window AC, tires stacked at one end, drums at the
                   other; 3.2 m
  chain_fence      a 3 m chain-link bay 2.4 high, its post at -Y (the industrial chain bay's
                   fabric, role `chain`), three strands of barbed wire on top
  chain_fence_tin  the same with rusty corrugated sheets wired over it, as junkyards patch them
  chain_gate       the 8 m gate in the drive: two chain-link leaves on pipe frames, swung open into
                   the yard (-X) on their posts at Y = -4 and +4; a BEWARE OF DOG plate on one
Fence panels follow the ranch's frame (ranch_pieces.py): a run of them has a post every bay; the
outside (the road side) is +X."""
import math

import kit
import materials as M
import rural_materials as R
import trailer_parts as P
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))
FACE_NX = (math.radians(90), 0, math.radians(-90))
BAY, FENCE_H = 3.0, 2.4
X0, X1, HY, EAVE_F, EAVE_B = -2.5, 2.5, 4.0, 3.2, 2.7


def _ribs(out, col, mat, face, plane, a, b, z0, z1, gap=0.5):
    """Corrugation on a wall: an upright rib every `gap` from a to b along it."""
    n = int((b - a) / gap)
    for k in range(1, n):
        t = a + k * (b - a) / n
        out.append(P._slab("rib", face, plane, t, 0.025, 0.0, 0.03, z0, z1, col, mat))


def junk_shack(col):
    tin, rust, dark, wood = R.get("ru_jy_tin"), R.get("ru_jy_rust"), R.get("ru_tr_dark"), R.get("ru_tr_wood")
    out = []
    # The shed: walls up to a roof that falls from the road side to the yard side.
    out.append(kit.box("base", X0, X1, -HY, HY, 0.0, 0.3, col, R.get("ru_tr_block")))
    out.append(kit.prism("walls", [(X0, 0.3), (X1, 0.3), (X1, EAVE_F), (X0, EAVE_B)], -HY, HY, col, tin))
    for face, plane in (("+x", X1), ("-x", X0)):
        _ribs(out, col, tin, face, plane, -HY + 0.2, HY - 0.2, 0.3, EAVE_B - 0.05)
    out.append(kit.box("rust", X1, X1 + 0.03, -HY, -1.2, 0.3, 1.0, col, rust))
    out.append(kit.box("rust", X0 - 0.03, X0, 1.5, HY, 0.3, 0.9, col, rust))
    # The roof: corrugated, overhanging, rust bleeding down from the ridge; tires holding it down.
    ov, t = 0.35, 0.08
    za, zb = EAVE_F + ov * (EAVE_F - EAVE_B) / (X1 - X0), EAVE_B - ov * (EAVE_F - EAVE_B) / (X1 - X0)
    out.append(kit.prism("roof", [(X1 + ov, za), (X0 - ov, zb), (X0 - ov, zb + t), (X1 + ov, za + t)], -HY - 0.3, HY + 0.3, col, tin))
    def top(x):
        return zb + (x - (X0 - ov)) * (za - zb) / (X1 - X0 + 2 * ov) + t
    out.append(kit.prism("roof_rust", [(0.4, top(0.4)), (X1 + ov, top(X1 + ov)), (X1 + ov, top(X1 + ov) + 0.012), (0.4, top(0.4) + 0.012)],
                         -1.5, 2.5, col, rust))
    for y in (-2.6, 1.4):
        out.append(kit.lathe("roof_tire", [(0.0, 0.32), (0.2, 0.32)], col, dark, n=8, axis='Z', at=(0.0, y, top(0.0) - 0.02), smooth=False))
    # Road side: the SALVAGE board on two posts against the wall, a window with bars.
    out.append(kit.box("board", X1 + 0.05, X1 + 0.12, -2.6, 2.6, 1.6, 2.55, col, wood))
    out.append(text("sign", "SALVAGE", 0.62, (X1 + 0.13, 0.0, 2.08), FACE_X, col, "ru_tr_trim", depth=0.02))
    P.window(out, col, "+x", X1, 3.0, 1.0, 1.4, 0.9, glass="ru_fm_pane")
    for k in range(4):
        y = 2.65 + k * 0.23
        out.append(kit.box("bar", X1 + 0.05, X1 + 0.08, y - 0.015, y + 0.015, 0.95, 1.47, col, dark))
    # Yard side: the service window and its counter under an awning, the door, a bulb.
    P.window(out, col, "-x", X0, -0.8, 1.05, 2.0, 1.6, glass="ru_fm_pane")
    out.append(kit.box("counter", X0 - 0.45, X0, -1.75, 0.15, 0.95, 1.02, col, wood))
    for y in (-1.6, 0.0):
        out.append(kit.prism("bracket", [(X0, 0.62), (X0, 0.95), (X0 - 0.38, 0.95)], y - 0.02, y + 0.02, col, dark))
    awn = kit.prism("awning", [(0.0, 0.0), (-1.1, -0.35), (-1.1, -0.29), (0.0, 0.06)], -2.1, 0.5, col, tin)
    out.append(kit.place(awn, (X0, 0, 2.45)))
    for y in (-2.0, 0.4):
        out.append(kit.box("awning_post", X0 - 1.05, X0 - 0.97, y - 0.04, y + 0.04, 0.0, 2.1, col, wood))
    P.door(out, col, "-x", X0, 2.2, 0.3, skin="ru_jy_rust")
    out.append(kit.box("step", X0 - 0.4, X0, 1.7, 2.7, 0.0, 0.3, col, R.get("ru_tr_block")))
    P.lamp(out, col, "-x", X0, 2.2, 2.5)
    P.ac_unit(out, col, "+y", HY, -0.4, 1.4)
    # Tires stacked at the -Y end, oil drums at the +Y end (inside the footprint, under the eaves).
    for k, z in enumerate((0.0, 0.24, 0.48, 0.72)):
        out.append(kit.lathe("tire", [(0.0, 0.28), (0.22, 0.28)], col, dark, n=8, axis='Z', at=(1.5 + 0.04 * (k % 2), -HY - 0.3, z), smooth=False))
    for k, x in enumerate((-1.6, -0.95)):
        out.append(kit.lathe("drum", [(0.0, 0.28), (0.88, 0.28)], col, rust if k else R.get("ru_tr_tarp"), n=8, axis='Z', at=(x, HY + 0.3, 0.0), smooth=False))
    return out


def _bay(out, col, h=FENCE_H):
    galv, wire = M.get("st_galv"), M.get("in_wire")
    y0, y1 = -BAY / 2, BAY / 2
    out.append(kit.tube("post", [(0, y0, 0.0), (0, y0, h + 0.3)], 0.04, col, galv, n=6))
    out.append(kit.tube("rail", [(0, y0, h - 0.04), (0, y1, h - 0.04)], 0.022, col, galv, n=5, caps=False))
    out.append(kit.tube("wire", [(0, y0, 0.08), (0, y1, 0.08)], 0.005, col, wire, n=3, caps=False))
    out.append(kit.mesh("fabric", [(0.0, y0, 0.05), (0.0, y1, 0.05), (0.0, y1, h - 0.05), (0.0, y0, h - 0.05)], [(0, 1, 2, 3)], col, M.get("in_chain")))
    for k in range(3):
        z = h + 0.1 + k * 0.1
        out.append(kit.tube("barb", [(0, y0, z), (0, y1, z)], 0.005, col, wire, n=3, caps=False))


def chain_fence(col):
    out = []
    _bay(out, col)
    return out


def chain_fence_tin(col):
    """Rusty corrugated sheets wired over the chain-link on the road side, not quite matching."""
    out = []
    _bay(out, col)
    tin, rust = R.get("ru_jy_tin"), R.get("ru_jy_rust")
    for (a, b, z0, z1, mat) in ((-1.45, 0.05, 0.1, 2.15, tin), (0.0, 1.45, 0.05, 1.95, rust)):
        out.append(kit.box("sheet", 0.04, 0.07, a, b, z0, z1, col, mat))
        _ribs(out, col, mat, "+x", 0.07, a, b, z0, z1, gap=0.3)
    return out


def chain_gate(col):
    galv, wire = M.get("st_galv"), M.get("in_wire")
    out = []
    for s in (-1, 1):
        y = s * 4.0
        out.append(kit.tube("gate_post", [(0, y, 0.0), (0, y, FENCE_H + 0.4)], 0.06, col, galv, n=8))
        # The leaf swung open into the yard (-X), lying along its own side of the drive.
        yl = y - s * 0.15
        frame = [(-0.1, yl, 0.1), (-0.1, yl, FENCE_H - 0.1), (-3.85, yl, FENCE_H - 0.1), (-3.85, yl, 0.1), (-0.1, yl, 0.1)]
        out.append(kit.tube("gate_frame", frame, 0.03, col, galv, n=5, caps=False))
        out.append(kit.tube("gate_bar", [(-0.1, yl, FENCE_H / 2), (-3.85, yl, FENCE_H / 2)], 0.02, col, galv, n=4, caps=False))
        out.append(kit.mesh("gate_fabric", [(-0.1, yl, 0.1), (-3.85, yl, 0.1), (-3.85, yl, FENCE_H - 0.1), (-0.1, yl, FENCE_H - 0.1)],
                            [(0, 1, 2, 3)], col, M.get("in_chain")))
        for z in (0.4, FENCE_H - 0.4):
            out.append(kit.tube("hinge", [(0, y, z), (-0.1, yl, z)], 0.025, col, galv, n=4))
        out.append(kit.tube("wheel_post", [(-3.8, yl, 0.0), (-3.8, yl, 0.1)], 0.05, col, wire, n=6))
    # BEWARE OF DOG on the +Y leaf, facing out into the drive (-Y side of the leaf).
    yl = 4.0 - 0.15 - 0.03
    out.append(kit.box("plate", -2.5, -1.3, yl - 0.02, yl, 1.1, 1.65, col, R.get("ru_jy_sign")))
    out.append(text("plate_text", "BEWARE", 0.2, (-1.9, yl - 0.025, 1.5), (math.radians(90), 0, 0), col, "ru_tr_dark", depth=0.01))
    out.append(text("plate_text", "OF DOG", 0.2, (-1.9, yl - 0.025, 1.25), (math.radians(90), 0, 0), col, "ru_tr_dark", depth=0.01))
    return out


MODELS = {"junk_shack": junk_shack, "chain_fence": chain_fence, "chain_fence_tin": chain_fence_tin, "chain_gate": chain_gate}
