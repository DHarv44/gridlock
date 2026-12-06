"""The inside of an armored truck's crew box (armored.py), from the driver's seat: the armor's own
faces are one-sided and culled from inside, so this lines it in painted metal everywhere but its
windows (the glass decals), and fits a dash, cluster, wheel and seats from cabin.py to it, with
bench seats down the troop compartment. All `anim: interior` (shown only to the crew) but the
wheel (`steer`). Class and props from specs/cabins.json. Blender frame: x forward, y left, z up.
"""
import types

import cabin
import cabin_console
import cabin_dash
import cabin_props
import cabin_seats
import kit
import materials as M


class BoxFit:
    """cabin.Fit's fields for a box: the dash against the windshield's foot at the belt."""

    def __init__(self, vid, c, col, L, eye, xb, belt, z0, inner):
        import math
        self.car = types.SimpleNamespace(col=col, id=vid, L=L)
        self.c, self.eye = c, eye
        ex, _, ez = eye
        d = c["dash"]
        self.xc, self.top, self.floor, self.inner = xb - 0.03, belt - 0.02, z0 + 0.06, inner
        self.dx = min(0.6, max(0.3, self.xc - (ex + d.get("gap", 0.72))))
        self.xk = self.xc - self.dx * 0.55
        self.crest, self.base = self.top + d["crest"], self.top
        self.lip_x = self.xc - self.dx
        self.low = min(self.floor + 0.32, self.base - d["lip"] - 0.1)
        self.ct, self.back = ez - 0.78, ex - 0.22
        self.rec = math.radians(c["seats"]["recline"])
        self.seat_h = ez - self.ct + 0.02
        self.seat_top_x = self.back - self.seat_h * math.tan(self.rec) - 0.13
        self.arches = []

    def glass_z(self, x):
        return 99.0


def build(vid, col, L, H, hw, z0, xb, lean, belt, panes, windows):
    """`panes`: the windshield's two panes ((y0, y1), (z0, z1)) each side of the middle; `windows`:
    the side windows ((x0, x1), (z0, z1))."""
    c = cabin.layout(vid)
    if not c:
        return []
    (py0, py1), (pz0, pz1) = panes
    inner = hw - 0.08
    # The driver: left of the middle, looking through the left pane's lower part.
    ex = xb - lean * 0.5 - 0.75
    eye = (ex, (py0 + py1) / 2, pz0 + 0.2)
    f = BoxFit(vid, c, col, L, eye, xb, belt, z0, inner)
    out = cabin_dash.body(f) + cabin._cluster(f) + sum(cabin_seats.seats(f), [])
    if c.get("console"):
        out += sum(cabin_console.console(f, "military"), [])
    for p in c["props"]:
        out += cabin_props.PROPS[p](f)
    out += _lining(col, L, H, hw, z0, xb, lean, belt, panes, windows)
    out += _benches(col, c, xb, ex, L, z0, inner)
    for o in out:
        if "anim" not in o:
            o["anim"] = "interior"
    note = kit.marker(vid + "_eye", eye, col)
    note["eye"] = 1
    return out + cabin._wheel(f) + [note]


def _lining(col, L, H, hw, z0, xb, lean, belt, panes, windows):
    """Floor, roof, back wall, the front (leaning back like the armor) around its two panes, and the
    side walls around their windows."""
    metal, t = M.get("cabin_metal"), 0.04
    (py0, py1), (pz0, pz1) = panes
    x0, yw, top = -L / 2 + 0.06, hw - 0.04, H - 0.05
    out = [kit.box("floor", x0, xb, -yw, yw, z0, z0 + 0.06, col, M.get("cabin_dark")),
           kit.box("roof", x0, xb - lean, -yw, yw, top - t, top, col, M.get("headliner")),
           kit.box("back", x0, x0 + t, -yw, yw, z0, top, col, metal)]

    def front(za, zb, ya, yb):
        """A slab of the front wall from za to zb, across ya..yb, on the armor's lean."""
        def x(z):
            return xb - 0.05 - lean * max(0.0, (z - belt)) / max(0.01, H - belt)
        return kit.prism("front", [(x(za), za), (x(zb), zb), (x(zb) - t, zb), (x(za) - t, za)], ya, yb, col, metal)
    out += [front(belt - 0.02, pz0, -yw, yw), front(pz1, top, -yw, yw)]
    for ya, yb in ((-yw, -py1), (-py0, py0), (py1, yw)):
        out.append(front(pz0, pz1, ya, yb))
    # Side walls: the belt down is the dash's and the seats' business; above it, round each window.
    xs = sorted(windows, key=lambda w: w[0][0])
    for sd in (1, -1):
        ya, yb = sorted((sd * yw, sd * (yw - t)))
        out.append(kit.box("side_low", x0, xb, ya, yb, z0, belt, col, metal))
        cut = x0
        for (wx0, wx1), (wz0, wz1) in xs:
            out.append(kit.box("side", cut, wx0, ya, yb, belt, top, col, metal))
            out.append(kit.box("side_lo", wx0, wx1, ya, yb, belt, wz0, col, metal))
            out.append(kit.box("side_hi", wx0, wx1, ya, yb, wz1, top, col, metal))
            cut = wx1
        out.append(kit.box("side", cut, xb - lean, ya, yb, belt, top, col, metal))
    return out


def _benches(col, c, xb, ex, L, z0, inner):
    """Down both sides of the troop compartment behind the cab, facing in."""
    x1, x0 = ex - 0.75, -L / 2 + 0.2
    if x1 - x0 < 0.8:
        return []
    mat = M.get(c["seats"]["mat"])
    out = []
    for sd in (1, -1):
        y0, y1 = sorted((sd * (inner - 0.02), sd * (inner - 0.47)))
        out.append(kit.box("bench", x0, x1, y0, y1, z0 + 0.42, z0 + 0.5, col, mat, bev=0.02))
        b0, b1 = sorted((sd * (inner - 0.02), sd * (inner - 0.1)))
        out.append(kit.box("bench_back", x0, x1, b0, b1, z0 + 0.55, z0 + 1.05, col, mat, bev=0.02))
        out.append(kit.box("bench_leg", x0 + 0.1, x1 - 0.1, y0 + 0.05, y1 - 0.05, z0 + 0.06, z0 + 0.42, col, M.get("trim")))
    return out
