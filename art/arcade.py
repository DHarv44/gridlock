"""An amusement arcade's furniture (world/arcadeLayout.ts; the client places them, render/gameTables.ts).

The cabinet is a classic upright, its front toward -Y like the slot machine and the jukebox: a
black cabinet with side panels whose profile steps out at the control panel and back in under the
marquee, coloured T-moulding round the side edges (`arc_trim`, tinted per game by the client), the
monitor tilted back behind its bezel (`arc_screen`: the game's attract mode, drawn live), the lit
marquee over it (`arc_marquee`: the game's name), a control panel with a stick and two buttons, and
the coin door low on the front with its two lit coin slots. 0.66 m wide, 0.8 deep, 1.82 tall.

The board is the high-score board on the wall by the door: an LED panel in a black frame, its back on
the wall at +Y (`arc_board`: every cabinet's best, drawn live)."""
import math

import kit
import materials as M

W, D, H = 0.66, 0.80, 1.82
Y0, Y1 = -D / 2, D / 2

# The side profile (depth y, up z), front at -y: kick panel, control panel jutting out, the screen
# leaning back, the marquee hood, the top and the back.
PROFILE = [(Y1, 0.0), (Y1, H), (-0.33, H), (-0.33, 1.55), (-0.2, 1.52), (-0.27, 1.02),
           (-0.4, 0.99), (-0.4, 0.88), (-0.3, 0.84), (-0.3, 0.0)]


def side(col, x0, x1, mat, name):
    """The profile extruded across x0..x1 (turned so its first coordinate runs along Y)."""
    ob = kit.prism(name, PROFILE, -x1, -x0, col, mat)
    kit.place(ob, (0, 0, 0), (0, 0, math.pi / 2))
    return ob


def arcade_cabinet(col):
    hw = W / 2
    out = [side(col, -hw + 0.02, hw - 0.02, M.get("arc_body"), "body")]
    # The side panels, standing a little proud, and the T-moulding along their front edges.
    for s in (-1, 1):
        x0 = s * hw - (0.02 if s < 0 else 0)
        out.append(side(col, x0, x0 + 0.02, M.get("arc_body"), "panel"))
        xt = s * (hw + 0.004)
        out.append(kit.tube("trim", [(xt, y, z) for y, z in PROFILE[1:]], 0.008, col, M.get("arc_trim"), n=6, caps=True))
    # The monitor: a bezel and the glass, leaning back along the profile's screen line.
    lean = math.atan2(-0.2 - -0.27, 1.52 - 1.02)
    for name, x, t, z0, z1, mat in (("bezel", 0.27, 0.0, -0.02, 0.5, "lacquer"), ("screen", 0.185, -0.006, 0.02, 0.46, "arc_screen")):
        ob = kit.box(name, -x, x, t - 0.012, t, z0, z1, col, M.get(mat))
        kit.place(ob, (0, -0.268, 1.02), (-lean, 0, 0))
        out.append(ob)
    # The marquee under its hood, lit from behind.
    out.append(kit.box("marquee", -hw + 0.03, hw - 0.03, -0.345, -0.333, 1.58, 1.79, col, M.get("arc_marquee")))
    out.append(kit.box("hood", -hw + 0.02, hw - 0.02, -0.36, -0.33, 1.79, 1.82, col, M.get("arc_body")))
    # The control panel: a plate on top, a stick on the left, two buttons on the right.
    out.append(kit.box("cp_plate", -hw + 0.03, hw - 0.03, -0.39, -0.27, 0.985, 0.995, col, M.get("arc_trim")))
    out.append(kit.tube("stick", [(-0.12, -0.34, 0.995), (-0.12, -0.34, 1.07)], 0.007, col, M.get("chrome"), n=8))
    out.append(kit.lathe("knob", [(-0.02, 0.0), (-0.015, 0.016), (0.0, 0.02), (0.015, 0.016), (0.02, 0.0)], col, M.get("red"), n=12, axis='Z', at=(-0.12, -0.34, 1.085)))
    for x, mat in ((0.06, "red"), (0.13, "neon_amber")):
        out.append(kit.lathe("button", [(0.0, 0.019), (0.012, 0.019), (0.016, 0.0)], col, M.get(mat), n=14, axis='Z', at=(x, -0.33, 0.995)))
    # The coin door: a steel plate low on the front, two lit coin slots and a return cup.
    out.append(kit.box("coin_door", -0.14, 0.14, -0.312, -0.3, 0.34, 0.66, col, M.get("steel"), bev=0.004))
    for x in (-0.06, 0.06):
        out.append(kit.box("coin_slot", x - 0.025, x + 0.025, -0.318, -0.31, 0.56, 0.6, col, M.get("neon_amber")))
    out.append(kit.box("coin_cup", -0.04, 0.04, -0.322, -0.31, 0.4, 0.45, col, M.get("lacquer")))
    # A kick plate along the foot.
    out.append(kit.box("kick", -hw + 0.02, hw - 0.02, -0.305, -0.295, 0.0, 0.09, col, M.get("chrome")))
    # The screen's light on the floor in front of it (`arc_glow`: the client fades it out, in the game's colour).
    # (Just over the room's floor, whose top is 6 cm up.)
    out.append(kit.box("glow", -0.5, 0.5, -1.45, -0.32, 0.075, 0.077, col, M.get("arc_glow")))
    return out


def score_board(col):
    """The high-score board: a 1.4 x 0.85 m LED panel in a black frame, its middle 1.95 m up, its back
    on the wall at +Y, lit by its own panel."""
    PW, PH, ZC = 1.4, 0.85, 1.95
    out = [kit.box("frame", -PW / 2 - 0.04, PW / 2 + 0.04, -0.05, 0.06, ZC - PH / 2 - 0.04, ZC + PH / 2 + 0.04, col, M.get("arc_body"), bev=0.01)]
    out.append(kit.box("panel", -PW / 2, PW / 2, -0.058, -0.05, ZC - PH / 2, ZC + PH / 2, col, M.get("arc_board")))
    return out


MODELS = {"arcade_cabinet": arcade_cabinet, "score_board": score_board}
