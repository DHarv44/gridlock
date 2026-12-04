"""The fishing harbour's dressing (PLAN.md section O), fitted by the client (render/harbourPremises.ts)
to the premises the pack asks for it (ZoneSpec.premises `dress`) and to the boatyard's hardstand.

Wall pieces stand on the ground with their back on the wall at X = 0, facing +X (out), centred on
Y = 0 along it; free pieces stand on the origin:
  canopy_bay  4 m (Y -2..2) of a market hall's steel canopy along its front, 3.6 m out: a sloping
              sheet roof with its gutter, a rafter and a post at the bay's start, a lamp under it
              (material role `lamp`: lit at night)
  vent        a roof extractor: a galvanised turret with its mushroom cap
  stack       a tall steel flue with banding and a cowl, standing on a roof
  condenser   refrigeration plant against a wall: a casing on legs, two fans on top, pipework in
  flagpole    a white mast with a ball finial, a blue flag at its head
  picnic      a timber picnic table with its benches
  net_rack    two posts and a rail with nets hung over it to dry (material role `chain`: the client cuts
              the mesh out), a line of floats along the top, the nets' heavy foot-ropes bunched below
  net_pile    a heap of net on the ground, its float line over it
  hull        a fishing boat hauled out on the hardstand, 11 m long, its keel on blocks and its sides
              held by boat props: red antifouling below the waterline, topsides, a wheelhouse forward
  winch       the slipway's hauling winch on a concrete plinth: its drum, frame and motor
  fish_boxes  plastic fish boxes stacked on a pallet on the wharf
  pot_stack   lobster pots stacked three high on the wharf, a coil of rope on top
  fish_stall  a fishmonger's stall under the market's canopy, its customer side +X: ice, the catch, a scale
  gull_*      a herring gull in parts the client moves (gull.py)"""
import math

import gull
import kit
import materials as M
import workhull


def canopy_bay(col):
    galv, sheet = M.get("st_galv"), M.get("fs_sheet")
    out = [kit.prism("roof", [(0.0, 4.5), (3.6, 4.12), (3.6, 4.2), (0.0, 4.58)], -2.0, 2.0, col, sheet)]
    out.append(kit.box("gutter", 3.52, 3.72, -2.0, 2.0, 4.0, 4.2, col, galv))
    out.append(kit.prism("rafter", [(0.0, 4.32), (3.6, 3.94), (3.6, 4.12), (0.0, 4.5)], -1.98, -1.86, col, M.get("fs_steel")))
    out.append(kit.lathe("post", [(0.0, 0.07), (4.0, 0.07)], col, M.get("fs_steel"), n=8, axis='Z', at=(3.3, -1.92, 0)))
    out.append(kit.box("plate", 3.18, 3.42, -2.04, -1.8, 0.0, 0.03, col, galv))
    out.append(kit.box("lamp", 1.6, 2.0, -0.12, 0.12, 4.02, 4.1, col, M.get("st_lens")))
    out.append(kit.box("lamp_body", 1.55, 2.05, -0.15, 0.15, 4.1, 4.25, col, galv))
    return out


def vent(col):
    galv = M.get("st_galv")
    return [kit.lathe("turret", [(0.0, 0.38), (0.12, 0.38), (0.12, 0.3), (0.75, 0.3), (0.75, 0.0)], col, galv, n=12, axis='Z'),
            kit.lathe("cap", [(0.82, 0.0), (0.82, 0.48), (0.9, 0.46), (1.05, 0.22), (1.1, 0.0)], col, galv, n=12, axis='Z')]


def stack(col):
    steel, band = M.get("fs_flue"), M.get("st_iron")
    out = [kit.lathe("flue", [(0.0, 0.62), (0.25, 0.62), (0.25, 0.45), (9.0, 0.42), (9.0, 0.0)], col, steel, n=14, axis='Z')]
    for z in (2.2, 4.6, 7.0):
        out.append(kit.lathe("band", [(z, 0.47), (z + 0.18, 0.47)], col, band, n=14, axis='Z', caps=False))
    out.append(kit.lathe("cowl", [(9.0, 0.0), (9.0, 0.55), (9.35, 0.55), (9.6, 0.15), (9.6, 0.0)], col, band, n=14, axis='Z'))
    return out


def condenser(col):
    grey, dark = M.get("in_grey"), M.get("st_iron")
    out = [kit.box("casing", 0.15, 1.15, -1.2, 1.2, 0.35, 1.55, col, grey, bev=0.02)]
    for y in (-1.1, 1.05):
        for x in (0.2, 1.05):
            out.append(kit.box("leg", x, x + 0.08, y, y + 0.08, 0.0, 0.36, col, dark))
    for y in (-0.6, 0.6):
        out.append(kit.lathe("fan", [(1.55, 0.5), (1.62, 0.5), (1.62, 0.0)], col, dark, n=14, axis='Z', at=(0.65, y, 0)))
        out.append(kit.lathe("hub", [(1.62, 0.09), (1.68, 0.06), (1.7, 0.0)], col, grey, n=8, axis='Z', at=(0.65, y, 0)))
    for z in (0.8, 1.05):
        out.append(kit.tube("pipe", [(0.15, 0.9, z), (0.0, 0.9, z)], 0.03, col, M.get("fs_copper"), n=6))
    return out


def flagpole(col):
    white = M.get("hb_white")
    out = [kit.lathe("pole", [(0.0, 0.08), (0.5, 0.07), (9.0, 0.04), (9.0, 0.0)], col, white, n=10, axis='Z')]
    out.append(kit.lathe("finial", [(9.0, 0.0), (9.02, 0.07), (9.1, 0.09), (9.18, 0.07), (9.22, 0.0)], col, M.get("fs_brass"), n=10, axis='Z'))
    out.append(kit.lathe("sleeve", [(0.0, 0.16), (0.35, 0.16), (0.35, 0.0)], col, M.get("st_concrete"), n=10, axis='Z'))
    # The flag, flying from the mast toward +Y, a little sag in its outer edge.
    out.append(kit.prism("flag", [(-0.01, 8.0), (0.01, 8.0), (0.01, 8.9), (-0.01, 8.9)], 0.05, 1.45, col, M.get("fs_flag")))
    out.append(kit.prism("flag_bar", [(-0.012, 8.38), (0.012, 8.38), (0.012, 8.52), (-0.012, 8.52)], 0.05, 1.45, col, white))
    return out


def picnic(col):
    wood = M.get("fs_table")
    out = [kit.box("top", -0.9, 0.9, -0.38, 0.38, 0.72, 0.76, col, wood)]
    for s in (-1, 1):
        y0, y1 = sorted((s * 0.62, s * 0.88))
        out.append(kit.box("bench", -0.9, 0.9, y0, y1, 0.42, 0.46, col, wood))
        # An A-frame at each end: two legs splayed under the benches, the bearer the benches sit on.
        x = s * 0.65
        for t in (-1, 1):
            out.append(kit.tube("leg", [(x, t * 0.8, 0.0), (x, t * 0.1, 0.72)], 0.035, col, wood, n=4))
        out.append(kit.box("bearer", x - 0.04, x + 0.04, -0.88, 0.88, 0.36, 0.42, col, wood))
    return out


def net_rack(col):
    wood, net = M.get("hb_pile"), M.get("fs_net")
    out = []
    for y in (-2.0, 2.0):
        out.append(kit.box("post", -0.07, 0.07, y - 0.07, y + 0.07, 0.0, 2.7, col, wood))
    out.append(kit.box("rail", -0.05, 0.05, -2.1, 2.1, 2.55, 2.65, col, wood))
    # Hung over the rail: a curtain each side, splayed out at the foot, a fold where it bunches.
    for s in (-1, 1):
        out.append(kit.prism("net", [(s * 0.04, 2.6), (s * 0.06, 2.6), (s * 0.42, 0.35), (s * 0.4, 0.35)], -1.85, 1.85, col, net))
        out.append(kit.prism("fold", [(s * 0.3, 1.2), (s * 0.34, 1.2), (s * 0.5, 0.3), (s * 0.46, 0.3)], -0.6, 0.4, col, net))
        out.append(kit.tube("footrope", [(s * 0.42, -1.85, 0.36), (s * 0.48, -0.6, 0.3), (s * 0.4, 0.6, 0.38), (s * 0.44, 1.85, 0.33)], 0.06, col, M.get("fs_net_pile"), n=6))
    for k in range(9):
        y = -1.8 + k * 0.45
        out.append(kit.lathe("float", [(-0.09, 0.0), (-0.09, 0.07), (0.09, 0.07), (0.09, 0.0)], col, M.get("fs_float"), n=8, axis='Y', at=(0.0, y, 2.72)))
    return out


def net_pile(col):
    net = M.get("fs_net_pile")
    prof = [(0.0, 1.1), (0.15, 1.08), (0.35, 0.85), (0.5, 0.45), (0.55, 0.0)]
    out = [kit.lathe("heap", prof, col, net, n=12, axis='Z')]
    for k in range(10):
        a = 2 * math.pi * k / 10
        out.append(kit.lathe("float", [(-0.08, 0.0), (-0.08, 0.06), (0.08, 0.06), (0.08, 0.0)], col, M.get("fs_float"), n=6, axis='Z',
                             at=(0.75 * math.cos(a), 0.75 * math.sin(a), 0.3)))
    return out


# The hauled-out hull (workhull.py), its keel this far up on its blocks.
LIFT = 0.6
HULL = workhull.H(11.0, 1.85, 2.35, lift=LIFT)


def hull(col):
    out = workhull.painted(HULL, col, M.get("fs_topside"), M.get("fs_antifoul"), M.get("st_iron"), 1.15)
    deck = HULL.D + LIFT
    out.append(workhull.deck(HULL, col, M.get("fs_deck")))
    out += workhull.strakes(HULL, col, M.get("hb_white"))
    # The wheelhouse forward of midships, its windows; the gunwale's capping rail; a mast aft.
    out.append(kit.box("wheelhouse", 0.4, 2.6, -1.05, 1.05, deck, deck + 2.0, col, M.get("hb_white"), bev=0.03))
    out.append(kit.box("windows", 2.55, 2.63, -0.9, 0.9, deck + 1.3, deck + 1.8, col, M.get("st_glass")))
    for s in (-1, 1):
        y0, y1 = sorted((s * 1.0, s * 1.07))
        out.append(kit.box("side_win", 0.7, 2.3, y0, y1, deck + 1.3, deck + 1.75, col, M.get("st_glass")))
    out.append(kit.box("roof", 0.3, 2.7, -1.12, 1.12, deck + 2.0, deck + 2.1, col, M.get("fs_topside")))
    out.append(kit.lathe("mast", [(0.0, 0.07), (4.5, 0.05), (4.5, 0.0)], col, M.get("hb_white"), n=8, axis='Z', at=(-2.0, 0, deck)))
    # The keel blocks and the props either side.
    timber = M.get("hb_kerb")
    for x in (-3.5, 0.0, 2.2):
        out.append(kit.box("block", x - 0.35, x + 0.35, -0.3, 0.3, 0.0, LIFT + 0.02, col, timber))
    for x in (-3.0, 0.3, 3.0):
        for s in (-1, 1):
            out.append(kit.tube("prop", [(x, s * 2.5, 0.05), (x, s * 2.05, 1.2), (x, s * 1.88, 1.75)], 0.04, col, M.get("in_yellow"), n=6))
            out.append(kit.box("pad", x - 0.18, x + 0.18, s * 2.5 - 0.18, s * 2.5 + 0.18, 0.0, 0.04, col, M.get("st_iron")))
    return out


def winch(col):
    conc, red, dark = M.get("st_concrete"), M.get("hb_red"), M.get("st_iron")
    out = [kit.box("plinth", -0.7, 0.7, -0.9, 0.9, 0.0, 0.45, col, conc)]
    out.append(kit.lathe("drum", [(-0.45, 0.0), (-0.45, 0.34), (-0.4, 0.34), (-0.4, 0.24), (0.4, 0.24), (0.4, 0.34), (0.45, 0.34), (0.45, 0.0)],
                         col, red, n=14, axis='Y', at=(0.0, 0.0, 0.95)))
    out.append(kit.lathe("cable", [(-0.39, 0.0), (-0.39, 0.27), (0.39, 0.27), (0.39, 0.0)], col, dark, n=14, axis='Y', at=(0.0, 0.0, 0.95)))
    for s in (-1, 1):
        y0, y1 = sorted((s * 0.5, s * 0.6))
        out.append(kit.prism("cheek", [(-0.5, 0.45), (0.5, 0.45), (0.2, 1.35), (-0.2, 1.35)], y0, y1, col, red))
    out.append(kit.box("motor", -0.35, 0.35, -0.85, -0.6, 0.45, 1.05, col, dark, bev=0.02))
    return out


def fish_boxes(col):
    """Plastic fish boxes stacked on a pallet, four to a layer, in the colours of the boats that own them."""
    out = [kit.box("pallet", -0.6, 0.6, -0.5, 0.5, 0.0, 0.14, col, M.get("fs_table"))]
    tones = ("fs_box_blue", "fs_box_blue", "fs_box_red", "fs_box_grey")
    for k in range(5):
        for i, x in enumerate((-0.3, 0.3)):
            for j, y in enumerate((-0.25, 0.25)):
                if k == 4 and (i + j) % 2:
                    continue
                z = 0.14 + k * 0.27
                out.append(kit.box("box", x - 0.29, x + 0.29, y - 0.24, y + 0.24, z, z + 0.26, col, M.get(tones[(k + i * 2 + j) % 4])))
    return out


def pot_stack(col):
    """Lobster pots stacked three high, their frames dark, their mesh coated green, a rope coiled on top."""
    out = []
    for k, n in enumerate((3, 3, 2)):
        for i in range(n):
            x, z = (-0.85 if n == 3 else -0.42) + i * 0.85, k * 0.46
            out.append(kit.box("pot", x - 0.4, x + 0.4, -0.3, 0.3, z, z + 0.44, col, M.get("fs_pot")))
            for y in (-0.3, 0.3):
                out.append(kit.box("rail", x - 0.41, x + 0.41, y - 0.02, y + 0.02, z + 0.4, z + 0.45, col, M.get("fs_trawl_door")))
    out.append(kit.lathe("coil", [(0.0, 0.0), (0.0, 0.3), (0.12, 0.28), (0.12, 0.0)], col, M.get("fs_rope"), n=10, axis='Z', at=(0.0, 0.0, 1.38)))
    return out


def fish_stall(col):
    """A fishmonger's stall: a steel table, its bed of ice sloping down to the customer, the catch laid
    on it in rows head out, price tags in the ice, a hanging scale at one end, boxes under it."""
    galv, steel, ice = M.get("st_galv"), M.get("fs_steel"), M.get("fs_ice")
    out = [kit.prism("bed", [(-0.5, 0.8), (0.5, 0.8), (0.5, 0.86), (-0.5, 1.02)], -1.2, 1.2, col, ice)]
    out.append(kit.prism("tray", [(-0.52, 0.74), (0.52, 0.74), (0.52, 0.9), (0.48, 0.9), (0.48, 0.8), (-0.52, 0.8)], -1.22, 1.22, col, galv))
    for x in (-0.45, 0.45):
        for y in (-1.1, 1.1):
            out.append(kit.box("leg", x - 0.025, x + 0.025, y - 0.025, y + 0.025, 0.0, 0.74, col, steel))
    out.append(kit.box("shelf", -0.45, 0.45, -1.1, 1.1, 0.18, 0.21, col, galv))
    # The catch: silver fish, red fish and mackerel by turns along the stall.
    kinds = ("fs_fish", "fs_fish_red", "fs_fish_dark")
    for j, y in enumerate((-0.95, -0.62, -0.29, 0.04, 0.37, 0.7)):
        mat = M.get(kinds[j // 2])
        for i, x in enumerate((-0.32, 0.0, 0.32)):
            z, yy = 0.86 + (0.5 - x) * 0.16 + 0.025, y + (i % 2) * 0.06
            out.append(kit.lathe("fish", [(-0.17, 0.0), (-0.13, 0.024), (0.0, 0.036), (0.11, 0.03), (0.17, 0.0)], col, mat, n=6,
                                 axis='X', at=(x, yy, z)))
            out.append(kit.plan_prism("tail", [(x - 0.14, yy), (x - 0.21, yy - 0.045), (x - 0.21, yy + 0.045)], z - 0.008, z + 0.008, col, mat))
    for y in (-0.8, 0.2):
        out.append(kit.box("tag", 0.4, 0.42, y - 0.06, y + 0.06, 0.86, 0.95, col, M.get("fs_enamel")))
    # The scale on its post at the far end: arm, dial, the pan hung under it on its chains.
    out.append(kit.box("post", -0.5, -0.46, 1.24, 1.28, 0.0, 1.95, col, steel))
    out.append(kit.box("arm", -0.5, 0.15, 1.24, 1.28, 1.91, 1.95, col, steel))
    out.append(kit.lathe("dial", [(-0.03, 0.0), (-0.03, 0.12), (0.03, 0.12), (0.03, 0.0)], col, M.get("fs_enamel"), n=14, axis='X', at=(0.12, 1.26, 1.7)))
    out.append(kit.lathe("face", [(0.031, 0.0), (0.031, 0.1), (0.034, 0.1), (0.034, 0.0)], col, M.get("fs_board"), n=14, axis='X', at=(0.12, 1.26, 1.7)))
    out.append(kit.lathe("pan", [(1.3, 0.0), (1.3, 0.14), (1.36, 0.17), (1.38, 0.17), (1.34, 0.0)], col, galv, n=14, axis='Z', at=(0.12, 1.26, 0.0)))
    for a in (0.0, 2.1, 4.2):
        out.append(kit.tube("chain", [(0.12, 1.26, 1.58), (0.12 + 0.15 * math.cos(a), 1.26 + 0.15 * math.sin(a), 1.37)], 0.006, col, galv, n=3, caps=False))
    for k, (x, y) in enumerate(((-0.1, -0.6), (-0.1, 0.5))):
        out.append(kit.box("box", x - 0.29, x + 0.29, y - 0.24, y + 0.24, 0.21, 0.47, col, M.get("fs_box_blue" if k else "fs_box_grey")))
    return out


MODELS = {"canopy_bay": canopy_bay, "vent": vent, "stack": stack, "condenser": condenser, "flagpole": flagpole,
          "picnic": picnic, "net_rack": net_rack, "net_pile": net_pile, "hull": hull, "winch": winch,
          "fish_boxes": fish_boxes, "pot_stack": pot_stack, "fish_stall": fish_stall,
          "gull_body": gull.body, "gull_wing": gull.wing, "gull_legs": gull.legs}


def build(mid, col):
    return MODELS[mid](col)
