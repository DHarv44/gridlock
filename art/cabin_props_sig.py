"""The signature vehicles' props (cabins.json `props`), added to cabin_props.PROPS: what makes a
police car, a limo, an ice cream truck or a delivery van itself from the inside. Each takes the
cabin's `Fit` (cabin.py) and returns its objects, or (coarse, detail) when some show through the
glass from outside. The working rigs' (semi, bus, garbage truck, plow) are in cabin_props_rig.py.

  radio    police: the lights-and-siren controller under the dash's middle, the radio head under
           it, the mic on its clip and its coiled cord
  lounge   limo: a seat facing back against the partition, a bench down the passenger's side, the
           bar down the driver's side with its bottles and glasses, a lit strip along the ceiling
  freezer  ice cream truck: the counter under the serving window, chest freezers along the other
           wall, the soft-serve machine at the back, cones and toppings
  shelves  delivery van: steel shelving down both walls of the bay, loaded with parcels
"""
import cabin_dash
import cabin_props as P
import kit
import materials as M


def _belt(f, x):
    return f.car.zt(x / f.car.L) - f.car.cr


def radio(f):
    col = f.car.col
    x = f.lip_x + 0.01
    z1 = f.base - f.c["dash"]["lip"] - 0.02
    y0, y1 = -0.36, -0.12
    dark = M.get("cabin_dark")
    out = [kit.box("siren_ctl", x - 0.12, x, y0, y1, z1 - 0.07, z1, col, dark, bev=0.006)]
    for i in range(4):  # its buttons along the face, lit at night, and the red slide
        y = y0 + 0.025 + i * 0.045
        out.append(kit.box("siren_btn", x - 0.127, x - 0.118, y, y + 0.034, z1 - 0.052, z1 - 0.018, col, M.get("backlit")))
    out.append(kit.box("siren_slide", x - 0.13, x - 0.118, y1 - 0.045, y1 - 0.015, z1 - 0.062, z1 - 0.008, col, M.get("red")))
    z2 = z1 - 0.085
    out.append(kit.box("radio_head", x - 0.11, x - 0.01, y0 + 0.02, y1, z2 - 0.06, z2, col, M.get("trim"), bev=0.006))
    out.append(kit.box("radio_digits", x - 0.116, x - 0.108, y0 + 0.045, y0 + 0.15, z2 - 0.042, z2 - 0.016, col, M.get("backlit")))
    out += cabin_dash.dial_knob(f, y1 - 0.035, z2 - 0.03, r=0.014, lit=True, face=x - 0.09)
    # The mic on its clip at the controller's side, its cord coiling down and back up into the head.
    ym = y0 - 0.035
    out.append(kit.box("mic_clip", x - 0.06, x - 0.02, ym - 0.012, ym + 0.012, z1 - 0.05, z1 - 0.01, col, M.get("steel")))
    out.append(kit.box("mic", x - 0.075, x - 0.025, ym - 0.022, ym + 0.022, z1 - 0.12, z1 - 0.03, col, dark, bev=0.01))
    coil = [(x - 0.05 + 0.012 * (k % 2), ym + (0.012 if k % 2 else -0.012), z1 - 0.12 - 0.022 * k) for k in range(7)]
    coil += [(x - 0.06, y0 + 0.03, z2 - 0.08), (x - 0.06, y0 + 0.04, z2 - 0.06)]
    out.append(kit.tube("mic_cord", coil, 0.005, col, dark, n=4))
    return out


def lounge(f):
    car = f.car
    col, L, s = car.col, car.L, f.c["seats"]
    m = M.get(s["mat"])
    xp = P._screen_outline(f)[0] - 0.02          # the partition's back
    xr = f.rear * L + 0.14 + s["depth"] + 0.07   # just ahead of the rear bench (cabin_seats._rear_bench)
    if xp - xr < 1.4:
        return [], []
    yb, ct = f.inner - 0.02, f.ct
    belt = _belt(f, (xp + xr) / 2)
    xa = xp - 0.62                               # where the bench and the bar start, a stride back
    coarse = [kit.box("lounge_seat", xp - 0.5, xp - 0.02, -yb, yb, ct - 0.14, ct - 0.02, col, m, bev=0.03),
              kit.box("lounge_back", xp - 0.13, xp - 0.02, -yb, yb, ct - 0.1, min(belt - 0.02, ct + 0.48), col, m, bev=0.03),
              kit.box("bench", xr, xa, -yb, -yb + 0.5, ct - 0.14, ct - 0.02, col, m, bev=0.03),
              kit.box("bench_back", xr, xa, -yb, -yb + 0.13, ct - 0.1, belt - 0.03, col, m, bev=0.03),
              kit.box("bar", xr + 0.05, xa, yb - 0.36, yb, f.floor, ct + 0.16, col, M.get("wood_dark"), bev=0.01)]
    zt = ct + 0.16
    detail = [kit.box("bar_top", xr + 0.03, xa + 0.02, yb - 0.38, yb, zt, zt + 0.02, col, M.get("cabin_dark"), bev=0.006),
              kit.tube("bar_rail", [(xr + 0.05, yb - 0.37, zt + 0.06), (xa, yb - 0.37, zt + 0.06)], 0.007, col, M.get("chrome"), n=5),
              kit.box("bar_glow", xr + 0.06, xa - 0.01, yb - 0.365, yb - 0.355, zt - 0.05, zt - 0.02, col, M.get("backlit")),
              kit.lathe("ice_bucket", [(zt, 0.07), (zt + 0.11, 0.085)], col, M.get("stainless"), n=10, axis='Z', at=(xa - 0.16, yb - 0.17, 0))]
    # Bottles in a row toward the back, glasses ahead of them, by the bucket.
    for k, mat in enumerate(("green", "amber", "wood_dark", "green")):
        x = xr + 0.15 + k * 0.11
        prof = [(zt, 0.032), (zt + 0.2, 0.032), (zt + 0.24, 0.012), (zt + 0.3, 0.011)]
        detail.append(kit.lathe("bottle", prof, col, M.get(mat), n=8, axis='Z', at=(x, yb - 0.12, 0)))
    for k in range(3):
        detail.append(kit.lathe("glass", [(zt, 0.025), (zt + 0.09, 0.03)], col, M.get("white"), n=8, axis='Z', at=(xa - 0.36 + k * 0.08, yb - 0.25, 0)))
    roof = car.roof_at((xp + xr) / 2 / L)
    detail.append(kit.box("ceiling_strip", xr, xp - 0.1, -0.03, 0.03, roof - 0.045, roof - 0.035, col, M.get("backlit")))
    return coarse, detail


def freezer(f):
    car = f.car
    col, L = car.col, car.L
    x1 = f.seat_top_x - 0.15
    x0 = f.rear * L + 0.05
    if x1 - x0 < 1.2:
        return [], []
    yb = f.inner - 0.02
    belt = _belt(f, (x0 + x1) / 2)
    zc = belt - 0.03                                  # the counter, just under the window
    white, steel = M.get("white"), M.get("stainless")
    xs = x0 + 0.45                                    # the soft-serve machine's front
    coarse = [kit.box("counter", xs, x1, -yb, -yb + 0.5, f.floor, zc, col, white, bev=0.01),
              kit.box("counter_top", xs - 0.02, x1 + 0.02, -yb, -yb + 0.53, zc, zc + 0.03, col, steel),
              kit.box("softserve", x0, xs - 0.03, -yb, -yb + 0.55, f.floor, zc + 0.6, col, steel, bev=0.02)]
    detail = []
    # Two chest freezers along the driver's side wall, their lids in two halves.
    zf = f.floor + 0.85
    span = (x1 - x0) / 2
    for i in range(2):
        a, b = x0 + i * span + 0.02, x0 + (i + 1) * span - 0.02
        coarse.append(kit.box("freezer", a, b, yb - 0.62, yb, f.floor, zf, col, white, bev=0.015))
        for half in (0, 1):
            c0 = a + 0.03 + half * (b - a) / 2
            detail.append(kit.box("freezer_lid", c0, c0 + (b - a) / 2 - 0.06, yb - 0.6, yb - 0.02, zf, zf + 0.015, col, steel))
            detail.append(kit.box("lid_handle", c0 + 0.05, c0 + (b - a) / 2 - 0.11, yb - 0.6, yb - 0.57, zf + 0.015, zf + 0.035, col, M.get("trim")))
    # The machine's spouts and pull handles toward the counter, the menu card over it.
    for k, y in enumerate((-yb + 0.17, -yb + 0.38)):
        detail.append(kit.tube("spout", [(xs - 0.03, y, zc + 0.28), (xs + 0.04, y, zc + 0.25), (xs + 0.05, y, zc + 0.18)], 0.016, col, steel, n=6))
        detail.append(kit.tube("pull", [(xs - 0.03, y, zc + 0.38), (xs + 0.09, y, zc + 0.44)], 0.01, col, M.get("trim"), n=5))
    detail.append(kit.box("drip_tray", xs - 0.03, xs + 0.12, -yb + 0.08, -yb + 0.48, zc + 0.03, zc + 0.05, col, M.get("trim")))
    # Cone towers and topping jars along the counter's back by the window.
    for k in range(3):
        detail.append(kit.lathe("cones", [(zc + 0.03, 0.0), (zc + 0.06, 0.035), (zc + 0.3, 0.04)], col, M.get("camp_card"), n=8, axis='Z',
                                at=(x1 - 0.12 - k * 0.11, -yb + 0.1, 0)))
    for k, mat in enumerate(("red", "yellow", "pink", "wood_dark")):
        detail.append(kit.lathe("jar", [(zc + 0.03, 0.04), (zc + 0.13, 0.04)], col, M.get(mat), n=8, axis='Z', at=(xs + 0.25 + k * 0.1, -yb + 0.1, 0)))
    roof = car.roof_at((x0 + x1) / 2 / L)
    detail.append(kit.box("menu", x0 + 0.6, x1 - 0.3, yb - 0.03, yb - 0.01, zf + 0.45, min(roof - 0.1, zf + 0.85), col, M.get("pink")))
    return coarse, detail


def shelves(f):
    car = f.car
    col, L = car.col, car.L
    x1 = f.seat_top_x - 0.16          # behind the bulkhead (cabin_props.bulkhead)
    x0 = f.rear * L + 0.08
    if x1 - x0 < 0.8:
        return []
    yb = f.inner - 0.02
    roof = car.roof_at((x0 + x1) / 2 / L)
    levels = [f.floor + 0.08]
    while levels[-1] + 0.5 < roof - 0.35:
        levels.append(levels[-1] + 0.48)
    steel, d = M.get("steel"), 0.42
    out, seed = [], 7
    n = max(2, int((x1 - x0) / 0.75))
    for sd in (1, -1):
        y0, y1 = sorted((sd * yb, sd * (yb - d)))
        for i in range(n + 1):
            x = x0 + i * (x1 - x0) / n
            for y in (y0 + 0.02, y1 - 0.02):
                out.append(kit.box("upright", x - 0.015, x + 0.015, y - 0.015, y + 0.015, f.floor, levels[-1] + 0.04, col, steel))
        for z in levels:
            out.append(kit.box("shelf", x0, x1, y0, y1, z, z + 0.025, col, steel))
            # Parcels along it, sizes from a little sum (the same every build), a few with the orange tape.
            x = x0 + 0.03
            while True:
                seed = (seed * 37 + 11) % 101
                w, h, dp = 0.2 + (seed % 5) * 0.05, 0.14 + (seed % 4) * 0.06, 0.26 + (seed % 3) * 0.05
                if x + w > x1 - 0.03:
                    break
                yy0, yy1 = (y1 - 0.02 - dp, y1 - 0.02) if sd > 0 else (y0 + 0.02, y0 + 0.02 + dp)
                out.append(kit.box("parcel", x, x + w, yy0, yy1, z + 0.025, z + 0.025 + h, col, M.get("camp_card" if seed % 3 else "camp_card_dk")))
                if seed % 4 == 1:
                    out.append(kit.box("parcel_tape", x + w / 2 - 0.03, x + w / 2 + 0.03, yy0 - 0.002, yy1 + 0.002, z + 0.025, z + 0.03 + h, col, M.get("works_orange")))
                x += w + 0.03
    return out


PROPS = {"radio": radio, "lounge": lounge, "freezer": freezer, "shelves": shelves}
