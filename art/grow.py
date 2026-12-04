"""Grow gear (docs/GROW.md): the things players put down in their rooms. Metres, Z up, the front
toward -Y, each standing on the floor at the origin (the game's placing grid centres them).

pot_plastic: a black moulded plant pot (about 30 cm across, 34 cm tall): a tapered wall with two
moulded bands, a rolled rim, the inside wall down to a heaped fill of compost.
clamp_lamp: a clamp grow lamp as it stands clipped to that pot's back rim: a spring clamp, a
gooseneck up and over, and a spun reflector dome over a warm bulb, hanging over the pot's middle;
its cord runs off the back.
"""
import kit
import materials as M

# The pot: its rim's outer radius and height (the lamp clamps on there).
RIM_R, RIM_Z = 0.162, 0.34


def pot_plastic(col):
    wall = [
        (0.0, 0.0), (0.0, 0.112), (0.012, 0.118),            # the base, rounded at the foot
        (0.10, 0.126), (0.104, 0.130), (0.112, 0.130), (0.116, 0.127),   # a moulded band
        (0.20, 0.138), (0.204, 0.142), (0.212, 0.142), (0.216, 0.139),   # and another
        (0.305, 0.148),
        (0.31, 0.157), (0.325, RIM_R), (RIM_Z - 0.006, RIM_R - 0.001), (RIM_Z, 0.156),  # the rolled rim
        (RIM_Z - 0.004, 0.147), (0.30, 0.141), (0.27, 0.138),  # the inside wall down to the fill
    ]
    out = [kit.lathe("pot", wall, col, M.get("grow_pot"), n=28, axis='Z', caps=False)]
    # Compost heaped a little in the middle, settled at the wall.
    out.append(kit.lathe("soil", [(0.296, 0.0), (0.293, 0.06), (0.285, 0.11), (0.275, 0.139)], col, M.get("grow_soil"), n=28, axis='Z', caps=False))
    return out


def clamp_lamp(col):
    back = RIM_R - 0.004  # the rim's middle, at the back (+Y)
    out = []
    # The spring clamp over the rim: two jaws either side of the wall, a hinge block on top, the
    # squeeze handles sloping back and up.
    out.append(kit.box("jaw_out", -0.03, 0.03, back + 0.008, back + 0.022, RIM_Z - 0.07, RIM_Z + 0.012, col, M.get("grow_clamp"), bev=0.004))
    out.append(kit.box("jaw_in", -0.03, 0.03, back - 0.024, back - 0.010, RIM_Z - 0.06, RIM_Z + 0.012, col, M.get("grow_clamp"), bev=0.004))
    out.append(kit.box("hinge", -0.032, 0.032, back - 0.026, back + 0.024, RIM_Z + 0.006, RIM_Z + 0.03, col, M.get("grow_clamp"), bev=0.006))
    for x in (-0.018, 0.018):
        out.append(kit.tube("handle", [(x, back + 0.02, RIM_Z + 0.02), (x, back + 0.07, RIM_Z + 0.06), (x, back + 0.09, RIM_Z + 0.075)], 0.006, col, M.get("grow_clamp"), n=6))
    # The gooseneck: up off the hinge, then over toward the pot's middle.
    neck = [(0, back, RIM_Z + 0.03), (0, back, 0.55), (0, back - 0.005, 0.72), (0, back - 0.04, 0.84), (0, back - 0.1, 0.92), (0, 0.03, 0.965), (0, 0.0, 0.97)]
    out.append(kit.tube("neck", neck, 0.009, col, M.get("chrome"), n=8))
    # The reflector dome, open below, a bulb in it.
    top = 0.97
    dome = [(top, 0.0), (top - 0.004, 0.03), (top - 0.03, 0.075), (top - 0.07, 0.1), (top - 0.105, 0.112), (top - 0.11, 0.115),
            (top - 0.106, 0.108), (top - 0.07, 0.094), (top - 0.032, 0.068), (top - 0.008, 0.026), (top - 0.006, 0.0)]
    out.append(kit.lathe("shade", dome, col, M.get("grow_shade"), n=24, axis='Z', caps=False))
    out.append(kit.lathe("socket", [(top - 0.01, 0.022), (top - 0.045, 0.022)], col, M.get("grow_clamp"), n=12, axis='Z'))
    out.append(kit.lathe("bulb", [(top - 0.045, 0.0), (top - 0.045, 0.016), (top - 0.06, 0.03), (top - 0.08, 0.032), (top - 0.1, 0.02), (top - 0.106, 0.0)], col, M.get("grow_bulb"), n=14, axis='Z', caps=False))
    # The cord, off the clamp and down the back of the pot to the floor.
    cord = [(0.025, back + 0.02, RIM_Z + 0.02), (0.04, back + 0.05, RIM_Z - 0.02), (0.05, back + 0.07, 0.15), (0.06, back + 0.09, 0.012), (0.12, back + 0.2, 0.008)]
    out.append(kit.tube("cord", cord, 0.004, col, M.get("grow_clamp"), n=6))
    return out


MODELS = {"pot_plastic": pot_plastic, "clamp_lamp": clamp_lamp}
