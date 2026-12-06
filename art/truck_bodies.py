"""Truck bodies with something to see inside or on them (truck.py KINDS): the ambulance's patient
box, hollow, with its stretcher and cabinets, and a box truck's livery band.

The ambulance box is built as walls, not one solid block: a pass-through in its front wall lines up
with the cab's open back (you see the patient's side over your shoulder) and its rear doors have
real windows (from outside you see in). The big pieces inside are tagged `cabin` (drawn when there
are people aboard near you), the small ones `interior` (only in the one you're in).
"""
import math

import kit
import materials as M
import parts

T = 0.045  # the box's wall


def _tag(obs, tag):
    for o in obs:
        o["anim"] = tag
    return obs


def _wall_with_holes(name, x0, x1, ya, yb, za, zb, holes, col, mat):
    """A wall across (y) from ya to yb, za to zb, with rectangular holes [(y0, y1, z0, z1)]: the
    strips between and around them. Holes may share their z span (they do here)."""
    out = []
    zs = sorted({za, zb} | {z for h in holes for z in h[2:]})
    for z0, z1 in zip(zs, zs[1:]):
        cut = sorted((h[0], h[1]) for h in holes if h[2] <= z0 and z1 <= h[3])
        y = ya
        for h0, h1 in cut + [(yb, yb)]:
            if h0 - y > 0.005:
                out.append(kit.box(name, x0, x1, y, h0, z0, z1, col, mat))
            y = h1
    return out


def ambulance(st, dims, col, x0, z0):
    import truck  # truck.py imports this module for its KINDS
    L, W, H = dims["length"], dims["width"], dims["height"]
    x1 = -L / 2 + 0.04
    paint = M.get("paint")
    # The shell: floor, sides, roof, the front wall with its pass-through, the doors with windows.
    out = [kit.box("box_floor", x1, x0, -W / 2, W / 2, z0, z0 + T, col, paint),
           kit.box("box_roof", x1, x0, -W / 2, W / 2, H - T, H, col, paint, bev=0.03)]
    for sd in (1, -1):
        out.append(kit.box("box_side", x1, x0, min(sd * W / 2, sd * (W / 2 - T)), max(sd * W / 2, sd * (W / 2 - T)), z0, H - T, col, paint))
    zp0, zp1 = H - 1.05, H - 0.5
    out += _wall_with_holes("box_front", x0 - T, x0, -W / 2, W / 2, z0, H - T, [(-0.35, 0.35, zp0, zp1)], col, paint)
    win = [(sd * 0.4 - 0.25, sd * 0.4 + 0.25, H - 0.95, H - 0.45) for sd in (-1, 1)]
    out += _wall_with_holes("box_doors", x1, x1 + T, -W / 2, W / 2, z0, H - T, win, col, paint)
    for y0, y1, za, zb in win:
        out.append(kit.box("rearwin", x1 + 0.01, x1 + 0.02, y0, y1, za, zb, col, M.get("glass")))
    # The box's trim (truck.box_body without its solid block), the stripe, crosses and light bar.
    out += truck.box_body(st, dims, col, x0, z0, solid=False)
    for sd in (1, -1):
        y = sd * (W / 2 + 0.006)
        out.append(kit.box("stripe", x1, x0, min(y, y - sd * 0.01), max(y, y - sd * 0.01), z0 + 0.55, z0 + 0.75, col, M.get("red")))
        cx, cz = (x0 + x1) / 2 - 0.3, z0 + 1.35
        out.append(kit.box("cross_v", cx - 0.1, cx + 0.1, min(y, y + sd * 0.012), max(y, y + sd * 0.012), cz - 0.35, cz + 0.35, col, M.get("red")))
        out.append(kit.box("cross_h", cx - 0.35, cx + 0.35, min(y, y + sd * 0.012), max(y, y + sd * 0.012), cz - 0.1, cz + 0.1, col, M.get("red")))
    base, lamps = parts.lightbar("bar", x0 - 0.2, H, W * 0.42, col)
    return out + base + lamps + _patient_bay(col, x1 + T, x0 - T, W / 2 - T, z0 + T, H - T)


def _patient_bay(col, xa, xb, yb, fl, roof):
    """Inside the box: cabinets down the street side (+y), the bench on the curb side under its own
    cupboards, the stretcher down the middle from the doors, the attendant's seat at the front."""
    white, steel, dark = M.get("white"), M.get("stainless"), M.get("cabin_dark")
    big, small = [], []
    xc = xa + 0.85                       # the cabinets and bench start clear of the doors
    big.append(kit.box("counter", xc, xb, yb - 0.5, yb, fl, fl + 0.9, col, white, bev=0.01))
    big.append(kit.box("counter_top", xc - 0.02, xb, yb - 0.52, yb, fl + 0.9, fl + 0.93, col, steel))
    for sd in (1, -1):
        y0, y1 = sorted((sd * yb, sd * (yb - 0.36)))
        big.append(kit.box("cupboards", xc, xb, y0, y1, roof - 0.62, roof, col, white, bev=0.01))
        n = int((xb - xc) / 0.5)
        yf = y0 if sd > 0 else y1                  # the doors' face, toward the middle
        for k in range(n):
            a = xc + 0.03 + k * (xb - xc) / n
            small.append(kit.box("cupboard_pane", a, a + (xb - xc) / n - 0.06, yf - 0.006, yf + 0.006, roof - 0.56, roof - 0.08, col, M.get("smoked_glass")))
            small.append(kit.box("cupboard_pull", a + 0.05, a + 0.2, yf - 0.02, yf + 0.02, roof - 0.6, roof - 0.585, col, M.get("steel")))
    for k in range(3):  # drawers in the counter
        a = xc + 0.05 + k * (xb - xc - 0.1) / 3
        small.append(kit.box("drawer", a, a + (xb - xc - 0.1) / 3 - 0.04, yb - 0.506, yb - 0.5, fl + 0.55, fl + 0.85, col, M.get("trim")))
    # The squad bench down the curb side, its back against the wall.
    vin = M.get("navy")
    xe = xb - 0.75
    big += [kit.box("bench", xc, xe, -yb, -yb + 0.45, fl + 0.32, fl + 0.45, col, vin, bev=0.03),
            kit.box("bench_base", xc + 0.02, xe - 0.02, -yb, -yb + 0.42, fl, fl + 0.32, col, white),
            kit.box("bench_back", xc, xe, -yb, -yb + 0.1, fl + 0.5, fl + 1.0, col, vin, bev=0.03)]
    # The attendant's seat at the front, facing back toward the stretcher's head.
    big += [kit.box("seat", xb - 0.5, xb - 0.06, -0.78, -0.32, fl + 0.36, fl + 0.48, col, vin, bev=0.03),
            kit.box("seat_back", xb - 0.15, xb - 0.03, -0.78, -0.32, fl + 0.5, fl + 1.1, col, vin, bev=0.03),
            kit.box("seat_base", xb - 0.45, xb - 0.1, -0.7, -0.4, fl, fl + 0.36, col, M.get("trim"))]
    # The stretcher, its head toward the front: the yellow frame on its legs, the mattress, a pillow.
    ys, w = 0.05, 0.3
    sa, sb = xa + 0.35, xa + 2.35
    zt = fl + 0.62
    big += [kit.box("stretcher", sa, sb, ys - w, ys + w, zt, zt + 0.1, col, M.get("navy"), bev=0.03),
            kit.box("stretcher_frame", sa - 0.04, sb + 0.04, ys - w - 0.03, ys + w + 0.03, zt - 0.06, zt, col, M.get("yellow"), bev=0.01)]
    small.append(kit.box("pillow", sb - 0.4, sb - 0.06, ys - 0.2, ys + 0.2, zt + 0.1, zt + 0.17, col, white, bev=0.03))
    small.append(kit.box("sheet", sa + 0.1, sa + 0.7, ys - w + 0.02, ys + w - 0.02, zt + 0.1, zt + 0.13, col, white, bev=0.01))
    for sd in (1, -1):
        yr = ys + sd * (w + 0.02)
        small.append(kit.tube("stretcher_rail", [(sa + 0.3, yr, zt), (sa + 0.3, yr, zt + 0.2), (sb - 0.5, yr, zt + 0.2), (sb - 0.5, yr, zt)], 0.012, col, steel, n=5))
        for xl in (sa + 0.2, sb - 0.2):  # the legs' X under it
            small.append(kit.tube("stretcher_leg", [(xl, yr - sd * 0.04, fl + 0.06), (xl, yr - sd * 0.04, zt - 0.06)], 0.018, col, steel, n=5))
            small.append(kit.lathe("castor", [(fl, 0.04), (fl + 0.06, 0.04)], col, M.get("tyre"), n=8, axis='Z', at=(xl, yr - sd * 0.04, 0)))
    # On the walls: the monitor over the counter, an oxygen bottle by the bench, the ceiling's rail
    # and lights.
    small.append(kit.box("monitor", xb - 0.6, xb - 0.25, yb - 0.56, yb - 0.5, fl + 1.05, fl + 1.3, col, dark, bev=0.01))
    small.append(kit.box("monitor_screen", xb - 0.58, xb - 0.27, yb - 0.565, yb - 0.558, fl + 1.07, fl + 1.28, col, M.get("mdt_screen")))
    small.append(kit.lathe("oxygen", [(fl, 0.0), (fl, 0.09), (fl + 0.85, 0.09), (fl + 0.95, 0.03), (fl + 1.02, 0.03)], col, M.get("green"), n=10, axis='Z',
                           at=(xe + 0.15, -yb + 0.12, 0)))
    small.append(kit.tube("grab_rail", [(xa + 0.3, 0.3, roof - 0.12), (xb - 0.3, 0.3, roof - 0.12)], 0.016, col, steel, n=6))
    for x in ((xa + xb) / 2 - 0.9, (xa + xb) / 2 + 0.6):
        small.append(kit.box("ceiling_light", x - 0.3, x + 0.3, -0.25, 0.1, roof - 0.015, roof, col, white))
    return _tag(big, "cabin") + _tag(small, "interior")


def band(st, dims, col, x0, z0, x1):
    """A box truck's livery (st `band`: mat, z as shares of the box's height, `text`): a stripe down
    both sides of the box and the name over it."""
    b = st.get("band")
    if not b:
        return []
    W, H = dims["width"], dims["height"]
    za, zb = z0 + (H - z0) * b["z"][0], z0 + (H - z0) * b["z"][1]
    out = []
    for sd in (1, -1):
        y = sd * (W / 2 + 0.006)
        out.append(kit.box("band", x1, x0, min(y, y - sd * 0.012), max(y, y - sd * 0.012), za, zb, col, M.get(b["mat"])))
        if b.get("text"):
            out.append(parts.text("letters", b["text"], b.get("size", 0.42), ((x0 + x1) / 2, sd * (W / 2 + 0.008), zb + (H - zb) * 0.45),
                                  (math.pi / 2, 0, 0 if sd < 0 else math.pi), col, b.get("text_mat", "white"), depth=0.006))
    return out
