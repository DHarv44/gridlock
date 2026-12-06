"""Wrecks for the junkyard's piles (world/junkyard.ts: rows of wreck_pile one high, wreck_stack two
high, noses to the lane). The view lines them up along a pile about 2.4 m apart, a second layer on
top for a stack. Each stands on the origin, Z up, its nose toward +X.
  wreck          a four-door sedan: flat tires, the hood sprung, one door gone, the glass out, rust
                 along the sills and over the wheel arches; 4.6 x 1.9, 1.4 high
  wreck_pickup   a pickup on its rims: the cab's glass out, the bed rusted through at the back, a
                 fender missing; 4.8 x 1.95, 1.5 high
  crushed_car    a car through the crusher: a slab 4.2 x 1.8, 0.6 high, its layers of paint, glass
                 and rust showing, a wheel squashed into one end
The bodywork is role `paint` (ru_jy_paint, a faded red), so the view can give each pile its own
colors (junkyard.ts WRECKS); rust and the dark parts are fixed. Three materials, a few hundred
triangles: there are hundreds of them."""
import math

import kit
import rural_materials as R


def _mats():
    return R.get("ru_jy_paint"), R.get("ru_jy_rust"), R.get("ru_tr_dark")


def _wheel(out, col, x, y, z, r, w, flat=0.0):
    """A tire (flattened at the bottom by `flat`) with its rim showing: dark, n=8."""
    t = kit.lathe("tire", [(-w, r), (w, r)], col, R.get("ru_tr_dark"), n=8, axis='Y', smooth=False)
    out.append(kit.place(t, (x, y, z), (0, math.pi / 8, 0)))
    if flat:
        t.scale = (1.0, 1.0, 1.0 - flat)


def _sideglass(out, col, x0, x1, y, z0, z1, dark):
    s = 1 if y > 0 else -1
    a, b = sorted((y, y + s * 0.02))
    out.append(kit.box("glass", x0, x1, a, b, z0, z1, col, dark))


def wreck(col):
    paint, rust, dark = _mats()
    out = []
    # The body down on its flat tires; the cabin; one wheel gone, the car down on that corner.
    out.append(kit.box("sills", -2.3, 2.3, -0.92, 0.92, 0.28, 0.82, col, paint))
    out.append(kit.prism("cabin", [(-2.25, 0.82), (2.25, 0.82), (2.2, 0.92), (1.15, 0.98), (0.45, 1.38), (-0.95, 1.38), (-1.75, 1.02), (-2.25, 0.98)],
                         -0.8, 0.8, col, paint))
    for x, y, fl in ((1.4, 0.82, 0.25), (-1.45, 0.82, 0.3), (1.4, -0.82, 0.3)):
        _wheel(out, col, x, y, 0.3, 0.3, 0.1, fl)
    out.append(kit.box("brake_drum", -1.55, -1.35, -0.86, -0.7, 0.1, 0.3, col, rust))
    # The glass out: dark holes front, back and down the sides.
    out.append(kit.prism("windshield", [(1.12, 0.99), (0.46, 1.36), (0.43, 1.33), (1.08, 0.97)], -0.72, 0.72, col, dark))
    out.append(kit.prism("rear_glass", [(-0.97, 1.36), (-1.72, 1.04), (-1.68, 1.02), (-0.93, 1.33)], -0.72, 0.72, col, dark))
    for s in (-1, 1):
        _sideglass(out, col, -0.85, 0.35, s * 0.8, 1.02, 1.32, dark)
    # The -Y front door gone: the dark inside showing, a seat back.
    out.append(kit.box("door_hole", 0.0, 1.1, -0.93, -0.88, 0.4, 0.98, col, dark))
    # The hood sprung open a hand's width.
    hood = kit.prism("hood", [(0.0, 0.0), (1.1, 0.0), (1.1, 0.04), (0.0, 0.04)], -0.78, 0.78, col, paint)
    out.append(kit.place(hood, (1.12, 0, 0.98), (0, math.radians(8), 0)))
    # Rust: along the sills, over the wheel arches, a patch on the roof; the bumpers.
    for s in (-1, 1):
        a, b = sorted((s * 0.92, s * 0.94))
        out.append(kit.box("rust", -2.2, 2.2, a, b, 0.28, 0.45, col, rust))
    out.append(kit.box("rust", -0.7, 0.1, -0.5, 0.2, 1.38, 1.4, col, rust))
    out.append(kit.box("bumper", 2.3, 2.38, -0.88, 0.88, 0.32, 0.5, col, rust))
    rear = kit.box("bumper", -0.04, 0.04, -0.88, 0.88, -0.09, 0.09, col, rust)
    out.append(kit.place(rear, (-2.34, 0, 0.38), (math.radians(9), 0, 0)))
    out.append(kit.box("lamps", 2.25, 2.31, -0.8, -0.5, 0.6, 0.74, col, dark))
    out.append(kit.box("lamps", 2.25, 2.31, 0.5, 0.8, 0.6, 0.74, col, dark))
    return out


def wreck_pickup(col):
    paint, rust, dark = _mats()
    out = []
    # The cab and hood, the bed behind; down on its rims.
    out.append(kit.box("frame", -2.4, 2.35, -0.7, 0.7, 0.3, 0.55, col, dark))
    out.append(kit.prism("front", [(0.1, 0.55), (2.4, 0.55), (2.4, 1.02), (1.0, 1.05), (0.6, 1.55), (-0.45, 1.55), (-0.5, 1.05), (-0.5, 0.55)],
                         -0.95, 0.95, col, paint))
    out.append(kit.box("bed_floor", -2.4, -0.55, -0.92, 0.92, 0.55, 0.65, col, rust))
    for s in (-1, 1):
        a, b = sorted((s * 0.97, s * 0.87))
        out.append(kit.box("bed_side", -2.4, -0.55, a, b, 0.55, 1.08, col, paint))
        out.append(kit.box("bed_rust", -2.4, -1.5, min(a, b) - 0.01, max(a, b) + 0.01, 0.55, 0.72, col, rust))
    out.append(kit.box("tailgate", -2.45, -2.38, -0.9, 0.9, 0.6, 0.98, col, rust))
    for x, y in ((1.55, 0.86), (1.55, -0.86), (-1.6, 0.86), (-1.6, -0.86)):
        _wheel(out, col, x, y, 0.34, 0.34 if y > 0 else 0.25, 0.11, 0.2 if y > 0 else 0.0)
    out.append(kit.prism("windshield", [(0.98, 1.06), (0.6, 1.53), (0.56, 1.5), (0.94, 1.03)], -0.82, 0.82, col, dark))
    out.append(kit.box("back_glass", -0.52, -0.48, -0.7, 0.7, 1.12, 1.48, col, dark))
    for s in (-1, 1):
        _sideglass(out, col, -0.4, 0.55, s * 0.95, 1.1, 1.48, dark)
    # The +Y front fender gone: the dark wheel well showing.
    out.append(kit.box("well", 1.0, 2.1, 0.95, 0.97, 0.55, 0.95, col, dark))
    out.append(kit.box("grille", 2.4, 2.45, -0.75, 0.75, 0.6, 0.95, col, rust))
    out.append(kit.box("rust", 1.0, 2.4, -0.5, 0.4, 1.02, 1.04, col, rust))
    return out


def crushed_car(col):
    paint, rust, dark = _mats()
    out = []
    # Squashed flat: layers of body, glass and rust, its top buckled.
    out.append(kit.box("slab", -2.1, 2.1, -0.9, 0.9, 0.0, 0.26, col, paint))
    out.append(kit.box("glass_layer", -1.95, 1.95, -0.86, 0.86, 0.26, 0.33, col, dark))
    out.append(kit.prism("roof", [(-2.0, 0.33), (2.0, 0.33), (1.9, 0.5), (0.6, 0.6), (-0.4, 0.55), (-1.9, 0.48)], -0.88, 0.88, col, paint))
    for s in (-1, 1):
        a, b = sorted((s * 0.9, s * 0.92))
        out.append(kit.box("rust", -2.05, 2.05, a, b, 0.05, 0.18, col, rust))
    out.append(kit.box("rust", -0.6, 0.9, -0.4, 0.3, 0.6, 0.62, col, rust))
    # A wheel squashed into the front end.
    t = kit.lathe("tire", [(-0.08, 0.3), (0.08, 0.3)], col, dark, n=8, axis='Y', smooth=False)
    t.scale = (1.0, 1.0, 0.55)
    out.append(kit.place(t, (1.6, 0.86, 0.2)))
    return out


MODELS = {"wreck": wreck, "wreck_pickup": wreck_pickup, "crushed_car": crushed_car}
