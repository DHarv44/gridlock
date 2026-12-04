"""The fishing harbour's structures (PLAN.md section O; world/harbour.ts), laid out by the client
(render/harbourView.ts) along each harbour's wharf, piers, breakwater and boatyard.

The town's quays stand at the water's level (the sea's surface is drawn 3 cm over the ground), so what
shows of a timber deck is its top: the planking, the kerbs along its edges, the fender piles and pile
heads standing proud, the bollards and the ladders' grab rails. Every piece stands on the origin,
+X out to sea (away from the quay), Y along the shore, Z up:
  wharf_bay   4 m of the wharf (Y -2..2), 10 m deep (X 0..10): planks running along the quay, a timber
              kerb along the face, two fender piles standing proud of it
  pier_bay    4 m of a finger pier (Y -2..2 out along it), 3.6 m wide (X -1.8..1.8): planks across it,
              kerbs both sides, the pile heads at its start (-Y)
  mole_bay    4 m of the breakwater (Y -2..2), 7 m across: the rock fill under the armour on its
              seaward side (X 0..1.6), the wave wall, the concrete crown walk in slabs, its coping
              on the basin side (X 7)
  hard        the boatyard's concrete hardstand, 20 m out (X 0..20) by 40 along (Y -20..20), in cast
              panels, kerbed round its water edges but for the slipway's mouth (Y -3.5..3.5)
  slip        the slipway from the hardstand's edge (X 0) down into the water (X 20), 7 m wide,
              ribbed across so a cradle's wheels and a man's boots hold
  ladder      a steel ladder down the face at X 0, its grab rails curving back over the deck (-X)
  fender      a timber fender pile on a face, standing proud
  bollard     the quay's cast-iron bollard (docks.py)
  light       the harbour light on the breakwater's head: a white tower with a red band on a
              concrete plinth, its gallery and railing, the lantern (material role `lamp`: it lights
              at night) and the red cap
  rock0..2    armour stones: lumpy blocks in a unit box (X, Y -0.5..0.5, Z 0..1), sized and turned
              per stone by the client, each in its own colour"""
import math
import random

import kit
import materials as M
import docks

DECK = 0.06
PLANK, GAP = 0.3, 0.02


def planks(col, x0, x1, y0, y1, along_y, seed):
    """Deck planks across the rect, each `PLANK` wide with a gap between, long along Y (or X)."""
    rng = random.Random(seed)
    # The joists' shadow under the gaps: dark, not the sea showing through.
    out = [kit.box("under", x0, x1, y0, y1, DECK - 0.1, DECK - 0.065, col, M.get("hb_pile"))]
    span = (x1 - x0) if along_y else (y1 - y0)
    n = max(1, round(span / PLANK))
    w = span / n
    for i in range(n):
        m = M.get(rng.choice(("hb_deck", "hb_deck", "hb_deck_dk", "hb_deck_lt")))
        a, b = i * w + GAP / 2, (i + 1) * w - GAP / 2
        if along_y:
            out.append(kit.box("plank", x0 + a, x0 + b, y0, y1, DECK - 0.07, DECK, col, m))
        else:
            out.append(kit.box("plank", x0, x1, y0 + a, y0 + b, DECK - 0.07, DECK, col, m))
    return out


def pile_head(col, x, y, top=0.75, r=0.15):
    """A round timber pile standing proud, its top chamfered, an iron band below it, weed at the foot."""
    wood, iron = M.get("hb_pile"), M.get("qy_bollard")
    out = [kit.lathe("pile", [(-0.6, r), (top - 0.05, r), (top, r - 0.05), (top, 0.0)], col, wood, n=10, axis='Z', at=(x, y, 0))]
    out.append(kit.lathe("band", [(top - 0.24, r + 0.012), (top - 0.16, r + 0.012)], col, iron, n=10, axis='Z', at=(x, y, 0), caps=False))
    out.append(kit.lathe("weed", [(-0.6, r + 0.01), (0.12, r + 0.01)], col, M.get("hb_weed"), n=10, axis='Z', at=(x, y, 0), caps=False))
    return out


def wharf_bay(col):
    out = planks(col, 0.0, 9.78, -2.0, 2.0, True, 11)
    kerb = M.get("hb_kerb")
    out.append(kit.box("kerb", 9.78, 10.0, -2.0, 2.0, DECK - 0.07, DECK + 0.2, col, kerb, bev=0.02))
    for y in (-1.0, 1.0):
        out += pile_head(col, 10.12, y, top=0.7)
    return out


def pier_bay(col):
    out = planks(col, -1.56, 1.56, -2.0, 2.0, False, 23)
    kerb = M.get("hb_kerb")
    for s in (-1, 1):
        x0, x1 = sorted((s * 1.56, s * 1.8))
        out.append(kit.box("kerb", x0, x1, -2.0, 2.0, DECK - 0.07, DECK + 0.18, col, kerb, bev=0.02))
        out += pile_head(col, s * 1.93, -1.75, top=0.8)
    return out


def mole_bay(col):
    conc, rough = M.get("st_concrete"), M.get("hb_conc_dk")
    out = [kit.box("fill", 0.0, 1.6, -2.0, 2.0, -0.5, 0.12, col, M.get("hb_rubble"))]
    # The wave wall on the seaward side of the walk, its face battered, its top chamfered.
    out.append(kit.prism("wall", [(1.55, -0.5), (2.35, -0.5), (2.35, 1.15), (2.2, 1.25), (1.75, 1.25), (1.55, 1.0)],
                         -2.0, 2.0, col, conc))
    # The crown walk in two cast slabs, a joint between.
    for y0, y1 in ((-2.0, -0.012), (0.012, 2.0)):
        out.append(kit.box("crown", 2.35, 6.75, y0, y1, -0.5, DECK + 0.04, col, conc))
    out.append(kit.box("coping", 6.75, 7.0, -2.0, 2.0, -0.6, DECK + 0.2, col, rough, bev=0.02))
    return out


def hard(col):
    conc, rough = M.get("st_concrete"), M.get("hb_conc_dk")
    out = []
    # Cast in 5 m panels, a dark joint between each.
    for i in range(4):
        for j in range(8):
            x0, x1 = i * 5.0 + 0.015, (i + 1) * 5.0 - 0.015
            y0, y1 = -20.0 + j * 5.0 + 0.015, -20.0 + (j + 1) * 5.0 - 0.015
            out.append(kit.box("panel", x0, x1, y0, y1, -0.4, DECK + 0.02, col, rough if (i * 5 + j * 3) % 11 == 4 else conc))
    out.append(kit.box("joints", 0.0, 20.0, -20.0, 20.0, -0.45, DECK - 0.01, col, M.get("hb_rubble")))
    # Kerbs round the water edges: the ends, and the face either side of the slipway.
    for y0, y1 in ((-20.0, -3.5), (3.5, 20.0)):
        out.append(kit.box("kerb", 19.7, 20.0, y0, y1, -0.4, DECK + 0.22, col, rough, bev=0.02))
    for s in (-1, 1):
        y0, y1 = sorted((s * 19.7, s * 20.0))
        out.append(kit.box("kerb", 0.0, 20.0, y0, y1, -0.4, DECK + 0.22, col, rough, bev=0.02))
    return out


def slip(col):
    conc, rough = M.get("st_concrete"), M.get("hb_conc_dk")
    # The town's quays stand at the water's level: the slip runs level out from the hardstand, then
    # dips under over its last 7 m, so most of it shows above the water as it would at low tide.
    z = lambda x: DECK + 0.02 - (0.0 if x < 13.0 else 0.9 * (x - 13.0) / 7.0)
    prof = [(0.0, z(0)), (13.0, z(13)), (20.0, z(20))]
    out = [kit.prism("ramp", [(p[0], p[1] - 0.3) for p in prof] + list(reversed(prof)), -3.5, 3.5, col, conc)]
    # Ribs across the ramp, every 0.6 m.
    x = 0.5
    while x < 19.6:
        out.append(kit.box("rib", x - 0.05, x + 0.05, -3.3, 3.3, z(x) - 0.04, z(x) + 0.04, col, rough))
        x += 0.6
    # Its side walls, stepping down with it.
    for s in (-1, 1):
        y0, y1 = sorted((s * 3.5, s * 3.75))
        out.append(kit.prism("side", [(p[0], p[1] - 0.3) for p in prof] + [(p[0], p[1] + 0.2) for p in reversed(prof)], y0, y1, col, rough))
    return out


def ladder(col):
    galv = M.get("st_galv")
    out = []
    for y in (-0.22, 0.22):
        out.append(kit.tube("stile", [(0.06, y, -1.8), (0.06, y, 0.0), (0.06, y, 0.95), (-0.32, y, 0.95), (-0.32, y, DECK)], 0.022, col, galv, n=6))
    z = -1.6
    while z < 0.0:
        out.append(kit.tube("rung", [(0.06, -0.22, z), (0.06, 0.22, z)], 0.016, col, galv, n=6, caps=False))
        z += 0.3
    return out


def fender(col):
    return pile_head(col, 0.0, 0.0, top=0.65, r=0.14)


def bollard(col):
    return docks.bollard(col)


def light(col):
    white, red, conc = M.get("hb_white"), M.get("hb_red"), M.get("st_concrete")
    out = [kit.lathe("plinth", [(0.0, 1.55), (0.9, 1.55), (1.0, 1.4), (1.0, 0.0)], col, conc, n=8, axis='Z', smooth=False)]
    # The tower tapering up, a red band round its middle.
    prof = [(1.0, 0.92), (3.3, 0.83), (4.3, 0.79), (6.1, 0.7)]
    out.append(kit.lathe("tower", [(1.0, 0.0)] + prof[:2] + [(3.3, 0.0)], col, white, n=16, axis='Z'))
    out.append(kit.lathe("band", [(3.3, 0.0), (3.3, 0.835), (4.3, 0.795), (4.3, 0.0)], col, red, n=16, axis='Z'))
    out.append(kit.lathe("tower2", [(4.3, 0.0), (4.3, 0.79), (6.1, 0.7), (6.1, 0.0)], col, white, n=16, axis='Z'))
    # Its door to seaward of the walk, a little window above.
    out.append(kit.box("door", -0.93, -0.6, -0.33, 0.33, 1.0, 2.9, col, M.get("hb_door")))
    out.append(kit.box("step", -1.4, -0.6, -0.5, 0.5, 0.0, 1.0, col, conc))
    out.append(kit.box("window", -0.85, -0.55, -0.12, 0.12, 4.7, 5.2, col, M.get("st_iron")))
    # The gallery, its railing, the lantern and the cap.
    out.append(kit.lathe("gallery", [(6.1, 0.0), (6.1, 1.08), (6.22, 1.08), (6.22, 0.0)], col, M.get("st_iron"), n=16, axis='Z'))
    for k in range(10):
        a = 2 * math.pi * k / 10
        out.append(kit.tube("stanchion", [(1.0 * math.cos(a), 1.0 * math.sin(a), 6.22), (1.0 * math.cos(a), 1.0 * math.sin(a), 7.0)], 0.02, col, M.get("st_iron"), n=5, caps=False))
    ring = [(1.0 * math.cos(2 * math.pi * k / 20), 1.0 * math.sin(2 * math.pi * k / 20), 7.0) for k in range(21)]
    out.append(kit.tube("rail", ring, 0.025, col, M.get("st_iron"), n=5, caps=False))
    out.append(kit.lathe("lantern_base", [(6.22, 0.0), (6.22, 0.55), (6.5, 0.55), (6.5, 0.0)], col, red, n=12, axis='Z'))
    out.append(kit.lathe("lantern", [(6.5, 0.0), (6.5, 0.47), (7.35, 0.47), (7.35, 0.0)], col, M.get("st_lens"), n=12, axis='Z'))
    for k in range(6):
        a = 2 * math.pi * k / 6
        out.append(kit.tube("mullion", [(0.49 * math.cos(a), 0.49 * math.sin(a), 6.5), (0.49 * math.cos(a), 0.49 * math.sin(a), 7.35)], 0.018, col, red, n=4, caps=False))
    out.append(kit.lathe("cap", [(7.35, 0.0), (7.35, 0.62), (7.45, 0.6), (7.85, 0.12), (7.95, 0.0)], col, red, n=12, axis='Z'))
    out.append(kit.lathe("vent", [(7.85, 0.0), (7.85, 0.1), (8.05, 0.1), (8.12, 0.0)], col, red, n=8, axis='Z'))
    return out


def rock(col, seed):
    """A lumpy armour stone: rings round Z, each squashed and jittered, a flat foot, a rounded top."""
    rng = random.Random(seed)
    n = 8
    levels = [(0.0, 0.46), (0.3, 0.5), (0.65, 0.44), (0.9, 0.28), (1.0, 0.0)]
    verts, rings = [], []
    for z, r in levels:
        ring = []
        for k in range(n if r > 0 else 1):
            a = 2 * math.pi * (k + rng.uniform(-0.15, 0.15)) / n
            rr = r * rng.uniform(0.82, 1.08)
            ring.append(len(verts))
            verts.append((rr * math.cos(a), rr * math.sin(a), z * rng.uniform(0.92, 1.0) if 0 < z < 1 else z))
        rings.append(ring)
    faces = [tuple(reversed(rings[0]))]
    for i in range(len(rings) - 2):
        a, b = rings[i], rings[i + 1]
        for k in range(n):
            faces.append((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    top, last = rings[-1][0], rings[-2]
    for k in range(n):
        faces.append((last[k], last[(k + 1) % n], top))
    return [kit.recalc(kit.mesh("rock", verts, faces, col, M.get("hb_rock")))]


MODELS = {"wharf_bay": wharf_bay, "pier_bay": pier_bay, "mole_bay": mole_bay, "hard": hard, "slip": slip,
          "ladder": ladder, "fender": fender, "bollard": bollard, "light": light,
          "rock0": lambda c: rock(c, 1), "rock1": lambda c: rock(c, 2), "rock2": lambda c: rock(c, 3)}


def build(mid, col):
    return MODELS[mid](col)
