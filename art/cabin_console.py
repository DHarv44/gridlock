"""The rest of a cabin's furniture (cabin.py), fitted by its `Fit`: the floor's carpet, the center
console with the shifter, the handbrake lever and the cupholders, the pedals in the driver's
footwell and the sun visors. Each returns (coarse, detail), as cabin_seats.py does.

The shifter goes by the dash kind: an automatic's lever in a gate (economy, standard, luxury), a
short stick in a boot (sport, classic with a console), a rotary knob (hyper). A car without a
console (a bench seat) shifts on the column instead. Pedals: brake and gas; a clutch too where
the stick is.
"""
import kit
import materials as M

STICK = ("sport", "classic")


def floor(f):
    """The carpet from the footwells back under the seats, wall to wall."""
    col, L = f.car.col, f.car.L
    x0, x1 = f.rear * L + 0.05, f.xc - 0.02
    return [kit.box("carpet", x0, x1, -f.inner, f.inner, f.floor - 0.03, f.floor, col, M.get("cabin_carpet"))], []


def console(f, kind):
    """Between the front seats, from the stack back past the seats' fronts: the tunnel, its armrest
    lid, the shifter, the handbrake, two cupholders."""
    col, d = f.car.col, f.c["dash"]
    ex, fl = f.eye[0], f.floor
    x1 = f.xc - f.dx * 0.9
    x0 = ex - 0.32
    top = fl + 0.3
    mat = M.get(d["mat"])
    coarse = [kit.box("console", x0, x1, -0.11, 0.11, fl, top, col, mat, bev=0.02)]
    detail = [kit.box("console_lid", x0 - 0.02, x0 + 0.14, -0.1, 0.1, top, top + 0.06, col, M.get(f.c["doors"]["arm"]), bev=0.02),
              kit.box("console_top", x0 + 0.16, x1 - 0.02, -0.095, 0.095, top, top + 0.012, col, M.get("cabin_dark"))]
    # The shifter, a hand's reach ahead of the seat's front.
    sx = ex + 0.12
    if kind == "hyper":
        detail.append(kit.lathe("selector", [(0.0, 0.035), (0.03, 0.035), (0.035, 0.028), (0.035, 0.0)], col, M.get("chrome"), n=16, axis="Z", smooth=False, at=(sx, 0, top)))
    elif kind in STICK:
        detail.append(kit.lathe("boot", [(0.0, 0.05), (0.05, 0.035), (0.09, 0.015)], col, M.get("cabin_dark"), n=10, axis='Z', at=(sx, 0, top), caps=False))
        detail.append(kit.tube("shifter", [(sx, 0, top + 0.05), (sx - 0.02, 0, top + 0.17)], 0.008, col, M.get("chrome"), n=6))
        detail.append(kit.lathe("knob", [(-0.022, 0.0), (-0.02, 0.018), (0.0, 0.024), (0.02, 0.018), (0.022, 0.0)], col,
                                M.get("trim" if kind == "sport" else "white"), n=12, axis='Z', at=(sx - 0.02, 0, top + 0.19)))
    else:
        # An automatic's lever in its gate, the PRND plate beside it.
        detail.append(kit.box("gate", sx - 0.09, sx + 0.05, -0.045, 0.045, top + 0.012, top + 0.02, col, M.get("trim")))
        detail.append(kit.box("gate_slot", sx - 0.08, sx + 0.04, -0.008, 0.008, top + 0.019, top + 0.022, col, M.get("head_unit")))
        detail.append(kit.box("prnd", sx - 0.08, sx + 0.04, 0.025, 0.04, top + 0.02, top + 0.023, col, M.get("backlit")))
        detail.append(kit.box("shifter", sx - 0.03, sx - 0.01, -0.012, 0.012, top + 0.02, top + 0.13, col, M.get("trim")))
        detail.append(kit.box("shift_knob", sx - 0.05, sx + 0.01, -0.025, 0.025, top + 0.12, top + 0.175, col, M.get("cabin_dark"), bev=0.01))
    # The handbrake beside it on the driver's side, lying back along the tunnel: its own part
    # (`hbrake`), pivoting at its foot, so the game pulls it up while you hold the handbrake.
    # Its foot just behind the shifter's gate, its grip ahead of the armrest lid.
    fx, hy = ex + 0.02, 0.06
    detail.append(kit.box("handbrake_boot", fx - 0.08, fx + 0.01, hy - 0.025, hy + 0.025, top, top + 0.015, col, M.get("cabin_dark")))
    lever = kit.prism("handbrake", [(fx, top + 0.005), (fx - 0.16, top + 0.055), (fx - 0.17, top + 0.035), (fx - 0.02, top - 0.005)],
                      hy - 0.014, hy + 0.014, col, M.get("trim"), bev=0.006)
    # Its grip in the armrest's trim, the chrome release button at the end, so it reads from the seat.
    grip = kit.prism("handbrake_grip", [(fx - 0.08, top + 0.034), (fx - 0.162, top + 0.059), (fx - 0.174, top + 0.033), (fx - 0.08, top + 0.007)],
                     hy - 0.017, hy + 0.017, col, M.get(f.c["doors"]["arm"]), bev=0.006)
    button = kit.box("handbrake_button", fx - 0.182, fx - 0.172, hy - 0.007, hy + 0.007, top + 0.038, top + 0.05, col, M.get("chrome"))
    for o in (lever, grip, button):
        o["anim"], o["pivot"] = "hbrake", (fx - 0.01, hy, top)
        detail.append(o)
    # Two cupholders ahead of the shifter.
    for cy in (-0.045, 0.045):
        detail.append(kit.lathe("cupholder", [(0.0, 0.034), (0.004, 0.034), (0.004, 0.0)], col, M.get("head_unit"), n=12, axis="Z", smooth=False, at=(sx + 0.13, cy, top + 0.012)))
    return coarse, detail


def column_shift(f):
    """A column shifter's stalk off the right of the steering column (a bench-seat car)."""
    col, wd = f.car.col, f.c["wheel"]
    ex, ey, ez = f.eye
    hx, hz = min(ex + wd["reach"], f.lip_x - 0.06) + 0.12, ez - wd["drop"] - 0.06
    return [], [kit.tube("column_shift", [(hx, ey - 0.04, hz), (hx - 0.08, ey - 0.2, hz + 0.03)], 0.007, col, M.get("chrome"), n=6),
                kit.lathe("column_knob", [(-0.015, 0.0), (0.0, 0.014), (0.015, 0.0)], col, M.get("white"), n=8, axis='Y', at=(hx - 0.09, ey - 0.215, hz + 0.03))]


def pedals(f, kind):
    """In the driver's footwell under the dash: the brake and the gas, a clutch by a stick shift,
    a dead pedal for the left foot."""
    col, ey, fl = f.car.col, f.eye[1], f.floor
    x = min(f.xc - 0.12, f.xk - 0.05)
    out = []
    pads = [(ey - 0.1, 0.09, 0.06, "trim"), (ey + 0.02, 0.07, 0.05, "trim")]  # gas (inboard is -y), brake
    if kind in STICK:
        pads.append((ey + 0.13, 0.06, 0.05, "trim"))
    for y, h, w, m in pads:
        out.append(kit.box("pedal", x - 0.02, x, y - w / 2, y + w / 2, fl + 0.08, fl + 0.08 + h, col, M.get(m), bev=0.005))
        out.append(kit.tube("pedal_arm", [(x - 0.005, y, fl + 0.08 + h - 0.01), (x + 0.12, y, fl + 0.38)], 0.008, col, M.get("trim"), n=6))
    out.append(kit.box("dead_pedal", x - 0.08, x + 0.04, ey + 0.2, ey + 0.27, fl, fl + 0.07, col, M.get("cabin_dark")))
    return [], out


def visors(f):
    """Two sun visors folded up against the headliner at the top of the windshield, on their
    hinges."""
    col, car = f.car.col, f.car
    xs = f.atop * car.L - 0.04
    z = f.roof_a - 0.035
    out = []
    for sd in (1, -1):
        y0, y1 = sorted((sd * 0.05, sd * (f.inner - 0.08)))
        out.append(kit.box("visor", xs - 0.17, xs, y0, y1, z - 0.025, z, col, M.get("headliner"), bev=0.008))
        yh = sd * (f.inner - 0.1)
        out.append(kit.box("visor_hinge", xs - 0.02, xs, yh - 0.02, yh + 0.02, z, z + 0.02, col, M.get("trim")))
    return [], out
