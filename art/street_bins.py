"""Sidewalk & back-alley trash receptacles for art/street.py (kept separate to stay under 300 lines):
- bin: clean forest-green fluted municipal hooded sidewalk receptacle
- bin_dirty: weathered/grimy hooded sidewalk can with visible 3D trash peeking inside the drop mouth
- alley_bin: vertical-fluted galvanized metal alley can with black trash bag liner & seated lid
- alley_bin_dirty: beat-up rusted vertical-fluted galvanized can overflowing with trash & askew lid
- alley_cart: modern wheeled dark-blue municipal plastic alley roll-cart with rear wheels & flip lid"""
import math

import kit
import materials as M


def _sidewalk_bin(col, dirty=False):
    body_mat = M.get("st_bin_dirty" if dirty else "st_bin")
    iron, liner, galv = M.get("st_iron"), M.get("st_liner"), M.get("st_galv")
    rust, bag, paper, red, blue = M.get("st_rust"), M.get("st_bag"), M.get("st_paper"), M.get("st_hydrant"), M.get("st_mail")
    plinth_mat = rust if dirty else iron
    out = [kit.lathe("plinth", [(0.0, 0.27), (0.07, 0.27), (0.08, 0.24)], col, plinth_mat, n=10, axis='Z', caps=False)]
    n = 24
    ring = [((0.295 if k % 2 == 0 else 0.278) * math.cos(2 * math.pi * k / n),
             (0.295 if k % 2 == 0 else 0.278) * math.sin(2 * math.pi * k / n)) for k in range(n)]
    v = [(x, y, z) for z in (0.07, 0.80) for x, y in ring]
    out.append(kit.recalc(kit.mesh("slats", v, [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], col, body_mat)))
    for z in (0.11, 0.76):
        out.append(kit.lathe("band", [(z, 0.308), (z + 0.045, 0.308)], col, rust if (dirty and z < 0.2) else iron, n=12, axis='Z', caps=False))
    out.append(kit.mesh("liner", [(0.285 * math.cos(2 * math.pi * k / 10), 0.285 * math.sin(2 * math.pi * k / 10), 0.79) for k in range(10)],
                        [tuple(range(10))], col, liner))
    for k in range(4):
        a = k * (math.pi / 2) + math.pi / 4
        sx, sy = math.cos(a) * 0.27, math.sin(a) * 0.27
        out.append(kit.box("strut", sx - 0.024, sx + 0.024, sy - 0.024, sy + 0.024, 0.78, 0.99, col, iron))
    hood = [(0.96, 0.32), (0.985, 0.322), (1.06, 0.25), (1.12, 0.13), (1.135, 0.0)]
    out.append(kit.lathe("hood", hood, col, body_mat, n=10, axis='Z', caps=False))
    out.append(kit.lathe("finial", [(1.12, 0.055), (1.155, 0.045), (1.165, 0.0)], col, rust if dirty else galv, n=8, axis='Z', caps=False))
    if dirty:
        # Overflowing weathered bin: bulging dark bag pressing right up to the rain hood,
        # cups/cans/takeout box sticking out of the drop mouth, plus spilled litter by the base!
        out.append(kit.lathe("bag_mound", [(0.77, 0.285), (0.88, 0.265), (0.955, 0.16), (0.98, 0.0)], col, bag, n=8, axis='Z', caps=False))
        cup = kit.lathe("cup", [(0.0, 0.034), (0.10, 0.048)], col, paper, n=6, axis='Z')
        kit.place(cup, (-0.17, 0.09, 0.85), (0.75, -0.55, 0.2))
        can1 = kit.lathe("can_r", [(0.0, 0.034), (0.095, 0.034)], col, red, n=6, axis='Z')
        kit.place(can1, (0.18, -0.08, 0.86), (1.2, 0.5, 0.5))
        can2 = kit.lathe("can_b", [(0.0, 0.032), (0.09, 0.032)], col, blue, n=6, axis='Z')
        kit.place(can2, (-0.06, -0.19, 0.84), (1.0, -0.6, 1.2))
        # Spilled litter resting right beside the base plinth on the sidewalk.
        spill_cup = kit.lathe("spill_cup", [(0.0, 0.03), (0.09, 0.042)], col, paper, n=6, axis='Z')
        kit.place(spill_cup, (-0.34, 0.14, 0.038), (1.48, 0.2, 0.7))
        spill_can = kit.lathe("spill_can", [(0.0, 0.03), (0.085, 0.03)], col, red, n=6, axis='Z')
        kit.place(spill_can, (0.31, -0.16, 0.03), (1.55, -0.1, 2.1))
        out.extend([
            cup, can1, can2, spill_cup, spill_can,
            kit.box("box_out", -0.02, 0.24, 0.04, 0.20, 0.84, 0.93, col, paper),
            kit.box("scrap_l", -0.26, -0.08, -0.04, 0.12, 0.88, 0.93, col, M.get("st_cart_lid")),
        ])
    else:
        # Clean municipal bin still shows realistic interior trash tucked neatly inside the open drop mouth.
        out.append(kit.lathe("bag_in", [(0.78, 0.25), (0.85, 0.19), (0.88, 0.0)], col, bag, n=8, axis='Z', caps=False))
        cup = kit.lathe("cup_in", [(0.0, 0.03), (0.085, 0.042)], col, paper, n=6, axis='Z')
        kit.place(cup, (-0.10, 0.07, 0.81), (0.4, -0.3, 0.4))
        can = kit.lathe("can_in", [(0.0, 0.03), (0.08, 0.03)], col, red, n=6, axis='Z')
        kit.place(can, (0.10, -0.07, 0.81), (1.1, 0.3, 0.8))
        out.extend([cup, can, kit.box("paper_in", -0.04, 0.11, 0.04, 0.15, 0.81, 0.85, col, paper)])
    return out


def bin(col):
    return _sidewalk_bin(col, dirty=False)


def bin_dirty(col):
    return _sidewalk_bin(col, dirty=True)


def _galv_alley_can(col, dirty=False):
    """Vertical-fluted galvanized metal alley trash can (matches classic city steel cans)."""
    galv, iron, rust = M.get("st_galv"), M.get("st_iron"), M.get("st_rust")
    bag, paper, red = M.get("st_bag"), M.get("st_paper"), M.get("st_hydrant")
    # 16 vertical corrugated flutes tapering subtly outward from base (r=0.235) to rim (r=0.285).
    n = 32
    bot_r = [(0.242 if k % 2 == 0 else 0.228) for k in range(n)]
    top_r = [(0.292 if k % 2 == 0 else 0.276) for k in range(n)]
    verts = [(bot_r[k] * math.cos(2 * math.pi * k / n), bot_r[k] * math.sin(2 * math.pi * k / n), 0.03) for k in range(n)]
    verts += [(top_r[k] * math.cos(2 * math.pi * k / n), top_r[k] * math.sin(2 * math.pi * k / n), 0.79) for k in range(n)]
    faces = [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    out = [kit.recalc(kit.mesh("flutes", verts, faces, col, galv))]
    # Rolled bottom chime (rusted when dirty) + top rim ring.
    out.append(kit.lathe("chime_b", [(0.0, 0.248), (0.05, 0.248)], col, rust if dirty else galv, n=12, axis='Z', caps=False))
    out.append(kit.lathe("chime_t", [(0.77, 0.298), (0.815, 0.302)], col, rust if dirty else galv, n=12, axis='Z', caps=False))
    # Black plastic trash bag liner draped over the top rim!
    bag_prof = [(0.68, 0.298), (0.76, 0.308), (0.815, 0.305), (0.835, 0.22 if dirty else 0.0)]
    out.append(kit.lathe("bag_lip", bag_prof, col, bag, n=12, axis='Z', caps=False))
    # Dual curved side steel lift handles (±Y).
    for s in (-1, 1):
        hpts = [(-0.065, s * 0.28, 0.62), (-0.055, s * 0.325, 0.60), (0.055, s * 0.325, 0.60), (0.065, s * 0.28, 0.62)]
        out.append(kit.tube("handle", hpts, 0.01, col, iron, n=4, caps=False))
    # Domed galvanized lid + top grip loop (askew & perched on overflowing trash when dirty!).
    lid_parts = [
        kit.lathe("lid", [(0.0, 0.312), (0.035, 0.312), (0.05, 0.25), (0.095, 0.14), (0.11, 0.0)], col, rust if dirty else galv, n=12, axis='Z', caps=False),
        kit.tube("grip", [(-0.055, 0.0, 0.095), (-0.04, 0.0, 0.145), (0.04, 0.0, 0.145), (0.055, 0.0, 0.095)], 0.01, col, iron, n=4, caps=False),
    ]
    if dirty:
        # Overflowing tied trash bag & debris holding the lid tilted askew!
        out.append(kit.lathe("overflow", [(0.79, 0.26), (0.88, 0.23), (0.95, 0.12), (0.97, 0.0)], col, bag, n=8, axis='Z', caps=False))
        out.append(kit.box("trash_p", -0.18, -0.02, -0.14, 0.04, 0.82, 0.91, col, paper))
        out.append(kit.box("trash_r", 0.06, 0.18, 0.05, 0.16, 0.81, 0.89, col, red))
        for lp in lid_parts:
            kit.place(lp, (0.06, 0.02, 0.87), (0.14, 0.24, 0.3))
    else:
        for lp in lid_parts:
            kit.place(lp, (0.0, 0.0, 0.805))
    out.extend(lid_parts)
    return out


def alley_bin(col):
    return _galv_alley_can(col, dirty=False)


def alley_bin_dirty(col):
    return _galv_alley_can(col, dirty=True)


def alley_cart(col):
    """Modern wheeled municipal dark-blue plastic alley roll-cart with hinged flip lid & rear wheels."""
    blue, lid_c, iron, galv = M.get("st_cart_blue"), M.get("st_cart_lid"), M.get("st_iron"), M.get("st_galv")
    # Tapered heavy-duty rectangular plastic body (narrower at bottom, flared collar at top).
    side = [(-0.24, 0.05), (0.24, 0.05), (0.29, 0.90), (-0.28, 0.90)]
    out = [
        kit.prism("body", side, -0.27, 0.27, col, blue, bev=0.025, seg=1),
        kit.box("collar", -0.31, 0.31, -0.295, 0.295, 0.84, 0.93, col, blue, bev=0.015, seg=1),
        # Hinged overhanging plastic flip lid (warm cream/light gray like modern recycling/trash roll-carts).
        kit.box("lid", -0.32, 0.325, -0.305, 0.305, 0.93, 0.995, col, lid_c, bev=0.015, seg=1),
        kit.box("lid_lip", 0.28, 0.34, -0.22, 0.22, 0.87, 0.95, col, lid_c),
        # Molded front steel lift bar (+X facing alley) & rear push-handle bar (-X).
        kit.box("lift_bar", 0.26, 0.305, -0.14, 0.14, 0.56, 0.59, col, galv),
        kit.box("push_l", -0.34, -0.27, -0.25, -0.21, 0.88, 0.92, col, iron),
        kit.box("push_r", -0.34, -0.27, 0.21, 0.25, 0.88, 0.92, col, iron),
        kit.box("push_bar", -0.35, -0.32, -0.25, 0.25, 0.89, 0.93, col, iron),
    ]
    # Two real rear wheels (-X side) + axle + front ground skids.
    out.append(kit.lathe("axle", [(-0.30, 0.016), (0.30, 0.016)], col, galv, n=6, axis='Y', at=(-0.21, 0.0, 0.12)))
    for sy in (-0.295, 0.295):
        wprof = [(0.0, 0.12), (0.045, 0.12)] if sy > 0 else [(-0.045, 0.12), (0.0, 0.12)]
        out.append(kit.lathe("wheel", wprof, col, iron, n=10, axis='Y', at=(-0.21, sy, 0.12)))
    out.append(kit.box("skid_l", 0.04, 0.22, -0.23, -0.15, 0.0, 0.055, col, iron))
    out.append(kit.box("skid_r", 0.04, 0.22, 0.15, 0.23, 0.0, 0.055, col, iron))
    return out
