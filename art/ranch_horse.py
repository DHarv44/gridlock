"""Bayhaven's ranch horses (packs: src/universes/bayhaven/horses.ts), built by animals.py into the
`animals` set. Each is a Beast (beast.py) in the tinted coat `paint`, so one model wears every coat
the pack gives it (bay, chestnut, grey ...), with a horse's hair mane and forelock (horse.py), its
white markings and, last, its saddle and bridle (tack.py) as one moving part, anim `tack`, that the
game shows only on a horse someone owns (a paddock horse is ridden bareback).

Styles: specs/horses.json `horse`, overridden per breed (`breeds`). `marks` are the white markings:
  face     star | snip | blaze
  socks    {leg_fl: height, ...} white up the leg to a height (the reference horse's units, below
           the knee or hock so they fold with the lower leg)
  patches  [[x, angle, rx, ra]]: a paint horse's white, ellipses on the barrel in x (reference
           units along it) and angle round it from the spine (radians, + toward the near side),
           laid as overlapping blots so the edge is ragged
A draft's `build.feather` is long white hair from the fetlock over the hoof."""
import copy
import json
import math
import os
import random

import beast
import kit
import limbs
import materials as M
import tack
from horse import loft_path

ART = os.path.dirname(os.path.abspath(__file__))
BREEDS = ["quarter_horse", "paint_horse", "thoroughbred", "arabian", "clydesdale", "mustang"]
WHITE = "zebra_white"


def _merged(a, b):
    out = copy.deepcopy(a)
    for k, v in b.items():
        out[k] = _merged(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else copy.deepcopy(v)
    return out


def style(mid):
    with open(os.path.join(ART, "specs", "horses.json")) as f:
        s = json.load(f)
    return _merged(s["horse"], s["breeds"][mid])


def _blot(b, p, r, rng, tag=None, pv=None, lift=0.004):
    radii = [r * (0.85 + 0.3 * rng.random()) for _ in range(8)]
    b.add(beast.patch("marking", b.bvh, p, radii, b.col, WHITE, lift * b.su, spin=rng.random()), tag, pv)


def _face(b, kind, rng):
    su = b.su
    if kind == "star":
        _blot(b, b.head_point(0.22, 1.0), 0.035 * su, rng)
    elif kind == "snip":
        _blot(b, b.head_point(0.9, 0.8), 0.025 * su, rng)
    elif kind == "blaze":
        for i in range(9):
            t = 0.16 + 0.78 * i / 8
            _blot(b, b.head_point(t, 1.0), (0.032 + 0.018 * t) * su, rng)


def _patches(b, ellipses, rng):
    cell = 0.065 * b.su  # small blots: a big flat one sinks into the barrel's curve and looks lacy
    xs = [r[0] for r in b.barrel]
    x0, x1 = min(xs) + 0.06, max(xs) - 0.06
    for i in range(int((x1 - x0) / cell) + 1):
        x = x1 - i * cell
        _, hu, hs = b.section(x)
        m = max(6, int((hu + hs) * math.pi / cell))
        for j in range(m + 1):
            a = -math.pi + 2 * math.pi * j / m
            xr = (x - b.ax) / b.sx
            if any(((xr - cx) / rx) ** 2 + ((a - ca) / ra) ** 2 < 1.0 for cx, ca, rx, ra in ellipses):
                _blot(b, b.on_barrel(x + (rng.random() - 0.5) * cell * 0.3, a), cell * 1.05, rng, lift=0.007)


def _sock(b, tag, h):
    """White up the leg from the hoof to h: a sleeve just outside the leg's skin."""
    _, pv, y, pts = b.legs[tag]
    z = h * b.sz
    x, hu, hs = limbs._at(pts, z)
    rows = [(x, z, hu, hs)] + [p for p in pts if p[1] < z]
    rows = [(px, pz, phu * 1.06, phs * 1.06) for px, pz, phu, phs in rows]
    b.add(loft_path("sock", rows, b.col, WHITE, y=y, n=12, sharp=180), tag, pv)


def _feather(b, tag):
    """Long hair from the fetlock spreading over the hoof, open at the bottom like a skirt."""
    _, pv, y, pts = b.legs[tag]
    su, lg = b.su, b.b["leg"]
    hh = b.st["foot"]["size"][2] * su * lg
    fz, r0, fr = pts[-3][1], pts[-3][2] * 1.02, b.feather * su
    prof = [(fz + 0.06, r0), (fz - 0.03, r0 * 1.3), (hh + 0.035, fr * 0.95), (hh + 0.005, fr)]
    b.add(kit.lathe("feather", prof, b.col, M.get(WHITE), n=12, axis='Z', at=(pts[-1][0] - 0.005, y, 0), caps=False), tag, pv)


def build(mid, dims, col):
    st = style(mid)
    b = beast.Beast(st, dims, col)
    b.build()
    b.mane(b.neck)
    rng = random.Random(mid)
    mk = st.get("marks", {})
    if mk.get("face"):
        _face(b, mk["face"], rng)
    if mk.get("patches"):
        _patches(b, mk["patches"], rng)
    for tag, h in mk.get("socks", {}).items():
        _sock(b, tag, h)
    if b.feather:
        for tag in list(b.legs):
            _feather(b, tag)
    limbs.joint(b)  # everything below a knee or hock goes with the lower leg
    for o in tack.saddle(b, st["saddle"]) + tack.bridle(b, st["bridle"], reins="saddle"):
        b.add(o, "tack", (0.0, 0.0, 0.0))
    return b.out
