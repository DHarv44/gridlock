"""Option C Bayhaven park & plaza trash and municipal recycling receptacles:
1. Park trail flared metal-slat baskets (`park_bin`, `park_bin_worn`, `park_bin_dirty`, `park_rec`):
   classic flared tulip-top vertical steel ribs around a dark inner liner with 4 slim hood posts
   and a clean domed rain bonnet.
2. Plaza & square architectural square bins (`park_bin_sq`, `park_bin_sq_dirty`, `park_rec_sq`):
   crisp coastal-teal or municipal-blue steel corner frame with recessed dark-warm wood slats and
   a 4-side open arched domed hood.

Every bin stands on the origin, Z up, front toward +X. Blue recycling twins carry a front plaque
backing (`park_rec`: x = +0.285, z = 0.55; `park_rec_sq`: x = +0.264, z = 0.57) for the classic
municipal 3-arrow RECYCLE canvas decal drawn by render/parkArt.ts."""
import math

import kit
import materials as M


def _clump(name, c, r, col, mat, n=6, squash=0.72):
    prof = [(-r * squash * math.cos(math.pi * k / 3), r * math.sin(math.pi * k / 3)) for k in range(4)]
    ob = kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c)
    ob.data.set_sharp_from_angle(angle=math.radians(179))
    return ob


def _flared_basket(col, variant="clean"):
    """Classic flared vertical steel-slat park basket + 4-post domed rain hood."""
    recycle = variant == "recycle"
    worn = variant in ("worn", "dirty")
    dirty = variant == "dirty"
    metal = M.get("pk_recycle" if recycle else "pk_iron_worn" if worn else "pk_iron")
    trim = M.get("st_rust") if dirty else metal
    bag, paper = M.get("st_bag"), M.get("st_paper")
    out = [
        # Bottom steel foot ring + dark recessed inner liner drum.
        kit.lathe("base_ring", [(0.0, 0.272), (0.045, 0.272), (0.045, 0.232), (0.0, 0.232)], col, trim, n=12, axis='Z'),
        kit.lathe("liner", [(0.04, 0.0), (0.04, 0.222), (0.76, 0.222), (0.76, 0.0)], col, bag, n=10, axis='Z'),
    ]
    # 12 slim vertical flared steel ribs curving gracefully outward at the tulip top lip.
    n_ribs = 12
    for k in range(n_ribs):
        a = 2 * math.pi * k / n_ribs
        c, s = math.cos(a), math.sin(a)
        pts = [(0.258 * c, 0.258 * s, 0.03), (0.258 * c, 0.258 * s, 0.62), (0.278 * c, 0.278 * s, 0.72), (0.302 * c, 0.302 * s, 0.80)]
        out.append(kit.tube("rib", pts, 0.011, col, metal, n=4))
    # Mid structural hoop + flared rolled tulip lip ring + inner throw-in throat funnel.
    for z, rad in ((0.62, 0.262), (0.80, 0.305)):
        ring = [(rad * math.cos(2 * math.pi * k / 12), rad * math.sin(2 * math.pi * k / 12), z) for k in range(13)]
        out.append(kit.tube("ring", ring, 0.014, col, trim if z > 0.7 else metal, n=4, caps=False))
    out.append(kit.lathe("throat", [(0.75, 0.295), (0.79, 0.295), (0.79, 0.195), (0.75, 0.195)], col, metal, n=12, axis='Z'))
    # 4 slim vertical hood posts rising cleanly to the overhanging domed rain bonnet.
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        c, s = math.cos(a), math.sin(a)
        out.append(kit.tube("post", [(0.245 * c, 0.245 * s, 0.78), (0.245 * c, 0.245 * s, 0.96)], 0.012, col, metal, n=4))
    out.append(kit.lathe("dome", [
        (0.955, 0.295), (0.985, 0.295), (1.045, 0.21), (1.075, 0.08), (1.085, 0.0),
    ], col, metal, n=12, axis='Z'))
    if recycle:
        # Front backing plaque for the crisp municipal 3-arrow RECYCLE canvas decal (x = +0.285).
        out.append(kit.box("rec_plate", 0.258, 0.284, -0.115, 0.115, 0.44, 0.66, col, metal))
    elif dirty:
        # Rough-neighborhood overflowing bag, jutting carton/cup & spilled ground cup.
        out.append(_clump("bag_hi", (0.02, -0.02, 0.855), 0.17, col, bag, n=6, squash=0.68))
        carton = kit.box("carton", -0.06, 0.06, -0.05, 0.05, -0.032, 0.032, col, paper)
        kit.place(carton, (0.14, 0.04, 0.86), (0.2, 0.42, 0.25))
        out.append(carton)
        cup = kit.lathe("cup_out", [(0.0, 0.026), (0.09, 0.038), (0.09, 0.0)], col, paper, n=5, axis='Z')
        kit.place(cup, (0.37, 0.14, 0.034), (0.0, 1.48, 0.6))
        out.append(cup)
    else:
        # Clean maintained liner + subtle tucked cup inside.
        out.append(_clump("bag_neat", (0.0, 0.0, 0.775), 0.145, col, bag, n=5, squash=0.42))
        cup = kit.lathe("cup_neat", [(0.0, 0.024), (0.082, 0.036), (0.082, 0.0)], col, paper, n=5, axis='Z')
        kit.place(cup, (0.06, -0.04, 0.78), (0.25, 0.35, 0.4))
        out.append(cup)
    return out


def _square_plaza_bin(col, variant="clean"):
    """Square architectural coastal-teal / municipal-blue steel frame bin with inset dark-warm
    wood slats and a 4-side open arched domed hood (plazas, squares & multi-purpose hubs)."""
    recycle = variant == "recycle"
    dirty = variant == "dirty"
    frame = M.get("pk_recycle" if recycle else "pk_iron_worn" if dirty else "pk_iron")
    slat_mat = M.get("pk_wood_worn" if dirty else "pk_wood_dk")
    trim = M.get("st_rust") if dirty else frame
    bag, paper, steel = M.get("st_bag"), M.get("st_paper"), M.get("st_galv")
    H_BODY, H_TOP, HW = 0.78, 1.00, 0.26
    out = [
        # Recessed dark inner liner box + bottom base plinth & mid collar band.
        kit.box("base", -HW, HW, -HW, HW, 0.0, 0.055, col, trim),
        kit.box("liner", -0.215, 0.215, -0.215, 0.215, 0.05, H_BODY + 0.01, col, bag),
        kit.box("collar", -HW, HW, -HW, HW, H_BODY - 0.06, H_BODY + 0.025, col, frame),
        # Subtle chrome front access lock stud just below the throw-in mouth.
        kit.box("lock", HW - 0.004, HW + 0.010, -0.016, 0.016, H_BODY - 0.038, H_BODY - 0.008, col, steel),
    ]
    # 4 corner vertical steel frame posts rising cleanly from base through the 4-side open hood.
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (HW - 0.024), sy * (HW - 0.024)
            out.append(kit.box("corner", cx - 0.024, cx + 0.024, cy - 0.024, cy + 0.024, 0.05, H_TOP, col, frame))
    # Inset vertical wood slat panels on all 4 sides (5 crisp vertical slats per face).
    for side in range(4):
        for k in range(5):
            off = -0.156 + k * 0.078
            if side < 2:
                x = (HW - 0.014) * (1 if side == 0 else -1)
                out.append(kit.box("slat", x - 0.012, x + 0.012, off - 0.030, off + 0.030, 0.055, H_BODY - 0.06, col, slat_mat))
            else:
                y = (HW - 0.014) * (1 if side == 2 else -1)
                out.append(kit.box("slat", off - 0.030, off + 0.030, y - 0.012, y + 0.012, 0.055, H_BODY - 0.06, col, slat_mat))
    # 4-side open architectural arched domed cap (stepped clean vaulted roof profile).
    out.append(kit.box("hood_rim", -HW - 0.006, HW + 0.006, -HW - 0.006, HW + 0.006, H_TOP - 0.02, H_TOP + 0.025, col, frame))
    out.append(kit.box("hood_mid", -0.22, 0.22, -0.22, 0.22, H_TOP + 0.025, H_TOP + 0.060, col, frame))
    out.append(kit.box("hood_top", -0.15, 0.15, -0.15, 0.15, H_TOP + 0.060, H_TOP + 0.082, col, frame))
    if recycle:
        # Clean front steel backing plaque for the crisp 3-arrow municipal RECYCLE logo (x = +0.264).
        out.append(kit.box("rec_plate", HW - 0.010, HW + 0.004, -0.13, 0.13, 0.44, 0.70, col, frame))
    elif dirty:
        out.append(_clump("bag_hi", (0.02, -0.02, 0.87), 0.165, col, bag, n=6, squash=0.68))
        carton = kit.box("carton", -0.06, 0.06, -0.05, 0.05, -0.032, 0.032, col, paper)
        kit.place(carton, (0.14, 0.03, 0.87), (0.2, 0.4, 0.25))
        out.append(carton)
        cup = kit.lathe("cup_out", [(0.0, 0.026), (0.09, 0.038), (0.09, 0.0)], col, paper, n=5, axis='Z')
        kit.place(cup, (0.36, 0.14, 0.034), (0.0, 1.48, 0.6))
        out.append(cup)
    else:
        out.append(_clump("bag_neat", (0.0, 0.0, 0.81), 0.14, col, bag, n=5, squash=0.40))
    return out


MODELS = {
    "park_bin": lambda col: _flared_basket(col, "clean"),
    "park_bin_worn": lambda col: _flared_basket(col, "worn"),
    "park_bin_dirty": lambda col: _flared_basket(col, "dirty"),
    "park_rec": lambda col: _flared_basket(col, "recycle"),
    "park_bin_sq": lambda col: _square_plaza_bin(col, "clean"),
    "park_bin_sq_dirty": lambda col: _square_plaza_bin(col, "dirty"),
    "park_rec_sq": lambda col: _square_plaza_bin(col, "recycle"),
}
