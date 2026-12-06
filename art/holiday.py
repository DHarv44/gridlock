"""December: the town square's big decorated tree, a lit tree for a yard and a door wreath.

  xmas_tree   a 12 m fir in tiers, a gold garland spiraling up it, strings of bulbs in five colors
              (material role `bulb`: they light at night in their own color), red, gold and silver
              ornaments, a gold star on top, a red skirt with wrapped presents round the trunk and a
              low white fence round it all (9.6 m across), open at +X for the path in
  yard_tree   a 3 m fir with warm white bulbs and a few ornaments, for a front yard
  wreath      a door wreath with a red bow, 0.8 m across, its front toward +X, centered on the
              origin (hung on a door at the height the client gives it)

The trees stand on the origin."""
import math

import kit
import materials as M

BULBS = ("hl_bulb_red", "hl_bulb_gold", "hl_bulb_green", "hl_bulb_blue", "hl_bulb_warm")


def bulb(col, name, x, y, z, r, mat):
    return kit.lathe(name, [(-r, 0.0), (0.0, r), (r, 0.0)], col, M.get(mat), n=6, axis='Z', at=(x, y, z), smooth=True)


def fir(col, H, R, z0, tiers, n=18):
    """A fir's tiers of needles: each a drooping skirt over the one below, narrowing to the top."""
    out = []
    step = (H - z0) / (tiers + 0.6)
    for k in range(tiers):
        zb = z0 + k * step
        r = R * (1 - k / (tiers + 0.4))
        h = step * 1.75
        out.append(kit.lathe("tier", [(zb, r), (zb + 0.12 * step, r * 0.96), (zb + h * 0.55, r * 0.42), (zb + h, 0.0)], col, M.get("hl_needle"), n=n, axis='Z'))
    return out


def cone_r(z, H, R, z0):
    """How far out the needles reach at height z (the tiers' outline, a little in from their tips)."""
    return max(0.05, R * (1 - (z - z0) / (H - z0))) * 0.9


def spiral(H, R, z0, turns, n, phase=0.0, z_top=None):
    """Points up a spiral round the fir's outline."""
    z_top = z_top or H - 0.6
    pts = []
    for i in range(n):
        t = i / (n - 1)
        z = z0 + 0.3 + t * (z_top - z0 - 0.3)
        a = phase + t * turns * 2 * math.pi
        r = cone_r(z, H, R, z0) + 0.06
        pts.append((r * math.cos(a), r * math.sin(a), z))
    return pts


def star(col, z, R, mat):
    """A five-pointed star standing up, seen from every side: two crossed plates."""
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        r = R if i % 2 == 0 else R * 0.45
        pts.append((r * math.cos(a), r * math.sin(a)))
    out = []
    for name, ax in (("star_x", 0), ("star_y", 1)):
        t = 0.06
        v = []
        for d in (-t, t):
            for u, w in pts:
                v.append((d, u, z + w) if ax == 0 else (u, d, z + w))
        k = len(pts)
        f = [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
        out.append(kit.recalc(kit.mesh(name, v, f, col, M.get(mat))))
    return out


def present(col, x, y, a, w, d, h, paper, ribbon):
    """A wrapped box turned `a` about Z, with a ribbon round it both ways and a bow."""
    c, s = math.cos(a), math.sin(a)

    def rot_box(name, x0, x1, y0, y1, z0, z1, mat):
        ob = kit.box(name, x0, x1, y0, y1, z0, z1, col, M.get(mat))
        for vtx in ob.data.vertices:
            px, py = vtx.co.x, vtx.co.y
            vtx.co.x, vtx.co.y = x + px * c - py * s, y + px * s + py * c
        return ob
    rb = 0.06
    return [rot_box("box", -w / 2, w / 2, -d / 2, d / 2, 0, h, paper),
            rot_box("ribbon", -w / 2 - 0.01, w / 2 + 0.01, -rb, rb, 0, h + 0.01, ribbon),
            rot_box("ribbon", -rb, rb, -d / 2 - 0.01, d / 2 + 0.01, 0, h + 0.01, ribbon),
            kit.lathe("bow", [(h, 0.12), (h + 0.08, 0.1), (h + 0.12, 0.0)], col, M.get(ribbon), n=6, axis='Z', at=(x, y, 0))]


def xmas_tree(col):
    # The lowest boughs high enough to see the presents under them.
    H, R, z0 = 12.0, 4.0, 1.7
    out = [kit.lathe("trunk", [(0.0, 0.42), (z0 + 1.0, 0.3)], col, M.get("bark"), n=10, axis='Z'),
           kit.lathe("skirt", [(0.0, 1.9), (0.08, 1.85), (0.1, 0.0)], col, M.get("hl_red"), n=20, axis='Z')]
    out += fir(col, H, R, z0, 7)
    # A gold garland spiraling up, and two strings of bulbs between its turns.
    out.append(kit.tube("garland", spiral(H, R, z0, 4.5, 90), 0.07, col, M.get("hl_gold"), n=5))
    k = 0
    for phase in (math.pi * 0.45, math.pi * 1.45):
        for p in spiral(H, R, z0, 4.5, 70, phase):
            out.append(bulb(col, "bulb", p[0], p[1], p[2] - 0.04, 0.13, BULBS[k % len(BULBS)]))
            k += 1
    # Ornaments: on rings round the outline, the colors in turn.
    orn = ("hl_red", "hl_gold", "hl_silver")
    j = 0
    for ring in range(6):
        z = z0 + 0.9 + ring * 1.55
        n = max(4, int(cone_r(z, H, R, z0) * 3.2))
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * (ring % 2)) / n
            r = cone_r(z, H, R, z0) + 0.12
            out.append(kit.lathe("ornament", [(z - 0.22, 0.0), (z - 0.16, 0.15), (z, 0.22), (z + 0.16, 0.15), (z + 0.22, 0.0)], col, M.get(orn[j % 3]), n=8, axis='Z', at=(r * math.cos(a), r * math.sin(a), 0)))
            j += 1
    out += star(col, H + 0.35, 0.75, "hl_bulb_gold")
    # Presents round the trunk, on the skirt.
    for i, (a, w, d, h, paper, ribbon) in enumerate(((0.3, 0.8, 0.6, 0.5, "hl_red", "hl_gold"), (1.2, 0.6, 0.6, 0.7, "hl_green", "hl_red"),
                                                       (2.3, 1.0, 0.7, 0.45, "hl_white", "hl_red"), (3.3, 0.55, 0.55, 0.55, "hl_gold", "hl_green"),
                                                       (4.2, 0.9, 0.6, 0.6, "hl_silver", "hl_red"), (5.3, 0.7, 0.5, 0.4, "hl_red", "hl_white"))):
        r = 1.25 + 0.15 * (i % 2)
        out += present(col, r * math.cos(a), r * math.sin(a), a * 1.7, w, d, h, paper, ribbon)
    # The fence: white posts and two rails round it, open toward +X.
    FR, posts = 4.8, 24
    for i in range(posts):
        a = 2 * math.pi * (i + 0.5) / posts
        if math.cos(a) > 0.97:
            continue
        out.append(kit.box("post", -0.06, 0.06, -0.06, 0.06, 0, 0.95, col, M.get("hl_white")))
        ob = out[-1]
        for vtx in ob.data.vertices:
            vtx.co.x += FR * math.cos(a)
            vtx.co.y += FR * math.sin(a)
    gap = 0.26
    for z in (0.45, 0.85):
        pts = [(FR * math.cos(a), FR * math.sin(a), z) for a in [gap + (2 * math.pi - 2 * gap) * i / 40 for i in range(41)]]
        out.append(kit.tube("rail", pts, 0.035, col, M.get("hl_white"), n=5))
    return out


def yard_tree(col):
    H, R, z0 = 3.0, 1.05, 0.3
    out = [kit.lathe("trunk", [(0.0, 0.12), (z0 + 0.3, 0.09)], col, M.get("bark"), n=8, axis='Z')]
    out += fir(col, H, R, z0, 4, n=12)
    for p in spiral(H, R, z0, 3.5, 34):
        out.append(bulb(col, "bulb", p[0], p[1], p[2] - 0.02, 0.05, "hl_bulb_warm"))
    for i in range(8):
        a = i * 2.4
        z = z0 + 0.4 + (i / 8) * (H - z0 - 1.0)
        r = cone_r(z, H, R, z0) + 0.05
        out.append(kit.lathe("ornament", [(z - 0.08, 0.0), (z, 0.08), (z + 0.08, 0.0)], col, M.get(("hl_red", "hl_gold")[i % 2]), n=6, axis='Z', at=(r * math.cos(a), r * math.sin(a), 0)))
    out += star(col, H + 0.12, 0.2, "hl_bulb_warm")
    return out


def wreath(col):
    """A ring of needles hung flat on a door, its front toward +X, a bow at the bottom."""
    Rw, rt, n, m = 0.3, 0.07, 16, 6
    v, f = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(m):
            b = 2 * math.pi * j / m
            rr = Rw + rt * math.cos(b)
            v.append((rt * math.sin(b) + rt, rr * math.cos(a), rr * math.sin(a)))
    for i in range(n):
        for j in range(m):
            i2, j2 = (i + 1) % n, (j + 1) % m
            f.append((i * m + j, i2 * m + j, i2 * m + j2, i * m + j2))
    out = [kit.recalc(kit.mesh("wreath", v, f, col, M.get("hl_needle")))]
    for y0, y1 in ((0.02, 0.14), (-0.14, -0.02)):
        out.append(kit.box("bow", 0.14, 0.22, y0, y1, -0.36, -0.25, col, M.get("hl_red")))
    out.append(kit.box("bow_knot", 0.13, 0.23, -0.03, 0.03, -0.35, -0.26, col, M.get("hl_red")))
    for i in range(6):
        a = 2 * math.pi * (i + 0.5) / 6
        out.append(kit.lathe("berry", [(-0.03, 0.0), (0.0, 0.03), (0.03, 0.0)], col, M.get("hl_red"), n=5, axis='X', at=(0.2, Rw * math.cos(a), Rw * math.sin(a))))
    return out


MODELS = {"xmas_tree": xmas_tree, "yard_tree": yard_tree, "wreath": wreath}


def build(mid, col):
    return MODELS[mid](col)
