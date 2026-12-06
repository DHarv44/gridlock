"""Yard snowmen for the snowy months: a few kinds, so a street of them doesn't repeat. Each stands on
the origin facing +X (its nose that way), low on triangles and in a handful of materials, to be
instanced in many front yards.

  snowman           the classic, 1.7 m: three balls, a black top hat, a red scarf, a carrot nose,
                    coal eyes, smile and buttons, twig arms
  snowman_small     a child's, 1.0 m: two balls, a blue knit beanie with a pom-pom, a green scarf
  snowman_lopsided  1.5 m and leaning: each ball set off the last, a red pail for a hat, a yellow
                    scarf, one arm up and one down, its nose drooping
  snowman_big       2.1 m: three big balls, a cream knit cap, a long orange scarf, arms out wide"""
import math

import bpy

import kit
import materials as M

SEG = 12


def ball(col, name, x, y, z, r, mat="sm_snow", flat=0.0, n=SEG, rings=6):
    """A snowball centered at (x, y, z); `flat` cuts its bottom flat that much of the radius up (it
    sits there, packed down)."""
    a0 = -math.pi / 2 + math.asin(min(0.95, flat)) if flat else -math.pi / 2
    prof = []
    for k in range(rings + 1):
        a = a0 + (math.pi / 2 - a0) * k / rings
        prof.append((r * math.sin(a), max(0.0, r * math.cos(a))))
    return kit.lathe(name, prof, col, M.get(mat), n=n, axis='Z', at=(x, y, z))


def pebble(col, x, y, z, r=0.022, mat="sm_coal"):
    return kit.lathe("coal", [(-r, 0.0), (0.0, r), (r, 0.0)], col, M.get(mat), n=5, axis='X', at=(x, y, z), smooth=False)


def face(col, x, y, z, r, droop=0.0, smile=True):
    """On a head of radius r centered at (x, y, z) facing +X: coal eyes, a carrot nose and a smile
    of coal. `droop` tips the nose down (radians)."""
    out = []
    for s in (-1, 1):
        out.append(pebble(col, x + r * 0.86, y + s * r * 0.34, z + r * 0.32, r * 0.1))
    nose = kit.lathe("carrot", [(0.0, r * 0.15), (r * 0.25, r * 0.1), (r * 0.85, 0.0)], col, M.get("sm_carrot"), n=6, axis='X', smooth=False)
    kit.place(nose, (x + r * 0.9, y, z + r * 0.05), (0, droop, 0))
    out.append(nose)
    if smile:
        for k in range(5):
            t = (k - 2) / 2
            out.append(pebble(col, x + r * 0.9 - abs(t) * r * 0.06, y + t * r * 0.36, z - r * 0.33 + t * t * r * 0.14, r * 0.07))
    return out


def scarf(col, x, y, z, r, mat, tail=0.35, side=1):
    """A wrapped scarf round the neck (r: the neck's radius) and an end hanging down in front."""
    v, f, n, m, rt = [], [], 12, 5, 0.06
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(m):
            b = 2 * math.pi * j / m
            rr = r + rt * math.cos(b)
            v.append((x + rr * math.cos(a), y + rr * math.sin(a), z + rt * 1.3 * math.sin(b)))
    for i in range(n):
        for j in range(m):
            i2, j2 = (i + 1) % n, (j + 1) % m
            f.append((i * m + j, i2 * m + j, i2 * m + j2, i * m + j2))
    out = [kit.recalc(kit.mesh("scarf", v, f, col, M.get(mat)))]
    end = kit.box("scarf_end", -0.03, 0.03, -0.075, 0.075, -tail, 0.02, col, M.get(mat))
    kit.place(end, (x + r + 0.03, y + side * r * 0.5, z), (0, -0.3, side * 0.3))
    out.append(end)
    return out


def arm(col, x, y, z, r, a, up, length=0.62):
    """A twig arm out of a ball (center (x, y, z), radius r) at angle `a` round it, rising by `up`
    (radians), with a forked tip."""
    c, s = math.cos(a), math.sin(a)
    p0 = (x + c * r * 0.8, y + s * r * 0.8, z)
    ce, se = math.cos(up), math.sin(up)
    p1 = (p0[0] + c * length * ce, p0[1] + s * length * ce, z + length * se)
    mid = (p0[0] + c * length * 0.55 * ce, p0[1] + s * length * 0.55 * ce, z + length * 0.55 * se + 0.03)
    out = [kit.tube("arm", [p0, mid, p1], 0.018, col, M.get("bark"), n=4)]
    for da in (0.6, -0.5):
        q = (p1[0] - c * 0.12 * ce + math.cos(a + da) * 0.14, p1[1] - s * 0.12 * ce + math.sin(a + da) * 0.14, p1[2] + 0.06)
        out.append(kit.tube("twig", [(mid[0] * 0.3 + p1[0] * 0.7, mid[1] * 0.3 + p1[1] * 0.7, mid[2] * 0.3 + p1[2] * 0.7), q], 0.011, col, M.get("bark"), n=3))
    return out


def buttons(col, x, y, z, r, k=3):
    return [pebble(col, x + r * 0.97 * math.cos(t), y, z + r * math.sin(t), r * 0.07) for t in [0.5 - i * 0.42 for i in range(k)]]


def top_hat(col, x, y, z, s=1.0, band="hl_red"):
    out = [kit.lathe("hat", [(0.0, 0.2 * s), (0.025 * s, 0.2 * s), (0.025 * s, 0.13 * s), (0.26 * s, 0.14 * s), (0.26 * s, 0.0)], col, M.get("sm_hat"), n=SEG, axis='Z', at=(x, y, z), smooth=False)]
    out.append(kit.lathe("hat_band", [(0.03 * s, 0.137 * s), (0.08 * s, 0.14 * s)], col, M.get(band), n=SEG, axis='Z', at=(x, y, z), caps=False, smooth=False))
    return out


def knit_cap(col, x, y, z, r, mat, pom="hl_white", tall=1.0):
    """A knit cap on the crown of a head of radius r (its turned-up cuff at z), a pom-pom on top."""
    c, h = r * 0.3, r * 0.7 * tall
    prof = [(-0.01, r * 0.93), (c, r * 0.95), (c, r * 0.86)]
    for k in range(1, 6):
        a = (math.pi / 2) * k / 5
        prof.append((c + h * math.sin(a), r * 0.86 * math.cos(a)))
    out = [kit.lathe("cap", prof, col, M.get(mat), n=SEG, axis='Z', at=(x, y, z))]
    out.append(ball(col, "pom", x, y, z + c + h + r * 0.1, r * 0.2, pom, n=8, rings=4))
    return out


def snowman(col):
    out = [ball(col, "base", 0, 0, 0.38, 0.45, flat=0.25), ball(col, "body", 0, 0, 0.98, 0.33), ball(col, "head", 0, 0, 1.43, 0.23)]
    out += face(col, 0, 0, 1.43, 0.23)
    out += buttons(col, 0, 0, 0.98, 0.33)
    out += scarf(col, 0, 0, 1.24, 0.16, "hl_red")
    out += top_hat(col, 0, 0, 1.6)
    out += arm(col, 0, 0, 1.02, 0.33, math.pi / 2, 0.35) + arm(col, 0, 0, 1.02, 0.33, -math.pi / 2, 0.15)
    return out


def snowman_small(col):
    out = [ball(col, "base", 0, 0, 0.3, 0.34, flat=0.25), ball(col, "head", 0, 0, 0.74, 0.22)]
    out += face(col, 0, 0, 0.74, 0.22)
    out += buttons(col, 0, 0, 0.3, 0.34, 2)
    out += scarf(col, 0, 0, 0.56, 0.15, "hl_green", tail=0.22, side=-1)
    out += knit_cap(col, 0, 0, 0.82, 0.22, "sm_knit_blue")
    return out


def snowman_lopsided(col):
    out = [ball(col, "base", 0, 0, 0.36, 0.42, flat=0.25), ball(col, "body", 0.05, 0.11, 0.9, 0.3), ball(col, "head", 0.1, 0.27, 1.27, 0.21)]
    out += face(col, 0.1, 0.27, 1.27, 0.21, droop=0.45, smile=False)
    out += [pebble(col, 0.1 + 0.21 * 0.92, 0.27 + 0.21 * dy, 1.27 - 0.21 * 0.36, 0.015) for dy in (-0.18, 0.0, 0.18)]
    out += scarf(col, 0.08, 0.2, 1.1, 0.15, "sm_yellow", tail=0.3)
    # An upturned pail: its rim rolled, its handle hanging down the side.
    pail = kit.lathe("pail", [(-0.015, 0.16), (0.01, 0.165), (0.01, 0.15), (0.19, 0.11), (0.19, 0.0)], col, M.get("sm_pail"), n=10, axis='Z', smooth=False)
    handle = kit.tube("handle", [(0.0, -0.155, 0.12)] + [(0.155 * math.sin(t), -0.155 * math.cos(t) - 0.02 * math.sin(t) ** 2, 0.12 - 0.13 * math.sin(t)) for t in [k * math.pi / 8 for k in range(1, 8)]] + [(0.0, 0.155, 0.12)], 0.008, col, M.get("in_wire"), n=4)
    for ob in (pail, handle):
        kit.place(ob, (0.12, 0.31, 1.41), (0.35, -0.15, 0))
    out += [pail, handle]
    out += arm(col, 0.05, 0.11, 0.94, 0.3, math.pi / 2 + 0.2, 0.9, 0.5) + arm(col, 0.05, 0.11, 0.89, 0.3, -math.pi / 2, -0.6, 0.5)
    return out


def snowman_big(col):
    out = [ball(col, "base", 0, 0, 0.5, 0.58, flat=0.25), ball(col, "body", 0, 0, 1.28, 0.42), ball(col, "head", 0, 0, 1.86, 0.29)]
    out += face(col, 0, 0, 1.86, 0.29)
    out += buttons(col, 0, 0, 1.28, 0.42, 4)
    out += scarf(col, 0, 0, 1.62, 0.2, "sm_orange", tail=0.6)
    out += knit_cap(col, 0, 0, 1.98, 0.29, "sm_knit_cream", "sm_orange", tall=0.8)
    out += arm(col, 0, 0, 1.36, 0.42, math.pi / 2 - 0.15, 0.55, 0.8) + arm(col, 0, 0, 1.36, 0.42, -math.pi / 2 + 0.15, 0.55, 0.8)
    return out


BUILDERS = {"snowman": snowman, "snowman_small": snowman_small, "snowman_lopsided": snowman_lopsided, "snowman_big": snowman_big}
MODELS = [*BUILDERS, *(mid + "_far" for mid in BUILDERS)]


def build(mid, col):
    parts = BUILDERS[mid.removesuffix("_far")](col)
    if not mid.endswith("_far"):
        return parts
    # Build the distant outline from the same pose, clothing and materials as the full model.
    # Coal, hat bands, pail handles and forked twig tips are subpixel across the street.
    kept = []
    for ob in parts:
        name = ob.name.split(".")[0]
        if name in {"coal", "hat_band", "handle", "twig"}:
            bpy.data.objects.remove(ob, do_unlink=True)
            continue
        if name in {"base", "body", "head", "pom", "cap", "scarf", "hat", "pail"}:
            decimate = ob.modifiers.new("Distant silhouette", 'DECIMATE')
            decimate.ratio = 0.25
        kept.append(ob)
    return kept
