"""The packing plant's yard (docs/ARTIST-3.md item 8). The stock pens reuse the auction's yard
(auction_pen, auction_pen_gate, auction_shed, stock_trough, loading_chute). Each on the origin, Z up,
front +X:
  packing_boiler     the brick boiler house, 8 x 8, 6 m high, a roll-up door in front (+X). Its
                     steel stack (26 m) stands behind at X -6; a water tank on the +Y side
  packing_gatehouse  the truck gate's booth, 2.4 x 3, windows all around, the door at -X. Its boom
                     barrier is on the +Y side: a post at Y 2.3 and a striped arm along +Y over a
                     6 m lane, down
  truck_scale        the truck scale, a 3.5 x 22 m concrete deck along Y on steel curbs with ramps at
                     both ends, a ticket kiosk on the +X side
  packing_sign       the monument sign by the road: BAYHAVEN / PACKING CO. on a tan panel, facing +X"""
import kit
import materials as M
import rural_materials as R
from parts import text

FACE_X = (1.5707963267948966, 0, 1.5707963267948966)


def packing_boiler(col):
    brick, conc, steel = R.get("ru_fm_brick"), M.get("st_concrete"), R.get("ru_pr_steel")
    out = []
    out.append(kit.box("house", -4.0, 4.0, -4.0, 4.0, 0.0, 6.0, col, brick))
    out.append(kit.box("cap", -4.1, 4.1, -4.1, 4.1, 6.0, 6.3, col, conc))
    out.append(kit.box("roof", -3.9, 3.9, -3.9, 3.9, 6.3, 6.35, col, R.get("ru_pr_roof")))
    out.append(kit.box("door", 4.0, 4.06, -1.6, 1.6, 0.0, 3.6, col, R.get("ru_pp_door")))
    out.append(kit.box("lintel", 4.0, 4.1, -1.8, 1.8, 3.6, 3.85, col, conc))
    out.append(kit.box("door_lamp", 4.0, 4.2, -0.15, 0.15, 4.1, 4.3, col, R.get("ru_lamp")))
    for y in (-2.5, 2.5):
        out.append(kit.box("window", -4.03, 4.03, y - 0.6, y + 0.6, 3.6, 5.0, col, R.get("ru_pr_pane")))
    out.append(kit.box("window", -1.0, 1.0, -4.03, 4.03, 3.6, 5.0, col, R.get("ru_pr_pane")))
    # The stack behind, on its own footing, with a breeching duct from the house, two bands, a cap.
    out.append(kit.box("footing", -7.2, -4.8, -1.2, 1.2, 0.0, 0.4, col, conc))
    out.append(kit.lathe("stack", [(0.4, 0.85), (26.0, 0.6)], col, steel, n=12, axis="Z", at=(-6.0, 0.0, 0.0), caps=False, smooth=True))
    for z, r in ((9.0, 0.81), (18.0, 0.71), (25.6, 0.62)):
        out.append(kit.lathe("band", [(z, r + 0.04), (z + 0.3, r + 0.04)], col, R.get("ru_pr_dark"), n=12, axis="Z", at=(-6.0, 0.0, 0.0), smooth=False))
    out.append(kit.tube("breeching", [(-4.0, 0.0, 4.6), (-5.4, 0.0, 4.6)], 0.45, col, steel, n=8, caps=False))
    out.append(kit.tube("ladder", [(-6.6, 0.55, 1.0), (-6.45, 0.4, 24.0)], 0.03, col, steel, n=4, caps=False))
    # The water tank on the +Y side.
    out.append(kit.lathe("tank", [(0.0, 1.6), (7.0, 1.6)], col, R.get("ru_pr_stain"), n=12, axis="Z", at=(0.0, 6.2, 0.0), smooth=True))
    out.append(kit.lathe("tank_top", [(7.0, 1.6), (7.5, 0.3)], col, R.get("ru_pr_stain"), n=12, axis="Z", at=(0.0, 6.2, 0.0), smooth=False))
    return out


def packing_gatehouse(col):
    tan, pane, gray = R.get("ru_pr_tan"), R.get("ru_pr_pane"), R.get("ru_pr_gray")
    out = []
    hx, hy = 1.2, 1.5
    out.append(kit.box("base", -hx, hx, -hy, hy, 0.0, 0.9, col, tan))
    out.append(kit.box("glass", -hx + 0.03, hx - 0.03, -hy + 0.03, hy - 0.03, 0.9, 2.4, col, pane))
    for x in (-hx, hx):
        for y in (-hy, hy):
            out.append(kit.box("corner", min(x, x * 0.92), max(x, x * 0.92), min(y, y * 0.94), max(y, y * 0.94), 0.9, 2.4, col, tan))
    out.append(kit.box("head", -hx, hx, -hy, hy, 2.4, 2.8, col, tan))
    out.append(kit.box("roof", -hx - 0.4, hx + 0.4, -hy - 0.4, hy + 0.4, 2.8, 3.0, col, gray))
    out.append(kit.box("door", -hx - 0.04, -hx, -0.45, 0.45, 0.0, 2.2, col, R.get("ru_pr_steel")))
    out.append(kit.box("lamp", -0.2, 0.2, -0.2, 0.2, 2.75, 2.8, col, R.get("ru_lamp")))
    # The boom: a post, its counterweight, a striped arm down across the lane.
    out.append(kit.box("boom_post", -0.2, 0.2, 2.1, 2.5, 0.0, 1.1, col, gray))
    out.append(kit.box("counterweight", -0.12, 0.12, 1.7, 2.1, 0.85, 1.15, col, R.get("ru_pr_dark")))
    n, y0, y1 = 6, 2.5, 8.5
    for k in range(n):
        a, b = y0 + k * (y1 - y0) / n, y0 + (k + 1) * (y1 - y0) / n
        mat = R.get("ru_pp_red") if k % 2 else R.get("ru_pr_white")
        out.append(kit.box("arm", -0.05, 0.05, a, b, 0.95, 1.05, col, mat))
    out.append(kit.box("arm_rest", -0.08, 0.08, 8.3, 8.5, 0.0, 0.92, col, gray))
    # Bollards at the booth's lane corners.
    for x in (-hx - 0.3, hx + 0.3):
        out.append(kit.lathe("bollard", [(0.0, 0.1), (1.0, 0.1)], col, R.get("ru_fm_yellow"), n=6, axis="Z", at=(x, hy + 0.3, 0.0), smooth=False))
    return out


def truck_scale(col):
    conc, steel, dark = M.get("st_concrete"), R.get("ru_pr_steel"), R.get("ru_pr_dark")
    out = []
    hx, hy, top = 1.75, 11.0, 0.3
    out.append(kit.box("deck", -hx, hx, -hy, hy, 0.0, top, col, conc))
    for s in (-1, 1):
        out.append(kit.box("curb", min(s * hx, s * (hx + 0.2)), max(s * hx, s * (hx + 0.2)), -hy, hy, 0.0, top + 0.25, col, steel))
        # The ramp's side profile in (Y, Z), extruded across X: prism builds it in (X, Z), then a
        # quarter turn puts its X on Y (as prison_parts.stair does).
        prof = [(s * hy, 0.0), (s * (hy + 2.5), 0.0), (s * hy, top)]
        if s < 0:
            prof.reverse()
        out.append(kit.place(kit.prism("ramp", prof, -hx, hx, col, conc), rot=(0, 0, 1.5707963267948966)))
        out.append(kit.box("joint", -hx, hx, s * hy - 0.05, s * hy + 0.05, top, top + 0.01, col, dark))
    # The ticket kiosk beside the deck, at a cab window's height.
    out.append(kit.box("kiosk_post", 2.9, 3.05, 8.0, 8.15, 0.0, 1.4, col, steel))
    out.append(kit.box("kiosk", 2.75, 3.15, 7.8, 8.35, 1.4, 2.1, col, R.get("ru_pr_stain")))
    out.append(kit.box("kiosk_screen", 2.74, 2.76, 7.9, 8.25, 1.8, 2.0, col, R.get("ru_lamp")))
    out.append(kit.lathe("bollard", [(0.0, 0.12), (1.1, 0.12)], col, R.get("ru_fm_yellow"), n=6, axis="Z", at=(2.95, 7.3, 0.0), smooth=False))
    return out


def packing_sign(col):
    conc, tan, band = M.get("st_concrete"), R.get("ru_pr_tan"), R.get("ru_pp_band")
    out = [kit.box("base", -0.45, 0.45, -3.2, 3.2, 0.0, 0.4, col, conc),
           kit.box("panel", -0.25, 0.25, -3.0, 3.0, 0.4, 2.2, col, tan),
           kit.box("cap", -0.3, 0.3, -3.05, 3.05, 2.2, 2.35, col, band)]
    out.append(text("sign", "BAYHAVEN", 0.32, (0.26, 0.0, 1.75), FACE_X, col, "ru_pp_band", depth=0.02))
    out.append(text("sign", "PACKING CO.", 0.5, (0.26, 0.0, 1.05), FACE_X, col, "ru_pp_band", depth=0.02))
    return out


MODELS = {"packing_boiler": packing_boiler, "packing_gatehouse": packing_gatehouse,
          "truck_scale": truck_scale, "packing_sign": packing_sign}
