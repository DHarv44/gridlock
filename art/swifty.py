"""Swiftbox's sidewalk robots (docs/STORY.md, "Swifties, the robots"), drawn by the client as the
`swifty` peds' bodies (packs: peds.ts `rover.model`).

  swifty_rover  a knee-high, six-wheeled insulated cooler box in Swiftbox navy with the orange band,
                rubber bumpers low on the front and back. The lid (most of the top) hinges at the
                back where it meets the box; a fixed brow at the front carries the status light.
                Two light-up eyes behind a dark visor on the front face, a flag on a whip off the
                back corner, an orange chevron on the lid pointing the way it rolls.

Also the Swift Pulse smartwatch (swift_pulse.py, model `swift_pulse`).

On the ground, centered on the footprint, +X forward. Moving parts (build.py assemble):
  lid     anim `lid`, pivot on the hinge line (the back edge of the lid's seam)
  eyes    anim `eyes`, the two lenses (material role `lamp`: lit at night)
  status  anim `status`, the round light on the brow the game flashes orange or green
  wheels  parts.spins, six hubs
"""
import math

import kit
import materials as M
import parts
import swift_pulse

# The box: half-length, half-width, the seam between box and lid, the top.
HX, HY = 0.335, 0.255
Z0, SEAM, TOP = 0.19, 0.47, 0.55
CORNER = 0.06
# The brow (fixed) runs from here to the front; the lid from here back.
SPLIT = 0.20
# Wheels: radius, tire width, the hubs' x and y.
WR, WW = 0.09, 0.055
WX, WY = (-0.235, 0.0, 0.235), 0.245
EYE_Z, EYE_Y = 0.412, 0.085
STATUS_X = 0.27


def rrect(x0, x1, hy, rb, rf, z, k=4):
    """A plan rounded rectangle at height z, counterclockwise from above: corner radius rb at the
    back corners, rf at the front."""
    pts = []
    for cx, cy, r, a0 in ((x1 - rf, -hy + rf, rf, -90), (x1 - rf, hy - rf, rf, 0),
                          (x0 + rb, hy - rb, rb, 90), (x0 + rb, -hy + rb, rb, 180)):
        for i in range(k + 1):
            a = math.radians(a0 + 90.0 * i / k)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return pts


def shell(name, x0, x1, hy, rb, rf, levels, col, mat, caps=True):
    """Rounded-rectangle rings lofted up through `levels` [(z, inset)]: rounded edges for free."""
    rings = []
    for z, d in levels:
        rings.append(rrect(x0 + d, x1 - d, hy - d, max(rb - d, 0.003), max(rf - d, 0.003), z))
    v, f = kit.loft(rings, cap0=caps, cap1=caps)
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True, sharp=40))


def tag(obs, part, pivot):
    for o in obs:
        o["anim"], o["part"], o["pivot"] = part, part, pivot
    return obs


def wheels(col):
    tyre, hub = M.get("cabin_dark"), M.get("in_grey")
    out = []
    for x in WX:
        for s in (-1, 1):
            y = s * WY
            prof = [(y - WW / 2, WR * 0.8), (y - WW / 2 + 0.01, WR), (y + WW / 2 - 0.01, WR), (y + WW / 2, WR * 0.8)]
            t = kit.lathe("tyre", prof, col, tyre, n=12, axis='Y', at=(x, 0, WR))
            face = y + s * WW / 2
            h = kit.lathe("hub", [(face + s * 0.001, WR * 0.55), (face + s * 0.005, WR * 0.45), (face + s * 0.007, 0.0)],
                          col, hub, n=10, axis='Y', at=(x, 0, WR), caps=False)
            out += parts.spins([t, h], (x, y, WR))
    return out


def swifty_rover(col):
    navy, orange, dark = M.get("navy"), M.get("amber"), M.get("trim")
    out = []
    # The chassis tub between the wheels, and stub axles out to them.
    out.append(kit.box("tub", -0.3, 0.3, -0.205, 0.205, 0.055, Z0 + 0.01, col, M.get("underbody"), bev=0.02))
    for x in WX:
        out.append(kit.lathe("axle", [(-0.222, 0.018), (0.222, 0.018)], col, M.get("underbody"), n=6, axis='Y', at=(x, 0, WR)))
    # The box: a rounded bottom edge, straight walls up to the lid's seam (a small groove there).
    out.append(shell("box", -HX, HX, HY, CORNER, CORNER,
                     [(Z0, 0.012), (Z0 + 0.015, 0.0), (SEAM - 0.008, 0.0), (SEAM, 0.006)], col, navy))
    # The orange band round the middle, a sleeve just proud of the walls.
    out.append(shell("band", -HX, HX, HY, CORNER, CORNER,
                     [(0.29, 0.0), (0.293, -0.005), (0.347, -0.005), (0.35, 0.0)], col, orange, caps=False))
    # Rubber bumpers low on the front and back.
    for s in (-1, 1):
        x0, x1 = sorted((s * (HX - 0.01), s * (HX + 0.015)))
        out.append(kit.box("bumper", x0, x1, -0.2, 0.2, 0.2, 0.255, col, dark, bev=0.01, seg=2))
    # The face: a dark visor the eyes shine through.
    out.append(kit.box("visor", HX - 0.004, HX + 0.004, -0.165, 0.165, 0.372, 0.452, col, M.get("smoked_glass"), bev=0.003))
    # The brow: the fixed front of the top, carrying the status light.
    out.append(shell("brow", SPLIT + 0.005, HX, HY, 0.008, CORNER,
                     [(SEAM, 0.006), (SEAM + 0.008, 0.0), (TOP - 0.015, 0.0), (TOP, 0.016)], col, navy))
    # The cargo well's dark liner, seen when the lid is open (hidden under it when shut).
    out.append(kit.box("well", -HX + 0.03, SPLIT - 0.025, -HY + 0.03, HY - 0.03, SEAM - 0.002, SEAM + 0.002, col, M.get("st_liner")))
    out.append(kit.box("seam", SPLIT - 0.006, SPLIT + 0.006, -HY + 0.01, HY - 0.01, SEAM - 0.01, TOP - 0.012, col, dark))
    out.append(kit.lathe("status_ring", [(TOP - 0.004, 0.03), (TOP + 0.006, 0.03), (TOP + 0.006, 0.0)], col, dark,
                         n=12, axis='Z', at=(STATUS_X, 0, 0)))
    # Hinge knuckles on the back at the seam.
    for s in (-1, 1):
        out.append(kit.lathe("hinge", [(s * 0.12, 0.009), (s * 0.18, 0.009)], col, dark, n=6, axis='Y', at=(-HX - 0.004, 0, SEAM)))
    # The flag's whip: a bracket on the back corner, the rod bending back a little up its length,
    # outboard of the lid so the open lid clears it.
    wy = HY + 0.011
    out.append(kit.box("whip_mount", -HX - 0.015, -HX + 0.02, wy - 0.014, wy + 0.014, 0.27, 0.335, col, dark, bev=0.006))
    rod = [(-HX, wy, 0.33), (-HX - 0.003, wy, 0.62), (-HX - 0.01, wy + 0.003, 0.9), (-HX - 0.022, wy + 0.006, 1.12), (-HX - 0.038, wy + 0.008, 1.33)]
    out.append(kit.tube("whip", rod, 0.006, col, dark, n=5))
    out.append(kit.lathe("whip_tip", [(1.325, 0.011), (1.338, 0.011), (1.345, 0.0)], col, orange, n=6, axis='Z', at=(-HX - 0.038, wy + 0.008, 0)))
    # The pennant streaming back off the top of the rod.
    tx = -HX - 0.03
    out.append(kit.prism("pennant", [(tx + 0.008, 1.32), (tx - 0.008, 1.16), (tx - 0.24, 1.255)], wy + 0.006, wy + 0.01, col, orange))

    # The lid: most of the top, hinged at the back on the seam.
    lid = [shell("lid", -HX, SPLIT - 0.005, HY, CORNER, 0.008,
                 [(SEAM, 0.006), (SEAM + 0.008, 0.0), (TOP - 0.015, 0.0), (TOP, 0.016)], col, navy)]
    # An orange chevron on it pointing ahead (the way it rolls, read from the street camera).
    chev = [(0.07, 0.0), (-0.04, 0.13), (-0.1, 0.13), (0.01, 0.0), (-0.1, -0.13), (-0.04, -0.13)]
    lid.append(kit.plan_prism("chevron", [(x - 0.08, y) for x, y in chev], TOP - 0.001, TOP + 0.003, col, orange))
    out += tag(lid, "lid", (-HX, 0.0, SEAM))

    # The eyes: two lenses on the visor, lit at night (role `lamp`).
    eyes = []
    for s in (-1, 1):
        eyes.append(kit.lathe("eye", [(HX + 0.004, 0.032), (HX + 0.008, 0.027), (HX + 0.01, 0.0)], col, M.get("st_lens"),
                              n=12, axis='X', at=(0, s * EYE_Y, EYE_Z)))
    out += tag(eyes, "eyes", (HX + 0.01, 0.0, EYE_Z))

    # The status light: a small white lens dome on the brow (its own material: the game recolors
    # it orange or green when it flashes).
    st = kit.lathe("status", [(TOP + 0.006, 0.022), (TOP + 0.016, 0.019), (TOP + 0.024, 0.01), (TOP + 0.027, 0.0)], col, M.get("white"),
                   n=10, axis='Z', at=(STATUS_X, 0, 0))
    out += tag([st], "status", (STATUS_X, 0.0, TOP + 0.015))

    out += wheels(col)
    return out


def shifty_pro(col):
    white, dark = M.get("white"), M.get("trim")
    out = [kit.lathe("shell", [(0.14, 0), (0.16, 0.20), (0.20, 0.27), (0.45, 0.29),
                               (0.53, 0.27), (0.61, 0.22), (0.67, 0.13), (0.69, 0)], col, white, n=24, axis='Z')]
    for k in range(3):
        a = 2 * math.pi * k / 3
        x, y = math.cos(a) * 0.23, math.sin(a) * 0.23
        out.append(kit.lathe("boot", [(0, 0.04), (0.04, 0.07), (0.09, 0.065)], col, dark, n=10, axis='Z', at=(x,y,0)))
        out.append(kit.lathe("leg", [(0.08, 0.08), (0.14, 0.08), (0.24, 0.055)], col, white, n=10, axis='Z', at=(x,y,0)))
    light = kit.lathe("beacon", [(0.68, 0.047), (0.72, 0.04), (0.74, 0)], col, white, n=12, axis='Z')
    return out + tag([light], "status", (0, 0, 0.71))


def rebuilt(col, first=False):
    dark, metal = M.get("trim"), M.get("in_grey")
    out = swifty_rover(col)
    for obj in list(out):
        if obj.name.split(".")[0] in ("pennant", "whip", "whip_tip"):
            out.remove(obj)
            import bpy
            bpy.data.objects.remove(obj, do_unlink=True)
    out.append(kit.tube("bent", [(-0.35,0.2,0.3),(-0.35,0.2,0.67),(-0.44,0.22,0.75),(-0.43,0.22,0.84)], 0.009, col, metal, n=6))
    for side in (-1, 1):
        y = side * 0.26
        if first:
            out.append(kit.box("track", -0.33,0.33,y-0.045,y+0.045,0.003,0.186,col,dark,bev=0.042))
            for i in range(-5,6):
                x = i * 0.055
                out.append(kit.box("tread", x-0.012,x+0.012,y-0.05,y+0.05,0.01,0.17,col,metal))
        out.append(kit.box("patch", -0.22,0.04,y-0.01,y+0.01,0.25,0.36,col,metal,bev=0.005))
        for x in (-0.2,0.02):
            for z in (0.27,0.34):
                out.append(kit.lathe("screw", [(y-0.015,0.009),(y+0.015,0.009)],col,dark,n=6,axis='Y',at=(x,0,z)))
    return out


MODELS = {"swifty_rover": swifty_rover, "tracked": lambda col: rebuilt(col, True),
          "scrap": rebuilt, "dome": shifty_pro, **swift_pulse.MODELS}


def build(mid, col):
    return MODELS[mid](col)
