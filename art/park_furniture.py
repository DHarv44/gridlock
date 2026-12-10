"""Bayhaven coastal park furniture: curved heritage cast-iron & honey-cedar benches (3 LODs),
post-top coastal lamps (sharp stepped collars so night lights never glare down the shaft),
minimalist monolithic stone planters with refined botanical planting, and pet waste stations.

Every piece stands on the origin, Z up, front toward +X. Bench keeps its exact 1.8 m x 0.62 m
seating footprint (seat top z = 0.45 m) for shared/world/parkLayout.ts. Park lamp lens (`st_lens`,
role `lamp`) stays centered at z = 3.62 m for lampLight.ts. Planter keeps `pk_soil` + `pk_flower_*`
so render/propBatches.ts seasonal blooms stay active."""
import math

import kit
import materials as M
import park_bins
import park_pet


def _clump(name, c, r, col, mat, n=6, squash=0.85, rings=4):
    prof = [(-r * squash * math.cos(math.pi * k / rings), r * math.sin(math.pi * k / rings)) for k in range(rings + 1)]
    ob = kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c)
    ob.data.set_sharp_from_angle(angle=math.radians(179))
    return ob


def bench(col, distant=False):
    """Heritage coastal park bench: sweeping cabriole cast-iron legs, bowed lower arch stretcher,
    continuous S-curved seat/lumbar side frames with looped scroll armrests, and warm honey-cedar
    timber slats with center iron support strap."""
    iron = M.get("pk_iron")
    wood, wood_lt, brass = M.get("pk_wood"), M.get("pk_wood_lt"), M.get("pk_brass")
    sides = 4 if distant else 5
    out = []
    # Sculpted curved cast-iron side standards (front cabriole leg, sweeping rear leg,
    # continuous curved seat-to-back rail, bowed lower arch stretcher, looped scroll arm).
    for y in (-0.85, 0.85):
        # Sweeping front cabriole leg curving out to a flared foot pad.
        out.append(kit.tube("leg_f", [
            (0.28, y, 0.015), (0.24, y, 0.16), (0.21, y, 0.30), (0.23, y, 0.41),
        ], 0.023, col, iron, n=sides))
        # Sweeping rear leg curving gracefully back to its foot.
        out.append(kit.tube("leg_r", [
            (-0.34, y, 0.015), (-0.28, y, 0.16), (-0.22, y, 0.32), (-0.21, y, 0.43),
        ], 0.023, col, iron, n=sides))
        # Continuous ergonomic C/S side frame: rolled waterfall front nose -> dipped seat ->
        # sweeping lumbar -> scrolled top backrest ear.
        out.append(kit.tube("frame", [
            (0.29, y, 0.39), (0.26, y, 0.435), (0.14, y, 0.422), (-0.06, y, 0.405),
            (-0.21, y, 0.43), (-0.26, y, 0.56), (-0.32, y, 0.72), (-0.37, y, 0.88), (-0.41, y, 0.91),
        ], 0.021, col, iron, n=sides))
        # Graceful looped S-scroll armrest rising off the front scrolled knee into the backrest.
        out.append(kit.tube("arm", [
            (0.23, y, 0.43), (0.21, y, 0.54), (0.18, y, 0.625), (0.12, y, 0.645),
            (-0.02, y, 0.615), (-0.18, y, 0.61), (-0.28, y, 0.635),
        ], 0.019, col, iron, n=sides))
        # Bowed U-arch lower stretcher between front & rear legs (matches classic park bench photo).
        out.append(kit.tube("arch", [
            (0.225, y, 0.24), (0.10, y, 0.295), (-0.02, y, 0.255), (-0.14, y, 0.295), (-0.245, y, 0.24),
        ], 0.014, col, iron, n=4))
        if not distant:
            # Flared cast foot pads + tiny scrollwork ring under the front knee.
            for x in (0.285, -0.345):
                out.append(kit.box("foot", x - 0.048, x + 0.048, y - 0.036, y + 0.036, 0.0, 0.024, col, iron))
            # Center decorative curl between leg arch & seat rail.
            out.append(kit.tube("curl", [
                (-0.02, y, 0.26), (0.04, y, 0.33), (-0.02, y, 0.395), (-0.08, y, 0.33), (-0.02, y, 0.26),
            ], 0.010, col, iron, n=4, caps=False))
    # Center iron support strap & low longitudinal tie rod.
    out.append(kit.tube("mid_strap", [
        (0.25, 0.0, 0.415), (0.0, 0.0, 0.398), (-0.21, 0.0, 0.42), (-0.36, 0.0, 0.86),
    ], 0.013, col, iron, n=4))
    out.append(kit.tube("tie_rod", [(-0.02, -0.84, 0.255), (-0.02, 0.84, 0.255)], 0.012, col, iron, n=4))
    # Five contoured honey-cedar seat slats (waterfall rolled front slat + gentle seat bucket).
    seat_spec = (
        (-0.185, 0.432, 0.0),
        (-0.090, 0.422, 0.0),
        (0.005, 0.422, 0.0),
        (0.100, 0.430, 0.0),
        (0.198, 0.434, 0.24),   # waterfall front edge tilted forward
    )
    for k, (x, z0, pitch) in enumerate(seat_spec):
        mat = wood if k % 2 == 0 else wood_lt
        s = kit.box("slat", -0.039, 0.039, -0.89, 0.89, -0.014, 0.014, col, mat)
        kit.place(s, (x, 0.0, z0 + 0.014), (0.0, pitch, 0.0))
        out.append(s)
        if not distant and k in (0, 2, 4):
            for y in (-0.82, 0.0, 0.82):
                out.append(kit.box("rivet", x - 0.008, x + 0.008, y - 0.008, y + 0.008, z0 + 0.028, z0 + 0.033, col, brass))
    # Four warm honey-cedar raked backrest slats following the curved lumbar profile.
    back_spec = (
        (-0.242, 0.535, 0.24),
        (-0.278, 0.635, 0.30),
        (-0.318, 0.740, 0.33),
        (-0.362, 0.850, 0.35),
    )
    for k, (x, z, tilt) in enumerate(back_spec):
        mat = wood_lt if k % 2 == 1 else wood
        s = kit.box("back", -0.014, 0.014, -0.89, 0.89, -0.040, 0.040, col, mat)
        kit.place(s, (x, 0.0, z), (0.0, -tilt, 0.0))
        out.append(s)
    return out


def bench_silhouette(col):
    """Low-poly distant bench silhouette once slat gaps are subpixel."""
    iron, wood = M.get("pk_iron"), M.get("pk_wood")
    out = [kit.box("seat", -0.225, 0.235, -0.89, 0.89, 0.422, 0.456, col, wood)]
    tilt = math.radians(18)
    back = kit.box("back", -0.014, 0.014, -0.89, 0.89, -0.17, 0.17, col, wood)
    kit.place(back, (-0.30, 0.0, 0.69), (0.0, -tilt, 0.0))
    out.append(back)
    for y in (-0.85, 0.85):
        out.append(kit.tube("leg_f", [(0.27, y, 0.0), (0.22, y, 0.43)], 0.022, col, iron, n=3))
        out.append(kit.tube("leg_r", [(-0.33, y, 0.0), (-0.21, y, 0.43), (-0.39, y, 0.90)], 0.022, col, iron, n=3))
    return out


def park_lamp(col):
    """Bayhaven coastal heritage post-top lamp: stepped octagonal plinth, sharp-collared cast
    pedestal & clean tapered shaft (no sloped-normal night glare!), ladder-rest crossbar with
    brass ball tips, 4-pane lantern cage (lens centered at z = 3.62 m), pagoda cap & brass finial."""
    iron, lens, brass = M.get("pk_iron"), M.get("st_lens"), M.get("pk_brass")
    out = [
        # Sharp-stepped octagonal plinth & tapered pedestal (flat top breaks normals cleanly).
        kit.lathe("plinth", [(0.0, 0.205), (0.07, 0.205), (0.07, 0.0)], col, iron, n=8, axis='Z'),
        kit.lathe("pedestal", [(0.07, 0.165), (0.72, 0.102), (0.72, 0.0)], col, iron, n=8, axis='Z'),
        kit.lathe("ped_collar", [(0.70, 0.122), (0.76, 0.122), (0.76, 0.0)], col, iron, n=8, axis='Z'),
        # Purely vertical-tapered shaft: zero mid-bulge normal distortion under night point light!
        kit.lathe("post", [(0.75, 0.062), (3.32, 0.044), (3.32, 0.0)], col, iron, n=8, axis='Z'),
        # Separate sharp decorative mid-ring & lantern cradle collars.
        kit.lathe("mid_ring", [(2.00, 0.068), (2.06, 0.068), (2.06, 0.0)], col, iron, n=8, axis='Z'),
        kit.lathe("cradle", [(3.30, 0.075), (3.36, 0.140), (3.42, 0.142), (3.42, 0.0)], col, iron, n=8, axis='Z'),
        # Classic coastal ladder-rest crossbar & brass ball tips.
        kit.tube("crossbar", [(0.0, -0.24, 3.16), (0.0, 0.24, 3.16)], 0.014, col, iron, n=6),
    ]
    for y in (-0.25, 0.25):
        out.append(_clump("bar_tip", (0.0, y, 3.16), 0.025, col, brass, n=6, squash=1.0, rings=3))
    # Glowing 4-pane lantern glass (centered at z = 3.62 m for lampLight.ts).
    out.append(kit.lathe("glass", [(3.42, 0.135), (3.82, 0.195), (3.82, 0.0)], col, lens, n=4, axis='Z'))
    ring_t = []
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        c, s = math.cos(a), math.sin(a)
        p0, p1 = (0.142 * c, 0.142 * s, 3.41), (0.205 * c, 0.205 * s, 3.83)
        out.append(kit.tube("mullion", [p0, p1], 0.013, col, iron, n=4))
        ring_t.append(p1)
    out.append(kit.tube("sash_t", ring_t + [ring_t[0]], 0.014, col, iron, n=4, caps=False))
    out.append(kit.lathe("cap", [
        (3.81, 0.275), (3.85, 0.285), (3.90, 0.23), (4.03, 0.08),
        (4.08, 0.055), (4.10, 0.0),
    ], col, iron, n=4, axis='Z'))
    out.append(kit.lathe("finial", [
        (4.08, 0.042), (4.13, 0.048), (4.19, 0.026), (4.26, 0.0),
    ], col, brass, n=6, axis='Z'))
    return out


def planter(col):
    """Minimalist architectural coastal limestone park planter ('less is more'): sleek monolithic
    gently-flared stone drum with recessed base reveal & clean beveled coping rim, lush low-profile
    foliage mound, arching ornamental grass blades, and smaller grouped seasonal flower clusters."""
    stone, cope, soil = M.get("pk_stone"), M.get("pk_coping"), M.get("pk_soil")
    shrub, shrub_lt = M.get("pk_shrub"), M.get("pk_shrub_lt")
    out = [
        # Recessed shadow toe-kick base + clean monolithic flared coastal stone bowl + beveled rim.
        kit.lathe("toe", [(0.0, 0.94), (0.06, 0.94), (0.06, 0.0)], col, stone, n=20, axis='Z'),
        kit.lathe("bowl", [
            (0.06, 0.98), (0.12, 1.03), (0.48, 1.09), (0.48, 0.96), (0.38, 0.96), (0.38, 0.0),
        ], col, stone, n=20, axis='Z'),
        kit.lathe("rim", [
            (0.47, 1.13), (0.50, 1.16), (0.57, 1.16), (0.59, 1.13),
            (0.59, 0.96), (0.47, 0.96),
        ], col, cope, n=20, axis='Z'),
        # Rich dark soil (`pk_soil` binds seasonal blooming in render/propBatches.ts).
        kit.lathe("soil", [(0.45, 0.98), (0.52, 0.55), (0.55, 0.0)], col, soil, n=16, axis='Z'),
    ]
    # Refined low-profile lush foliage bed + soft tiered sunlit crown (no stick-like blades).
    out.append(_clump("foliage_c", (0.0, 0.0, 0.65), 0.54, col, shrub, n=9, squash=0.56, rings=4))
    for k in range(5):
        a = k * 2 * math.pi / 5 + 0.25
        out.append(_clump("foliage_r", (0.43 * math.cos(a), 0.43 * math.sin(a), 0.56), 0.32, col, shrub, n=7, squash=0.48, rings=3))
    out.append(_clump("crown_c", (0.0, 0.0, 0.85), 0.34, col, shrub_lt, n=8, squash=0.70, rings=4))
    for k in range(3):
        a = k * 2 * math.pi / 3 + 0.65
        out.append(_clump("crown_s", (0.19 * math.cos(a), 0.19 * math.sin(a), 0.77), 0.23, col, shrub_lt, n=6, squash=0.65, rings=3))
    # Delicate, tighter-grouped seasonal flower clusters nestled low into the greenery (`pk_flower_*`).
    mats = [M.get("pk_flower_r"), M.get("pk_flower_y"), M.get("pk_flower_w"), M.get("pk_flower_p")]
    for g in range(4):
        base_a = g * math.pi / 2 + 0.42
        m = mats[g]
        for da, dr, dz, sz in ((-0.20, 0.71, 0.55, 0.115), (0.0, 0.76, 0.57, 0.125), (0.20, 0.69, 0.55, 0.105)):
            a = base_a + da
            out.append(_clump("bloom", (dr * math.cos(a), dr * math.sin(a), dz), sz, col, m, n=6, squash=0.60, rings=3))
    return out


MODELS = {
    "bench": bench,
    "bench_far": lambda col: bench(col, distant=True),
    "bench_silhouette": bench_silhouette,
    "park_lamp": park_lamp,
    "planter": planter,
    **park_pet.MODELS,
    **park_bins.MODELS,
}
