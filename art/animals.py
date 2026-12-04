"""Bayhaven Zoo's animals (packs: src/universes/bayhaven/zooAnimals.ts), built to their pack sizes
(specs/game.json) from their styles in specs/animals.json: the quadrupeds are Beasts (beast.py, the
lofted horse body in an authored coat) with their own parts (animal_parts.py, stripes.py); the
penguin is penguin.py. Colours are authored (materials.py, role `fixed`): the game draws them as
they are. Legs are anim leg_fl / leg_fr / leg_rl / leg_rr pivoting at shoulder and hip, each with
its lower leg shin_fl ... pivoting at the knee or hock (limbs.py); the penguin's two feet are
leg_fl / leg_fr. Bayhaven's ranch horses (horses.ts) are ranch_horse.py, in the same set.

Every model ends centered on its length (x forward = the head end, z up, on the ground at z 0).
`build.py --set animals` → src/client/models/animals.glb.
"""
import json
import os

from mathutils import Matrix

import animal_parts
import beast
import limbs
import penguin
import ranch_horse
import stripes

ART = os.path.dirname(os.path.abspath(__file__))
MODELS = ["lion", "elephant", "giraffe", "zebra", "rhino", "bear", "penguin", "camel", "panther", *ranch_horse.BREEDS]


def _load(name):
    with open(os.path.join(ART, "specs", name + ".json")) as f:
        return json.load(f)


def _centre(objs, dims, mid):
    """Shift the model so its length is centered on the origin; report its size against the pack's."""
    xs, ys, zs = [], [], []
    for o in objs:
        for v in o.data.vertices:
            xs.append(v.co.x)
            ys.append(v.co.y)
            zs.append(v.co.z)
    cx = (min(xs) + max(xs)) / 2
    for o in objs:
        o.data.transform(Matrix.Translation((-cx, 0, 0)))
        if o.get("pivot"):
            p = list(o["pivot"])
            o["pivot"] = (p[0] - cx, p[1], p[2])
    print("  %-9s size %.2f x %.2f x %.2f  (pack %.2f x %.2f x %.2f)" % (
        mid, max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs), dims["length"], dims["width"], dims["height"]))


def build(mid, col):
    dims = _load("game")["vehicles"][mid]
    if mid in ranch_horse.BREEDS:
        out = ranch_horse.build(mid, dims, col)
        _centre(out, dims, mid)
        return out
    st = _load("animals")[mid]
    if mid == "penguin":
        out = penguin.build(st, dims, col)
    else:
        b = beast.Beast(st, dims, col)
        b.build()
        if mid == "zebra":
            stripes.zebra(b, st["extra"])
        elif mid in animal_parts.BUILD:
            animal_parts.BUILD[mid](b, st.get("extra", {}))
        limbs.joint(b)  # last: everything below a knee or hock goes with the lower leg
        out = b.out
    _centre(out, dims, mid)
    return out
