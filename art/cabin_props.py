"""A cabin's props by name (cabins.json `props`, per class or per vehicle): each takes the cabin's
`Fit` (cabin.py) and returns its objects. Verbs only: which vehicle gets which is the JSON's call.

  partition  a framed screen behind the front seats (taxi, limo; the clear panel itself isn't
             drawn), seen from outside, a cage's bars too
  cage       the same with steel bars (police)
  meter      a fare meter on the dash
  mdt        a laptop on a pole mount by the console (police, federal)
  farebox    the fare box on its post at the door (bus)
  rows       pairs of seats either side of an aisle, down the length (bus): seen from outside too
  bay, grab, poles, shield: the working cabins' (cabin_props_work.py)
  radio, lounge, freezer, shelves: the signature vehicles' (cabin_props_sig.py)
  sleeper, stopsign, packer, plowctl: the working rigs' (cabin_props_rig.py)
A prop returns its objects (the detail, seen from the seat), or (coarse, detail).
  bulkhead   a wall behind the seats with a grille at head height (vans, trucks: the load space)
  switches   a panel of toggles and a radio set in the dash (military)
  chrome     a chrome strip along the dash's lip (classic)
  wood       a wood strip along the dash's face (luxury)
"""
import cabin_props_rig
import cabin_props_sig
import cabin_props_work
import cabin_seats
import kit
import materials as M


def _screen_outline(f):
    """Behind the front seats' tops: (x, half-width at the belt, belt z, half-width under the roof,
    roof z), kept inside the side glass's lean so nothing shows through it from outside."""
    car = f.car
    x = f.seat_top_x - 0.06
    belt = car.zt(x / car.L) - car.cr
    roof = car.roof_at(x / car.L) - 0.06
    yb = f.inner - 0.03
    yr = min(yb, car.s["cabin"].get("roof_w", 0.8) * car.hw * 0.85 - 0.05)
    return x, yb, belt, yr, roof


def _frame(f, bars=0.0):
    """(coarse, detail): the panel and frame show through the side glass from outside, a cage's bars
    too; the pay tray only from the seat."""
    col = f.car.col
    x, yb, belt, yr, roof = _screen_outline(f)
    out = [kit.box("partition", x - 0.02, x, -yb, yb, f.ct + 0.1, belt, col, M.get("cabin_dark"), bev=0.006)]
    out.append(kit.tube("pt_frame", [(x, -yb, belt), (x, -yr, roof), (x, yr, roof), (x, yb, belt)], 0.014, col, M.get("trim"), n=6))
    out.append(kit.tube("pt_rail", [(x, -yb, belt), (x, yb, belt)], 0.016, col, M.get("trim"), n=6))
    if bars:
        n = int(2 * yr / bars)
        for i in range(1, n):
            y = -yr + i * (2 * yr / n)
            out.append(kit.tube("pt_bar", [(x, y, belt), (x, y, roof)], 0.006, col, M.get("steel"), n=5))
        return out, []
    # The pay tray, in the middle at the belt.
    return out, [kit.box("pt_tray", x - 0.03, x + 0.08, -0.14, 0.14, belt - 0.02, belt + 0.03, col, M.get("steel"), bev=0.006)]


def partition(f):
    return _frame(f)


def cage(f):
    return _frame(f, bars=0.09)


def meter(f):
    """On the dash top in the middle, its digits toward the driver."""
    col = f.car.col
    x, z = f.xk - 0.03, f.crest
    return [kit.box("meter", x - 0.06, x + 0.06, -0.11, 0.05, z, z + 0.06, col, M.get("cabin_dark"), bev=0.006),
            kit.box("meter_face", x - 0.064, x - 0.058, -0.095, 0.035, z + 0.02, z + 0.045, col, M.get("red"))]


def mdt(f):
    """A laptop on a pole from the console's front, its screen turned toward the driver."""
    col = f.car.col
    ex, ey, ez = f.eye
    px, py = ex + 0.4, 0.06
    z1 = ez - 0.42
    out = [kit.tube("mdt_pole", [(px, py, f.floor + 0.25), (px, py, z1 - 0.02)], 0.018, col, M.get("steel"), n=6),
           kit.box("mdt_base", px - 0.13, px + 0.11, py - 0.14, py + 0.16, z1 - 0.025, z1, col, M.get("cabin_dark"), bev=0.006)]
    # The lid, standing up at the base's front edge and leaning back toward the seat.
    lid = [(px + 0.11, z1), (px + 0.14, z1 + 0.2), (px + 0.125, z1 + 0.2), (px + 0.095, z1)]
    out.append(kit.prism("mdt_lid", lid, py - 0.14, py + 0.16, col, M.get("cabin_dark"), bev=0.004))
    out.append(kit.prism("mdt_screen", [(px + 0.093, z1 + 0.015), (px + 0.121, z1 + 0.185), (px + 0.118, z1 + 0.185), (px + 0.09, z1 + 0.015)],
                         py - 0.125, py + 0.145, col, M.get("mdt_screen")))
    return out


def farebox(f):
    """At the driver's right, by the door: a steel box on a post with a lit coin slot."""
    col = f.car.col
    ex, ey, _ = f.eye
    x, y = ex + 0.25, ey - 0.6
    z = f.floor + 0.85
    return [kit.tube("fb_post", [(x, y, f.floor), (x, y, z)], 0.04, col, M.get("steel"), n=8),
            kit.box("farebox", x - 0.13, x + 0.13, y - 0.11, y + 0.11, z, z + 0.38, col, M.get("stainless"), bev=0.015),
            kit.box("fb_slot", x - 0.135, x - 0.13, y - 0.05, y + 0.05, z + 0.26, z + 0.31, col, M.get("amber"))]


def rows(f):
    """Pairs of seats down both sides from behind the driver to the back, an aisle between them; the
    door side starts a door's width further back."""
    car = f.car
    col, s = car.col, f.c["seats"]
    pitch, w = 0.82, 0.42
    ct, h = f.floor + 0.45, 0.62
    coarse, detail = [], []
    end = f.rear * car.L + 0.45
    for side in (1, -1):
        x = f.back - (0.9 if side > 0 else 1.9)
        while x - 0.5 > end:
            # No pair on a wheelhouse: the space over the wheel is left as luggage room.
            if any(a[0] - 0.4 < x < a[1] + 0.04 for a in f.arches):
                x -= pitch
                continue
            for k in (0, 1):
                y = side * (f.inner - 0.04 - w / 2 - k * w)
                c, d = cabin_seats.chair(col, s.get("rows", "cabin_cloth"), x, y, w - 0.02, 0.46, ct, h, 0.2, f.floor, headrest=False, plain=True)
                coarse += c
                detail += d
            x -= pitch
    # The seats show through the windows from outside, with the riders in them.
    return coarse, detail


def bulkhead(f):
    """A wall right across behind the seats, solid to the belt and a grille of bars above it."""
    car = f.car
    col = car.col
    x = f.seat_top_x - 0.12
    belt = car.zt(x / car.L) - car.cr
    roof = car.roof_at(x / car.L) - 0.04
    yb = f.inner - 0.01
    out = [kit.box("bulkhead", x - 0.03, x, -yb, yb, f.floor, belt + 0.1, col, M.get("cabin"), bev=0.01)]
    _, _, _, yr, _ = _screen_outline(f)
    out.append(kit.box("bh_top", x - 0.03, x, -yr, yr, roof - 0.12, roof, col, M.get("cabin"), bev=0.01))
    n = 14
    for i in range(1, n):
        y = -yr + i * (2 * yr / n)
        out.append(kit.tube("bh_bar", [(x - 0.015, y, belt + 0.1), (x - 0.015, y, roof - 0.12)], 0.007, col, M.get("steel"), n=5))
    return out


def switches(f):
    """In the dash's middle: a panel of toggles over a radio set with its handset."""
    col = f.car.col
    x = f.lip_x + 0.02
    z0 = f.base - f.c["dash"]["lip"] - 0.02
    out = [kit.box("sw_panel", x - 0.04, x, -0.2, 0.08, z0 - 0.16, z0, col, M.get("cabin_dark"), bev=0.006)]
    for i in range(6):
        for j in range(2):
            y, z = -0.17 + i * 0.045, z0 - 0.05 - j * 0.06
            out.append(kit.tube("toggle", [(x - 0.04, y, z), (x - 0.075, y, z + 0.01)], 0.004, col, M.get("steel"), n=5))
    if z0 - 0.2 > f.floor + 0.42:
        out.append(kit.box("radio", x - 0.2, x - 0.02, -0.2, 0.08, f.floor + 0.32, z0 - 0.2, col, M.get("olive"), bev=0.01))
    out.append(kit.box("handset", x - 0.24, x - 0.2, -0.16, -0.08, z0 - 0.3, z0 - 0.22, col, M.get("trim"), bev=0.008))
    return out


def _strip(f, mat, z):
    return [kit.box("strip", f.lip_x - 0.004, f.lip_x + 0.006, -f.inner + 0.02, f.inner - 0.02, z - 0.018, z + 0.018, f.car.col, M.get(mat), bev=0.004)]


def chrome(f):
    return _strip(f, "chrome", f.base - f.c["dash"]["lip"] * 0.6)


def wood(f):
    return _strip(f, "wood_dark", f.base - f.c["dash"]["lip"] * 0.45)


PROPS = {"partition": partition, "cage": cage, "meter": meter, "mdt": mdt, "farebox": farebox, "rows": rows,
         "bulkhead": bulkhead, "switches": switches, "chrome": chrome, "wood": wood}
for _m in (cabin_props_work, cabin_props_sig, cabin_props_rig):
    PROPS.update(_m.PROPS)
