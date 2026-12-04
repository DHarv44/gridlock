"""Pieces the homeless camps (camp.py) are made of: draped sheets (tarps, blankets, cardboard),
wear and sag, trash bags, a shopping cart, a pallet, a milk crate, bottles and cans.

Everything is matte, low in triangles (camps repeat across the city) and a closed solid, so the
game's single-sided materials never show a hole from below."""
import math
import random

from mathutils import Vector

import kit
import materials as M


def sheet(name, grid, thick, col, mat, up=(0, 0, 1)):
    """A cloth or board as a thin closed slab through a grid of points (rows of (x, y, z)); the
    underside sits `thick` behind the top, along the surface's normal (the side `up` points to is
    the top: give a hanging sheet the way it faces)."""
    R, C = len(grid), len(grid[0])
    P = [[Vector(p) for p in row] for row in grid]
    hint = Vector(up)

    def nrm(i, j):
        a = P[min(i + 1, R - 1)][j] - P[max(i - 1, 0)][j]
        b = P[i][min(j + 1, C - 1)] - P[i][max(j - 1, 0)]
        n = a.cross(b)
        if n.dot(hint) < 0:
            n = -n
        return n.normalized() if n.length > 1e-9 else Vector((0, 0, 1))

    N = R * C
    v = [P[i][j] for i in range(R) for j in range(C)]
    v += [P[i][j] - nrm(i, j) * thick for i in range(R) for j in range(C)]
    f = []
    for i in range(R - 1):
        for j in range(C - 1):
            a = i * C + j
            f.append((a, a + 1, a + C + 1, a + C))
            f.append((N + a, N + a + C, N + a + C + 1, N + a + 1))
    edge = [(0, j) for j in range(C)] + [(i, C - 1) for i in range(1, R)]
    edge += [(R - 1, j) for j in range(C - 2, -1, -1)] + [(i, 0) for i in range(R - 2, 0, -1)]
    for k, p in enumerate(edge):
        q = edge[(k + 1) % len(edge)]
        a, b = p[0] * C + p[1], q[0] * C + q[1]
        f.append((a, N + a, N + b, b))
    return kit.recalc(kit.mesh(name, v, f, col, mat, smooth=True, sharp=70))


def surface(fn, xs, ys):
    """A grid for sheet(): z = fn(x, y) over the given stations."""
    return [[(x, y, fn(x, y)) for y in ys] for x in xs]


def span(a, b, n):
    return [a + (b - a) * k / (n - 1) for k in range(n)]


def wear(ob, amt, seed, floor=0.004):
    """Knocks a mesh about: every vertex off the ground moved a little, the same way every build."""
    rnd = random.Random(seed)
    for v in ob.data.vertices:
        if v.co.z > floor:
            v.co += Vector((rnd.uniform(-amt, amt), rnd.uniform(-amt, amt), rnd.uniform(-amt, amt) * 0.7))
    ob.data.update()
    return ob


def trash_bag(name, at, size, seed, col, mat="camp_dark", lean=0.0):
    """A full trash bag: a lumpy sack with its neck twisted shut. `size` its height (m)."""
    s = size
    prof = [(0.0, 0.0), (0.0, 0.45 * s), (0.4 * s, 0.55 * s), (0.8 * s, 0.32 * s), (0.95 * s, 0.08 * s), (1.03 * s, 0.0)]
    ob = kit.lathe(name, prof, col, M.get(mat), n=6, axis='Z')
    wear(ob, 0.035 * s, seed, floor=-1)
    r = random.Random(seed)
    ob.scale = (r.uniform(0.95, 1.2), r.uniform(0.8, 1.0), 1.0)
    return kit.place(ob, at, (r.uniform(-0.15, 0.15), lean, r.uniform(0, math.pi)))


def duffel(name, at, yaw, col, mat="camp_duffel"):
    """A duffel bag (navy unless `mat` says), slumped, with its strap."""
    prof = [(-0.3, 0.0), (-0.3, 0.1), (-0.26, 0.15), (0.26, 0.15), (0.3, 0.1), (0.3, 0.0)]
    body = kit.lathe(name, prof, col, M.get(mat), n=6, axis='X')
    body.scale = (1.0, 1.0, 0.75)
    wear(body, 0.015, 7, floor=-1)
    strap = kit.tube(name + "_strap", [(-0.18, 0.0, 0.1), (-0.1, 0.02, 0.2), (0.1, 0.02, 0.2), (0.18, 0.0, 0.1)],
                     0.012, col, M.get("camp_dark"), n=3, caps=False)
    out = [body, strap]
    for o in out:
        kit.place(o, at, (0, 0, yaw))
    return out


def cart(col, at=(0, 0, 0), yaw=0.0, tip=0.0):
    """A shopping cart (0.95 m long, handle at -X): a tapered wire basket, its frame and lower
    rails, a black handle, four casters. Wire is tubes four sides round: it reads as a cage from
    the street and as a gray box from above."""
    wire, black = M.get("camp_wire"), M.get("camp_dark")
    top = [(-0.45, -0.27), (0.5, -0.27), (0.5, 0.27), (-0.45, 0.27)]
    bot = [(-0.28, -0.21), (0.45, -0.21), (0.45, 0.21), (-0.28, 0.21)]
    zt, zb = 0.98, 0.5
    out = [kit.tube("rim", [(x, y, zt) for x, y in top + top[:1]], 0.009, col, wire, n=4, caps=False),
           kit.tube("base", [(x, y, zb) for x, y in bot + bot[:1]], 0.008, col, wire, n=3, caps=False)]
    for k in range(4):  # corner posts, and the wires between them down each side
        a, b = top[k], bot[k]
        out.append(kit.tube("post", [(a[0], a[1], zt), (b[0], b[1], zb)], 0.009, col, wire, n=3, caps=False))
        a2, b2 = top[(k + 1) % 4], bot[(k + 1) % 4]
        for t in ((0.25, 0.5, 0.75) if k % 2 == 0 else (0.5,)):
            p = (a[0] + (a2[0] - a[0]) * t, a[1] + (a2[1] - a[1]) * t, zt)
            q = (b[0] + (b2[0] - b[0]) * t, b[1] + (b2[1] - b[1]) * t, zb)
            out.append(kit.tube("wire", [p, q], 0.006, col, wire, n=3, caps=False))
    for y in (-0.2, 0.2):  # the legs and the lower rack's rails
        out.append(kit.tube("leg", [(-0.3, y, zb), (-0.36, y, 0.12), (0.42, y * 0.9, 0.12), (0.45, y, zb)], 0.011, col, wire, n=3, caps=False))
    out.append(kit.tube("rack", [(-0.34, 0.0, 0.14), (0.4, 0.0, 0.14)], 0.008, col, wire, n=3, caps=False))
    out.append(kit.tube("handle", [(-0.5, -0.27, 1.04), (-0.5, 0.27, 1.04)], 0.018, col, black, n=4))
    for y in (-0.27, 0.27):
        out.append(kit.tube("arm", [(-0.45, y, zt), (-0.5, y, 1.04)], 0.01, col, wire, n=3, caps=False))
    for x, y in ((-0.36, -0.2), (-0.36, 0.2), (0.42, -0.18), (0.42, 0.18)):
        out.append(kit.tube("caster", [(x, y - 0.018, 0.055), (x, y + 0.018, 0.055)], 0.055, col, black, n=6))
    for o in out:
        o.location = Vector(at) + Vector(o.location)
        o.rotation_euler = (tip, 0, yaw)
    return out


def pallet(name, col, at, rot, boards=4, bottom=True):
    """A wooden pallet 1.2 x 1.0 m, built flat (deck up), then stood or laid as `rot` says (laid on
    the ground, its bottom boards never show: `bottom` False leaves them off)."""
    wood = M.get("camp_pallet")
    out = []
    for k in range(boards):  # top deck boards across the stringers
        y = -0.5 + 0.05 + k * (0.9 / (boards - 1))
        out.append(kit.box(name + "_deck", -0.6, 0.6, y - 0.05, y + 0.05, 0.122, 0.144, col, wood))
    for y in (-0.45, 0.0, 0.45):
        out.append(kit.box(name + "_stringer", -0.6, 0.6, y - 0.045, y + 0.045, 0.022, 0.122, col, wood))
    for y in ((-0.44, 0.44) if bottom else ()):
        out.append(kit.box(name + "_bottom", -0.6, 0.6, y - 0.06, y + 0.06, 0.0, 0.022, col, wood))
    r = random.Random(name)
    for o in out:  # boards never sit quite square
        o.rotation_euler = (0, 0, r.uniform(-0.012, 0.012))
    joined = kit.join(name, out, col)
    return kit.place(joined, at, rot)


def crate(name, col, at, yaw, mat, upside=True):
    """A milk crate 0.33 m square and 0.28 m tall, open side down for a seat. Its plastic lattice is
    a colored frame (rims, corner posts, a middle rail) over a dark core: the gaps read as holes
    without a hole in the mesh."""
    m = M.get(mat)
    s, h, t = 0.165, 0.28, 0.016
    sq = [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0), (-s, -s, 0)]
    out = [kit.box(name + "_core", -s + 0.01, s - 0.01, -s + 0.01, s - 0.01, 0.0, h - 0.002, col, M.get("camp_dark"))]
    for z, w in ((0.0, 0.03), (h * 0.5 - 0.012, 0.024), (h - 0.035, 0.035)):
        prof = [(0.0, 0.0), (0.0, w), (-t, w), (-t, 0.0)]
        rim = kit.sweep(name + "_rim", [(x, y, z) for x, y, _ in sq], prof, col, m, smooth=False, caps=False)
        out.append(rim)
    for x, y, _ in sq[:4]:  # corner posts, inside the corner
        x0, y0 = (x if x < 0 else x - 0.022), (y if y < 0 else y - 0.022)
        out.append(kit.box(name + "_post", x0, x0 + 0.022, y0, y0 + 0.022, 0.0, h, col, m))
    if upside:
        out.append(kit.box(name + "_floor", -s, s, -s, s, h - 0.012, h, col, m))
    for o in out:
        o.location = Vector(at) + Vector(o.location)
        o.rotation_euler = (0, 0, yaw)
    return out


def bottle(name, at, rot, col, mat="camp_bottle", h=0.3):
    k = h / 0.3
    prof = [(0.0, 0.0), (0.0, 0.036 * k), (0.18 * k, 0.037 * k), (0.23 * k, 0.014 * k), (0.3 * k, 0.012 * k), (0.3 * k, 0.0)]
    return kit.place(kit.lathe(name, prof, col, M.get(mat), n=6, axis='Z'), at, rot)


def can(name, at, rot, col, crushed=False):
    ob = kit.lathe(name, [(0.0, 0.0), (0.0, 0.033), (0.122, 0.033), (0.122, 0.0)], col, M.get("camp_can"), n=6, axis='Z')
    if crushed:
        ob.scale = (1.25, 0.7, 0.45)
    return kit.place(ob, at, rot)
