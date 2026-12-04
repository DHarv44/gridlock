"""Street furniture a car can knock over (packs streetProps: the client draws these in place of the
box parts, render/breakables.ts): lamp post, fire hydrant, litter bin, newspaper box, mailbox.

Each stands at the origin on the pavement, sized to its pack entry, with +X out toward the road and
Z up. A lamp's head hangs where the pack's lamp part is (2.1 m out, 6.6 m up): the night glow and the
light are put there (render/lampLight.ts). Its lens is material `st_lens` (role `lamp`)."""
import math

import kit
import materials as M


def lamp(col):
    """A tapered steel pole on a cast base, a davit arm curving out over the road, a cobra head."""
    iron = M.get("st_iron")
    out = [kit.lathe("base", [(0, 0.0), (0.0, 0.2), (0.08, 0.2), (0.12, 0.17), (0.45, 0.15), (0.52, 0.12), (0.56, 0.0)],
                     col, iron, n=12, axis='Z')]
    out.append(kit.lathe("pole", [(0.5, 0.11), (6.7, 0.065), (6.78, 0.0)], col, iron, n=12, axis='Z'))
    # The arm: up out of the pole top, bending out level toward the head.
    pts = [(0.0, 0, 6.3)]
    for k in range(1, 9):
        a = (math.pi / 2) * k / 8
        pts.append((0.55 - 0.55 * math.cos(a), 0, 6.3 + 0.55 * math.sin(a)))
    pts.append((1.8, 0, 6.88))
    out.append(kit.tube("arm", pts, 0.045, col, iron, n=8))
    # The cobra head: a shell swelling out from the arm and tapering to its nose, the lens under it.
    side = [(1.72, 6.86), (1.85, 6.93), (2.2, 6.92), (2.48, 6.84), (2.55, 6.74), (2.4, 6.66), (1.85, 6.68), (1.72, 6.78)]
    out.append(kit.prism("head", side, -0.19, 0.19, col, iron, bev=0.04, seg=2, smooth=True))
    out.append(kit.box("lens", 1.88, 2.4, -0.15, 0.15, 6.6, 6.68, col, M.get("st_lens"), bev=0.03))
    return out


def hydrant(col):
    """A fire hydrant: a flanged barrel, a domed bonnet with its operating nut, two hose outlets either
    side and the big pumper outlet facing the road, each with a chained cap."""
    red, cap = M.get("st_hydrant"), M.get("st_cap")
    out = [kit.lathe("barrel", [(0, 0.0), (0.0, 0.17), (0.06, 0.17), (0.07, 0.125), (0.5, 0.12), (0.52, 0.15),
                                (0.58, 0.15), (0.6, 0.12)], col, red, n=16, axis='Z')]
    out.append(kit.lathe("bonnet", [(0.6, 0.12), (0.68, 0.11), (0.74, 0.07), (0.77, 0.0)], col, cap, n=16, axis='Z'))
    out.append(kit.lathe("nut", [(0.76, 0.03), (0.81, 0.03), (0.81, 0.0)], col, cap, n=5, axis='Z'))
    for y in (-1, 1):
        out.append(kit.lathe("outlet", [(0, 0.05), (0.13, 0.05), (0.13, 0.0)], col, red, n=10, axis='Y', at=(0, y * 0.08, 0.42)) if y > 0 else
                   kit.lathe("outlet", [(-0.13, 0.0), (-0.13, 0.05), (0, 0.05)], col, red, n=10, axis='Y', at=(0, y * 0.08, 0.42)))
        out.append(kit.lathe("cap", [(0, 0.058), (0.035, 0.058), (0.035, 0.0)], col, cap, n=6, axis='Y', at=(0, y * 0.2, 0.42)) if y > 0 else
                   kit.lathe("cap", [(-0.035, 0.0), (-0.035, 0.058), (0, 0.058)], col, cap, n=6, axis='Y', at=(0, y * 0.2, 0.42)))
    out.append(kit.lathe("pumper", [(0.08, 0.075), (0.2, 0.075), (0.2, 0.0)], col, red, n=12, axis='X', at=(0, 0, 0.38)))
    out.append(kit.lathe("pumper_cap", [(0.2, 0.085), (0.25, 0.085), (0.25, 0.0)], col, cap, n=6, axis='X', at=(0, 0, 0.38)))
    return out


def bin(col):
    """A litter bin: upright steel slats round a frame, a band top and bottom, a dark liner showing at
    the open top, on a short plinth."""
    green = M.get("st_bin")
    out = [kit.lathe("plinth", [(0, 0.0), (0.0, 0.26), (0.06, 0.26), (0.06, 0.0)], col, M.get("st_iron"), n=16, axis='Z')]
    out.append(kit.lathe("liner", [(0.06, 0.0), (0.06, 0.27), (0.92, 0.27), (0.92, 0.0)], col, M.get("st_liner"), n=16, axis='Z'))
    n = 18
    for k in range(n):
        a = 2 * math.pi * k / n
        x, y = 0.29 * math.cos(a), 0.29 * math.sin(a)
        s = kit.box("slat", -0.012, 0.012, -0.045, 0.045, 0.08, 0.93, col, green)
        s.rotation_euler = (0, 0, a)
        s.location = (x, y, 0)
        out.append(s)
    for z in (0.12, 0.9):
        ring = [(0.305 * math.cos(2 * math.pi * k / 24), 0.305 * math.sin(2 * math.pi * k / 24), z) for k in range(25)]
        out.append(kit.tube("band", ring, 0.022, col, green, n=6, caps=False))
    return out


def newsbox(col):
    """A newspaper vending box on four legs: a sloped top, a window in the door facing the pavement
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
    """A street mailbox: a box body with a rounded top, the pull-down chute on the pavement side (-X),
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


MODELS = {"lamp": lamp, "hydrant": hydrant, "bin": bin, "newsbox": newsbox, "mailbox": mailbox}


def build(mid, col):
    return MODELS[mid](col)
