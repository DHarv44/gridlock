"""Helicopter cockpits (heli.py), seen from the pilot's seat in the game: the instrument panel with
its live face under a glare shield, the cyclic between the pilot's knees and the collective at their
left hand, pedals, the seats, a radio pedestal, and the pilot's eye. One layout per type in
specs/cabins.json (`kind: aircraft`): eye [x as a fraction of the length, y, z], floor height,
panel (x ahead of the eye, z0..z1, half-width w), cluster face size, seats; `pair` puts a seat
beside the pilot, `tandem` one that far ahead and `drop` lower (a gunship's gunner).
Tagged `interior` (shown only to the crew); the face is `dash_screen` (render/dashFace.ts). The cyclic
is the `steer`: it leans into a turn (half the road wheels' angle, about the stick's foot). The
radios' and the overhead panel's legends are `backlit`, lit at night.
Blender frame: x forward, y to the left, z up.
"""
import math

import cabin
import cabin_seats
import kit
import materials as M


def build(vid, L, col):
    c = cabin.layout(vid)
    if not c or c.get("kind") != "aircraft":
        return []
    ex, ey, ez = c["eye"][0] * L, c["eye"][1], c["eye"][2]
    fl = c["floor"]
    s, p, k = c["seats"], c["panel"], c["cluster"]
    rec = math.radians(s["recline"])
    ct, back = ez - 0.78, ex - 0.22
    h = ez - ct + 0.02
    out = [kit.box("cp_floor", back - 0.5, ex + p["x"] + 0.2, -0.7, 0.7, fl - 0.03, fl, col, M.get("cabin_dark"))]
    for y in ((ey, -ey) if c.get("pair") else (ey,)):
        out += sum(cabin_seats.chair(col, s["mat"], back, y, s["w"], s["depth"], ct, h, rec, fl, bolsters=s["kind"] == "bucket"), [])
    if c.get("tandem"):
        t, d = c["tandem"], c.get("drop", 0.5)
        out += sum(cabin_seats.chair(col, s["mat"], back + t, 0.0, s["w"], s["depth"], ct - d, h, rec, fl - d, bolsters=True), [])
    out += _panel(c, ex, ey, fl, col)
    out += _controls(ex, ey, ct, back, fl, col)
    out += _overhead(c, ex, ez, col)
    for o in out:
        o["anim"] = o.get("anim", "interior")
    note = kit.marker(vid + "_eye", (ex, ey, ez), col)
    note["eye"] = 1
    if c.get("tandem"):
        out.append(kit.seat_eye(1, (ex + c["tandem"], 0, ez - c.get("drop", 0.5)), col))
    return out + [note]


def _panel(c, ex, ey, fl, col):
    """Leaning back toward the crew, the live face in front of the pilot, a glare shield over it, and
    a radio pedestal down to the floor between the seats."""
    p, k = c["panel"], c["cluster"]
    px, z0, z1, w = ex + p["x"], p["z0"], p["z1"], p["w"]
    mat = M.get(p.get("mat", "cabin_dark"))
    out = [kit.prism("panel", [(px, z0), (px + 0.18, z0), (px + 0.22, z1 + 0.04), (px + 0.06, z1)], -w, w, col, mat, bev=0.01)]
    # The face on the panel's slope, in front of the pilot.
    t1 = 0.94
    t0 = max(0.05, t1 - k["h"] / (z1 - z0))

    def on(t, dx=0.0):
        return (px + 0.06 * t - 0.006 + dx, z0 + (z1 - z0) * t)
    out.append(kit.prism("cp_face", [on(t0), on(t1), on(t1, 0.005), on(t0, 0.005)], ey - k["w"] / 2, ey + k["w"] / 2, col, M.get("dash_screen")))
    out.append(kit.prism("glare", [(px + 0.06, z1), (px - 0.04, z1 + 0.015), (px - 0.04, z1 + 0.03), (px + 0.22, z1 + 0.05), (px + 0.22, z1 + 0.04)],
                         -w - 0.02, w + 0.02, col, M.get("cabin_dark"), bev=0.008))
    out.append(kit.box("pedestal", px - 0.45, px + 0.02, -0.12, 0.12, fl, z0 + 0.04, col, mat, bev=0.01))
    for i in range(4):
        z = z0 - 0.08 - i * 0.1
        x = px - 0.455 + i * 0.1
        out.append(kit.box("radio", x, x + 0.015, -0.1, 0.1, z - 0.035, z + 0.035, col, M.get("trim")))
        # Each radio's lit window and its row of buttons.
        out.append(kit.box("radio_lit", x - 0.004, x, -0.07, 0.0, z - 0.012, z + 0.018, col, M.get("backlit")))
        for k in range(3):
            y = 0.025 + k * 0.025
            out.append(kit.box("radio_key", x - 0.006, x, y - 0.008, y + 0.008, z - 0.01, z + 0.01, col, M.get("backlit")))
    return out


def _overhead(c, ex, ez, col):
    """The overhead panel over the crew's heads, between them: its rows of switches, lit."""
    x0, x1, z = ex + 0.05, ex + 0.55, ez + 0.2
    if c.get("tandem"):
        return []
    out = [kit.box("overhead", x0, x1, -0.16, 0.16, z, z + 0.05, col, M.get("cabin_dark"), bev=0.01)]
    for row in range(3):
        x = x0 + 0.08 + row * 0.15
        for k in range(5):
            y = -0.12 + k * 0.06
            # A toggle, and its lit legend just behind it.
            out.append(kit.box("ovh_toggle", x - 0.006, x + 0.006, y - 0.004, y + 0.004, z - 0.025, z, col, M.get("steel")))
            out.append(kit.box("ovh_legend", x - 0.04, x - 0.03, y - 0.016, y + 0.016, z - 0.003, z, col, M.get("backlit")))
    return out


def _controls(ex, ey, ct, back, fl, col):
    """The cyclic stick between the pilot's knees, the collective lever at their left, two pedals."""
    trim = M.get("trim")
    inward = 1.0 if ey < 0 else -1.0             # toward the middle of the cabin (Blender +y is left)
    stick = [kit.tube("cyclic", [(ex + 0.3, ey, fl), (ex + 0.36, ey, ct + 0.36)], 0.014, col, trim, n=6),
             kit.tube("cyc_grip", [(ex + 0.36, ey, ct + 0.36), (ex + 0.37, ey, ct + 0.48)], 0.022, col, M.get("tyre"), n=8),
             kit.box("cyc_trigger", ex + 0.38, ex + 0.395, ey - 0.01, ey + 0.01, ct + 0.4, ct + 0.44, col, M.get("red")),
             kit.lathe("cyc_boot", [(0.0, 0.05), (0.08, 0.02), (0.08, 0.0)], col, M.get("cabin_dark"), n=8, axis='Z', at=(ex + 0.3, ey, fl))]
    foot = (ex + 0.3, ey, fl)
    for o in stick:
        o["anim"], o["pivot"] = "steer", foot
    note = kit.marker("steer", foot, col)
    note["steer_axis"], note["steer_ratio"] = [1.0, 0.0, 0.0], 0.5
    out = stick + [note,
           kit.tube("collective", [(back + 0.05, ey + inward * 0.32, ct - 0.06), (ex + 0.22, ey + inward * 0.32, ct + 0.1)], 0.016, col, trim, n=6),
           kit.tube("coll_grip", [(ex + 0.22, ey + inward * 0.32, ct + 0.1), (ex + 0.33, ey + inward * 0.32, ct + 0.14)], 0.024, col, M.get("tyre"), n=8)]
    for sd in (1, -1):
        y = ey + sd * 0.12
        out.append(kit.box("pedal", ex + 0.78, ex + 0.84, y - 0.05, y + 0.05, fl + 0.04, fl + 0.24, col, trim, bev=0.01))
    return out
