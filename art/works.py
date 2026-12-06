"""Bayhaven Public Works' depot (the Streets Division's yard): the plows' and sweepers' barn, the salt
dome, the fuel island, the sign at the gate and the rolling gate. The yard's chain-link is the
industrial kit's (industrial.py chain_bay, chain_post).

Each stands on the origin, its front (the side facing the yard) toward +X, centered on Y:
  works_barn    a steel vehicle barn, 18 m deep and 40 m along its front: eight overhead doors
                (4.2 m wide, 5 m high, on 5 m centers) with a lamp over each and yellow bollards
                guarding their jambs, the department's name along the front, a low gable roof
  salt_dome     the salt and sand store: a shingled dome 18 m across and 9 m high on a concrete
                ring wall, its 6 m opening under a gabled hood at +X, the pile showing inside
  fuel_island   two pumps on a concrete island under a 7 x 12 m canopy lit from beneath
  works_sign    a brick monument sign with the department's name, for the gate
  works_gate    a 10 m rolling chain-link gate on its wheels, shut (the client slides it open)"""
import math

import kit
import materials as M
import parts

# The barn: depth (X), length (Y), eaves and ridge; the bays.
BARN_D, BARN_L, EAVE, RIDGE = 18.0, 40.0, 7.0, 8.6
BAYS, BAY_W, DOOR_W, DOOR_H = 8, 5.0, 4.2, 5.0


def works_barn(col):
    siding, trim = M.get("wk_siding"), M.get("works_orange")
    hx, hy = BARN_D / 2, BARN_L / 2
    out = [kit.box("slab", -hx - 0.3, hx + 0.6, -hy - 0.3, hy + 0.3, 0.0, 0.15, col, M.get("st_concrete")),
           # The walls with their gables up to the ridge, one piece.
           kit.prism("walls", [(-hx, 0.15), (hx, 0.15), (hx, EAVE), (0.0, RIDGE), (-hx, EAVE)], -hy, hy, col, siding)]
    # The roof's two pitches with a little overhang.
    for sx in (1, -1):
        pitch = [(0.0, RIDGE + 0.15), (sx * (hx + 0.5), EAVE - 0.05), (sx * (hx + 0.5), EAVE + 0.1), (0.0, RIDGE + 0.3)]
        out.append(kit.prism("roof", pitch, -hy - 0.4, hy + 0.4, col, M.get("wk_roof")))
    out.append(kit.box("ridge_cap", -0.3, 0.3, -hy - 0.4, hy + 0.4, RIDGE + 0.2, RIDGE + 0.36, col, M.get("wk_roof")))
    for k in range(4):
        y = -hy + BARN_L * (k + 0.5) / 4
        out.append(kit.lathe("vent", [(RIDGE + 0.3, 0.35), (RIDGE + 0.9, 0.35), (RIDGE + 1.1, 0.5), (RIDGE + 1.2, 0.0)], col, M.get("st_galv"), n=10, axis='Z', at=(0, y, 0)))
    # The siding's ribs, a band of trim at the eaves and the base.
    for k in range(int(BARN_L / 2) + 1):
        y = -hy + k * 2.0
        for x in (hx, -hx):
            out.append(kit.box("rib", x - 0.04, x + 0.04, y - 0.05, y + 0.05, 0.15, EAVE, col, siding))
    for x, s in ((hx, 1), (-hx, -1)):
        out.append(kit.box("eave_trim", min(x, x + s * 0.06), max(x, x + s * 0.06), -hy, hy, EAVE - 0.35, EAVE, col, trim))
        out.append(kit.box("base_trim", min(x, x + s * 0.06), max(x, x + s * 0.06), -hy, hy, 0.15, 0.6, col, M.get("wk_roof")))
    # The bays: an overhead door in each, panel lines and a row of windows, a lamp over it, bollards.
    for k in range(BAYS):
        y = -hy + BAY_W * (k + 0.5)
        x = hx + 0.02
        out.append(kit.box("door_frame", hx, hx + 0.12, y - DOOR_W / 2 - 0.15, y + DOOR_W / 2 + 0.15, 0.15, DOOR_H + 0.3, col, trim))
        out.append(kit.box("door", x + 0.1, x + 0.16, y - DOOR_W / 2, y + DOOR_W / 2, 0.15, DOOR_H, col, M.get("wk_door")))
        for j in range(1, 5):
            z = 0.15 + j * (DOOR_H - 0.15) / 5
            out.append(kit.box("panel", x + 0.16, x + 0.18, y - DOOR_W / 2, y + DOOR_W / 2, z - 0.02, z + 0.02, col, M.get("in_grey")))
        for j in range(4):
            wy = y - DOOR_W / 2 + DOOR_W * (j + 0.5) / 4
            out.append(kit.box("door_win", x + 0.16, x + 0.185, wy - 0.4, wy + 0.4, DOOR_H * 0.62, DOOR_H * 0.62 + 0.45, col, M.get("st_glass")))
        out.append(kit.box("lamp_head", hx, hx + 0.35, y - 0.2, y + 0.2, DOOR_H + 0.55, DOOR_H + 0.75, col, M.get("st_iron")))
        out.append(kit.box("lamp", hx + 0.05, hx + 0.33, y - 0.16, y + 0.16, DOOR_H + 0.52, DOOR_H + 0.55, col, M.get("st_lens")))
        for sd in (1, -1):
            out.append(kit.lathe("bollard", [(0.0, 0.11), (1.15, 0.11), (1.22, 0.0)], col, M.get("in_yellow"), n=8, axis='Z', at=(hx + 0.45, y + sd * (DOOR_W / 2 + 0.35), 0)))
    # A man door at each end of the front, with a lamp.
    for sd in (1, -1):
        y = sd * (hy - 0.6)
        out.append(kit.box("man_door", hx, hx + 0.08, y - 0.45, y + 0.45, 0.15, 2.25, col, M.get("works_orange")))
        out.append(kit.box("man_lamp", hx, hx + 0.2, y - 0.1, y + 0.1, 2.5, 2.7, col, M.get("st_lens")))
    # The department's name along the front, between the doors and the eaves.
    out.append(parts.text("name", "BAYHAVEN PUBLIC WORKS", 0.7, (hx + 0.07, 0, EAVE - 0.82), (math.pi / 2, 0, math.pi / 2), col, "navy", depth=0.03))
    return out


def salt_dome(col):
    R, WALL, TOP = 9.0, 1.5, 9.0
    out = [kit.lathe("ring", [(0.0, R + 0.25), (WALL, R + 0.25), (WALL, R - 0.1), (0.0, R - 0.1)], col, M.get("st_concrete"), n=28, axis='Z')]
    prof = []
    for k in range(9):
        t = math.pi / 2 * k / 8
        prof.append((WALL + (TOP - WALL) * math.sin(t), R * math.cos(t) + 0.05))
    out.append(kit.lathe("dome", [(WALL, R + 0.3)] + prof[1:-1] + [(TOP + 0.05, 0.0)], col, M.get("wk_shingle"), n=28, axis='Z'))
    # Shingle courses: a few darker rings up the dome.
    for k in range(1, 6):
        t = math.pi / 2 * k / 7
        z, r = WALL + (TOP - WALL) * math.sin(t), R * math.cos(t) + 0.1
        out.append(kit.lathe("course", [(z - 0.05, r), (z + 0.05, r - 0.02)], col, M.get("wk_roof"), n=28, axis='Z', caps=False))
    out.append(kit.lathe("cupola", [(TOP - 0.1, 0.8), (TOP + 0.6, 0.7), (TOP + 0.9, 0.0)], col, M.get("st_galv"), n=10, axis='Z'))
    # The entrance: a gabled hood out over the opening at +X, dark inside, the pile spilling out.
    w, h, x0, x1 = 6.0, 6.0, R - 2.5, R + 2.5
    out.append(kit.box("hood_floor", x0, x1, -w / 2, w / 2, 0.0, 0.12, col, M.get("st_concrete")))
    for sd in (1, -1):
        out.append(kit.box("hood_wall", x0, x1, sd * (w / 2) - 0.15, sd * (w / 2) + 0.15, 0.0, h, col, M.get("wk_siding")))
    out.append(gable_x("hood_roof", x0, x1 + 0.3, w + 0.9, h, 1.7, col, M.get("wk_shingle")))
    out.append(gable_x("hood_gable", x1 - 0.2, x1, w + 0.3, h, 1.5, col, M.get("works_orange")))
    out.append(kit.box("hood_header", x1 - 0.2, x1, -w / 2 - 0.15, w / 2 + 0.15, h - 0.6, h, col, M.get("works_orange")))
    out.append(kit.box("opening", R - 0.15, R - 0.1, -w / 2 + 0.15, w / 2 - 0.15, 0.12, h - 0.6, col, M.get("st_liner")))
    out.append(kit.lathe("spill", [(0.0, 2.6), (0.7, 1.7), (1.3, 0.3), (1.35, 0.0)], col, M.get("wk_salt"), n=12, axis='Z', at=(R - 0.6, 0.4, 0)))
    return out


def gable_x(name, x0, x1, w, z0, rise, col, mat):
    """A solid gable running along X: a triangle w across Y rising `rise` above z0."""
    v = [(x, -w / 2, z0) for x in (x0, x1)] + [(x, w / 2, z0) for x in (x0, x1)] + [(x, 0.0, z0 + rise) for x in (x0, x1)]
    f = [(0, 2, 4), (1, 5, 3), (0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 1, 0)]
    return kit.recalc(kit.mesh(name, v, f, col, mat))


def fuel_island(col):
    D, L, H = 7.0, 12.0, 4.8
    out = [kit.box("island", -0.7, 0.7, -L * 0.36, L * 0.36, 0.0, 0.2, col, M.get("st_concrete"), bev=0.03)]
    for sd in (1, -1):
        y = sd * L * 0.18
        out.append(kit.box("pump", -0.35, 0.35, y - 0.5, y + 0.5, 0.2, 1.95, col, M.get("wk_door"), bev=0.04))
        out.append(kit.box("pump_top", -0.38, 0.38, y - 0.53, y + 0.53, 1.95, 2.2, col, M.get("works_orange"), bev=0.03))
        for sx in (1, -1):
            out.append(kit.box("screen", sx * 0.35 - 0.01, sx * 0.35 + 0.01, y - 0.3, y + 0.1, 1.3, 1.65, col, M.get("st_glass")))
            out.append(kit.tube("hose", [(sx * 0.36, y + 0.35, 1.6), (sx * 0.5, y + 0.4, 0.9), (sx * 0.38, y + 0.3, 0.6)], 0.025, col, M.get("trim"), n=5))
        out.append(kit.lathe("bollard", [(0.0, 0.11), (1.15, 0.11), (1.22, 0.0)], col, M.get("in_yellow"), n=8, axis='Z', at=(0, sd * L * 0.34, 0)))
        out.append(kit.box("column", -0.18, 0.18, sd * L * 0.28 - 0.18, sd * L * 0.28 + 0.18, 0.2, H, col, M.get("wk_door")))
    out.append(kit.box("canopy", -D / 2, D / 2, -L / 2, L / 2, H, H + 0.7, col, M.get("wk_door"), bev=0.05))
    for sx in (1, -1):
        out.append(kit.box("fascia_stripe", min(sx * D / 2, sx * (D / 2 + 0.02)), max(sx * D / 2, sx * (D / 2 + 0.02)), -L / 2, L / 2, H + 0.25, H + 0.45, col, M.get("works_orange")))
    for k in range(3):
        for sx in (1, -1):
            out.append(kit.box("light", sx * 1.8 - 0.4, sx * 1.8 + 0.4, -L / 3 + k * L / 3 - 0.3, -L / 3 + k * L / 3 + 0.3, H - 0.03, H, col, M.get("st_lens")))
    return out


def works_sign(col):
    out = [kit.box("base", -0.35, 0.35, -2.2, 2.2, 0.0, 0.55, col, M.get("wk_brick"), bev=0.02),
           kit.box("cap", -0.4, 0.4, -2.3, 2.3, 0.55, 0.65, col, M.get("st_concrete")),
           kit.box("panel", -0.15, 0.15, -2.0, 2.0, 0.65, 2.05, col, M.get("navy"), bev=0.02),
           kit.box("stripe", -0.16, 0.16, -2.0, 2.0, 0.8, 0.9, col, M.get("works_orange"))]
    for sx in (1, -1):
        rot = (math.pi / 2, 0, math.pi / 2 if sx > 0 else -math.pi / 2)
        out.append(parts.text("name", "BAYHAVEN", 0.42, (sx * 0.16, 0, 1.68), rot, col, "white", depth=0.01))
        out.append(parts.text("name2", "PUBLIC WORKS", 0.3, (sx * 0.16, 0, 1.3), rot, col, "white", depth=0.01))
        out.append(parts.text("division", "STREETS DIVISION", 0.17, (sx * 0.16, 0, 1.0), rot, col, "white", depth=0.01))
    for sd in (1, -1):
        out.append(kit.box("pier", -0.4, 0.4, sd * 2.3 - 0.35, sd * 2.3 + 0.35, 0.0, 2.3, col, M.get("wk_brick"), bev=0.02))
        out.append(kit.box("pier_cap", -0.45, 0.45, sd * 2.3 - 0.4, sd * 2.3 + 0.4, 2.3, 2.42, col, M.get("st_concrete")))
    return out


def works_gate(col):
    """A rolling gate: a welded tube frame with the chain-link in it, a wheel at each end, along Y
    from -5 to 5 (shut), its outside +X."""
    galv, H, L = M.get("st_galv"), 2.3, 10.0
    out = []
    for z in (0.2, H):
        out.append(kit.tube("rail", [(0, -L / 2, z), (0, L / 2, z)], 0.03, col, galv, n=6))
    for k in range(5):
        y = -L / 2 + L * k / 4
        out.append(kit.tube("stile", [(0, y, 0.2), (0, y, H)], 0.03, col, galv, n=6))
    out.append(kit.tube("brace", [(0, -L / 2, 0.2), (0, -L / 4, H)], 0.02, col, galv, n=4))
    out.append(kit.mesh("fabric", [(0.0, -L / 2, 0.22), (0.0, L / 2, 0.22), (0.0, L / 2, H - 0.02), (0.0, -L / 2, H - 0.02)], [(0, 1, 2, 3)], col, M.get("in_chain")))
    for y in (-L / 2 + 0.4, L / 2 - 0.4):
        out.append(kit.lathe("wheel", [(-0.04, 0.12), (0.04, 0.12)], col, M.get("st_iron"), n=10, axis='X', at=(0, y, 0.12)))
    out.append(kit.box("sign", 0.03, 0.05, -0.6, 0.6, 1.2, 1.7, col, M.get("wk_door")))
    return out


MODELS = {"works_barn": works_barn, "salt_dome": salt_dome, "fuel_island": fuel_island, "works_sign": works_sign, "works_gate": works_gate}


def build(mid, col):
    return MODELS[mid](col)
