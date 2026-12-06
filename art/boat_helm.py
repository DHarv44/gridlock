"""A boat's helm (boat.py): the console with its sloped panel, the live face on it under a visor
(`dash_screen`, drawn only for the skipper: render/dashFace.ts), the lit switch row, the wheel on its
raked shaft, the throttle in its box, the compass; and the boat seats. The wheel is a `helm`: it
turns with the steering while you're aboard and is seen from outside too (render/cabinView.ts).
Blender frame: x forward, y to the left, z up.
"""
import math

import kit
import materials as M


def wheel(col, hub, r, rake, spokes=5, mat="stainless", knob=True, ratio=None):
    """A boat's wheel, its face toward the skipper, on a shaft raked `rake` (deg) below level into the
    panel: tagged `helm`, pivoting on its hub, with the `steer_axis` marker build.py reads."""
    rk = math.radians(rake)
    t = 0.014
    ring = [(t * math.cos(a), r + t * math.sin(a)) for a in [2 * math.pi * i / 8 for i in range(9)]]
    obs = [kit.lathe("rim", ring, col, M.get(mat), n=24, axis='X', caps=False),
           kit.lathe("boss", [(-0.04, 0.0), (-0.04, 0.05), (0.02, 0.045), (0.03, 0.0)], col, M.get("trim"), n=14, axis='X')]
    for k in range(spokes):
        a = 2 * math.pi * k / spokes + math.pi / 2
        obs.append(kit.tube("spoke", [(0.0, 0.04 * math.cos(a), 0.04 * math.sin(a)), (0.0, (r - t) * math.cos(a), (r - t) * math.sin(a))],
                            0.008, col, M.get(mat), n=5))
    if knob:
        # The spinner knob on the rim, for a quick turn at the dock.
        obs.append(kit.tube("knob", [(0.0, r * math.cos(0.5), r * math.sin(0.5)), (-0.07, r * math.cos(0.5), r * math.sin(0.5))],
                            0.016, col, M.get("trim"), n=8))
    for o in obs:
        kit.place(o, hub, (0, rk, 0))
        o["anim"], o["pivot"] = "helm", hub
    ax = (math.cos(rk), 0.0, -math.sin(rk))
    shaft = kit.tube("shaft", [(hub[0] + ax[0] * 0.03, hub[1], hub[2] + ax[2] * 0.03), (hub[0] + ax[0] * 0.16, hub[1], hub[2] + ax[2] * 0.16)],
                     0.022, col, M.get("trim"), n=8)
    note = kit.marker("steer", hub, col)
    note["steer_axis"] = [round(ax[0], 4), round(ax[2], 4), round(-ax[1], 4)]
    if ratio:
        note["steer_ratio"] = ratio
    return obs + [shaft, note]


def console(col, x0, x1, y0, y1, floor, zb, zt, mat="white", panel="cabin_dark", face=(0.3, 0.12), lit=4, visor=True):
    """A helm console from x0 (the skipper's side) to x1, y0..y1 across: its back rises to zb, the
    panel slopes up from there to zt toward the front. The live face sits high on the panel, the lit
    switches under it, a visor over it. Returns the parts and the panel's line ((x, z) low, high)."""
    xp = x0 + (x1 - x0) * 0.55
    out = [kit.prism("console", [(x0, floor), (x1, floor), (x1, zt), (xp, zt), (x0, zb)], y0, y1, col, M.get(mat), bev=0.02)]
    lo, hi = (x0 + 0.01, zb), (xp + 0.01, zt)
    # The panel's dark face over the slope, a hair proud of it.
    out.append(_on_slope("panel", lo, hi, 0.08, 0.95, 0.008, y0 + 0.03, y1 - 0.03, col, M.get(panel)))
    yc, (fw, fh) = (y0 + y1) / 2, face
    n = math.hypot(hi[0] - lo[0], hi[1] - lo[1])
    t1 = 0.9
    t0 = max(0.1, t1 - fh / n)
    sc = _on_slope("face", lo, hi, t0, t1, 0.014, yc - fw / 2, yc + fw / 2, col, M.get("dash_screen"))
    sc["anim"] = "interior"
    out.append(sc)
    if visor:
        vx, vz = lo[0] + (hi[0] - lo[0]) * 0.97, lo[1] + (hi[1] - lo[1]) * 0.97
        out.append(kit.prism("visor", [(vx - 0.01, vz), (vx - 0.1, vz + 0.035), (vx - 0.1, vz + 0.05), (vx + 0.02, vz + 0.03)],
                             yc - fw / 2 - 0.03, yc + fw / 2 + 0.03, col, M.get(panel), bev=0.006))
    # A row of lit rocker switches under the face.
    for k in range(lit):
        y = yc - fw / 2 + (k + 0.5) * fw / lit
        sw = _on_slope("switch", lo, hi, max(0.12, t0 - 0.2), max(0.18, t0 - 0.1), 0.022, y - 0.018, y + 0.018, col, M.get("backlit"))
        sw["anim"] = "interior"
        out.append(sw)
    return out, (lo, hi)


def _on_slope(name, lo, hi, t0, t1, proud, y0, y1, col, mat):
    """A plate on the panel's slope from t0 to t1 of the way up, `proud` off it toward the skipper."""
    dx, dz = hi[0] - lo[0], hi[1] - lo[1]
    n = math.hypot(dx, dz)
    nx, nz = -dz / n, dx / n          # the slope's normal, back and up toward the skipper
    a = (lo[0] + dx * t0, lo[1] + dz * t0)
    b = (lo[0] + dx * t1, lo[1] + dz * t1)
    return kit.prism(name, [a, b, (b[0] + nx * proud, b[1] + nz * proud), (a[0] + nx * proud, a[1] + nz * proud)], y0, y1, col, mat)


def on_panel(lo, hi, t):
    return lo[0] + (hi[0] - lo[0]) * t, lo[1] + (hi[1] - lo[1]) * t


def throttle(col, x, y, z, side=-1):
    """The throttle and shift in their box on the console's side: a chrome lever leaning forward,
    a black knob; `side` the way out from the console."""
    y0, y1 = sorted((y, y + side * 0.09))
    out = [kit.box("throttle_box", x - 0.09, x + 0.09, y0, y1, z - 0.07, z + 0.05, col, M.get("trim"), bev=0.015)]
    ym = (y0 + y1) / 2
    out.append(kit.tube("lever", [(x, ym, z + 0.04), (x + 0.07, ym, z + 0.2)], 0.009, col, M.get("chrome"), n=6))
    out.append(kit.lathe("lever_knob", [(-0.025, 0.0), (-0.025, 0.02), (0.025, 0.022), (0.03, 0.0)], col, M.get("trim"), n=10, axis='Y', at=(x + 0.075, ym, z + 0.21)))
    return out


def compass(col, x, y, z):
    """A binnacle compass on the console's top: a black base, the domed glass."""
    return [kit.lathe("binnacle", [(0.0, 0.0), (0.0, 0.06), (0.03, 0.055), (0.04, 0.0)], col, M.get("trim"), n=12, axis='Z', at=(x, y, z)),
            kit.lathe("compass_dome", [(0.0, 0.05), (0.03, 0.045), (0.05, 0.0)], col, M.get("smoked_glass"), n=12, axis='Z', at=(x, y, z + 0.035))]


def bucket(col, x_back, y, floor, ct, w=0.52, depth=0.5, mat="white", piping="navy", pedestal=True, rec=12):
    """A helm seat: the cushion, a raked back with bolsters, the piping round it, on a pedestal."""
    m, p = M.get(mat), M.get(piping)
    bx = x_back - 0.55 * math.tan(math.radians(rec))
    out = [kit.box("seat_cushion", x_back - 0.04, x_back + depth, y - w / 2, y + w / 2, ct - 0.12, ct, col, m, bev=0.04),
           kit.prism("seat_back", [(x_back, ct - 0.06), (x_back - 0.14, ct - 0.06), (bx - 0.14, ct + 0.55), (bx, ct + 0.55)], y - w / 2, y + w / 2, col, m, bev=0.04),
           kit.box("seat_piping", x_back - 0.045, x_back + depth + 0.005, y - w / 2 - 0.005, y + w / 2 + 0.005, ct - 0.1, ct - 0.07, col, p)]
    for sd in (1, -1):
        yb = y + sd * (w / 2 - 0.05)
        out.append(kit.prism("seat_bolster", [(x_back, ct), (x_back - 0.16, ct), (bx - 0.16, ct + 0.4), (bx, ct + 0.4)], yb - 0.05, yb + 0.05, col, m, bev=0.03))
    if pedestal:
        xc = x_back + depth / 2 - 0.05
        out.append(kit.lathe("pedestal", [(0.0, 0.08), (0.03, 0.05), (ct - 0.15 - floor, 0.04), (ct - 0.12 - floor, 0.0)], col, M.get("stainless"), n=10,
                             axis='Z', at=(xc, y, floor)))
    else:
        out.append(kit.box("seat_box", x_back - 0.02, x_back + depth - 0.04, y - w / 2 + 0.02, y + w / 2 - 0.02, floor, ct - 0.12, col, M.get("white")))
    return out


def bench(col, x0, x1, y0, y1, floor, ct, back=None, mat="white", piping="navy", base="white"):
    """A bench: its base, the cushion, and a back along the `back` edge ('aft' or 'out'); the piping
    along the cushion's front."""
    m = M.get(mat)
    out = [kit.box("bench_base", x0 + 0.02, x1 - 0.02, y0 + 0.02, y1 - 0.02, floor, ct - 0.1, col, M.get(base), bev=0.02),
           kit.box("bench_cushion", x0, x1, y0, y1, ct - 0.12, ct, col, m, bev=0.035)]
    if back == "aft":
        out.append(kit.prism("bench_back", [(x0, ct - 0.05), (x0 + 0.13, ct - 0.05), (x0 + 0.05, ct + 0.42), (x0 - 0.06, ct + 0.42)], y0, y1, col, m, bev=0.035))
        out.append(kit.box("bench_piping", x1 - 0.01, x1 + 0.005, y0, y1, ct - 0.1, ct - 0.07, col, M.get(piping)))
    elif back in ("left", "right"):
        s = 1 if back == "left" else -1
        ye = y1 if s > 0 else y0
        yb0, yb1 = sorted((ye, ye - s * 0.13))
        out.append(kit.box("bench_back", x0, x1, yb0, yb1, ct - 0.05, ct + 0.42, col, m, bev=0.035))
    return out


def eye(col, x, y, z):
    note = kit.marker("eye", (x, y, z), col)
    note["eye"] = 1
    return note
