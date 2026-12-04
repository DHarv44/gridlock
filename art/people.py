"""People's body forms (street audit P2). A ped is built from boxes, one per piece of the dressed
figure (render/pedDress.ts: chest, waist, hips, head, limbs, hands, shoes, hair...), sized and
coloured by the wardrobe and posed by the client. These are the shapes those pieces take in place of
plain boxes: each fills the unit box (-0.5 to 0.5 on every axis, +X the front, Z up) and the client
stretches it to the piece's box, so sizes, colours, the wardrobe and the poses are all as before.

  head    a skull rounded over the crown, the jaw narrowing to the chin
  chest   the ribcage, shoulders sloping in to the neck
  waist   the belly, a little fuller at the front
  hips    the pelvis, rounded
  limb    an arm's or leg's segment: round, tapering a little toward its lower end
  neck    a round column
  hand    a relaxed hand, fingers together, rounded at the tips
  shoe    heel to toe: full height at the heel, the toe rounded and lower
  soft    anything else soft-edged (hair, caps): a box with its edges rounded off

Sections are superellipses (exponent n: 2 an ellipse, higher squarer) lofted together; one material
(the client colours each piece itself)."""
import math

import kit
import materials as M


def ring(k, a, b, n, at, axis):
    """k points round a superellipse of half-sizes a, b, centred on `at` across the loft's axis."""
    out = []
    for i in range(k):
        t = 2 * math.pi * i / k
        c, s = math.cos(t), math.sin(t)
        u = a * math.copysign(abs(c) ** (2 / n), c)
        v = b * math.copysign(abs(s) ** (2 / n), s)
        if axis == 'Z':  # sections stacked up Z: a along X (depth), b along Y (width)
            out.append((at[0] + u, at[1] + v, at[2]))
        else:  # sections along X: a along Y (width), b along Z (height)
            out.append((at[0], at[1] + u, at[2] + v))
    return out


def form(name, col, sections, axis='Z', k=16):
    """Sections (pos, a, b, n[, off]): `pos` along the axis, `off` the section's centre shifted (X
    for a Z loft, Z for an X loft)."""
    rings = []
    for s in sections:
        pos, a, b, n = s[:4]
        off = s[4] if len(s) > 4 else 0.0
        at = (off, 0.0, pos) if axis == 'Z' else (pos, 0.0, off)
        rings.append(ring(k, a, b, n, at, axis))
    v, f = kit.loft(rings)
    return [kit.recalc(kit.mesh(name, v, f, col, M.get("pp_form"), smooth=True, sharp=70))]


def head(col):
    return form("head", col, [(-0.5, 0.26, 0.2, 2.4, 0.06), (-0.4, 0.38, 0.34, 2.6, 0.04), (-0.2, 0.46, 0.45, 2.8, 0.02),
                              (0.05, 0.5, 0.5, 3.0), (0.3, 0.49, 0.49, 2.8), (0.44, 0.4, 0.4, 2.4), (0.5, 0.2, 0.2, 2.0)], k=14)


def chest(col):
    return form("chest", col, [(-0.5, 0.46, 0.46, 3.0), (0.15, 0.5, 0.5, 3.6), (0.34, 0.47, 0.47, 3.2),
                               (0.46, 0.4, 0.36, 2.6), (0.5, 0.3, 0.24, 2.2)], k=12)


def waist(col):
    return form("waist", col, [(-0.5, 0.47, 0.47, 3.0), (0.0, 0.48, 0.46, 2.8, 0.02), (0.5, 0.5, 0.5, 3.2)], k=12)


def hips(col):
    return form("hips", col, [(-0.5, 0.42, 0.46, 2.8), (-0.2, 0.49, 0.5, 3.2), (0.5, 0.5, 0.5, 3.2)], k=12)


def limb(col):
    return form("limb", col, [(-0.5, 0.36, 0.36, 2.2), (-0.42, 0.43, 0.43, 2.4), (0.25, 0.5, 0.5, 2.6),
                              (0.44, 0.47, 0.47, 2.4), (0.5, 0.38, 0.38, 2.2)], k=8)


def neck(col):
    return form("neck", col, [(-0.5, 0.5, 0.5, 2.2), (0.5, 0.46, 0.46, 2.2)], k=8)


def hand(col):
    return form("hand", col, [(-0.5, 0.2, 0.3, 2.2), (-0.38, 0.36, 0.44, 2.6), (0.1, 0.46, 0.5, 3.0),
                              (0.4, 0.44, 0.46, 2.8), (0.5, 0.36, 0.38, 2.4)], k=8)


def shoe(col):
    return form("shoe", col, [(-0.5, 0.42, 0.44, 3.0, -0.06), (-0.44, 0.48, 0.5, 3.4), (0.1, 0.5, 0.42, 3.4, -0.08),
                              (0.36, 0.44, 0.3, 2.8, -0.2), (0.47, 0.32, 0.24, 2.4, -0.26), (0.5, 0.16, 0.14, 2.0, -0.3)],
                axis='X', k=10)


def soft(col):
    return form("soft", col, [(-0.5, 0.4, 0.4, 4.0), (-0.44, 0.5, 0.5, 5.0), (0.44, 0.5, 0.5, 5.0), (0.5, 0.4, 0.4, 4.0)], k=12)


MODELS = {"head": head, "chest": chest, "waist": waist, "hips": hips, "limb": limb, "neck": neck,
          "hand": hand, "shoe": shoe, "soft": soft}


def build(mid, col):
    return MODELS[mid](col)
