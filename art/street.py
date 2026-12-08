"""Street furniture a car can knock over (packs streetProps: the client draws these in place of the
box parts, render/breakables.ts): lamp post, fire hydrant, trash can, newspaper box, mailbox.

Each stands at the origin on the sidewalk, sized to its pack entry, with +X out toward the road and
Z up. A lamp's head hangs where the pack's lamp part is (2.1 m out, 6.6 m up): the night glow and the
light are put there (render/lampLight.ts). Its lens is material `st_lens` (role `lamp`)."""
import math

import kit
import materials as M


# The city has thousands of these (1,577 lamps, 875 bins, 515 hydrants), each in both the main pass
# and the sun's shadows, and they are small on screen from every view: each is kept to ~150-200
# triangles, the shape read by its outline, not its bolts (docs/PERF-BASELINE.md, finding 4).


def lamp(col):
    """AAA tapered steel street lamp on a flanged cast base, curved davit arm, and cobra-head luminaire."""
    iron, galv, dark = M.get("st_iron"), M.get("st_galv"), M.get("st_liner")
    # Stepped bolted base flange, pedestal, tapered pole, arm collar, and finial cap (smooth n=8 for 1,577-lamp budget).
    pole_prof = [
        (0.0, 0.25), (0.05, 0.25), (0.07, 0.19), (0.45, 0.145), (0.54, 0.115),
        (6.22, 0.068), (6.36, 0.088), (6.48, 0.072), (6.74, 0.068), (6.83, 0.0),
    ]
    out = [kit.lathe("pole", pole_prof, col, iron, n=8, axis='Z', caps=False)]
    out.append(kit.box("hatch", -0.122, -0.092, -0.052, 0.052, 0.68, 0.96, col, dark))
    # Smooth curved davit arm rising out of the upper collar and sweeping out over the street.
    pts = [(0.0, 0.0, 6.36)]
    for k in range(1, 6):
        a = (math.pi / 2) * (k / 5.0)
        pts.append((0.68 - 0.68 * math.cos(a), 0.0, 6.36 + 0.56 * math.sin(a)))
    pts.extend([(1.28, 0.0, 6.91), (1.76, 0.0, 6.84)])
    out.append(kit.tube("arm", pts, 0.042, col, iron, n=6, caps=False))
    out.append(kit.lathe("collar", [(1.64, 0.056), (1.82, 0.058)], col, galv, n=8, axis='X', at=(0.0, 0.0, 6.84)))
    # Sculpted streamlined cobra-head housing + metallic upper crown + photocell sensor cap + glowing lens.
    side = [(1.74, 6.86), (2.06, 6.95), (2.42, 6.91), (2.54, 6.81), (2.48, 6.70), (1.84, 6.68), (1.74, 6.77)]
    out.append(kit.prism("head", side, -0.20, 0.20, col, iron, bev=0.018, seg=1))
    out.append(kit.box("crown", 1.84, 2.38, -0.14, 0.14, 6.91, 6.96, col, galv))
    out.append(kit.lathe("sensor", [(6.95, 0.032), (7.02, 0.028), (7.03, 0.0)], col, dark, n=6, axis='Z', at=(2.02, 0.0, 0.0), caps=False))
    out.append(kit.box("lens", 1.88, 2.40, -0.15, 0.15, 6.64, 6.70, col, M.get("st_lens")))
    return out


def wall_lamp(col):
    """AAA alley gooseneck industrial wall lamp: wall junction plate, smooth curved conduit arm, enameled dome shade,
    glowing glass jelly-jar bulb (at x=0.50, z=3.10), and galvanized protective wire cage."""
    iron, galv, cap = M.get("st_iron"), M.get("st_galv"), M.get("st_cap")
    out = [
        kit.lathe("mount", [(-0.06, 0.115), (0.032, 0.105), (0.036, 0.048), (0.072, 0.042)], col, iron, n=8, axis='X', at=(0.0, 0.0, 3.22)),
        kit.lathe("conduit", [(3.22, 0.017), (3.44, 0.017)], col, galv, n=6, axis='Z', at=(0.022, 0.0, 0.0)),
    ]
    # Smooth sweeping gooseneck conduit arm curving up and over to drop straight into the dome shade at x=0.50.
    arm_pts = [
        (0.05, 0.0, 3.22), (0.12, 0.0, 3.30), (0.20, 0.0, 3.44), (0.28, 0.0, 3.53),
        (0.37, 0.0, 3.55), (0.45, 0.0, 3.50), (0.495, 0.0, 3.41), (0.50, 0.0, 3.32),
    ]
    out.append(kit.tube("arm", arm_pts, 0.021, col, iron, n=6, caps=False))
    # Industrial flared barn-style dome shade (slate-iron exterior >= 0.18 sRGB + warm reflective inner liner).
    shade_out = [(3.35, 0.036), (3.30, 0.055), (3.26, 0.135), (3.18, 0.225), (3.165, 0.225), (3.165, 0.205)]
    out.append(kit.lathe("shade", shade_out, col, iron, n=12, axis='Z', at=(0.50, 0.0, 0.0), caps=False))
    shade_in = [(3.168, 0.205), (3.245, 0.125), (3.285, 0.045)]
    out.append(kit.lathe("shade_in", shade_in, col, cap, n=12, axis='Z', at=(0.50, 0.0, 0.0), caps=False))
    # Glowing jelly-jar glass globe centered at (0.50, 0, 3.10) matching pack's lamp part.
    bulb_prof = [(3.24, 0.046), (3.16, 0.068), (3.08, 0.066), (3.02, 0.044), (3.00, 0.0)]
    out.append(kit.lathe("bulb", bulb_prof, col, M.get("st_lens"), n=8, axis='Z', at=(0.50, 0.0, 0.0), caps=False))
    # Protective galvanized wire cage (4 slim ribs + lower guard ring around the glass globe).
    for k in range(4):
        a = k * (math.pi / 2)
        dx, dy = math.cos(a), math.sin(a)
        rib = [(0.50 + dx * 0.072, dy * 0.072, 3.21), (0.50 + dx * 0.088, dy * 0.088, 3.11),
               (0.50 + dx * 0.078, dy * 0.078, 3.01), (0.50 + dx * 0.03, dy * 0.03, 2.98)]
        out.append(kit.tube("rib", rib, 0.006, col, galv, n=4, caps=False))
    ring_pts = [(0.50 + 0.084 * math.cos(2 * math.pi * k / 8), 0.084 * math.sin(2 * math.pi * k / 8), 3.06) for k in range(9)]
    out.append(kit.tube("cage_ring", ring_pts, 0.006, col, galv, n=4, caps=False))
    return out


def hydrant(col):
    """A fire hydrant: a flanged barrel, a domed bonnet with its operating nut, two hose outlets either
    side and the big pumper outlet facing the road."""
    red, cap = M.get("st_hydrant"), M.get("st_cap")
    out = [kit.lathe("barrel", [(0.0, 0.16), (0.07, 0.12), (0.52, 0.12), (0.6, 0.145)], col, red, n=8, axis='Z', caps=False)]
    out.append(kit.lathe("bonnet", [(0.6, 0.145), (0.72, 0.09), (0.77, 0.035), (0.81, 0.03)], col, cap, n=8, axis='Z'))
    for y in (-1, 1):
        prof = [(0, 0.05), (0.13 * y, 0.05)] if y > 0 else [(0.13 * y, 0.05), (0, 0.05)]
        out.append(kit.lathe("outlet", prof, col, red, n=6, axis='Y', at=(0, y * 0.08, 0.42)))
    out.append(kit.lathe("pumper", [(0.08, 0.075), (0.25, 0.075)], col, cap, n=6, axis='X', at=(0, 0, 0.38)))
    return out


def bin(col):
    """A trash can: a ring of upright steel slats (the shell fluted, a groove between each), a band
    top and bottom, a dark liner filling the open top, on a short plinth."""
    green = M.get("st_bin")
    out = [kit.lathe("plinth", [(0.0, 0.26), (0.06, 0.26), (0.06, 0.0)], col, M.get("st_iron"), n=8, axis='Z', caps=False)]
    n = 24  # 12 slats, each with its groove
    ring = [((0.3 if k % 2 == 0 else 0.283) * math.cos(2 * math.pi * k / n), (0.3 if k % 2 == 0 else 0.283) * math.sin(2 * math.pi * k / n))
            for k in range(n)]
    v = [(x, y, z) for z in (0.08, 0.93) for x, y in ring]
    shell = kit.recalc(kit.mesh("slats", v, [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], col, green))
    out.append(shell)
    out.append(kit.mesh("liner", [(0.29 * math.cos(2 * math.pi * k / 12), 0.29 * math.sin(2 * math.pi * k / 12), 0.915) for k in range(12)],
                        [tuple(range(12))], col, M.get("st_liner")))
    for z in (0.12, 0.89):
        out.append(kit.lathe("band", [(z, 0.31), (z + 0.04, 0.31)], col, green, n=12, axis='Z', caps=False))
    return out


def newsbox(col):
    """A newspaper vending box on four legs: a sloped top, a window in the door facing the sidewalk
    (-X: you buy it from the walk), the day's front page behind it, a coin box over the door."""
    blue = M.get("st_news")
    out = [kit.prism("body", [(-0.24, 0.32), (0.24, 0.32), (0.24, 1.02), (0.14, 1.1), (-0.24, 1.1)], -0.25, 0.25, col, blue, bev=0.015)]
    for x in (-0.2, 0.2):
        for y in (-0.21, 0.21):
            out.append(kit.box("leg", x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0.0, 0.33, col, M.get("st_galv")))
    out.append(kit.box("paper", -0.247, -0.24, -0.17, 0.17, 0.5, 0.84, col, M.get("st_paper")))
    out.append(kit.box("window", -0.252, -0.246, -0.19, 0.19, 0.48, 0.86, col, M.get("st_glass")))
    out.append(kit.box("frame", -0.256, -0.244, -0.21, 0.21, 0.46, 0.48, col, M.get("st_galv")))
    out.append(kit.box("coin", -0.28, -0.24, -0.08, 0.08, 0.9, 1.02, col, M.get("st_galv"), bev=0.01))
    out.append(kit.box("handle", -0.275, -0.25, -0.1, 0.1, 0.43, 0.45, col, M.get("st_galv")))
    return out


def mailbox(col):
    """A street mailbox: a box body with a rounded top, the pull-down chute on the sidewalk side (-X),
    a plinth and four short feet."""
    red = M.get("st_mail")
    out = [kit.box("body", -0.25, 0.25, -0.23, 0.23, 0.14, 0.92, col, red, bev=0.01)]
    out.append(kit.lathe("dome", [(-0.25, 0.0), (-0.25, 0.23), (0.25, 0.23), (0.25, 0.0)], col, red, n=20, axis='X', at=(0, 0, 0.92)))
    for x in (-0.21, 0.21):
        for y in (-0.19, 0.19):
            out.append(kit.box("foot", x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0.0, 0.15, col, M.get("st_iron")))
    out.append(kit.box("chute", -0.29, -0.25, -0.17, 0.17, 0.82, 0.98, col, red, bev=0.015))
    out.append(kit.box("handle", -0.31, -0.29, -0.09, 0.09, 0.95, 0.97, col, M.get("st_galv")))
    out.append(kit.box("plate", -0.252, -0.25, -0.12, 0.12, 0.45, 0.62, col, M.get("st_cap")))
    return out


MODELS = {"lamp": lamp, "wall_lamp": wall_lamp, "hydrant": hydrant, "bin": bin, "newsbox": newsbox, "mailbox": mailbox}


def build(mid, col):
    return MODELS[mid](col)
