"""Nicky Claus's reindeer (Bayhaven, December): horse.py's lofted horse at a reindeer's size and
build, its coat `paint`, with a pale throat ruff instead of a mane, a short white tail, small ears
and branching antlers. Blitzen's nose (SANTA.md: Swiftbox owns forty percent of Blitzen) is a little
screen running a Swiftbox-orange banner.

As a vehicle on its own (`reindeer`, a loose one at the crash site) it wears its collar and back
pad with the traces looped up, its bridle and a strap of sleigh bells. north_pole.py harnesses eight
of them to the sleigh. `horse` is the horse style (borrowed from Redrock, `redrock:horse`) with the
reindeer's `build`; `antlers` scales the antlers."""
import math

import kit
import materials as M
import tack
import team
from horse import Horse, loft_path


class Reindeer(Horse):
    def __init__(self, st, dims, col, at=(0.0, 0.0), key="", antlers=1.0):
        super().__init__(st, dims, col, at=at, key=key)
        self.antler_scale = antlers

    def build(self):
        out = super().build()
        self.antlers()
        return out

    def mane(self, neck):
        """No mane: a long pale ruff hanging under the throat and down the chest."""
        pts = []
        for i, (x, z, hu, hs) in enumerate(neck):
            a, b = neck[max(0, i - 1)], neck[min(len(neck) - 1, i + 1)]
            tx, tz = b[0] - a[0], b[1] - a[1]
            tl = math.hypot(tx, tz) or 1.0
            ux, uz = -tz / tl, tx / tl
            f = 0.6 + 0.4 * math.sin(math.pi * i / (len(neck) - 1))
            pts.append((x - ux * hu * 0.75, z - uz * hu * 0.75, 0.075 * self.su * f, hs * 0.85))
        self.add(loft_path("ruff", pts, self.col, "rd_ruff", y=self.ay, n=8, sharp=85))

    def tail(self):
        """A short white tuft over a pale rump."""
        p = [(-0.78, 1.15, 0.05, 0.05), (-0.83, 1.08, 0.07, 0.075), (-0.85, 0.99, 0.05, 0.06), (-0.85, 0.94, 0.01, 0.01)]
        self.add(loft_path("tail", self.path(p), self.col, "rd_ruff", y=self.ay, n=8))

    def antlers(self):
        """Two beams sweeping up and back from the poll, then forward, each with a brow tine
        reaching over the face and two tines off the back."""
        s = self.su * self.antler_scale
        mat = M.get("rd_antler")
        beam = [(0.0, 0.0, 0.0), (-0.05, 0.07, 0.13), (-0.11, 0.14, 0.28), (-0.08, 0.2, 0.42), (0.0, 0.22, 0.52), (0.09, 0.2, 0.58)]
        tines = [[(-0.02, 0.03, 0.06), (0.07, 0.05, 0.12), (0.14, 0.04, 0.13)],
                 [(-0.11, 0.14, 0.28), (-0.2, 0.2, 0.36), (-0.24, 0.22, 0.42)],
                 [(-0.08, 0.2, 0.42), (-0.17, 0.27, 0.52)]]
        for sd in (1, -1):
            bx, by, bz = self.head_point(0.06, 0.85, sd * 0.45)
            to = lambda p: (bx + p[0] * s, by + sd * p[1] * s, bz + p[2] * s)  # noqa: E731
            self.add(kit.tube("antler", [to(p) for p in beam], 0.02 * s, self.col, mat, n=5))
            for t in tines:
                self.add(kit.tube("tine", [to(p) for p in t], 0.014 * s, self.col, mat, n=4))

    def nose_screen(self):
        """Blitzen's nose: a screen in a black bezel strapped on the muzzle, running a banner."""
        x, y, z = self.head_point(0.97, 0.05, 0.0)
        w, h = 0.07 * self.su, 0.05 * self.su
        self.add(kit.box("nose_bezel", x - 0.01, x + 0.035, y - w, y + w, z - h, z + h, self.col, M.get("trim"), bev=0.006))
        self.add(kit.box("nose_screen", x + 0.035, x + 0.04, y - w + 0.008, y + w - 0.008, z - h + 0.008, z + h - 0.008, self.col, M.get("rd_ad")))
        self.add(kit.box("nose_banner", x + 0.04, x + 0.043, y - w + 0.014, y + w - 0.014, z - 0.006, z + 0.008, self.col, M.get("white")))
        for sd in (1, -1):
            self.add(kit.tube("nose_strap", [(x, y + sd * w, z), self.head_point(0.7, 0.2, sd * 1.08), self.head_point(0.45, 1.0, sd * 0.4)],
                              0.007, self.col, M.get("leather_black"), n=4))


def build(vid, st, dims, col):
    """A loose reindeer in its harness, traces looped up."""
    hs = st["horse"]
    r = Reindeer(hs, dims, col, antlers=st.get("antlers", 1.0))
    out = r.build()
    if st.get("nose"):
        r.nose_screen()
    out += tack.harness(r, hs.get("harness", {}), None)
    out += tack.bridle(r, dict(hs.get("bridle", {})), reins="driven")
    out += team.bells(r, col, n=5)
    return out


def leap(r, front=-0.95, hind=0.85):
    """Pose a reindeer's legs in a flying leap, front legs reaching forward and hind legs back
    (radians about each leg's pivot), and make them part of the static body."""
    from mathutils import Matrix
    for ob in r.out:
        tag = ob.get("anim", "")
        if not tag.startswith("leg_"):
            continue
        pv = Matrix.Translation(tuple(ob["pivot"]))
        ob.data.transform(pv @ Matrix.Rotation(front if tag.startswith("leg_f") else hind, 4, 'Y') @ pv.inverted())
        for k in ("anim", "pivot", "part"):
            if k in ob:
                del ob[k]
