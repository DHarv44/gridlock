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
  winch       the slipway's hauling winch on a concrete plinth: its drum, frame and motor"""
import math

import kit
import materials as M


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


# The hauled-out hull: stern (-X) to bow (+X), its keel this far up on its blocks.
HL, HB, LIFT, WL = 11.0, 1.85, 0.6, 1.15


def breadth(t):
    """The hull's half-breadth at t (-1 stern .. 1 bow): full aft to a transom, fining to the stem."""
    return HB * (1.0 - max(0.0, t) ** 2.4) * (0.86 + 0.14 * min(1.0, (t + 1.0) * 2.5)) + 0.04


def section(t, n=2.6, m=9):
    """Half a section of the hull at t: [(y, z)] from the keel on the centreline out and up to the
    gunwale, a round-bilged superellipse; the keel rises toward the stem, the sheer sweeps up."""
    b = breadth(t)
    keel = 0.9 * max(0.0, t) ** 3
    top = 2.35 + 0.55 * max(0.0, t) ** 2
    d = top - keel
    pts = []
    for i in range(m):
        phi = (math.pi / 2) * (1 - i / (m - 1))
        y = b * abs(math.cos(phi)) ** (2 / n)
        z = d - d * abs(math.sin(phi)) ** (2 / n)
        pts.append((y, keel + z))
    return pts


def rake(t, z):
    """How far forward the bow's sections lean at height z: the stem raked, the forefoot cut away."""
    return 1.2 * max(0.0, t) ** 3 * z / 2.9


def hull_body(col, name, mat, z_top, grow=0.0):
    """A closed loft of the hull up to z_top (its waterline, or the gunwale), `grow` m proud."""
    rings = []
    m = 9
    for k in range(17):
        t = -1.0 + 2.0 * k / 16
        x = t * HL / 2
        half = section(t, m=m)
        # Clip the half-section at z_top, interpolating its last point onto the line.
        clipped = []
        for i, (y, z) in enumerate(half):
            if z <= z_top:
                clipped.append((y, z))
            else:
                y0, z0 = half[i - 1]
                f = (z_top - z0) / (z - z0) if z != z0 else 0.0
                clipped.append((y0 + (y - y0) * f, z_top))
                break
        while len(clipped) < m:
            clipped.append(clipped[-1])
        ring = [(x + rake(t, z), -(y + grow), z - grow * 0.5 + LIFT) for y, z in reversed(clipped)] \
            + [(x + rake(t, z), y + grow, z - grow * 0.5 + LIFT) for y, z in clipped]
        rings.append(ring)
    v, f = kit.loft(rings, cap0=True, cap1=True, closed=True)
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True))


def hull(col):
    out = [hull_body(col, "topsides", M.get("fs_topside"), 99.0),
           hull_body(col, "antifoul", M.get("fs_antifoul"), WL, grow=0.015),
           hull_body(col, "boottop", M.get("st_iron"), WL + 0.12, grow=0.008)]
    deck = 2.35 + LIFT
    # The working deck inside the gunwale, aft and amidships; forward it runs under the raised bow.
    ts = [-1.0 + 0.1 * k for k in range(16)]
    side = [(t * HL / 2, breadth(t) - 0.12) for t in ts]
    out.append(kit.plan_prism("deck", side + [(x, -y) for x, y in reversed(side)], deck - 0.4, deck + 0.03, col, M.get("fs_deck")))
    # A white rubbing strake along each gunwale, stem to transom (swept with its outside to the right).
    strake = [(-0.02, -0.2), (0.07, -0.2), (0.07, 0.04), (-0.02, 0.04)]
    for s in (-1, 1):
        ts = [1.0 - 0.1 * k for k in range(21)]
        top = lambda t: 2.35 + 0.55 * max(0.0, t) ** 2
        path = [(t * HL / 2 + rake(t, top(t)), s * breadth(t), top(t) + LIFT) for t in ts]
        out.append(kit.sweep("strake", path if s > 0 else list(reversed(path)), strake, col, M.get("hb_white")))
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


MODELS = {"canopy_bay": canopy_bay, "vent": vent, "stack": stack, "condenser": condenser, "flagpole": flagpole,
          "picnic": picnic, "net_rack": net_rack, "net_pile": net_pile, "hull": hull, "winch": winch}


def build(mid, col):
    return MODELS[mid](col)
