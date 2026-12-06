"""Lift kits for the cars that take one (garage_parts.py lists them as `<vehicle id>_lift`): what
shows under a lifted car, built on the car itself so it fits its wheels and body. The game lifts
the car by fixed numbers (render/garageLooks.ts LIFT): its tires grow TIRE times about the ground
and its body rises RISE meters. The kit is drawn in the car's model space as lifted (x forward,
y left, z up, meters; the ground at z 0), on the car's root, not on the raised body:

- A solid axle under each pair of wheels, a differential on it.
- A long coil-over shock by each wheel, from the axle up into the wheel well.
- Trailing links from each axle back (or forward) to the frame.
- Frame rails under the body, from axle to axle, which the lift lays bare.
"""
import math

import bpy

import armor
import kit
import materials as M

# The pack's lift kit (bayhaven garage.ts, stance {ride 0.28, wheels 1.2}); keep in step with
# render/garageLooks.ts LIFT.
TIRE = 1.2
RISE = 0.28
# The pack's liftable vehicles (VehicleSpec.liftable).
LIFTED = ["pickup", "suv", "police_suv", "jeep", "humvee"]


def _shock(x, y, z0, z1, col):
    """A lean coil-over: dark body below, chrome rod, a red coil round the top two thirds."""
    h = z1 - z0
    out = [kit.lathe("shock", [(0.0, 0.0), (0.0, 0.034), (0.55 * h, 0.034), (0.55 * h, 0.0)], col, M.get("gp_shock"), n=6, axis='Z', at=(x, y, z0))]
    out.append(kit.lathe("rod", [(0.55 * h, 0.015), (h, 0.015)], col, M.get("gp_rod"), n=5, axis='Z', at=(x, y, z0), caps=False))
    turns, seg = 4, 6
    helix = [(x + 0.06 * math.cos(2 * math.pi * k / seg), y + 0.06 * math.sin(2 * math.pi * k / seg), z0 + h * (0.3 + 0.62 * k / (turns * seg))) for k in range(turns * seg + 1)]
    out.append(kit.tube("coil", helix, 0.012, col, M.get("gp_spring"), n=3, caps=False))
    return out


def build(vid, col):
    objs, dims = armor._car(vid, col)
    L = dims["length"]
    hubs = []
    for o in objs:
        hb = o.get("hub")
        if hb is not None and all(abs(hb[0] - q[0]) + abs(hb[1] - q[1]) > 1e-3 for q in hubs):
            hubs.append((hb[0], hb[1], hb[2]))
    r = max(h[2] for h in hubs)
    # The wheel's width: its tire's extent across the car.
    tyre = next(o for o in objs if o.name.startswith("wheel_tyre"))
    ys = [(tyre.matrix_world @ v.co).y for v in tyre.data.vertices]
    w = max(ys) - min(ys)
    # The body's underside between the axles, as built (before the lift).
    body = next(o for o in objs if o.type == 'MESH' and not o.get("anim"))
    zs = [(body.matrix_world @ v.co).z for v in body.data.vertices if abs((body.matrix_world @ v.co).x) < 0.15 * L]
    floor = min(zs) + RISE
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)

    iron, dark = M.get("gp_bar"), M.get("gp_shock")
    zh = r * TIRE
    axles = sorted({round(h[0], 3) for h in hubs}, reverse=True)
    track = max(abs(h[1]) for h in hubs)
    inner = track - w / 2  # a tire's inside face
    rail = inner - 0.22
    out = []
    for i, x in enumerate(axles):
        back = -1 if i == 0 else 1  # front links run back to the frame, rear ones forward
        out.append(kit.tube("axle", [(x, -inner - 0.03, zh), (x, inner + 0.03, zh)], 0.045, col, iron, n=6))
        out.append(kit.lathe("diff", [(-0.13, 0.0), (-0.11, 0.08), (0.0, 0.13), (0.1, 0.09), (0.13, 0.0)], col, dark, n=8, axis='X', at=(x, 0.08, zh)))
        for sd in (1, -1):
            out += _shock(x - back * 0.12, sd * (inner - 0.09), zh - 0.03, 2 * r + RISE - 0.04, col)
            out.append(kit.tube("link", [(x, sd * rail, zh - 0.02), (x + back * 0.85, sd * rail, floor - 0.08)], 0.028, col, iron, n=5))
    for sd in (1, -1):
        out.append(kit.box("rail", axles[-1] - 0.35, axles[0] + 0.35, sd * rail - 0.045, sd * rail + 0.045, floor - 0.14, floor, col, iron))
    for x in axles:
        out.append(kit.box("cross", x - 0.05, x + 0.05, -rail, rail, floor - 0.12, floor - 0.02, col, iron))
    return out
