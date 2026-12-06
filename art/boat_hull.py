"""Hull helpers for the pleasure boats (boat.py, boat_cruiser.py): a vee hull on workhull.py's lines,
where it is at a given x and how wide at a given height, a cockpit sunk into it along its own
sections, rails, an outboard, nav lights, a wraparound windshield and walls with windows.
Blender frame: x forward, y to the left, z up."""
import math

import kit
import materials as M
import workhull


class Vee(workhull.H):
    """A planing hull: the working hull's lines with a sharper vee (a smaller `vee` exponent)."""
    def __init__(self, *a, vee=1.7, **k):
        super().__init__(*a, **k)
        self.vee = vee

    def section(self, t, n=2.6, m=9):
        return super().section(t, self.vee, m)


def t_at(h, x):
    return max(-1.0, min(1.0, (x - h.x0) / (h.L / 2)))


def at(h, x):
    """The hull's station t at x (-1 stern .. 1 bow), its half-breadth there, and the gunwale's z."""
    t = t_at(h, x)
    return t, h.breadth(t), h.top(t) + h.lift


def half(h, t, z, m=13):
    """The hull's half-breadth at station t, at height z over the keel line (inside its skin)."""
    pts = h.section(t, m=m)
    z -= h.lift
    for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
        if z0 <= z <= z1:
            return y0 + (y1 - y0) * ((z - z0) / (z1 - z0) if z1 > z0 else 1.0)
    return pts[-1][0] if z > pts[-1][1] else 0.0


def plan(h, x0, x1, inset, z=None, n=8):
    """The hull's plan from x0 to x1, `inset` in from its skin: at height z, or at the gunwale."""
    xs = [x0 + (x1 - x0) * k / n for k in range(n + 1)]
    side = [(x, max(0.02, (half(h, t_at(h, x), z) if z is not None else at(h, x)[1]) - inset)) for x in xs]
    return side + [(x, -y) for x, y in reversed(side)]


def well(h, body, x0, x1, inset, floor, col, liner="white", n=8):
    """Sink a cockpit into the hull from x0 to x1, down to `floor`: the cutter follows the hull's
    sections `inset` inside its skin, so the sides stay whole; the cut is lined in `liner`."""
    rings = []
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n
        t = t_at(h, x)
        top = h.top(t) + h.lift
        zs = [floor + (top - floor) * i / 4 for i in range(5)]
        side = [(max(0.02, half(h, t, z) - inset), z) for z in zs] + [(max(0.02, half(h, t, top) - inset), 9.0)]
        rings.append([(x, -y, z) for y, z in reversed(side)] + [(x, y, z) for y, z in side])
    v, f = kit.loft(rings, cap0=True, cap1=True, closed=True)
    kit.cut(body, kit.recalc(kit.mesh("well", v, f, col, M.get(liner))))
    return body


def rail(col, pts, posts, r=0.016, z=0.5):
    """A stainless rail along `pts` (x, y, z of its foot), `z` over them, on posts at every `posts`."""
    top = [(x, y, zz + z) for x, y, zz in pts]
    out = [kit.tube("rail", top, r, col, M.get("stainless"), n=6)]
    for k in list(range(0, len(pts), posts)) + ([len(pts) - 1] if (len(pts) - 1) % posts else []):
        x, y, zz = pts[k]
        out.append(kit.tube("stanchion", [(x, y, zz), (x, y, zz + z)], r * 0.8, col, M.get("stainless"), n=5))
    return out


def bow_rails(h, col, x0, inset=0.1, z=0.45):
    """The pulpit: a rail down each side of the foredeck from x0 toward the stem."""
    out = []
    xs = [x0 + (h.x(1.0) - 0.25 - x0) * k / 6 for k in range(7)]
    for s in (1, -1):
        pts = [(x, s * max(0.04, at(h, x)[1] - inset), at(h, x)[2]) for x in xs]
        out += rail(col, pts, 2, z=z)
    return out


def outboard(col, x, z, scale=1.0, cowl="trim"):
    """An outboard hung on the transom at x, z (its clamp): the cowling behind, the leg down to the
    cavitation plate, skeg and prop. Returns the parts and its steering pivot."""
    s = scale
    out = [kit.box("cowl", x - 0.5 * s, x - 0.08 * s, -0.2 * s, 0.2 * s, z - 0.05 * s, z + 0.38 * s, col, M.get(cowl), bev=0.08 * s, seg=3),
           kit.box("cowl_band", x - 0.505 * s, x - 0.075 * s, -0.205 * s, 0.205 * s, z - 0.02 * s, z + 0.02 * s, col, M.get("trim")),
           kit.box("leg", x - 0.32 * s, x - 0.16 * s, -0.06 * s, 0.06 * s, z - 0.75 * s, z - 0.05 * s, col, M.get("trim"), bev=0.03 * s),
           kit.box("cav_plate", x - 0.42 * s, x - 0.06 * s, -0.13 * s, 0.13 * s, z - 0.62 * s, z - 0.6 * s, col, M.get("trim")),
           kit.box("skeg", x - 0.3 * s, x - 0.22 * s, -0.012 * s, 0.012 * s, z - 0.95 * s, z - 0.7 * s, col, M.get("trim")),
           kit.lathe("prop_hub", [(-0.06 * s, 0.0), (-0.06 * s, 0.05 * s), (0.04 * s, 0.045 * s), (0.06 * s, 0.0)], col, M.get("steel"), n=10, axis='X',
                     at=(x - 0.37 * s, 0, z - 0.7 * s))]
    for k in range(3):
        a = 2 * math.pi * k / 3
        b = kit.box("blade", -0.02 * s, 0.02 * s, -0.012 * s, 0.012 * s, 0.03 * s, 0.13 * s, col, M.get("steel"))
        kit.place(b, (x - 0.37 * s, 0, z - 0.7 * s), (a, 0.3, 0))
        out.append(b)
    return out, (x - 0.12 * s, 0.0, z)


def nav_lights(h, col, x):
    """Red to port, green to starboard, on the hull's sides at x, under the rubbing strake."""
    t, b, z = at(h, x)
    return [kit.box("nav_port", x - 0.08, x + 0.04, b - 0.01, b + 0.075, z - 0.26, z - 0.2, col, M.get("tail")),
            kit.box("nav_stbd", x - 0.08, x + 0.04, -b - 0.075, -b + 0.01, z - 0.26, z - 0.2, col, M.get("green"))]


def screen(col, x, y, z, rise, back, ends):
    """A wraparound windshield on the gunwale: the middle pane across ±y at x, the side panes back to
    the `ends` (x, y) either side; `rise` tall, leaning `back`, a chrome frame along the top."""
    ex, ey = ends
    base = [(ex, -ey), (x, -y), (x, y), (ex, ey)]
    top = [(bx - back, by * 0.96) for bx, by in base]
    v = [(bx, by, z) for bx, by in base] + [(tx, ty, z + rise) for tx, ty in top]
    f = [(i, i + 1, 5 + i, 4 + i) for i in range(3)]
    g = kit.recalc(kit.mesh("windshield", v, f, col, M.get("glass")))
    g.modifiers.new("Solid", 'SOLIDIFY').thickness = 0.012
    out = [g, kit.tube("screen_top", [(tx, ty, z + rise) for tx, ty in top], 0.014, col, M.get("chrome"), n=6)]
    for (bx, by), (tx, ty) in zip(base, top):
        out.append(kit.tube("screen_post", [(bx, by, z), (tx, ty, z + rise)], 0.012, col, M.get("chrome"), n=5))
    return out


def side_wall(name, x0, x1, y0, y1, za, zb, holes, col, mat):
    """A wall along x (x0..x1), y0..y1 thick, za..zb, with window holes [(x0, x1, z0, z1)]."""
    out = []
    zs = sorted({za, zb} | {z for hl in holes for z in hl[2:]})
    for z0, z1 in zip(zs, zs[1:]):
        cut = sorted((hl[0], hl[1]) for hl in holes if hl[2] <= z0 and z1 <= hl[3])
        x = x0
        for h0, h1 in cut + [(x1, x1)]:
            if h0 - x > 0.005:
                out.append(kit.box(name, x, h0, y0, y1, z0, z1, col, mat))
            x = h1
    return out
