"""Horse-drawn sleighs (Bayhaven, on snow): the trailer behind a sleigh team (team.py with `bells`),
sized to the team's trailer spec, whose front edge is the hitch where the team's shafts or pole end.
Meters from the sleigh's center, x forward, Blender y to the left, z up. Nothing is `paint`: a
trailer is tinted with its team's coat color, so every color here is fixed.

body:
  cutter  a one-horse cutter: a red swell-sided tub on steel-shod runners that curl up in front to
          meet the shafts, a velvet seat for two with a lap robe, a high curved dash
  bob     a bobsled sleigh for rides: a green plank bed on two bobs (short runner pairs under
          bunks), the driver's bench up front with its lamps, two passenger benches with blankets
          over them, the pole socket in front

Seats (for the pack, sleigh space): cutter, two side by side on the cushion at x -0.52, y +/-0.22,
cushion top z 0.7; bob, the driver's bench at x 1.15 (top 1.05) and benches at x 0.2 and -0.9
(top 0.92), two each, y +/-0.33. Everything is static: the runners don't move."""
import math

import kit
import materials as M
from wagon_bodies import bench, footboard, lamp, plank_bed


def strip(centre, t):
    """A curved board seen from the side: the polyline `centre` [(x, z)] thickened by t."""
    outer, inner = [], []
    for i, (x, z) in enumerate(centre):
        a, b = centre[max(0, i - 1)], centre[min(len(centre) - 1, i + 1)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dz)
        nx, nz = -dz / n * t / 2, dx / n * t / 2
        outer.append((x + nx, z + nz))
        inner.append((x - nx, z - nz))
    return outer + inner[::-1]


def runner(path, y, col, r=0.02):
    return kit.tube("runner", [(x, y, z) for x, z in path], r, col, M.get("iron"), n=6)


# ---------------------------------------------------------------- cutter

def cutter(st, L, W, H, col):
    xe, ry = L / 2, st.get("runner_y", 0.4)
    red, lac, vel = M.get("coach_red"), M.get("lacquer"), M.get("sl_velvet")
    out = []
    # Runners: flat under the tub, a swan's-neck curl in front up to the shaft irons.
    curl = [(-xe + 0.02, 0.12), (-xe + 0.1, 0.03), (0.45, 0.03), (0.75, 0.1), (0.95, 0.28), (xe - 0.02, 0.5),
            (xe - 0.05, 0.66), (xe - 0.15, 0.72), (xe - 0.24, 0.66), (xe - 0.24, 0.58)]
    z0 = 0.34
    for sd in (1, -1):
        out.append(runner(curl, sd * ry, col))
        out.append(kit.box("shaft_iron", xe - 0.1, xe, sd * ry - 0.03, sd * ry + 0.03, 0.66, 0.73, col, M.get("iron")))
        for x in (-0.75, -0.05, 0.5):
            out.append(kit.tube("knee", [(x, sd * ry, 0.04), (x + 0.03, sd * (ry - 0.03), z0)], 0.016, col, M.get("iron"), n=5))
    for x in (-0.75, -0.05, 0.5):
        out.append(kit.box("beam", x - 0.03, x + 0.06, -ry - 0.02, ry + 0.02, z0 - 0.04, z0 + 0.01, col, M.get("wood_dark")))
    # The tub: swelled sides, high at the back where the seat is, dipping at the knees, rising to
    # the dash; its bottom curves up in front.
    xs = [-0.95, -0.72, -0.35, 0.05, 0.38, 0.6]
    zt = [0.98, 0.9, 0.7, 0.68, 0.74, 0.76]
    zb = [z0, z0, z0, z0, z0 + 0.05, z0 + 0.14]
    ht = [0.49, 0.53, 0.55, 0.54, 0.5, 0.45]
    hb = 0.36
    rings = [[(x, -t, top), (x, -hb, b + 0.06), (x, -hb + 0.06, b), (x, hb - 0.06, b), (x, hb, b + 0.06), (x, t, top)]
             for x, top, b, t in zip(xs, zt, zb, ht)]
    v, f = kit.loft(rings, closed=False)
    tub = kit.recalc(kit.mesh("tub", v, f, col, red, smooth=True, sharp=50))
    tub.modifiers.new("Solid", 'SOLIDIFY').thickness = 0.025
    out.append(tub)
    for sd in (1, -1):
        out.append(kit.tube("rim", [(x, sd * t, top) for x, top, t in zip(xs, zt, ht)], 0.018, col, lac, n=5))
        out.append(kit.tube("stripe", [(x, sd * (t * 0.82 + hb * 0.18 + 0.004), top * 0.82 + b * 0.18) for x, top, b, t in zip(xs, zt, zb, ht)],
                            0.006, col, M.get("brass"), n=4))
    out.append(kit.tube("rim", [(xs[0], -ht[0], zt[0]), (xs[0], ht[0], zt[0])], 0.018, col, lac, n=5))
    # The dash: a patent-leather board sweeping up and forward from the tub's nose, a brass rail on top.
    dash = [(0.58, 0.5), (0.66, 0.68), (0.75, 0.85), (0.83, 0.98), (0.87, 1.04)]
    out.append(kit.prism("dash", strip(dash, 0.03), -0.43, 0.43, col, M.get("leather_black"), bev=0.008))
    out.append(kit.tube("dash_rail", [(0.86, 0.43, 1.06), (0.88, 0.0, 1.07), (0.86, -0.43, 1.06)], 0.012, col, M.get("brass"), n=5))
    # The seat: a deep velvet cushion and a raked back, the lap robe over the knees and the side.
    out.append(kit.box("cushion", -0.78, -0.3, -0.47, 0.47, 0.56, 0.7, col, vel, bev=0.035, seg=2))
    out.append(kit.prism("seatback", [(-0.8, 0.68), (-0.74, 0.68), (-0.82, 1.02), (-0.89, 1.02)], -0.48, 0.48, col, vel, bev=0.02))
    robe = M.get("blanket_red")
    out.append(kit.prism("robe", [(-0.42, 0.72), (-0.3, 0.72), (-0.1, 0.4), (-0.16, 0.38), (-0.33, 0.68)], -0.44, 0.44, col, robe))
    out.append(kit.box("robe_side", -0.62, -0.2, 0.53, 0.57, 0.56, 0.75, col, robe))
    out.append(kit.box("robe_top", -0.62, -0.2, 0.3, 0.56, 0.7, 0.75, col, robe))
    for x in (-0.58, -0.24):
        out.append(kit.box("robe_stripe", x, x + 0.03, 0.299, 0.561, 0.62, 0.751, col, M.get("blanket_stripe")))
    return out


# ---------------------------------------------------------------- bob

def bob(xc, hl, ry, zk, col):
    """One bob: two short runners curled up in front, knees up to the bunk the bed rests on."""
    out = []
    path = [(xc - hl, 0.1), (xc - hl + 0.08, 0.03), (xc + hl - 0.25, 0.03), (xc + hl - 0.08, 0.1), (xc + hl, 0.24),
            (xc + hl - 0.02, zk - 0.02), (xc + hl - 0.1, zk + 0.02)]
    for sd in (1, -1):
        out.append(runner(path, sd * ry, col, r=0.024))
        for x in (xc - hl + 0.25, xc + hl - 0.35):
            out.append(kit.tube("knee", [(x, sd * ry, 0.05), (x, sd * ry, zk)], 0.022, col, M.get("wood_dark"), n=5))
    out.append(kit.box("bunk", xc - 0.08, xc + 0.08, -ry - 0.08, ry + 0.08, zk - 0.02, zk + 0.07, col, M.get("wood_dark"), bev=0.01))
    for x in (xc - hl + 0.25, xc + hl - 0.35):
        out.append(kit.box("rave", x - 0.04, x + 0.04, -ry, ry, zk - 0.06, zk - 0.02, col, M.get("wood_dark")))
    out.append(kit.tube("tie", [(xc + hl - 0.08, ry, zk), (xc + hl - 0.08, -ry, zk)], 0.022, col, M.get("iron"), n=5))
    return out


def bobsled(st, L, W, H, col):
    xe, ry, zk = L / 2, st.get("runner_y", 0.6), 0.38
    out = bob(0.95, 0.65, ry, zk, col) + bob(-1.0, 0.65, ry, zk, col)
    z0, hw = zk + 0.07, 0.74
    x0, x1 = -1.75, 1.55
    out += plank_bed(x0, x1, hw, z0, 0.32, col, "sl_green", planks=3, edge="coach_red")
    for sd in (1, -1):
        out.append(kit.tube("rail", [(x0, sd * (hw + 0.005), z0 + 0.38), (x1, sd * (hw + 0.005), z0 + 0.38)], 0.02, col, M.get("coach_red"), n=5))
    # The pole socket: hounds from the front bob's tie up to an iron socket at the front edge.
    for sd in (1, -1):
        out.append(kit.tube("hound", [(1.52, sd * 0.4, zk), (xe - 0.12, sd * 0.07, 0.68)], 0.025, col, M.get("iron"), n=5))
    out.append(kit.box("socket", xe - 0.18, xe, -0.08, 0.08, 0.63, 0.75, col, M.get("iron")))
    zb = z0 + 0.05
    out += footboard(1.36, 1.6, zb, 0.86, 0.62, col, "sl_green")
    out += bench(1.15, 1.05, 0.62, zb, col, seat="sl_velvet", frame="sl_green", back=0.26)
    for sd in (1, -1):
        out += lamp(1.3, sd * (hw + 0.08), 1.02, col)
        out.append(kit.tube("lamp_iron", [(1.3, sd * hw, 0.84), (1.3, sd * (hw + 0.08), 0.92)], 0.012, col, M.get("iron"), n=4))
    robes = ["blanket_red", "blanket_blue"]
    for i, x in enumerate((0.2, -0.9)):
        out += bench(x, 0.92, 0.66, zb, col, seat="sl_velvet", frame="sl_green", back=0.32, depth=0.42)
        # A blanket thrown over the bench back, hanging down behind it, and one over the side.
        xb = x - 0.21 - 0.02
        m = M.get(robes[i])
        out.append(kit.box("blanket", xb - 0.06, xb + 0.02, -0.5, 0.2, 0.86, 1.27, col, m, bev=0.01))
        sd = 1 if i == 0 else -1
        out.append(kit.box("blanket_side", x - 0.3, x + 0.1, sd * hw - 0.02 if sd > 0 else -hw - 0.03, sd * hw + 0.03 if sd > 0 else -hw + 0.02,
                           z0 + 0.12, z0 + 0.42, col, m))
        out.append(kit.box("blanket_stripe", x - 0.3, x + 0.1, (hw + 0.032) if sd > 0 else (-hw - 0.036), (hw + 0.036) if sd > 0 else (-hw - 0.032),
                           z0 + 0.3, z0 + 0.34, col, M.get("blanket_stripe")))
    return out


BODIES = {"cutter": cutter, "bob": bobsled}


def build(vid, st, dims, col):
    return BODIES[st["body"]](st, dims["length"], dims["width"], dims["height"], col)
