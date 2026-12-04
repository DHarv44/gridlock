"""Horse trailers (art/specs/vehicles.json kind "horse_trailer"): a two-horse bumper-pull on an
A-frame tongue to a receiver ball, or a gooseneck whose nose rides over a pickup's bed to the ball
over its rear axle. Each is a rounded aluminum box in the body color with a trim belt, barred
drop-down windows where the horses' heads are, a rear ramp and split doors, a tandem axle under
stainless fenders outboard of the box, and a jack at the front.

The vehicle's length runs from the coupler (x = +L/2) to the tail, so the hitch is the box's
front (shared/sim/physics.ts trailerCentre); its width takes in the fenders."""
import math

import kit
import materials as M
import parts


def _ring(x, hw, z0, z1, rc, k=4):
    """A rounded rectangle across the trailer at x: half-width hw, floor z0, roof z1."""
    pts = []
    for cy, cz, a0 in ((hw - rc, z1 - rc, 0), (-hw + rc, z1 - rc, 90), (-hw + rc, z0 + rc, 180), (hw - rc, z0 + rc, 270)):
        for i in range(k + 1):
            a = math.radians(a0 + 90 * i / k)
            pts.append((x, cy + rc * math.cos(a), cz + rc * math.sin(a)))
    return pts


def _shell(name, stations, col, rc=0.12):
    """A skin lofted through stations (x, hw, z0, z1), front to back, capped at both ends."""
    v, f = kit.loft([_ring(x, hw, z0, z1, min(rc, hw * 0.9, (z1 - z0) / 2.2)) for x, hw, z0, z1 in stations])
    return kit.recalc(kit.mesh(name, v, f, col, M.get("paint"), smooth=True, sharp=35))


def _side_window(x0, x1, z0, z1, hw, col):
    """A barred drop-down window on each side: dark glass a hair proud of the skin, a frame, bars."""
    out = []
    for sd in (1, -1):
        y = sd * (hw + 0.004)
        y0, y1 = sorted((y, y + sd * 0.012))
        out.append(kit.box("win", x0, x1, y0, y1, z0, z1, col, M.get("smoked_glass")))
        f0, f1 = sorted((y, y + sd * 0.022))
        for a, b, c, d in ((x0 - 0.03, x1 + 0.03, z1, z1 + 0.035), (x0 - 0.03, x1 + 0.03, z0 - 0.035, z0),
                           (x0 - 0.03, x0, z0, z1), (x1, x1 + 0.03, z0, z1)):
            out.append(kit.box("winframe", a, b, f0, f1, c, d, col, M.get("stainless")))
        n = max(2, int((x1 - x0) / 0.11))
        for i in range(1, n):
            xb = x0 + (x1 - x0) * i / n
            out.append(kit.tube("bar", [(xb, y + sd * 0.02, z0), (xb, y + sd * 0.02, z1)], 0.008, col, M.get("steel"), n=5))
    return out


def _belt(x0, x1, z, hw, col):
    return [kit.box("belt", x1, x0, sd * hw - 0.006, sd * hw + 0.006, z, z + 0.07, col, M.get("trim")) for sd in (1, -1)]


def _rear(xr, hw, z0, z1, col):
    """The back: a ramp (hinged at the floor) under split upper doors with windows, lamps, plate."""
    xb = xr - 0.006
    zr = z0 + (z1 - z0) * 0.55
    out = [kit.box("ramp", xb - 0.03, xb, -hw + 0.1, hw - 0.1, z0 + 0.04, zr, col, M.get("paint"), bev=0.01),
           kit.tube("hinge", [(xb - 0.03, -hw + 0.12, z0 + 0.04), (xb - 0.03, hw - 0.12, z0 + 0.04)], 0.025, col, M.get("stainless"), n=8)]
    for sd in (1, -1):
        y0, y1 = sorted((sd * 0.012, sd * (hw - 0.1)))
        out.append(kit.box("rdoor", xb - 0.025, xb, y0, y1, zr + 0.02, z1 - 0.08, col, M.get("paint"), bev=0.008))
        wy0, wy1 = sorted((sd * 0.12, sd * (hw - 0.22)))
        out.append(kit.box("rwin", xb - 0.032, xb - 0.02, wy0, wy1, zr + 0.25, z1 - 0.22, col, M.get("smoked_glass")))
        out.append(kit.box("latch", xb - 0.05, xb - 0.02, sd * 0.06 - 0.015, sd * 0.06 + 0.015, zr - 0.2, zr - 0.05, col, M.get("chrome")))
        ly0, ly1 = sorted((sd * (hw - 0.04), sd * (hw - 0.2)))
        out.append(kit.box("tail", xb - 0.02, xb + 0.005, ly0, ly1, z0 + 0.06, z0 + 0.2, col, M.get("tail"), bev=0.01))
    out.append(kit.box("plate", xb - 0.02, xb, -0.16, 0.16, z0 + 0.06, z0 + 0.22, col, M.get("plate")))
    return out


def _running(L, W, hw, z_frame, axles, r, tw, col, x_front):
    """Tandem wheels outboard of the box under long stainless fenders, the axles, and frame rails
    from the tail to x_front (where the tongue or neck takes over)."""
    out = []
    y_w = W / 2 - 0.02 - tw / 2
    for x in axles:
        for sd in (1, -1):
            out += parts.wheel("wheel", x, sd * y_w, r, tw, col, rim="rim", spokes=0, side=sd)
        out.append(kit.tube("axle", [(x, -y_w + tw / 2, r), (x, y_w - tw / 2, r)], 0.045, col, M.get("underbody"), n=6))
    xa, xb = max(axles) + r + 0.08, min(axles) - r - 0.08
    zt = 2 * r + 0.07
    for sd in (1, -1):
        y0, y1 = sorted((sd * hw, sd * (W / 2)))
        # The fender: a flat top with rounded ends dropping to the axle line.
        prof = [(xa + 0.12, r * 0.95), (xa, zt - 0.03), (xa - 0.08, zt), (xb + 0.08, zt), (xb, zt - 0.03), (xb - 0.12, r * 0.95)]
        top = [(x, z) for x, z in prof] + [(x, z - 0.02) for x, z in reversed(prof)]
        out.append(kit.prism("fender", top, y0, y1, col, M.get("stainless")))
        out.append(kit.box("rail", -L / 2 + 0.05, x_front, sd * (hw - 0.25) - 0.05, sd * (hw - 0.25) + 0.05, z_frame - 0.12, z_frame, col, M.get("underbody")))
    return out


def _jack(x, y, z_top, col):
    return [kit.tube("jack", [(x, y, 0.16), (x, y, z_top)], 0.04, col, M.get("steel"), n=8),
            kit.tube("jackhandle", [(x, y, z_top), (x, y + 0.14, z_top)], 0.012, col, M.get("steel"), n=5),
            kit.box("jackfoot", x - 0.09, x + 0.09, y - 0.09, y + 0.09, 0.0, 0.16, col, M.get("steel"))]


def bumper_pull(st, dims, col):
    L, W = dims["length"], dims["width"]
    hw = W / 2 - 0.22
    tongue = st.get("tongue", 1.15)
    xf, xr = L / 2 - tongue, -L / 2
    z0, z1 = st.get("floor", 0.42), dims["height"]
    zc = st.get("coupler", 0.74)
    out = [_shell("box", [(xf + 0.12, hw * 0.78, z0 + 0.16, z1 - 0.3), (xf + 0.05, hw * 0.95, z0 + 0.03, z1 - 0.08),
                          (xf - 0.12, hw, z0, z1), (xr + 0.02, hw, z0, z1), (xr, hw - 0.01, z0 + 0.01, z1 - 0.01)], col)]
    # Roof vents and a trim cap over the nose.
    for x in (xf - 1.0, xr + 1.2):
        out.append(kit.box("vent", x - 0.25, x + 0.25, -0.25, 0.25, z1 - 0.01, z1 + 0.07, col, M.get("trim"), bev=0.02))
    out += _belt(xf - 0.05, xr + 0.02, z0 + (z1 - z0) * 0.42, hw, col)
    out += _side_window(xf - 1.15, xf - 0.35, z1 - 0.62, z1 - 0.22, hw, col)
    out += _side_window(xr + 0.45, xr + 1.05, z1 - 0.55, z1 - 0.25, hw, col)
    # The escape door forward on the left (the right side is the curb side).
    out.append(kit.box("door", xf - 0.95, xf - 0.25, hw, hw + 0.012, z0 + 0.12, z0 + 1.2, col, M.get("paint"), bev=0.008))
    out.append(kit.box("handle", xf - 0.38, xf - 0.3, hw + 0.01, hw + 0.04, z0 + 0.62, z0 + 0.66, col, M.get("chrome")))
    out += _rear(xr, hw, z0, z1, col)
    axles = [xr + st.get("axle", 1.45), xr + st.get("axle", 1.45) - 0.8]
    out += _running(L, W, hw, z0, axles, st.get("r", 0.36), st.get("tw", 0.21), col, xf + 0.32)
    # The A-frame tongue up to the coupler, the coupler head and its latch, the jack.
    for sd in (1, -1):
        out.append(kit.tube("tongue", [(xf + 0.3, sd * (hw - 0.25), z0 - 0.08), (L / 2 - 0.3, sd * 0.06, zc - 0.03)], 0.05, col, M.get("underbody"), n=6))
    out.append(kit.tube("tongue_x", [(xf + 0.3, -(hw - 0.25), z0 - 0.08), (xf + 0.3, hw - 0.25, z0 - 0.08)], 0.045, col, M.get("underbody"), n=6))
    out.append(kit.box("coupler", L / 2 - 0.32, L / 2, -0.06, 0.06, zc - 0.07, zc + 0.05, col, M.get("steel"), bev=0.015))
    out.append(kit.box("latch", L / 2 - 0.25, L / 2 - 0.1, -0.025, 0.025, zc + 0.05, zc + 0.08, col, M.get("chrome")))
    out.append(kit.box("battery", xf + 0.35, xf + 0.6, -0.12, 0.12, z0 - 0.02, z0 + 0.2, col, M.get("trim"), bev=0.01))
    out += _jack(L / 2 - 0.55, 0.18, zc + 0.12, col)
    return out


def gooseneck(st, dims, col):
    L, W = dims["length"], dims["width"]
    hw = W / 2 - 0.22
    neck = st.get("neck", 1.55)
    xf, xr = L / 2 - neck, -L / 2
    z0, z1 = st.get("floor", 0.45), dims["height"]
    zc = st.get("coupler", 1.06)
    zn = st.get("nose_floor", 1.48)
    out = [
        # The nose (a dressing room over the bed) and the main box behind it.
        _shell("nose", [(L / 2 + 0.22, hw * 0.75, zn + 0.18, z1 - 0.28), (L / 2 + 0.12, hw * 0.95, zn + 0.03, z1 - 0.06),
                        (L / 2 - 0.08, hw, zn, z1), (xf - 0.02, hw, zn, z1)], col),
        _shell("box", [(xf + 0.04, hw, z0, z1), (xr + 0.02, hw, z0, z1), (xr, hw - 0.01, z0 + 0.01, z1 - 0.01)], col),
    ]
    # The neck down to the coupler: a tapered post under the nose's front.
    out.append(kit.prism("neck", [(L / 2 - 0.12, zc + 0.04), (L / 2 + 0.1, zc + 0.04), (L / 2 + 0.16, zn + 0.02), (L / 2 - 0.6, zn + 0.02)],
                         -0.16, 0.16, col, M.get("paint"), bev=0.02))
    out.append(kit.lathe("socket", [(-0.08, 0.0), (-0.08, 0.06), (0.0, 0.07), (0.04, 0.07), (0.04, 0.0)], col, M.get("steel"), n=10, axis='Z', at=(L / 2, 0.0, zc)))
    for x in (L / 2 - 0.9, xf - 1.6, xr + 1.3):
        out.append(kit.box("vent", x - 0.25, x + 0.25, -0.25, 0.25, z1 - 0.01, z1 + 0.07, col, M.get("trim"), bev=0.02))
    out += _belt(L / 2, xr + 0.02, z0 + (z1 - z0) * 0.42, hw, col)
    # A window each side of the nose, three horses' head windows, one at the back.
    out += _side_window(L / 2 - 0.85, L / 2 - 0.3, z1 - 0.62, z1 - 0.28, hw, col)
    for k in range(3):
        x = xf - 0.35 - k * 1.05
        out += _side_window(x - 0.7, x, z1 - 0.68, z1 - 0.26, hw, col)
    out += _side_window(xr + 0.4, xr + 0.95, z1 - 0.6, z1 - 0.28, hw, col)
    out.append(kit.box("door", xf - 0.05 - 0.72, xf - 0.05, hw, hw + 0.012, z0 + 0.12, z1 - 0.12, col, M.get("paint"), bev=0.008))
    out.append(kit.box("handle", xf - 0.2, xf - 0.12, hw + 0.01, hw + 0.04, z0 + 1.0, z0 + 1.04, col, M.get("chrome")))
    out += _rear(xr, hw, z0, z1, col)
    axles = [xr + st.get("axle", 2.0), xr + st.get("axle", 2.0) - 0.85]
    out += _running(L, W, hw, z0, axles, st.get("r", 0.38), st.get("tw", 0.22), col, xf)
    # Drop legs either side of the neck, for standing it unhitched.
    for sd in (1, -1):
        out += _jack(xf + 0.12, sd * (hw - 0.1), zn - 0.05, col)
    return out


def build(vid, st, dims, col):
    return (gooseneck if st.get("type") == "gooseneck" else bumper_pull)(st, dims, col)
