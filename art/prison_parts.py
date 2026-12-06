"""Shared pieces for the state prison's walk-in buildings (prison_cellblock.py, prison_halls.py):
walls with doorways, slit windows, bar fronts, stairs, railings, a flat roof with its parapet,
ceiling lights. A wall runs along an axis: 'y' is a wall in the plane X = `plane` running along Y,
'x' one in the plane Y = `plane` running along X; `a`..`b` is its extent along that axis."""
import kit
import rural_materials as R

T = 0.3  # wall thickness
OUTER = (("ru_pr_tan", 0.0, 99.0),)
INNER = (("ru_pr_green", 0.0, 1.2), ("ru_pr_cream", 1.2, 99.0))


def _box(name, axis, plane, o0, o1, s0, s1, z0, z1, col, mat):
    if axis == "y":
        return kit.box(name, plane + o0, plane + o1, s0, s1, z0, z1, col, mat)
    return kit.box(name, s0, s1, plane + o0, plane + o1, z0, z1, col, mat)


def wall(out, col, axis, plane, a, b, top, gaps=(), side=1, outer=OUTER, inner=INNER, t=T):
    """A wall `t` thick centered on `plane`, up to `top`, with doorways `gaps` [(middle, width, height)].
    Its `side` (+1 or -1 across the plane) is painted `outer`, the other `inner`: bands of
    (material, z0, z1). An inside partition passes the same bands for both."""
    cuts = sorted((c - w / 2, c + w / 2, h) for c, w, h in gaps)
    solid, s = [], a
    for c0, c1, _ in cuts:
        solid.append((s, c0))
        s = c1
    solid.append((s, b))
    for o0, o1, bands in ((0.0, side * t / 2, outer), (-side * t / 2, 0.0, inner)):
        o0, o1 = min(o0, o1), max(o0, o1)
        for name, z0, z1 in bands:
            z1 = min(z1, top)
            if z1 <= z0:
                continue
            mat = R.get(name)
            for s0, s1 in solid:
                if s1 - s0 > 0.01:
                    out.append(_box("wall", axis, plane, o0, o1, s0, s1, z0, z1, col, mat))
            for c0, c1, h in cuts:
                if z1 > h:
                    out.append(_box("lintel", axis, plane, o0, o1, c0, c1, max(z0, h), z1, col, mat))
    for c0, c1, h in cuts:
        frame(out, col, axis, plane, c0, c1, h, t)


def frame(out, col, axis, plane, c0, c1, h, t=T):
    """A steel door frame round a doorway, standing proud of both faces."""
    steel, o = R.get("ru_pr_steel"), t / 2 + 0.03
    out.append(_box("jamb", axis, plane, -o, o, c0 - 0.08, c0, 0.0, h + 0.08, col, steel))
    out.append(_box("jamb", axis, plane, -o, o, c1, c1 + 0.08, 0.0, h + 0.08, col, steel))
    out.append(_box("head", axis, plane, -o, o, c0, c1, h, h + 0.08, col, steel))


def window(out, col, axis, plane, c, w, z0, z1, t=T):
    """A pane through the wall, proud of both faces, in a concrete sill."""
    out.append(_box("pane", axis, plane, -t / 2 - 0.02, t / 2 + 0.02, c - w / 2, c + w / 2, z0, z1, col, R.get("ru_pr_pane")))
    out.append(_box("sill", axis, plane, -t / 2 - 0.06, t / 2 + 0.06, c - w / 2 - 0.05, c + w / 2 + 0.05, z0 - 0.08, z0, col, R.get("ru_pr_gray")))


def bars(out, col, axis, plane, a, b, z0, z1, gap=0.17, mid=True):
    """A bar front: flat rails top and bottom (and across the middle), round bars between."""
    steel = R.get("ru_pr_steel")
    rails = [z0, z1 - 0.06] + ([z0 + 1.05] if mid else [])
    for z in rails:
        out.append(_box("bar_rail", axis, plane, -0.03, 0.03, a, b, z, z + 0.06, col, steel))
    n = max(1, round((b - a) / gap))
    for k in range(1, n):
        s = a + k * (b - a) / n
        p, q = ((plane, s), (plane, s)) if axis == "y" else ((s, plane), (s, plane))
        out.append(kit.tube("bar", [(p[0], p[1], z0 + 0.06), (q[0], q[1], z1 - 0.06)], 0.016, col, steel, n=3, caps=False))


def stair(out, col, x0, x1, ya, yb, top, mat="ru_pr_gray"):
    """A concrete stair, solid underneath, from the floor at ya up to `top` at yb, across x0..x1."""
    n = max(2, round(top / 0.18))
    run, rise = (yb - ya) / n, top / n
    prof = [(ya, 0.0)]
    for i in range(n):
        prof += [(ya + i * run, (i + 1) * rise), (ya + (i + 1) * run, (i + 1) * rise)]
    prof.append((yb, 0.0))
    if yb < ya:
        prof.reverse()
    ob = kit.prism("stair", [(y, z) for y, z in prof], -x1, -x0, col, R.get(mat))
    out.append(kit.place(ob, rot=(0, 0, 1.5707963267948966)))


def railing(out, col, pts, h=1.05, every=2.0):
    """A pipe railing along `pts` [(x, y, z)]: posts, a top rail and a mid rail."""
    steel = R.get("ru_pr_steel")
    for dz in (h, h / 2):
        out.append(kit.tube("rail", [(x, y, z + dz) for x, y, z in pts], 0.025, col, steel, n=4, caps=False))
    for (x0, y0, z0), (x1, y1, z1) in zip(pts, pts[1:]):
        d = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5
        n = max(1, round(d / every))
        for k in range(n + (1 if (x1, y1, z1) == pts[-1] else 0)):
            f = k / n
            x, y, z = x0 + f * (x1 - x0), y0 + f * (y1 - y0), z0 + f * (z1 - z0)
            out.append(kit.box("rail_post", x - 0.025, x + 0.025, y - 0.025, y + 0.025, z, z + h, col, steel))


def flat_roof(out, col, X, Y, z, parapet=0.5):
    """The roof deck over a box X x Y (half sizes), its parapet, the coping."""
    out.append(kit.box("deck", -X, X, -Y, Y, z, z + 0.3, col, R.get("ru_pr_roof")))
    tan, gray, t = R.get("ru_pr_tan"), R.get("ru_pr_gray"), T
    for s in (-1, 1):
        out.append(kit.box("parapet", min(s * X, s * (X - t)), max(s * X, s * (X - t)), -Y, Y, z + 0.3, z + 0.3 + parapet, col, tan))
        out.append(kit.box("parapet", -X + t, X - t, min(s * Y, s * (Y - t)), max(s * Y, s * (Y - t)), z + 0.3, z + 0.3 + parapet, col, tan))
    zc = z + 0.3 + parapet
    for s in (-1, 1):
        out.append(kit.box("coping", min(s * (X + 0.05), s * (X - t - 0.05)), max(s * (X + 0.05), s * (X - t - 0.05)), -Y - 0.05, Y + 0.05, zc, zc + 0.08, col, gray))
        out.append(kit.box("coping", -X + t - 0.05, X - t + 0.05, min(s * (Y + 0.05), s * (Y - t - 0.05)), max(s * (Y + 0.05), s * (Y - t - 0.05)), zc, zc + 0.08, col, gray))


def hvac(out, col, x, y, z, w=2.0, d=1.4):
    """A rooftop unit on its curb, a fan on top."""
    out.append(kit.box("hvac", x - d / 2, x + d / 2, y - w / 2, y + w / 2, z, z + 1.0, col, R.get("ru_pr_stain")))
    out.append(kit.lathe("fan", [(0.0, 0.35), (0.12, 0.35)], col, R.get("ru_pr_dark"), n=8, axis="Z", at=(x, y - w / 4, z + 1.0), smooth=False))


def light(out, col, x, y, z, along="y", n=1, gap=4.0):
    """Ceiling lights at `z`, a row of n `gap` apart: flat lenses, role lamp (white by day, lit at
    night). In the building's own piece, not the roof's: the roof comes off when you're inside."""
    for k in range(n):
        off = (k - (n - 1) / 2) * gap
        cx, cy = (x, y + off) if along == "y" else (x + off, y)
        hx, hy = (0.16, 0.6) if along == "y" else (0.6, 0.16)
        out.append(kit.box("light", cx - hx, cx + hx, cy - hy, cy + hy, z - 0.1, z, col, R.get("ru_lamp")))
