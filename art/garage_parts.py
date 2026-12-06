"""The tuning garage's visible parts (render/garageLooks.ts fits them to any car): set `garage`.

Wheel parts are built for a unit wheel, its axle along Y (the game's z), hub at the origin, radius 1
and width 1: the client scales each to a wheel's own radius and width and merges it into that car's
spinning wheels. The rest are at real size, Z up, +X forward:
- `chains`: tire chains, ladder links across the tread and a side chain on each shoulder.
- `studs`: a studded tire's studs, two staggered rows on the tread.
- `lift_shock`: a lift kit's long shock in its coil, from Z 0 (the axle) to Z 1 (the frame); the
  client stretches it in Z to the gap.
- `armor_pushbar`: a push bar for the front, 1 m wide across Y (stretched to the car), its back at X 0.
- `nos_kit`: two nitrous bottles in cradles on a base plate, 0.5 m by 0.85 m, for a bed or trunk.
- `<vehicle id>_armor` (armor.py) and `<vehicle id>_lift` (lift.py): kits built on each car itself.
"""
import math

import armor
import kit
import lift
import materials as M


def chains(col):
    """Eight ladder links across the tread, a side chain round each shoulder."""
    out = []
    steel = M.get("gp_chain")
    for k in range(8):
        a = 2 * math.pi * k / 8
        c, s = math.cos(a), math.sin(a)
        out.append(kit.tube("link", [(1.035 * c, -0.5, 1.035 * s), (1.045 * c, 0.0, 1.045 * s), (1.035 * c, 0.5, 1.035 * s)], 0.03, col, steel, n=4, caps=False))
    for y in (-0.47, 0.47):
        n = 16
        ring = [(0.98 * math.cos(2 * math.pi * k / n), y, 0.98 * math.sin(2 * math.pi * k / n)) for k in range(n + 1)]
        out.append(kit.tube("side", ring, 0.022, col, steel, n=3, caps=False))
    return out


def studs(col):
    """Two staggered rows of carbide studs: little pyramids standing out of the tread."""
    v, f = [], []
    for row, (y, off) in enumerate(((-0.22, 0.0), (0.22, 0.5))):
        n = 18
        for k in range(n):
            a = 2 * math.pi * (k + off) / n
            c, s = math.cos(a), math.sin(a)
            t = (-s, 0, c)  # along the tread
            b = len(v)
            for du, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                v.append((0.995 * c + t[0] * du * 0.035, y + dy * 0.035, 0.995 * s + t[2] * du * 0.035))
            v.append((1.035 * c, y, 1.035 * s))
            f += [(b, b + 1, b + 4), (b + 1, b + 2, b + 4), (b + 2, b + 3, b + 4), (b + 3, b, b + 4), (b + 3, b + 2, b + 1, b)]
    return [kit.recalc(kit.mesh("studs", v, f, col, M.get("gp_stud")))]


def lift_shock(col):
    """A long remote-reservoir shock in a bright coil, eye mounts at both ends."""
    out = [kit.lathe("body", [(0.04, 0.0), (0.04, 0.036), (0.58, 0.036), (0.58, 0.0)], col, M.get("gp_shock"), n=8, axis='Z')]
    out.append(kit.lathe("rod", [(0.58, 0.016), (0.96, 0.016)], col, M.get("gp_rod"), n=6, axis='Z', caps=False))
    for z in (0.02, 0.98):
        out.append(kit.lathe("eye", [(-0.025, 0.03), (0.025, 0.03)], col, M.get("gp_shock"), n=6, axis='Y', at=(0, 0, z)))
    turns, seg = 5, 7
    helix = [(0.062 * math.cos(2 * math.pi * k / seg), 0.062 * math.sin(2 * math.pi * k / seg), 0.16 + 0.74 * k / (turns * seg)) for k in range(turns * seg + 1)]
    out.append(kit.tube("coil", helix, 0.013, col, M.get("gp_spring"), n=4, caps=False))
    for z in (0.15, 0.91):
        out.append(kit.lathe("seat", [(z - 0.012, 0.078), (z + 0.012, 0.078)], col, M.get("gp_shock"), n=8, axis='Z'))
    return out


def armor_pushbar(col):
    """A steel push bar: two uprights, top and bottom rails, a slatted center guard, arms back to the frame."""
    iron, plate = M.get("gp_bar"), M.get("gp_armor")
    out = []
    for sd in (1, -1):
        out.append(kit.tube("upright", [(0.16, sd * 0.33, 0.28), (0.2, sd * 0.33, 0.62), (0.14, sd * 0.3, 0.86)], 0.03, col, iron, n=6))
        out.append(kit.tube("arm", [(0.16, sd * 0.33, 0.4), (0.0, sd * 0.33, 0.4)], 0.025, col, iron, n=6))
    out.append(kit.tube("top", [(0.14, -0.46, 0.84), (0.14, -0.3, 0.86), (0.14, 0.3, 0.86), (0.14, 0.46, 0.84)], 0.028, col, iron, n=6))
    out.append(kit.tube("bottom", [(0.18, -0.5, 0.3), (0.18, 0.5, 0.3)], 0.032, col, iron, n=6))
    out.append(kit.box("guard", 0.16, 0.2, -0.3, 0.3, 0.34, 0.6, col, plate, bev=0.01))
    for k in range(5):
        y = -0.24 + 0.12 * k
        out.append(kit.box("slat", 0.2, 0.215, y - 0.02, y + 0.02, 0.6, 0.84, col, iron))
    return out


def nos_kit(col):
    """Two bottles lying across, strapped into cradles on a base plate, gauges and a braided line."""
    out = [kit.box("base", -0.25, 0.25, -0.43, 0.43, 0.0, 0.025, col, M.get("gp_bar"))]
    for x in (-0.12, 0.12):
        prof = [(-0.36, 0.0), (-0.36, 0.07), (-0.34, 0.1), (0.28, 0.1), (0.34, 0.07), (0.37, 0.03), (0.4, 0.025), (0.4, 0.0)]
        out.append(kit.lathe("bottle", prof, col, M.get("gp_bottle"), n=14, axis='Y', at=(x, 0, 0.125)))
        out.append(kit.lathe("band", [(-0.06, 0.103), (0.12, 0.103)], col, M.get("gp_band"), n=14, axis='Y', at=(x, 0, 0.125), caps=False))
        out.append(kit.lathe("valve", [(0.4, 0.03), (0.47, 0.03), (0.47, 0.0)], col, M.get("gp_band"), n=8, axis='Y', at=(x, 0, 0.125)))
        for y in (-0.22, 0.18):
            out.append(kit.lathe("strap", [(y - 0.02, 0.108), (y + 0.02, 0.108)], col, M.get("gp_bar"), n=14, axis='Y', at=(x, 0, 0.125), caps=False))
            out.append(kit.box("cradle", x - 0.1, x + 0.1, y - 0.02, y + 0.02, 0.02, 0.06, col, M.get("gp_bar")))
    out.append(kit.tube("line", [(-0.12, 0.47, 0.125), (-0.12, 0.52, 0.2), (0.12, 0.52, 0.2), (0.12, 0.47, 0.125)], 0.012, col, M.get("gp_line"), n=5))
    return out


MODELS = {"chains": chains, "studs": studs, "lift_shock": lift_shock, "armor_pushbar": armor_pushbar, "nos_kit": nos_kit,
          **{vid + "_armor": (lambda col, v=vid: armor.build(v, col)) for vid in armor.ARMORED},
          **{vid + "_lift": (lambda col, v=vid: lift.build(v, col)) for vid in lift.LIFTED}}


def build(mid, col):
    return MODELS[mid](col)
