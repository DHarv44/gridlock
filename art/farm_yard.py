"""The rest of a farmyard (world/farms.ts lines them up behind the farmhouse; pack ids in
country.ts), each on the origin, Z up, its front toward +X (the road):
  silo          a concrete stave silo 5.8 m across, steel hoops, a galvanized dome, the unloading
                chute and its ladder cage up the +X side; 16 m to the top of the dome
  grain_bin     a corrugated steel bin 5 m across, ring seams, a ribbed cone roof with its vent
                cap, a door and a ladder on the +X side, the aeration fan on -Y; 8 m to the cap
  machine_shed  a steel pole shed 18 m long (Y) and 10 deep, open on the front in three bays: a
                tractor in one, round bales in another, barrels and a bench in the middle; 6 m
The siding is role `paint` in each one's pack color (ru_fm_silo, ru_fm_bin, ru_fm_shed)."""
import math

import kit
import rural_materials as R


def _band(name, z0, z1, r, col, mat, n=24):
    """A thin hoop round a round wall: just its outside face."""
    return kit.lathe(name, [(z0, r), (z1, r)], col, mat, n=n, axis='Z', caps=False, smooth=True)


def silo(col):
    conc, galv, dark = R.get("ru_fm_silo"), R.get("ru_fm_galv"), R.get("ru_tr_dark")
    r, top = 2.9, 13.6
    out = [kit.lathe("pad", [(0.0, 3.1), (0.15, 3.1)], col, R.get("ru_tr_block"), n=16, axis='Z')]
    out.append(kit.lathe("staves", [(0.0, r), (top, r)], col, conc, n=24, axis='Z', caps=False))
    z = 1.2
    while z < top - 0.4:
        out.append(_band("hoop", z - 0.04, z + 0.04, r + 0.03, col, dark))
        z += 1.5
    dome = [(top, r + 0.06), (top + 0.7, r - 0.1), (top + 1.35, r - 0.7), (top + 1.9, r - 1.6), (top + 2.25, r - 2.4), (top + 2.35, 0.0)]
    out.append(kit.lathe("dome", dome, col, galv, n=24, axis='Z'))
    out.append(kit.lathe("vent", [(top + 2.3, 0.4), (top + 2.55, 0.4), (top + 2.6, 0.5), (top + 2.7, 0.0)], col, galv, n=8, axis='Z'))
    # The chute up the +X side, its cage of hoops, the hood where it meets the dome.
    x0, x1 = r - 0.15, r + 0.75
    out.append(kit.box("chute", x0, x1, -0.42, 0.42, 0.3, top + 0.4, col, galv))
    out.append(kit.box("chute_door", x1 - 0.02, x1 + 0.03, -0.3, 0.3, 0.3, 2.3, col, dark))
    for zz in range(3, int(top), 1):
        out.append(kit.box("cage", x1, x1 + 0.6, -0.48, -0.44, zz, zz + 0.05, col, dark))
        out.append(kit.box("cage", x1, x1 + 0.6, 0.44, 0.48, zz, zz + 0.05, col, dark))
        out.append(kit.box("cage", x1 + 0.56, x1 + 0.6, -0.48, 0.48, zz, zz + 0.05, col, dark))
    out.append(kit.prism("hood", [(x0 - 0.6, top + 1.4), (x1 + 0.1, top + 0.4), (x1 + 0.1, top + 0.55), (x0 - 0.6, top + 1.55)], -0.55, 0.55, col, galv))
    # The unloader's motor box at the foot of the chute, its conduit up the side.
    out.append(kit.box("motor", x1, x1 + 0.6, 0.6, 1.2, 0.0, 0.8, col, R.get("ru_fm_shed")))
    out.append(kit.tube("conduit", [(x0 + 0.1, 0.9, 0.8), (x0 + 0.1, 0.9, top - 0.4)], 0.03, col, dark, n=4))
    return out


def grain_bin(col):
    steel, galv, seam, dark = R.get("ru_fm_bin"), R.get("ru_fm_galv"), R.get("ru_fm_seam"), R.get("ru_tr_dark")
    r, eave, peak = 2.45, 5.6, 7.45
    out = [kit.lathe("pad", [(0.0, 2.75), (0.15, 2.75)], col, R.get("ru_tr_block"), n=16, axis='Z')]
    out.append(kit.lathe("wall", [(0.15, r), (eave, r)], col, steel, n=24, axis='Z', caps=False))
    for k in range(1, 6):
        z = 0.15 + k * (eave - 0.15) / 6
        out.append(_band("ring", z - 0.03, z + 0.03, r + 0.02, col, seam))
    out.append(kit.lathe("roof", [(eave - 0.05, r + 0.18), (eave + 0.05, r + 0.2), (peak, 0.45), (peak, 0.0)], col, galv, n=24, axis='Z'))
    # Ribs down the cone: light lines that read as a bin from above.
    for k in range(12):
        a = 2 * math.pi * k / 12
        c, s = math.cos(a), math.sin(a)
        out.append(kit.tube("rib", [(0.5 * c, 0.5 * s, peak + 0.02), ((r + 0.15) * c, (r + 0.15) * s, eave + 0.1)], 0.035, col, seam, n=3, caps=False))
    out.append(kit.lathe("cap", [(peak - 0.05, 0.6), (peak + 0.3, 0.6), (peak + 0.35, 0.72), (peak + 0.55, 0.0)], col, galv, n=10, axis='Z'))
    # The door on the +X side; the ladder up beside it and over the eave; the roof ladder to the cap.
    out.append(kit.box("door", r - 0.05, r + 0.06, -0.45, 0.45, 0.3, 1.5, col, galv))
    out.append(kit.box("door_frame", r - 0.04, r + 0.04, -0.52, 0.52, 0.24, 1.56, col, seam))
    for y in (0.75, 1.2):
        out.append(kit.tube("ladder", [(r + 0.3, y, 0.15), (r + 0.3, y, eave + 0.6)], 0.025, col, dark, n=4))
    for k in range(17):
        z = 0.5 + k * 0.32
        out.append(kit.box("rung", r + 0.28, r + 0.32, 0.75, 1.2, z, z + 0.03, col, dark))
    for k in range(5):
        t = (k + 0.5) / 5
        rr = r + 0.15 - t * (r - 0.3)
        zz = eave + 0.15 + t * (peak - eave - 0.1)
        out.append(kit.box("step", rr - 0.12, rr + 0.12, 0.8, 1.15, zz, zz + 0.03, col, dark))
    # The aeration fan on the -Y side: a round housing on a duct into the wall.
    out.append(kit.box("duct", -0.35, 0.35, -r - 0.55, -r + 0.1, 0.25, 0.85, col, galv))
    fan = kit.lathe("fan", [(0.0, 0.0), (0.0, 0.48), (0.55, 0.48), (0.55, 0.0)], col, steel, n=12, axis='Y')
    out.append(kit.place(fan, (0, -r - 1.1, 0.55)))
    out.append(kit.lathe("grille", [(0.0, 0.42), (0.02, 0.42)], col, dark, n=12, axis='Y', at=(0, -r - 1.12, 0.55)))
    return out


def _wheel(out, col, x, y, z, r, w):
    t = kit.lathe("tire", [(-w, r * 0.55), (-w, r), (w, r), (w, r * 0.55)], col, R.get("ru_tr_dark"), n=12, axis='Y')
    out.append(kit.place(t, (x, y, z)))
    hub = kit.lathe("rim", [(-w + 0.02, 0.0), (-w + 0.02, r * 0.56), (w - 0.02, r * 0.56), (w - 0.02, 0.0)], col, R.get("ru_fm_yellow"), n=8, axis='Y')
    out.append(kit.place(hub, (x, y, z)))


def _tractor(out, col, x, y):
    """An old two-post tractor nosed out toward +X: green body and hood, yellow rims, a roll bar."""
    green, dark = R.get("ru_fm_green"), R.get("ru_tr_dark")
    for s in (-1, 1):
        _wheel(out, col, x - 0.9, y + s * 0.95, 0.8, 0.8, 0.22)
        _wheel(out, col, x + 1.4, y + s * 0.7, 0.45, 0.45, 0.13)
    out.append(kit.box("frame", x - 1.0, x + 1.8, y - 0.32, y + 0.32, 0.45, 0.8, col, dark))
    out.append(kit.box("hood", x - 0.3, x + 1.95, y - 0.4, y + 0.4, 0.8, 1.55, col, green, bev=0.06))
    out.append(kit.box("grille", x + 1.95, x + 2.0, y - 0.3, y + 0.3, 0.9, 1.45, col, R.get("ru_fm_yellow")))
    out.append(kit.box("seat_box", x - 1.3, x - 0.3, y - 0.55, y + 0.55, 0.8, 1.15, col, green))
    for s in (-1, 1):
        out.append(kit.box("fender", x - 1.55, x - 0.25, y + s * 0.72 - 0.25, y + s * 0.72 + 0.25, 1.55, 1.62, col, green))
    out.append(kit.box("seat", x - 1.1, x - 0.7, y - 0.25, y + 0.25, 1.15, 1.3, col, dark))
    out.append(kit.box("seat_back", x - 1.15, x - 1.05, y - 0.25, y + 0.25, 1.3, 1.7, col, dark))
    out.append(kit.tube("wheel", [(x - 0.45, y, 1.45), (x - 0.3, y, 1.9)], 0.03, col, dark, n=4))
    out.append(kit.tube("roll_bar", [(x - 1.25, y - 0.6, 1.15), (x - 1.25, y - 0.6, 2.7), (x - 1.25, y + 0.6, 2.7), (x - 1.25, y + 0.6, 1.15)], 0.05, col, dark, n=6))
    out.append(kit.tube("stack", [(x + 1.1, y + 0.2, 1.55), (x + 1.1, y + 0.2, 2.35)], 0.05, col, dark, n=6))


def machine_shed(col):
    sheet, wains, galv, seam = R.get("ru_fm_shed"), R.get("ru_fm_wains"), R.get("ru_fm_galv"), R.get("ru_fm_seam")
    X, Y, eave, ridge, w = 5.0, 9.0, 4.6, 6.0, 0.07
    out = [kit.box("floor", -X, X, -Y, Y, 0.0, 0.05, col, R.get("ru_tr_block"))]
    # The back and the ends, a dark wainscot along their foot; ribs every 0.9 m.
    out.append(kit.box("wall", -X - w, -X + w, -Y, Y, 1.0, eave, col, sheet))
    out.append(kit.box("wainscot", -X - w - 0.01, -X + w, -Y, Y, 0.0, 1.0, col, wains))
    for s in (-1, 1):
        y = s * Y
        out.append(kit.box("wall", -X, X, y - w, y + w, 1.0, eave, col, sheet))
        out.append(kit.box("wainscot", -X, X, min(y, y + s * 0.08), max(y, y + s * 0.08), 0.0, 1.0, col, wains))
        out.append(kit.prism("gable", [(-X, eave), (X, eave), (0.0, ridge)], y - w, y + w, col, sheet))
        for k in range(1, 11):
            x = -X + k * 2 * X / 11
            yy = y + s * (w + 0.02)
            zt = eave + (ridge - eave) * (1 - abs(x) / X)
            out.append(kit.box("rib", x - 0.03, x + 0.03, min(yy, yy - s * 0.04), max(yy, yy - s * 0.04), 1.0, zt - 0.05, col, sheet))
    for k in range(1, 20):
        y = -Y + k * 2 * Y / 20
        out.append(kit.box("rib", -X - w - 0.04, -X - w, y - 0.03, y + 0.03, 1.0, eave - 0.05, col, sheet))
    # The open front: posts between the bays, the header over them.
    for y in (-Y + 0.15, -3.0, 3.0, Y - 0.15):
        out.append(kit.box("post", X - 0.2, X, y - 0.15, y + 0.15, 0.0, eave, col, sheet))
    out.append(kit.box("header", X - 0.2, X + 0.02, -Y, Y, 4.0, eave, col, sheet))
    out.append(kit.box("trim", X + 0.02, X + 0.05, -Y, Y, 3.98, 4.08, col, R.get("ru_tr_trim")))
    # The roof: low pitch, ridge along Y, light ribs down both slopes.
    t, ov, eo = 0.1, 0.4, 0.35
    for s in (-1, 1):
        pa, pb = (s * (X + ov), eave - ov * (ridge - eave) / X), (0.0, ridge)
        out.append(kit.prism("roof", [pa, pb, (pb[0], pb[1] + t), (pa[0], pa[1] + t)], -Y - eo, Y + eo, col, galv))
        for k in range(21):
            y = -Y - eo + 0.3 + k * (2 * (Y + eo) - 0.6) / 20
            out.append(kit.prism("roof_rib", [(pa[0], pa[1] + t), (pb[0], pb[1] + t), (pb[0], pb[1] + t + 0.04), (pa[0], pa[1] + t + 0.04)], y - 0.05, y + 0.05, col, seam))
    out.append(kit.prism("ridge_cap", [(-0.3, ridge + t - 0.04), (0.0, ridge + t + 0.05), (0.3, ridge + t - 0.04), (0.3, ridge + t), (0.0, ridge + t + 0.09), (-0.3, ridge + t)], -Y - eo, Y + eo, col, seam))
    # In the bays: the tractor, round bales, barrels by a bench, a light over each bay.
    _tractor(out, col, 1.0, -6.0)
    hay = R.get("ru_fm_hay")
    for yb, zb, xb in ((4.6, 0.75, -3.6), (7.4, 0.75, -3.6), (4.6, 0.75, -1.9), (7.4, 0.75, -1.9), (6.0, 2.15, -2.75)):
        bale = kit.lathe("bale", [(-0.75, 0.0), (-0.75, 0.68), (-0.7, 0.75), (0.7, 0.75), (0.75, 0.68), (0.75, 0.0)], col, hay, n=12, axis='Y')
        out.append(kit.place(bale, (xb, yb, zb)))
    out.append(kit.box("bench", -4.9, -4.1, -2.4, 0.6, 0.0, 0.9, col, R.get("ru_tr_wood")))
    for k, (bx, by) in enumerate(((-3.4, 1.4), (-3.4, 2.2), (-2.6, 1.8))):
        out.append(kit.lathe("barrel", [(0.0, 0.29), (0.9, 0.29)], col, R.get("ru_tr_tarp") if k == 1 else R.get("ru_fm_green"), n=10, axis='Z', at=(bx, by, 0.0)))
    for y in (-6.0, 0.0, 6.0):
        out.append(kit.box("lamp", X - 0.5, X - 0.3, y - 0.12, y + 0.12, 3.8, 3.98, col, R.get("ru_lamp")))
    return out


MODELS = {"silo": silo, "grain_bin": grain_bin, "machine_shed": machine_shed}
