"""The festive attack helicopter (SANTA.md, El Gordo de Navidad): the gunship (heli.py) dressed for
December. The fuselage and boom are wound in candy-cane stripes, the skids end in candy-cane crooks
and carry sleigh bells, there's a wreath with a bow on the nose, striped rocket pods and a string of
colored lights along the boom. It keeps the gunship's size, rotors, chin gun and cockpit (cabins.json
`gunship`), so the pack can give it the gunship's handling. Every color is fixed, none is `paint`.
x forward, Blender y to the left, z up, meters about the center of the pack's box."""
import math

import cockpit
import kit
import materials as M
from heli import blade_set, tag

RED, WHITE = "fh_red", "fh_white"


PITCH, BANDS = 7.0, 4  # one full turn of the helix every PITCH m; BANDS stripes round the body


def resample(S, k):
    """k stations evenly along [(x, hw, z0, z1)] (x descending), linearly between the given ones."""
    x0, x1 = S[0][0], S[-1][0]
    out = []
    for i in range(k):
        x = x0 + (x1 - x0) * i / (k - 1)
        for a, b in zip(S, S[1:]):
            if b[0] <= x <= a[0]:
                f = (a[0] - x) / ((a[0] - b[0]) or 1.0)
                out.append(tuple(p + (q - p) * f for p, q in zip(a, b)))
                break
    return out


def striped(name, stations, col, glass=None, n=20, e=0.6, inner=True):
    """A lofted body ([(x, hw, z0, z1)]) wound in red and white candy-cane stripes, glass where
    `glass(x, a)` says. Each ring is turned along the helix, so a column of faces follows a stripe
    and its edges run clean instead of in steps."""
    tw = lambda x: 2 * math.pi * x / PITCH  # noqa: E731
    rings = []
    for x, hw, z0, z1 in stations:
        zc, hz = (z0 + z1) / 2, max((z1 - z0) / 2, 0.01)
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n + tw(x)
            c, s = math.cos(a), math.sin(a)
            ring.append((x, max(hw, 0.01) * math.copysign(abs(c) ** e, c), zc + hz * math.copysign(abs(s) ** e, s)))
        rings.append(ring)
    v, f = kit.loft(rings)
    fm = []
    for i in range(len(stations) - 1):
        xm = (stations[i][0] + stations[i + 1][0]) / 2
        for j in range(n):
            a = (2 * math.pi * (j + 0.5) / n + tw(xm)) % (2 * math.pi)
            fm.append(2 if glass and glass(xm, a) else (j * BANDS // n) % 2)
    fm += [1, 1]
    mats = [M.get(WHITE), M.get(RED), M.get("glass")]
    ob = kit.recalc(kit.mesh(name, v, f, col, mats, face_mats=fm, smooth=True, sharp=50))
    if inner:  # lining and glass from the crew's seats, as heli.pod
        for m in ("headliner", "headliner", "glass"):
            ob.data.materials.append(M.get(m))
        sk = ob.modifiers.new("Inner", 'SOLIDIFY')
        sk.thickness, sk.offset, sk.use_rim = 0.03, -1.0, True
        sk.material_offset, sk.material_offset_rim = 3, 3
    return ob


def canopy(stations, x0, x1, smin, col, n=24, e=0.6, lift=0.012):
    """The canopy's glass laid over the striped skin, untwisted so its edges run clean: the
    stations between x0 and x1, the arc where sin(angle) > smin."""
    a0 = math.asin(smin)
    rings = []
    for x, hw, z0, z1 in stations:
        if not x0 <= x <= x1:
            continue
        zc, hz = (z0 + z1) / 2, max((z1 - z0) / 2, 0.01)
        ring = []
        for k in range(n + 1):
            a = a0 + (math.pi - 2 * a0) * k / n
            c, s = math.cos(a), math.sin(a)
            ring.append((x, (hw + lift) * math.copysign(abs(c) ** e, c), zc + (hz + lift) * math.copysign(abs(s) ** e, s)))
        rings.append(ring)
    v, f = kit.loft(rings, cap0=False, cap1=False, closed=False)
    return kit.recalc(kit.mesh("canopy", v, f, col, M.get("glass"), smooth=True, sharp=50))


def banded(name, path, r, col, step=0.16, n=8):
    """A tube along `path` in alternating red and white bands `step` long: a candy cane."""
    pts = []
    for p, q in zip(path, path[1:]):
        d = math.dist(p, q)
        m = max(1, int(round(d / step)))
        pts += [tuple(a + (b - a) * i / m for a, b in zip(p, q)) for i in range(m)]
    pts.append(path[-1])
    return [kit.tube(name, [pts[i], pts[i + 1]], r, col, M.get(RED if i % 2 else WHITE), n=n, caps=i in (0, len(pts) - 2)) for i in range(len(pts) - 1)]


def wreath(x, z, col, R=0.36, r=0.09):
    """A wreath standing on the nose facing forward: evergreen, red berries, a red bow at the bottom."""
    prof = [(r * math.cos(2 * math.pi * k / 8), R + r * math.sin(2 * math.pi * k / 8)) for k in range(9)]
    out = [kit.lathe("wreath", prof, col, M.get("fh_green"), n=14, axis='X', at=(x, 0, z), caps=False)]
    for k in range(7):
        a = 2 * math.pi * (k + 0.3) / 7
        out.append(kit.lathe("berry", [(-0.03, 0.0), (0.0, 0.03), (0.03, 0.0)], col, M.get(RED), n=5, axis='X',
                             at=(x + r * 0.8, (R + 0.02) * math.cos(a), z + (R + 0.02) * math.sin(a))))
    bz = z - R
    for sd in (1, -1):
        out.append(kit.prism("bow", [(x + 0.08, bz), (x + 0.1, bz + 0.12), (x + 0.1, bz - 0.12)], 0.0 if sd > 0 else -0.24, 0.24 if sd > 0 else 0.0, col, M.get(RED)))
        out.append(kit.tube("ribbon", [(x + 0.1, 0.0, bz), (x + 0.12, sd * 0.08, bz - 0.2), (x + 0.12, sd * 0.13, bz - 0.34)], 0.025, col, M.get(RED), n=4))
    out.append(kit.box("knot", x + 0.08, x + 0.14, -0.05, 0.05, bz - 0.05, bz + 0.05, col, M.get(RED), bev=0.015))
    return out


def build(vid, st, dims, col):
    L = dims["length"]
    S = [(0.43, 0.06, 0.9, 1.1), (0.38, 0.38, 0.55, 1.5), (0.3, 0.52, 0.45, 2.05), (0.18, 0.56, 0.45, 2.3),
         (0.06, 0.62, 0.45, 2.35), (-0.04, 0.6, 0.5, 2.25), (-0.12, 0.38, 0.9, 2.05), (-0.16, 0.24, 1.3, 1.9)]
    st_m = resample([(x * L, w, z0, z1) for x, w, z0, z1 in S], 30)
    # The skin's own glass (seen from the seats) stays inside the canopy laid over it.
    out = [striped("pod", st_m, col, glass=lambda x, a: 0.15 * L < x < 0.35 * L and math.sin(a) > 0.4),
           canopy(st_m, 0.135 * L, 0.365 * L, 0.2, col)]
    bz = 1.6
    boom = resample([(-0.15 * L, 0.26, bz - 0.26, bz + 0.26), (-0.32 * L, 0.18, bz - 0.18, bz + 0.18), (-0.46 * L, 0.12, bz - 0.12, bz + 0.12),
                     (-0.48 * L, 0.03, bz - 0.03, bz + 0.03)], 22)
    out.append(striped("boom", boom, col, n=12, e=1.0, inner=False))
    out.append(kit.prism("fin", [(-0.43 * L, bz), (-0.46 * L, bz + 1.3), (-0.5 * L, bz + 1.35), (-0.49 * L, bz - 0.3), (-0.45 * L, bz - 0.25)], -0.04, 0.04, col, M.get(RED), bev=0.01))
    out.append(kit.prism("fin_band", [(-0.455 * L, bz + 0.55), (-0.465 * L, bz + 0.95), (-0.485 * L, bz + 0.95), (-0.475 * L, bz + 0.55)], -0.045, 0.045, col, M.get(WHITE)))
    out.append(kit.plan_prism("stab", [(-0.42 * L, -1.0), (-0.39 * L, -1.0), (-0.39 * L, 1.0), (-0.42 * L, 1.0)], bz + 0.2, bz + 0.26, col, M.get(WHITE), bev=0.01))
    tc = (-0.485 * L, -0.2, bz + 0.85)
    out += tag(blade_set("tail_rotor", tc, 0.85, 0.14, 4, col, plane='XZ', thick=0.02), "tailrotor", tc)
    # A string of lights along the top of the boom, red, green and gold.
    lights = ["fh_red", "fh_green", "fh_gold"]
    for k in range(12):
        f = k / 11
        x = -0.16 * L + (-0.45 * L + 0.16 * L) * f
        r = 0.26 + (0.12 - 0.26) * f
        out.append(kit.lathe("bulb", [(-0.035, 0.0), (0.0, 0.035), (0.04, 0.0)], col, M.get(lights[k % 3]), n=5, axis='Z', at=(x, 0, bz + r + 0.02)))
    out.append(kit.tube("light_wire", [(-0.16 * L, 0, bz + 0.27), (-0.45 * L, 0, bz + 0.13)], 0.008, col, M.get("fh_green"), n=4))
    # Stub wings with striped rocket pods.
    out.append(kit.plan_prism("wings", [(0.06 * L, -1.55), (-0.04 * L, -1.55), (-0.06 * L, 1.55), (0.04 * L, 1.55)], 1.25, 1.35, col, M.get(WHITE), bev=0.02))
    for sd in (1, -1):
        y = sd * 1.25
        xs = [-0.07 * L + 0.14 * L * i / 6 for i in range(7)]
        for i in range(6):
            out.append(kit.lathe("pod_r", [(xs[i], 0.2), (xs[i + 1], 0.2)] if 0 < i else [(xs[0], 0.0), (xs[0], 0.2), (xs[1], 0.2)],
                                 col, M.get(RED if i % 2 else WHITE), n=12, axis='X', at=(0, y, 1.05), caps=False))
        out.append(kit.lathe("pod_nose", [(0.07 * L, 0.2), (0.08 * L, 0.12), (0.085 * L, 0.0)], col, M.get(RED), n=12, axis='X', at=(0, y, 1.05)))
    # Skids: candy canes, crooked up in front, sleigh bells hung along them.
    for sd in (1, -1):
        y = sd * 1.1
        out += banded("skid", [(-0.2 * L, y, 0.07), (0.27 * L, y, 0.07), (0.31 * L, y, 0.16), (0.32 * L, y, 0.32), (0.3 * L, y, 0.42), (0.27 * L, y, 0.36)], 0.05, col)
        for x in (0.2 * L, -0.08 * L):
            out.append(kit.tube("strut", [(x, y, 0.07), (x - 0.1, sd * 0.5, 0.6)], 0.045, col, M.get("trim"), n=6))
        for k in range(7):
            x = -0.15 * L + 0.4 * L * k / 6
            out.append(kit.tube("bell_strap", [(x, y, 0.07), (x, y + sd * 0.07, -0.0)], 0.01, col, M.get("leather_black"), n=4))
            out.append(kit.lathe("bell", [(-0.05, 0.0), (-0.025, 0.045), (0.025, 0.045), (0.05, 0.0)], col, M.get("brass"), n=6, axis='Y',
                                 at=(x, y + sd * 0.1, -0.02)))
    out += wreath(0.415 * L, 1.0, col)
    out.append(kit.lathe("turret", [(0.3, 0.0), (0.3, 0.22), (0.55, 0.2), (0.6, 0.0)], col, M.get("trim"), n=12, axis='Z', at=(0.36 * L, 0, 0)))
    for k in (-1, 0, 1):
        out.append(kit.tube("gun", [(0.36 * L, k * 0.04, 0.38), (0.36 * L + 1.3, k * 0.04, 0.38)], 0.025, col, M.get("steel"), n=6))
    mx = 0.06 * L
    out.append(kit.lathe("cowl", [(2.2, 0.7), (2.6, 0.5), (2.7, 0.0)], col, M.get(RED), n=14, axis='Z', at=(mx - 0.3, 0, 0)))
    out.append(kit.lathe("mast", [(2.55, 0.09), (3.05, 0.08)], col, M.get("steel"), n=10, axis='Z', at=(mx, 0, 0)))
    hub = (mx, 0, 3.1)
    rot = blade_set("rotor", hub, L * 0.42, 0.42, 4, col, phase=math.pi / 4)
    rot.append(kit.lathe("hub", [(3.0, 0.0), (3.0, 0.24), (3.18, 0.24), (3.2, 0.0)], col, M.get("fh_gold"), n=12, axis='Z', at=(mx, 0, 0)))
    out += tag(rot, "rotor", hub)
    return out + cockpit.build(vid, L, col)
