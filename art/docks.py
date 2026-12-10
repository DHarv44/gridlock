"""The docks (street audit T2): an ISO 20 ft shipping container, drawn by the client in place of the
container yards' boxes (render/containerModels.ts), each in its yard color (material `ct_paint`, role
`paint`); and the quay's pieces (render/quayModels.ts): the seafront railing's bay and end post, a
mooring bollard and a timber pile.

The container stands at the origin on the ground, its length along +X, Z up: 6.06 m long, 2.44 m wide,
2.59 m high. Walls set in between the top and bottom rails, corner posts with steel castings top and
bottom, and the cargo doors at +X with their four locking bars, cam keepers and handles. The
corrugation (walls, roof, ends, doors) is the client's shading, not geometry: there are thousands."""
import math

import kit
import materials as M

L, W, H = 6.06, 2.44, 2.59
X0, X1, Y = -L / 2, L / 2, W / 2


def container(col):
    paint, steel = M.get("ct_paint"), M.get("st_galv")
    out = []
    # The box, set in from the rails. Its corrugation (walls, roof, ends, doors) is shading: the
    # client's container material ripples the normals, so 2,000-odd containers stay cheap.
    out.append(kit.box("walls", X0 + 0.04, X1 - 0.04, -Y + 0.03, Y - 0.03, 0.15, H - 0.05, col, paint))
    # Top and bottom side rails, end rails.
    for y0, y1 in ((-Y, -Y + 0.1), (Y - 0.1, Y)):
        out.append(kit.box("toprail", X0, X1, y0, y1, H - 0.12, H, col, paint))
        out.append(kit.box("botrail", X0, X1, y0, y1, 0.0, 0.16, col, paint))
    for x0, x1 in ((X0, X0 + 0.12), (X1 - 0.12, X1)):
        out.append(kit.box("endtop", x0, x1, -Y, Y, H - 0.2, H, col, paint))
        out.append(kit.box("endbot", x0, x1, -Y, Y, 0.0, 0.18, col, paint))
    # Corner posts, with castings (the twistlock holes' blocks) at all eight corners.
    for x in (X0, X1 - 0.16):
        for y in (-Y, Y - 0.16):
            out.append(kit.box("post", x, x + 0.16, y, y + 0.16, 0.0, H, col, paint))
            for z0, z1 in ((0.0, 0.12), (H - 0.12, H)):
                out.append(kit.box("casting", x - 0.005, x + 0.165, y - 0.005, y + 0.165, z0, z1, col, steel))
    # Doors (+X): two leaves meeting in the middle, two locking bars each with their handles.
    out.append(kit.box("seam", X1 - 0.04, X1 + 0.01, -0.012, 0.012, 0.18, H - 0.2, col, M.get("st_liner")))
    for side in (-1, 1):
        for bar in (0.2, 0.47):
            y = side * bar
            out.append(kit.box("bar", X1 + 0.015, X1 + 0.05, y - 0.018, y + 0.018, 0.12, H - 0.1, col, steel))
            out.append(kit.box("keeper", X1 + 0.0, X1 + 0.06, y - 0.04, y + 0.04, 0.12, 0.2, col, steel))
            out.append(kit.box("keeper", X1 + 0.0, X1 + 0.06, y - 0.04, y + 0.04, H - 0.18, H - 0.1, col, steel))
            h0, h1 = sorted((y - side * 0.02, y + side * 0.22))
            out.append(kit.box("handle", X1 + 0.05, X1 + 0.08, h0, h1, 1.08, 1.12, col, steel))
    # The forklift pockets in the bottom side rails.
    for x in (-1.05, 1.05):
        for y0, y1 in ((-Y - 0.004, -Y + 0.02), (Y - 0.02, Y + 0.004)):
            out.append(kit.box("pocket", x - 0.18, x + 0.18, y0, y1, 0.03, 0.13, col, M.get("st_liner")))
    return out


RAIL_H, KERB_H, KERB_W = 1.05, 0.3, 0.28


def _finial_ball(name, c, r, col, mat, n=6):
    prof = [(-r * math.cos(math.pi * k / 4), r * math.sin(math.pi * k / 4)) for k in range(5)]
    return kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c)


def rail_bay(col):
    """A 2 m bay of Bayhaven's coastal promenade railing along +X (-1..1), post at -1: dressed
    concrete curb + pale stone coping, coastal-teal flanged stanchions with marine bronze finials,
    double-bar top frieze, slim balusters, and a signature center coastal diamond medallion."""
    conc, cope = M.get("st_concrete"), M.get("qy_cope")
    steel, brass = M.get("qy_rail"), M.get("qy_brass")
    out = [
        # Stepped concrete seawall curb + pale dressed stone overhang coping.
        kit.box("kerb_base", -1.0, 1.0, -KERB_W / 2 - 0.014, KERB_W / 2 + 0.014, 0.0, 0.06, col, conc),
        kit.box("kerb", -1.0, 1.0, -KERB_W / 2, KERB_W / 2, 0.06, KERB_H - 0.015, col, conc),
        kit.box("cope", -1.0, 1.0, -KERB_W / 2 - 0.022, KERB_W / 2 + 0.022, KERB_H - 0.015, KERB_H + 0.04, col, cope),
    ]
    out += rail_post(col, -1.0)
    # Contoured top handrail + frieze sub-rail + bottom rail.
    out.append(kit.box("handrail", -1.0, 1.0, -0.032, 0.032, RAIL_H - 0.045, RAIL_H - 0.005, col, steel))
    out.append(kit.box("frieze_rail", -1.0, 1.0, -0.018, 0.018, 0.91, 0.935, col, steel))
    out.append(kit.box("bot_rail", -1.0, 1.0, -0.020, 0.020, 0.43, 0.46, col, steel))
    # Slim vertical coastal balusters flanking the center medallion.
    for x in (-0.72, -0.44, 0.44, 0.72):
        out.append(kit.box("baluster", x - 0.011, x + 0.011, -0.011, 0.011, 0.455, 0.915, col, steel))
    # Top frieze vertical picket studs.
    for x in (-0.72, -0.44, 0.0, 0.44, 0.72):
        out.append(kit.box("frieze_stud", x - 0.010, x + 0.010, -0.010, 0.010, 0.93, RAIL_H - 0.04, col, steel))
    # Center Bayhaven maritime diamond brace + compass cross-spokes anchoring the bronze boss.
    pts = [(0.0, 0.0, 0.91), (0.25, 0.0, 0.685), (0.0, 0.0, 0.46), (-0.25, 0.0, 0.685), (0.0, 0.0, 0.91)]
    out.append(kit.tube("diamond", pts, 0.013, col, steel, n=4, caps=False))
    out.append(kit.tube("mid_tie_h", [(-0.44, 0.0, 0.685), (0.44, 0.0, 0.685)], 0.011, col, steel, n=4))
    out.append(kit.tube("mid_tie_v", [(0.0, 0.0, 0.46), (0.0, 0.0, 0.91)], 0.010, col, steel, n=4))
    out.append(_finial_ball("medallion", (0.0, 0.0, 0.685), 0.044, col, brass, n=6))
    return out


def rail_post(col, x=0.0):
    """Coastal-teal flanged maritime stanchion post with bolted baseplate, collar & bronze finial."""
    steel, brass = M.get("qy_rail"), M.get("qy_brass")
    out = [
        kit.box("flange", x - 0.068, x + 0.068, -0.068, 0.068, KERB_H + 0.038, KERB_H + 0.064, col, steel),
        kit.box("plinth", x - 0.050, x + 0.050, -0.050, 0.050, KERB_H + 0.064, KERB_H + 0.135, col, steel),
        kit.box("post", x - 0.038, x + 0.038, -0.038, 0.038, KERB_H + 0.13, RAIL_H + 0.005, col, steel),
        kit.box("mid_ring", x - 0.048, x + 0.048, -0.048, 0.048, 0.665, 0.705, col, steel),
        kit.box("cap", x - 0.054, x + 0.054, -0.054, 0.054, RAIL_H, RAIL_H + 0.038, col, steel),
        kit.box("cap_top", x - 0.040, x + 0.040, -0.040, 0.040, RAIL_H + 0.038, RAIL_H + 0.058, col, steel),
        _finial_ball("finial", (x, 0.0, RAIL_H + 0.095), 0.038, col, brass, n=6),
    ]
    return out


def bollard(col):
    """Cast-iron harbor mooring bollard on a bolted octagonal deck plate, with dual mooring
    horns, overhanging lip cap, and coiled weathered hemp hawser line wrapped around the waist."""
    iron, rope = M.get("qy_bollard"), M.get("qy_rope")
    out = [
        # Bolted octagonal deck baseplate.
        kit.lathe("baseplate", [(0.0, 0.0), (0.0, 0.255), (0.042, 0.255), (0.052, 0.23), (0.052, 0.0)], col, iron, n=8, axis='Z'),
        # Flared & waisted cast-iron marine barrel with thick overhanging lip crown.
        kit.lathe("bollard", [
            (0.045, 0.185), (0.10, 0.138), (0.14, 0.118), (0.31, 0.116),
            (0.37, 0.175), (0.435, 0.182), (0.475, 0.14), (0.505, 0.0),
        ], col, iron, n=12, axis='Z'),
        # Twin tapered mooring horns / cleat lugs perpendicular to the barrel.
        kit.tube("horns", [(0.0, -0.245, 0.365), (0.0, 0.0, 0.365), (0.0, 0.245, 0.365)], 0.042, col, iron, n=8),
    ]
    # 4 hex anchor bolts around the baseplate.
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        b = kit.lathe("bolt", [(0.042, 0.022), (0.068, 0.022), (0.072, 0.0)], col, iron, n=6, axis='Z',
                      at=(0.205 * math.cos(a), 0.205 * math.sin(a), 0.0))
        out.append(b)
    # 2 bold coiled wraps of weathered tan hemp hawser around the bollard waist.
    for turn in range(2):
        z0 = 0.155 + turn * 0.056
        pts = [(0.148 * math.cos(2 * math.pi * k / 9), 0.148 * math.sin(2 * math.pi * k / 9), z0 + 0.014 * (k / 9)) for k in range(10)]
        out.append(kit.tube("rope", pts, 0.026, col, rope, n=4, caps=False))
    return out


def pile(col):
    """Round 12-sided weathered creosote harbor timber piling with tide-darkened base, chamfered
    crown, twin bolted forged-iron tension bands, and coiled hemp mooring rope wrap."""
    wood, wet = M.get("qy_pile"), M.get("qy_pile_wet")
    iron, rope = M.get("qy_bollard"), M.get("qy_rope")
    out = [
        # Lower tide-darkened creosote base reaching down into the dock deck/water.
        kit.lathe("pile_wet", [(-0.40, 0.172), (0.18, 0.162), (0.18, 0.0)], col, wet, n=12, axis='Z'),
        # Upper sun-weathered timber piling with chamfered rain-shedding crown.
        kit.lathe("pile_top", [(0.16, 0.162), (0.91, 0.146), (0.97, 0.118), (0.985, 0.0)], col, wood, n=12, axis='Z'),
    ]
    # Twin forged-iron anti-split tension bands with clamping bolt lugs.
    for z in (0.66, 0.82):
        r = 0.157 if z < 0.75 else 0.153
        out.append(kit.lathe("band", [(z - 0.026, r), (z + 0.026, r), (z + 0.026, r - 0.016), (z - 0.026, r - 0.016)], col, iron, n=12, axis='Z'))
        out.append(kit.box("lug", r - 0.008, r + 0.032, -0.022, 0.022, z - 0.022, z + 0.022, col, iron))
    # 2 bold wraps of thick weathered hemp mooring line coiled neatly around the upper piling.
    for turn in range(2):
        z0 = 0.45 + turn * 0.060
        pts = [(0.178 * math.cos(2 * math.pi * k / 9), 0.178 * math.sin(2 * math.pi * k / 9), z0 + 0.015 * (k / 9)) for k in range(10)]
        out.append(kit.tube("rope", pts, 0.028, col, rope, n=4, caps=False))
    return out


MODELS = {"container": container, "rail_bay": rail_bay, "rail_post": rail_post, "bollard": bollard, "pile": pile}


def build(mid, col):
    return MODELS[mid](col)
