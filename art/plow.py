"""The city's snow plow: a tandem-axle dump truck (truck.py's cab and chassis) with a reversible
blade on a push frame out front, a wing plow folded up on the right, plow lights on posts over the
hood, an amber light bar on the cab, and a salt spreader under the tailgate. Its own livery: the
Bayhaven Public Works orange, a white door panel and band with navy lettering.

Moving parts: the blade (anim `blade`, pivot on its mount: the game angles it and drops it while
it's working) and the spreader's disc (anim `spinner`, pivot on its shaft). The amber lamps are
material `beacon` (they flash while it works). `blade` in the look: how far it reaches ahead of the
bumper (m), its width and height."""
import math

import kit
import materials as M
import parts
import truck


def _truck_dims(dims, ahead):
    """The truck behind the blade: its own length, centered `ahead` / 2 back."""
    return dict(dims, length=dims["length"] - ahead)


def moldboard(col, x, w, h):
    """The blade: a curved moldboard (a quarter-round in section, rolling forward at the top), its
    steel cutting edge, ribs behind, and a plow marker at each end. Built straight across, its
    mount at (x, 0)."""
    out = []
    # The curl, in section (x forward, z up): hollow to the front, from the cutting edge back and up,
    # then forward again into the lip over the top that rolls the snow off to the side.
    sec = []
    n = 8
    for k in range(n):
        t = 2 * k / (n - 1) - 1
        sec.append((x + 0.42 - 0.3 * (1 - t * t) + 0.04 * max(0.0, t), 0.12 + h * (t + 1) / 2))
    rings = [[(px, y, pz) for px, pz in sec] for y in (w / 2, -w / 2)]
    v, f = kit.loft(rings, cap0=False, cap1=False, closed=False)
    face = kit.recalc(kit.mesh("moldboard", v, f, col, M.get("paint"), smooth=True, sharp=50))
    face.modifiers.new("Solid", 'SOLIDIFY').thickness = 0.04
    out.append(face)
    # Cutting edge (rubber-dark steel) along the bottom, end plates (shoes) at each side.
    out.append(kit.box("edge", x + 0.36, x + 0.46, -w / 2, w / 2, 0.02, 0.16, col, M.get("grille")))
    top = sec[-1]
    for sd in (1, -1):
        y = sd * w / 2
        side = [(x + 0.46, 0.02), (x + 0.46, 0.4), (top[0] + 0.02, top[1]), (x - 0.02, top[1] - 0.1), (x - 0.02, 0.1)]
        out.append(kit.prism("shoe", side, min(y, y - sd * 0.03), max(y, y - sd * 0.03), col, M.get("paint")))
        # A plow marker: a tall rod off each end with an orange ball, so the driver sees the corners.
        out.append(kit.tube("marker", [(x + 0.1, y - sd * 0.06, top[1]), (x + 0.1, y - sd * 0.06, top[1] + 0.75)], 0.012, col, M.get("trim"), n=5))
        out.append(kit.lathe("marker_tip", [(top[1] + 0.68, 0.0), (top[1] + 0.71, 0.035), (top[1] + 0.79, 0.035), (top[1] + 0.82, 0.0)], col, M.get("amber"), n=6, axis='Z', at=(x + 0.1, y - sd * 0.06, 0)))
    # Ribs behind the moldboard, and the A-frame's pivot plate.
    for k in range(5):
        y = -w / 2 + w * (k + 0.5) / 5
        out.append(kit.prism("rib", [(x - 0.05, 0.12), (x + 0.22, 0.12), (x + 0.08, h * 0.5), (x - 0.05, h * 0.85)], y - 0.025, y + 0.025, col, M.get("paint")))
    out.append(kit.box("pivot_plate", x - 0.25, x, -0.35, 0.35, 0.25, 0.6, col, M.get("underbody")))
    return out


def push_frame(col, x0, x1, W):
    """The push frame and lift: two arms from the bumper to the blade's pivot, a cross bar, and the
    lift ram standing up from it (fixed: the blade itself moves)."""
    out = []
    for sd in (1, -1):
        out.append(kit.box("arm", x1, x0, sd * 0.42 - 0.06, sd * 0.42 + 0.06, 0.38, 0.5, col, M.get("underbody")))
    out.append(kit.box("hitch", x0 - 0.12, x0 + 0.02, -W / 2 + 0.25, W / 2 - 0.25, 0.32, 0.78, col, M.get("underbody")))
    out.append(kit.tube("lift_ram", [(x0 + 0.05, 0, 0.78), (x1 + 0.35, 0, 1.05)], 0.05, col, M.get("chrome"), n=6))
    out.append(kit.box("tower", x0 - 0.1, x0 + 0.05, -0.12, 0.12, 0.7, 1.12, col, M.get("underbody")))
    return out


def plow_lights(col, x, z, W):
    """A pair of headlamps on posts above the hood, clear of the raised blade."""
    out = []
    for sd in (1, -1):
        y = sd * (W / 2 - 0.3)
        out.append(kit.tube("light_post", [(x, y, z - 0.45), (x, y, z)], 0.025, col, M.get("trim"), n=6))
        out.append(kit.box("lamp_case", x - 0.12, x + 0.08, y - 0.13, y + 0.13, z, z + 0.2, col, M.get("trim"), bev=0.02))
        out.append(kit.box("lamp", x + 0.08, x + 0.095, y - 0.1, y + 0.1, z + 0.03, z + 0.17, col, M.get("head")))
    return out


def dump_body(col, x0, x1, z0, W, H):
    """A steel dump body: tapered sides, a cab shield (headache rack) over the back of the cab, a
    tailgate, and the spreader's chute and disc under it. Returns (fixed, spinner)."""
    out = []
    zt = H - 0.55
    out.append(kit.box("floor", x1, x0, -W / 2 + 0.05, W / 2 - 0.05, z0, z0 + 0.1, col, M.get("paint")))
    for sd in (1, -1):
        y = sd * (W / 2 - 0.02)
        out.append(kit.box("side", x1, x0, min(y, y - sd * 0.06), max(y, y - sd * 0.06), z0, zt, col, M.get("paint"), bev=0.015))
        out.append(kit.box("top_rail", x1, x0 + 0.02, min(y, y - sd * 0.1), max(y + sd * 0.02, y - sd * 0.1), zt - 0.08, zt + 0.02, col, M.get("paint")))
        for k in range(4):
            xs = x1 + 0.2 + (x0 - x1 - 0.4) * k / 3
            out.append(kit.box("post", xs - 0.04, xs + 0.04, min(y, y + sd * 0.05), max(y, y + sd * 0.05), z0 + 0.05, zt, col, M.get("paint")))
        # Amber strobes at the back corners.
        out.append(kit.box("strobe", x1 - 0.06, x1 + 0.06, y - sd * 0.12 - 0.06, y - sd * 0.12 + 0.06, zt + 0.02, zt + 0.12, col, M.get("beacon"), bev=0.015))
    out.append(kit.box("front", x0 - 0.08, x0, -W / 2 + 0.02, W / 2 - 0.02, z0, zt + 0.2, col, M.get("paint")))
    # The cab shield, reaching forward over the cab's roof.
    out.append(kit.box("shield", x0, x0 + 0.85, -W / 2 + 0.05, W / 2 - 0.05, zt + 0.16, zt + 0.22, col, M.get("paint"), bev=0.01))
    out.append(kit.box("gate", x1 - 0.08, x1, -W / 2 + 0.03, W / 2 - 0.03, z0 + 0.05, zt - 0.02, col, M.get("paint"), bev=0.01))
    for k in range(3):
        z = z0 + 0.25 + k * (zt - z0 - 0.4) / 2
        out.append(kit.box("gate_rib", x1 - 0.12, x1 - 0.08, -W / 2 + 0.1, W / 2 - 0.1, z - 0.03, z + 0.03, col, M.get("paint")))
    # The spreader: a chute down from the tailgate and the spinning disc with its vanes below it.
    sx, sz = x1 - 0.35, z0 - 0.35
    out.append(kit.prism("chute", [(x1 - 0.1, z0 + 0.2), (x1 - 0.1, z0 - 0.05), (sx, sz + 0.12), (sx + 0.05, sz + 0.2)], -0.22, 0.22, col, M.get("steel")))
    out.append(kit.tube("shaft", [(sx, 0, sz + 0.12), (sx, 0, sz - 0.02)], 0.025, col, M.get("underbody"), n=6))
    spin = [kit.lathe("disc", [(sz - 0.03, 0.32), (sz, 0.3), (sz + 0.02, 0.05)], col, M.get("steel"), n=14, axis='Z', at=(sx, 0, 0))]
    for k in range(4):
        a = math.pi * k / 2
        c, s = math.cos(a), math.sin(a)
        spin.append(kit.tube("vane", [(sx + c * 0.06, s * 0.06, sz + 0.04), (sx + c * 0.29, s * 0.29, sz + 0.04)], 0.018, col, M.get("grille"), n=4))
    for o in spin:
        o["anim"], o["pivot"] = "spinner", (sx, 0.0, sz)
    return out, spin


def livery(col, cab_x, door_z, x0, x1, z0, H, W):
    """Bayhaven Public Works: a white panel on each door with the department's name, a white band
    with BAYHAVEN along the dump body, the truck's number on the cab shield's front."""
    out = []
    zt = H - 0.55
    for sd in (1, -1):
        y = sd * (W / 2 + 0.004)
        # The door's white panel and its lettering.
        out.append(kit.box("door_panel", cab_x - 0.45, cab_x + 0.35, min(y, y - sd * 0.006), max(y, y - sd * 0.006), door_z - 0.25, door_z + 0.25, col, M.get("white")))
        for k, (word, dz) in enumerate((("PUBLIC", 0.1), ("WORKS", -0.08))):
            out.append(parts.text("door_txt", word, 0.15, (cab_x - 0.05, y + sd * 0.004, door_z + dz), (math.pi / 2, 0, math.pi if sd > 0 else 0), col, "navy", depth=0.004))
        # A band along the body, and the city's name on it.
        out.append(kit.box("band", x1 + 0.1, x0 - 0.1, min(y, y + sd * 0.05), max(y, y + sd * 0.05), z0 + 0.35, z0 + 0.7, col, M.get("white")))
        # The name toward the back, clear of the wing folded up behind the cab.
        out.append(parts.text("body_txt", "BAYHAVEN", 0.28, (x1 + (x0 - x1) * 0.3, y + sd * 0.055, z0 + 0.525), (math.pi / 2, 0, math.pi if sd > 0 else 0), col, "navy", depth=0.004))
        out.append(kit.box("stripe", x1 + 0.1, x0 - 0.1, min(y, y + sd * 0.05), max(y, y + sd * 0.05), z0 + 0.28, z0 + 0.33, col, M.get("navy")))
    out.append(parts.text("number", "PW-12", 0.18, (x0 + 0.86, 0, zt + 0.1), (math.pi / 2, 0, math.pi / 2), col, "navy", depth=0.004))
    return out


def beacon_bar(col, x, z, W):
    """The amber light bar across the cab roof."""
    hw = W * 0.4
    return [kit.box("bar_base", x - 0.13, x + 0.13, -hw, hw, z, z + 0.05, col, M.get("trim"), bev=0.015),
            kit.box("bar_lamps", x - 0.11, x + 0.11, -hw + 0.03, hw - 0.03, z + 0.05, z + 0.14, col, M.get("beacon"), bev=0.02)]


def build(vid, st, dims, col):
    L, W, H = dims["length"], dims["width"], dims["height"]
    bl = st["blade"]
    ahead = bl["ahead"]
    td = _truck_dims(dims, ahead)
    # The truck, moved back to make room for the blade.
    objs, x_back = truck.cab(vid, st, td, col)
    rail_top = st["wheel"]["r"] * 0.85 + 0.24
    objs += truck.chassis(st, td, col, x_back + 0.4)
    # The body's floor clears the rear wheels' guards.
    z0 = max(rail_top + 0.02, 2 * st["wheel"]["r"] + 0.12)
    body, spin = dump_body(col, x_back - 0.08, -td["length"] / 2 + 0.05, z0, W, H)
    objs += body + spin
    # The subframe the body sits (and tips) on, down to the frame rails, and the hoist under its nose.
    for sd in (1, -1):
        y = sd * W * 0.3
        objs.append(kit.box("subframe", -td["length"] / 2 + 0.1, x_back - 0.12, y - 0.07, y + 0.07, rail_top - 0.02, z0, col, M.get("underbody")))
    objs.append(kit.tube("hoist", [(x_back - 0.4, 0, rail_top), (x_back - 0.4, 0, z0)], 0.09, col, M.get("chrome"), n=8))
    c = st["cab"]
    cab_front = td["length"] / 2
    objs += beacon_bar(col, x_back + c["len"] * 0.45, c["h"], W)
    objs += plow_lights(col, cab_front - 0.55, c["h"] * 0.62 + 0.45, W)
    objs += livery(col, x_back + c["len"] * 0.45, c["h"] * 0.55, x_back - 0.08, -td["length"] / 2 + 0.05, z0, H, W)
    # The wing plow, folded up against the right side behind the cab.
    wy = -(W / 2 + 0.08)
    # A wing: a long narrow moldboard standing on its heel, its leading end on a post at the cab's
    # back corner, braced to the body.
    w0, w1 = x_back - 2.1, x_back - 0.15
    objs.append(kit.prism("wing", [(w0, 0.55), (w1, 0.35), (w1, 1.25), (w0 + 0.15, 1.45)], wy - 0.05, wy + 0.02, col, M.get("paint"), bev=0.01))
    objs.append(kit.box("wing_edge", w0, w1, wy - 0.06, wy - 0.04, 0.35, 0.5, col, M.get("grille")))
    objs.append(kit.box("wing_post", w1 - 0.02, w1 + 0.12, wy + 0.02, wy + 0.12, 0.3, 1.5, col, M.get("underbody")))
    objs.append(kit.tube("wing_brace", [(w0 + 0.4, wy + 0.02, 1.2), (w0 + 0.7, wy + 0.25, z0 + 0.1)], 0.03, col, M.get("chrome"), n=5))
    shift = -ahead / 2
    truck._shift(objs, shift)
    # The push frame from the bumper to the blade's pivot, and the blade on it.
    bumper = cab_front + shift
    px = L / 2 - bl["depth"]
    objs += push_frame(col, bumper, px, W)
    blade = moldboard(col, px, bl["w"], bl["h"])
    for o in blade:
        o["anim"], o["pivot"] = "blade", (px, 0.0, 0.0)
    return objs + blade
