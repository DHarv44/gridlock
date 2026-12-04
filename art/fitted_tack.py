"""Bayhaven's tack as the game fits it (packs: src/universes/bayhaven/tack.ts), laid onto a ranch
horse (ranch_horse.py) one piece at a time, each its own moving part so the game shows only what a
horse is wearing (client render/tackView.ts):

  tack_<part>       its leather, rope or cloth in white `tack_tint`, tinted per horse in the game
  tack_<part>_fix   what keeps its own colour: stirrups and irons, bits, rings, cinch, the bands

Parts: saddle_western, saddle_english, saddle_racing, bridle, halter, pad, blanket. The saddles sit
3 cm off the barrel so a pad or blanket fits under them; worn bare they still read as a saddle.
Shapes come from tack.py where they're the same (the western's seat and fenders, the bridle)."""
import bpy

import horse
import kit
import materials as M
import tack

TINT = "tack_tint"
WESTERN_TINT = {"skirt", "seat", "fork", "horn", "cap", "cantle", "fender"}


def _tint(obs):
    for ob in obs:
        ob.data.materials.clear()
        ob.data.materials.append(M.get(TINT))
    return obs


def _span(h, look):
    x0, x1 = look.get("x", [0.2, -0.3])
    xc = h.ax + (x0 + x1) / 2 * h.sx
    return x0, x1, xc, h.top(xc)


def western(h, look):
    """The stock saddle (tack.py) without its blanket or the breed's extras."""
    obs = tack.saddle(h, dict(look, extras=[]))
    for o in [o for o in obs if o.name.split(".")[0] in ("blanket", "border")]:
        obs.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
    tint = [o for o in obs if o.name.split(".")[0] in WESTERN_TINT]
    return _tint(tint), [o for o in obs if o not in tint]


def _irons(h, x, sd, z_top, zs, col, leather_r=0.011):
    """A stirrup leather from under the seat down the side to a hanging iron at zs."""
    top = h.on_barrel(x, sd * 1.0, 0.045)
    side = h.on_barrel(x, sd * 1.45, 0.055)
    y = side[1] + sd * 0.012
    strap = kit.tube("leather", [top, (x, y, side[2]), (x, y, zs + 0.09)], leather_r, col, M.get(TINT), n=4)
    loop = [(x - 0.045, y, zs + 0.09), (x - 0.05, y, zs + 0.01), (x - 0.035, y, zs), (x + 0.035, y, zs), (x + 0.05, y, zs + 0.01), (x + 0.045, y, zs + 0.09)]
    iron = kit.tube("iron", loop, 0.008, col, M.get("iron"), n=5)
    tread = kit.box("tread", x - 0.04, x + 0.04, y - 0.04, y + 0.04, zs - 0.006, zs + 0.006, col, M.get("iron"))
    return strap, [iron, tread]


def english(h, look):
    """A close-contact saddle: long flaps down the sides, a shallow seat with a low pommel and
    cantle, leathers to iron stirrups, and a black girth."""
    col, su, sx = h.col, h.su, h.sx
    x0, x1, xc, zc = _span(h, look)
    tint = [tack._patch("flap", h, tack._xs(h, x0 - 0.02, x1 + 0.12), -1.42, 1.42, 0.032, col, TINT, thick=0.01)]
    seat = [(xc + 0.17 * sx, zc + 0.085, 0.04, 0.08), (xc + 0.1 * sx, zc + 0.06, 0.035, 0.14), (xc, zc + 0.048, 0.03, 0.15),
            (xc - 0.12 * sx, zc + 0.058, 0.035, 0.15), (xc - 0.19 * sx, zc + 0.08, 0.04, 0.12)]
    tint.append(horse.loft_path("seat", [(x, z, hu * su, hs * h.sy) for x, z, hu, hs in seat], col, TINT, y=h.ay, n=10, e=2.6))
    fix = [tack._girth("girth", h, xc + 0.1 * sx, 0.042, col, "leather_black", r=0.022)]
    zs = look.get("stirrup_z", 0.78) * h.sz + 0.08
    for sd in (1, -1):
        strap, irons = _irons(h, xc + 0.07 * sx, sd, zc, zs, col)
        tint.append(strap)
        fix += irons
    return tint, fix


def racing(h, look):
    """A racing saddle: a scrap of leather over the withers end of the back with a small pommel,
    leathers hitched short so the irons hang high on the barrel, and a thin girth."""
    col, su, sx = h.col, h.su, h.sx
    _, _, xc, _ = _span(h, look)
    xr = xc + 0.06 * sx
    zr = h.top(xr)
    tint = [tack._patch("pad", h, [xr + (0.14 - 0.28 * i / 3) * sx for i in range(4)], -1.05, 1.05, 0.03, col, TINT, k=7, thick=0.006)]
    tint.append(horse.loft_path("pommel", [(xr + 0.15 * sx, zr + 0.045, 0.02 * su, 0.06 * h.sy), (xr + 0.1 * sx, zr + 0.06, 0.025 * su, 0.08 * h.sy),
                                           (xr + 0.05 * sx, zr + 0.042, 0.015 * su, 0.07 * h.sy)], col, TINT, y=h.ay, n=8))
    fix = [tack._girth("girth", h, xr + 0.04 * sx, 0.036, col, "leather_black", r=0.014)]
    for sd in (1, -1):
        zs = h.on_barrel(xr, sd * 1.45, 0.06)[2] - 0.08
        strap, irons = _irons(h, xr, sd, zr, zs, col, leather_r=0.008)
        tint.append(strap)
        fix += irons
    return tint, fix


def bridle(h, look):
    obs = tack.bridle(h, look, reins="saddle")
    fix = [o for o in obs if o.name.split(".")[0] == "bit"]
    return _tint([o for o in obs if o not in fix]), fix


def halter(h, look):
    """A rope halter: crown and nose loops, cheeks between them, a ring under the jaw and the lead
    tied back round the neck as reins."""
    col = h.col
    rope = M.get(TINT)
    r = 0.012
    tint = [kit.tube("crown", tack._ring(h, 0.12, 0.12), r, col, rope, n=5, caps=False),
            kit.tube("nose", tack._ring(h, 0.62, 0.12), r, col, rope, n=5, caps=False)]
    for sd in (1, -1):
        tint.append(kit.tube("cheek", [h.head_point(0.12, 0.0, sd * 1.12), h.head_point(0.4, -0.15, sd * 1.12), h.head_point(0.62, -0.3, sd * 1.12)], r, col, rope, n=5))
    ring = h.head_point(0.6, -1.16, 0.0)
    fix = [kit.lathe("ring", [(-0.008, 0.024), (-0.008, 0.036), (0.008, 0.036), (0.008, 0.024)], col, M.get("iron"), n=10, axis='X', at=ring)]
    x = h.ax + 0.17 * h.sx
    hand = (x + 0.1, h.ay, h.top(x) + 0.12)
    for sd in (1, -1):
        neck = (ring[0] - 0.35, h.ay + sd * 0.18, ring[2] - 0.05)
        tint.append(kit.tube("lead", [ring, neck, hand], 0.01, col, rope, n=4))
    return tint, fix


def pad(h, look):
    """A square pad: a little longer than the saddle and showing below its skirts."""
    x0, x1, _, _ = _span(h, look)
    return [tack._patch("pad", h, tack._xs(h, x0 + 0.04, x1 - 0.03, 4), -1.15, 1.15, 0.012, h.col, TINT, k=8, thick=0.01)], []


def blanket(h, look):
    """A woven saddle blanket: deeper down the sides, with dark bands woven across each end."""
    x0, x1, _, _ = _span(h, look)
    tint = [tack._patch("blanket", h, tack._xs(h, x0 + 0.06, x1 - 0.06), -1.32, 1.32, 0.012, h.col, TINT, k=10, thick=0.01)]
    front, rear = x0 + 0.06, x1 - 0.06
    bands = [(front - d, front - d - 0.015) for d in (0.03, 0.06)] + [(rear + d + 0.015, rear + d) for d in (0.03, 0.06)]
    fix = [tack._patch("band", h, tack._xs(h, u, v, 2), -1.33, 1.33, 0.013, h.col, "tack_band", k=10, thick=0.0105) for u, v in bands]
    return tint, fix


PARTS = {"saddle_western": western, "saddle_english": english, "saddle_racing": racing,
         "bridle": bridle, "halter": halter, "pad": pad, "blanket": blanket}


def fit(b, st):
    """Every piece onto Beast b, each as tack_<part> and tack_<part>_fix (anim parts at the origin)."""
    for part, make in PARTS.items():
        look = st["bridle"] if part in ("bridle", "halter") else st["saddle"]
        tint, fix = make(b, look)
        for o in tint:
            b.add(o, "tack_" + part, (0.0, 0.0, 0.0))
        for o in fix:
            b.add(o, "tack_" + part + "_fix", (0.0, 0.0, 0.0))
