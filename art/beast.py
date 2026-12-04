"""Zoo quadrupeds (animals.py): the lofted horse body (horse.py) in an authored coat instead of the
tinted `paint`, with the feet, ears and tails other animals need, extra masses fused into the skin
(a hump, a dome of skull, a trunk) and surface helpers that lay markings on the skin (zebra
stripes, giraffe patches) a few millimeters proud of it.

The style (specs/animals.json) is the horse's: `ref` = [length, width, height] in meters, the
barrel rows [x, top, bottom, half-width], paths [x, z, hu, hs] for neck, head, legs and tail, plus
`coat` (material), `voxel` / `body_tris` (the fused skin), `lofts` (more paths fused into the skin,
`y` off the middle, `mirror` for a pair), `blobs` ([x, y, z, rx, ry, rz] ellipsoids, mirrored when
y is not 0), `foot` ({kind: hoof | paw | column | pad, ...}), `ears` ({kind: point | round, w, h,
t, out, back}), `eye` ([t, across, side, r]; `eye_mat`, default `eye`),`tail` ({path, mat, tuft: [length, radius, mat]}).
Legs are anim leg_fl / leg_fr / leg_rl / leg_rr pivoting at shoulder and hip (left = +y).
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

import kit
import materials as M
from horse import Horse, loft_path


def smooth_path(pts, k=4):
    """Catmull-Rom through the rows of a path (every component), k samples a span: lofts through
    it come out without creases at the authored rows."""
    pts = [tuple(p) for p in pts]
    if len(pts) < 3 or k < 2:
        return pts
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2 = pts[max(0, i - 1)], pts[i], pts[i + 1]
        p3 = pts[min(len(pts) - 1, i + 2)]
        for s in range(k):
            t = s / k
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
                             for a, b, c, d in zip(p0, p1, p2, p3)))
    out.append(pts[-1])
    return out


def ellipsoid(name, c, r, col, mat, n=12, rows=7):
    """An ellipsoid with radii r = (rx, ry, rz) about c."""
    prof = [(-math.cos(math.pi * k / rows), math.sin(math.pi * k / rows)) for k in range(rows + 1)]
    ob = kit.lathe(name, prof, col, M.get(mat), n=n, axis='X')
    ob.data.transform(Matrix.Translation(Vector(c)) @ Matrix.Diagonal((r[0], r[1], r[2], 1.0)))
    return ob


def tube3(name, pts, radii, col, mat, n=8, squash=(1.0, 1.0), caps=True):
    """A tube along a 3D polyline with a radius per point; `squash` scales the ring across (the
    side axis) and up (the axis square to it), so an ear or a flipper comes out flat."""
    pts = [Vector(p) for p in pts]
    rings = []
    for i, p in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        t = (b - a).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        s = t.cross(up).normalized()
        u = s.cross(t).normalized()
        r = radii[i]
        rings.append([p + s * (r * squash[0] * math.cos(2 * math.pi * k / n)) + u * (r * squash[1] * math.sin(2 * math.pi * k / n)) for k in range(n)])
    v, f = kit.loft(rings, cap0=caps and radii[0] > 0.002, cap1=caps and radii[-1] > 0.002)
    return kit.recalc(kit.mesh(name, v, f, col, M.get(mat), smooth=True, sharp=80))


def shag(name, obs, col, voxel, tris_to, strength=0.0, size=0.1, smooth=3):
    """kit.fuse with a clumpy noise pushed through the skin before it's relaxed (fur, a mane)."""
    ob = kit.join(name, obs, col)
    r = ob.modifiers.new("Remesh", 'REMESH')
    r.mode, r.voxel_size = 'VOXEL', voxel
    if strength:
        tex = bpy.data.textures.get("gl_shag") or bpy.data.textures.new("gl_shag", 'CLOUDS')
        tex.noise_scale, tex.noise_depth = size, 1
        d = ob.modifiers.new("Shag", 'DISPLACE')
        d.texture, d.strength, d.mid_level = tex, strength, 0.5
    if smooth:
        s = ob.modifiers.new("Smooth", 'LAPLACIANSMOOTH')
        s.iterations, s.lambda_factor, s.use_volume_preserve = smooth, 0.5, True
    kit.bake(ob)
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris_to:
        dm = ob.modifiers.new("Decimate", 'DECIMATE')
        dm.ratio = tris_to / n
        kit.bake(ob)
    ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons))
    ob.data.update()
    return ob


def bvh_of(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.transform(ob.matrix_world)
    t = BVHTree.FromBMesh(bm)
    bm.free()
    return t


def _flat_mesh(name, verts, faces, normal_hint, col, mat):
    """Faces wound so the first one faces `normal_hint` (all of them alike)."""
    a, b, c = (Vector(verts[i]) for i in faces[0][:3])
    if (b - a).cross(c - a).dot(normal_hint) < 0:
        faces = [tuple(reversed(f)) for f in faces]
    return kit.mesh(name, verts, faces, col, M.get(mat), smooth=True, sharp=80)


def strip(name, bvh, centres, hws, col, mat, lift, closed=False):
    """A band laid on a skin (`bvh`) along `centres` (points near it), `hws` its half-width at each,
    `lift` proud of the skin: a zebra's stripe, a fold of hide."""
    hits = [bvh.find_nearest(Vector(p)) for p in centres]
    cs, ns = [h[0] for h in hits], [h[1] for h in hits]
    m = len(cs)
    left, right = [], []
    for i in range(m):
        a = cs[(i - 1) % m] if closed else cs[max(0, i - 1)]
        b = cs[(i + 1) % m] if closed else cs[min(m - 1, i + 1)]
        across = ns[i].cross((b - a).normalized()).normalized()
        for sg, out in ((1, left), (-1, right)):
            loc, nrm, _, _ = bvh.find_nearest(cs[i] + across * hws[i] * sg)
            out.append(loc + nrm * lift)
    faces = [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m if closed else m - 1)]
    return _flat_mesh(name, left + right, faces, ns[0], col, mat)


def patch(name, bvh, centre, radii, col, mat, lift, spin=0.0):
    """A blotch laid on a skin: a fan of len(radii) points round `centre` (a giraffe's patch)."""
    c, n, _, _ = bvh.find_nearest(Vector(centre))
    e1 = n.cross(Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))).normalized()
    e2 = n.cross(e1)
    k = len(radii)
    verts = [c + n * lift]
    for i, r in enumerate(radii):
        a = spin + 2 * math.pi * i / k
        loc, nrm, _, _ = bvh.find_nearest(c + (e1 * math.cos(a) + e2 * math.sin(a)) * r)
        verts.append(loc + nrm * lift)
    faces = [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)]
    return _flat_mesh(name, verts, faces, n, col, mat)


class Beast(Horse):
    """One zoo quadruped: build() makes the skin, face, legs and tail; animal_parts.py adds the rest."""

    def __init__(self, st, dims, col):
        super().__init__(st, dims, col)
        self.coat = st["coat"]
        self.legs = {}

    def build(self):
        st, col, coat = self.st, self.col, self.coat
        self.neck = self.path(st["neck"], self.b["neck"])
        # Dense, creaseless lofts: the remesh keeps whatever facets it's given.
        parts = [loft_path("barrel", smooth_path(self.barrel, 5), col, coat, n=48, e=st.get("barrel_e", 2.2)),
                 loft_path("neck", smooth_path(self.neck, 5), col, coat, n=32),
                 loft_path("head", smooth_path(self.path(st["head"], self.b["head"]), 5), col, coat, n=32, e=st.get("head_e", 2.0))]
        for lf in st.get("lofts", []):
            for sd in ((1, -1) if lf.get("mirror") else (1,)):
                parts.append(loft_path("lump", smooth_path(self.path(lf["path"]), 5), col, coat, y=self.ay + sd * lf.get("y", 0.0) * self.sy,
                                       n=lf.get("n", 28), e=lf.get("e", 2.0)))
        for x, y, z, rx, ry, rz in st.get("blobs", []):
            for sd in ((1, -1) if y else (1,)):
                px, pz = self.P(x, z)
                parts.append(ellipsoid("blob", (px, self.ay + sd * y * self.sy, pz), (rx * self.su, ry * self.sy, rz * self.su), col, coat, n=32, rows=16))
        fur = st.get("fur", [0.0, 0.1])
        self.body = self.add(shag("body", parts, col, st.get("voxel", 0.02) * self.su, st.get("body_tris", 2000), fur[0] * self.su, fur[1] * self.su,
                                  smooth=st.get("smooth", 6)))
        self.bvh = bvh_of(self.body)
        self.face()
        self.tail()
        for front, path, pivot in ((True, st["leg_front"], st["pivot_front"]), (False, st["leg_hind"], st["pivot_hind"])):
            for sd in (1, -1):
                self.leg(front, sd, path, pivot)
        return self.out

    # ------------------------------------------------------------ face
    def face(self):
        st, col, su = self.st, self.col, self.su
        e = st.get("ears", {"kind": "point", "w": 0.03, "h": 0.12})
        for sd in (1, -1):
            if e["kind"] != "none":
                bx, by, bz = self.head_point(e.get("t", 0.05), e.get("across", 0.7), sd * e.get("side", 0.6))
                w, h, out, back = e["w"] * su, e["h"] * su, e.get("out", 0.3) * su * sd, e.get("back", 0.2) * su
                if e["kind"] == "round":
                    pts = [(bx, by, bz - h * 0.2), (bx - back * 0.3, by + out * 0.4, bz + h * 0.4), (bx - back * 0.6, by + out * 0.8, bz + h * 0.85),
                           (bx - back * 0.75, by + out, bz + h)]
                    self.add(tube3("ear", pts, [w * 0.7, w, w * 0.85, w * 0.35], col, e.get("mat", self.coat), n=10, squash=(1.0, e.get("thin", 0.45))))
                else:
                    pts = [(bx, by, bz - h * 0.1), (bx - back * 0.4, by + out * 0.45, bz + h * 0.45), (bx - back, by + out, bz + h)]
                    self.add(tube3("ear", pts, [w, w * 1.05, 0.004], col, e.get("mat", self.coat), n=8, squash=(e.get("flat", 0.6), 1.0)))
            t, across, side, r = st.get("eye", [0.3, 0.45, 0.95, 0.018])
            ex, ey, ez = self.head_point(t, across, sd * side)
            self.add(ellipsoid("eye", (ex, ey, ez), (r * su, r * su * 0.8, r * su * 0.8), col, st.get("eye_mat", "eye"), n=8, rows=4))
        nose = st.get("nose")
        if nose:  # a pad on the tip of the muzzle (cats, bears)
            x, y, z = self.head_point(nose.get("t", 0.97), nose.get("across", 0.6), 0.0)
            r = nose["r"] * su
            self.add(ellipsoid("nose", (x, y, z), (r * 0.7, r * 1.2, r * 0.8), col, nose.get("mat", "nose_dark"), n=10, rows=5))
        for nx in st.get("nostrils", []):  # [t, across, side, r]
            for sd in (1, -1):
                x, y, z = self.head_point(nx[0], nx[1], sd * nx[2])
                self.add(ellipsoid("nostril", (x, y, z), (nx[3] * su * 0.6, nx[3] * su, nx[3] * su * 0.7), col, "eye", n=6, rows=3))

    def tail(self):
        tl = self.st.get("tail")
        if not tl:
            return
        pts = self.path(tl["path"])
        self.add(loft_path("tail", pts, self.col, tl.get("mat", self.coat), y=self.ay, n=8))
        if "tuft" in tl:
            ln, r, mat = tl["tuft"]
            (x0, z0), (x1, z1) = pts[-2][:2], pts[-1][:2]
            d = Vector((x1 - x0, 0, z1 - z0)).normalized()
            p = Vector((x1, self.ay, z1))
            self.add(tube3("tuft", [p - d * ln * 0.25 * self.su, p + d * ln * 0.3 * self.su, p + d * ln * 0.75 * self.su],
                           [r * 0.7 * self.su, r * self.su, 0.003], self.col, mat, n=8))

    # ------------------------------------------------------------ legs
    def leg(self, front, sd, path, pivot):
        st, col = self.st, self.col
        tag = "leg_%s%s" % ("f" if front else "r", "l" if sd > 0 else "r")
        y = self.ay + sd * st["legs_y"][0 if front else 1] * self.sy * self.b["girth"]
        lg = self.b["leg"]
        pts = [(*self.P(x, z), hu * self.su * lg, hs * self.su * lg) for x, z, hu, hs in path]
        px, pz = self.P(*pivot)
        pv = (px, y, pz)
        limb = self.add(loft_path(tag, smooth_path(pts, st.get("leg_smooth", 2)), col, st.get("leg_mat", self.coat), y=y, n=12, sharp=180), tag, pv)
        self.legs[tag] = (limb, pv, y, pts)
        ft = st.get("foot", {"kind": "hoof", "size": [0.064, 0.05, 0.075]})
        hx, su = pts[-1][0], self.su * lg
        kind = ft["kind"]
        if kind == "hoof":
            r0, r1, hh = (v * su for v in ft["size"])
            self.add(kit.lathe("hoof", [(0.0, 0.0), (0.0, r0), (hh, r1), (hh, 0.0)], col, M.get(ft.get("mat", "hoof")), n=10, axis='Z', at=(hx + r0 * 0.15, y, 0)), tag, pv)
        elif kind in ("paw", "pad"):
            ln, wd, hh = (v * su for v in ft["size"])
            fwd = ft.get("fwd", 0.3) * ln
            if kind == "pad":  # two broad toes side by side (a camel)
                for k in (1, -1):
                    self.add(ellipsoid("toe", (hx + fwd, y + k * wd * 0.45, hh * 0.75), (ln, wd * 0.55, hh * 0.8), col, ft.get("mat", self.coat), n=10, rows=5), tag, pv)
            else:
                self.add(ellipsoid("paw", (hx + fwd, y, hh * 0.85), (ln, wd, hh), col, ft.get("mat", st.get("leg_mat", self.coat)), n=12, rows=6), tag, pv)
            cl = ft.get("claws")
            if cl:  # [count, length, radius]
                k, cln, cr = cl
                for i in range(k):
                    a = (i - (k - 1) / 2) / max(1, k - 1) * 1.4
                    bx, by = hx + fwd + ln * 0.8 * math.cos(a * 0.6), y + wd * 0.8 * math.sin(a * 0.75)
                    self.add(tube3("claw", [(bx, by, hh * 0.9), (bx + cln * su * 0.7, by, hh * 0.55), (bx + cln * su, by, 0.01)],
                                   [cr * su, cr * su * 0.7, 0.002], col, "claw", n=5), tag, pv)
        elif kind == "column":  # an elephant's or a rhino's foot: the leg spreads to the ground, nails round the front
            r1 = pts[-1][2]
            k, nr = ft.get("nails", [3, 0.06])
            for i in range(k):
                a = (i - (k - 1) / 2) * ft.get("spread", 0.55)
                self.add(ellipsoid("nail", (hx + r1 * math.cos(a), y + r1 * math.sin(a), nr * su * 0.8), (nr * su * 0.55, nr * su, nr * su * 0.8),
                                   col, ft.get("mat", "toenail"), n=6, rows=3), tag, pv)

    def crest(self, mat, h, w, segs=0, alt=None, t0=0.0):
        """An upright mane along the top of the neck (a zebra's, a giraffe's): `alt` alternates a
        second material every `segs`-th of its length (the zebra's mane is striped)."""
        neck = self.neck
        pts = []
        for i, (x, z, hu, hs) in enumerate(neck):
            a, b = neck[max(0, i - 1)], neck[min(len(neck) - 1, i + 1)]
            tx, tz = b[0] - a[0], b[1] - a[1]
            tl = math.hypot(tx, tz) or 1.0
            ux, uz = -tz / tl, tx / tl
            pts.append((x + ux * (hu + h * 0.25), z + uz * (hu + h * 0.25), h * self.su, w * self.sy))
        pts = pts[max(0, int(t0)):]
        pts[0] = (pts[0][0], pts[0][1], pts[0][2] * 0.4, pts[0][3] * 0.7)
        if not alt:
            return [self.add(loft_path("crest", pts, self.col, mat, y=self.ay, n=8, sharp=85))]
        out = []
        dense = []
        for a, b in zip(pts, pts[1:]):
            for k in range(segs):
                f = k / segs
                dense.append(tuple(p + (q - p) * f for p, q in zip(a, b)))
        dense.append(pts[-1])
        for i, (a, b) in enumerate(zip(dense, dense[1:])):
            out.append(self.add(loft_path("crest", [a, b], self.col, alt if i % 2 else mat, y=self.ay, n=8, sharp=85)))
        return out
