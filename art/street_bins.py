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


def _dumpster(col, dirty=False):
    """AAA commercial 2-yard wheeled front-load alley dumpster (matches back-alley reference photo):
    -X sits against the building wall, +X faces out into the alley, Y spans 1.88 m along the wall.
    Clean variant is forest green with closed ribbed black flip-lids; dirty variant is weathered rusty
    brown with the left flip-lid propped open over overflowing trash bags & crushed cardboard boxes."""
    body_mat = M.get("st_dump_brown" if dirty else "st_dump_green")
    trim_mat = M.get("st_rust" if dirty else "st_dump_green")
    lid_mat, iron, galv = M.get("st_dump_lid"), M.get("st_iron"), M.get("st_galv")
    bag, card, paper = M.get("st_bag"), M.get("st_cardboard"), M.get("st_paper")
    # Sloped front-load steel tub: rear wall (-X) taller (z=1.08), front lip (+X) sloped down (z=0.92).
    tub = [(-0.48, 0.14), (0.44, 0.14), (0.50, 0.92), (-0.50, 1.08)]
    out = [
        kit.prism("tub", tub, -0.92, 0.92, col, body_mat, bev=0.015, seg=1),
        # Lower base frame channel + rolled front/rear top reinforcement lip.
        kit.box("base_frame", -0.50, 0.46, -0.94, 0.94, 0.12, 0.18, col, trim_mat),
        kit.box("front_lip", 0.46, 0.54, -0.95, 0.95, 0.88, 0.95, col, trim_mat),
        kit.box("rear_lip", -0.54, -0.46, -0.95, 0.95, 1.03, 1.11, col, trim_mat),
        # Rear hinge steel bar across -X top edge.
        kit.box("hinge_bar", -0.545, -0.50, -0.93, 0.93, 1.07, 1.125, col, iron),
    ]
    # Vertical stamped steel reinforcement ribs on front (+X) & rear (-X) walls.
    for sy in (-0.64, 0.0, 0.64):
        out.append(kit.box("rib_f", 0.46, 0.515, sy - 0.032, sy + 0.032, 0.20, 0.88, col, trim_mat))
    # Side steel forklift fork-sleeve pockets + corner bumper rails on both ±Y ends!
    for s in (-1, 1):
        y0, y1 = (0.91, 1.00) if s > 0 else (-1.00, -0.91)
        out.append(kit.box("pocket", -0.34, 0.34, y0, y1, 0.44, 0.60, col, trim_mat))
        out.append(kit.box("pocket_hole", -0.28, 0.28, y0 - 0.005 * s, y1 + 0.005 * s, 0.47, 0.57, col, iron))
        # Side upper bumper rail connecting front & rear sloped rim.
        side_rail = [(-0.52, 1.04), (0.52, 0.89), (0.52, 0.95), (-0.52, 1.10)]
        ry0, ry1 = (0.91, 0.96) if s > 0 else (-0.96, -0.91)
        out.append(kit.prism("side_rim", side_rail, ry0, ry1, col, trim_mat))
    # 4 industrial steel swivel caster wheels underneath (z = 0.0 .. 0.14).
    for cx in (-0.34, 0.30):
        for cy in (-0.76, 0.76):
            out.append(kit.box("fork", cx - 0.045, cx + 0.045, cy - 0.04, cy + 0.04, 0.08, 0.145, col, galv))
            out.append(kit.lathe("caster", [(-0.028, 0.062), (0.028, 0.062)], col, iron, n=6, axis='Y', at=(cx, cy, 0.062)))
    # Split twin ribbed black plastic flip-lids (hinged at rear -X, z=1.10).
    lid_slope = math.atan2(1.08 - 0.92, 1.00)
    for side_idx, (ly0, ly1) in enumerate(((-0.92, -0.02), (0.02, 0.92))):
        lparts = [
            kit.box("lid", 0.0, 1.05, ly0, ly1, 0.0, 0.045, col, lid_mat, bev=0.01, seg=1),
            kit.box("lid_lip", 1.01, 1.06, ly0 + 0.02, ly1 - 0.02, -0.045, 0.035, col, lid_mat),
        ]
        # 2 raised stiffening ribs along each lid (crisp silhouette from top-down camera!).
        for ry in (ly0 + 0.24, ly1 - 0.24):
            lparts.append(kit.box("lrib", 0.08, 0.98, ry - 0.045, ry + 0.045, 0.04, 0.068, col, lid_mat))
        # Dirty dumpster: prop the left lid open ~34 deg over overflowing trash bags & cardboard!
        tilt = (-0.58 if (dirty and side_idx == 0) else lid_slope)
        for lp in lparts:
            kit.place(lp, (-0.51, 0.0, 1.095), (0.0, tilt, 0.0))
        out.extend(lparts)
    if dirty:
        # Overflowing trash bags, tilted cardboard box & debris peeking out under the propped lid!
        out.append(kit.lathe("bag1", [(0.86, 0.28), (1.02, 0.26), (1.16, 0.14), (1.20, 0.0)], col, bag, n=6, axis='Z', at=(-0.02, -0.52, 0.0), caps=False))
        out.append(kit.lathe("bag2", [(0.84, 0.24), (0.98, 0.21), (1.09, 0.10), (1.12, 0.0)], col, bag, n=6, axis='Z', at=(0.24, -0.24, 0.0), caps=False))
        cbox = kit.box("cbox", -0.24, 0.24, -0.20, 0.20, -0.14, 0.14, col, card)
        kit.place(cbox, (0.16, -0.68, 1.06), (0.28, 0.34, -0.22))
        scrap = kit.box("scrap", -0.14, 0.14, -0.10, 0.10, -0.04, 0.04, col, paper)
        kit.place(scrap, (0.34, -0.40, 1.04), (-0.2, 0.4, 0.5))
        out.extend([cbox, scrap])
    return out


def dumpster(col):
    return _dumpster(col, dirty=False)


def dumpster_dirty(col):
    return _dumpster(col, dirty=True)
