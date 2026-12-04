"""A town square's market stalls (park.py builds them in the `park` set; render/marketView.ts puts
them up on market days where world/squareLayout.ts pitches them):
  market_stall_0  greengrocer: a green-and-cream awning, trays of apples, oranges, potatoes, greens
  market_stall_1  flower seller: red-and-cream, galvanised buckets of bunches along the table
  market_stall_2  baker and cheesemonger: plain blue canvas, loaves on boards and cheese wheels
Each is a trestle table under a cloth across the front, a canvas awning on four steel poles sloping
down to the front with a valance, and crates stacked at the back where the holder keeps their stock.
Origin at the stall's middle on the ground, Z up, its front (onto the walk) toward +X; 3 m across Y,
2.2 m front to back. world/stalls.ts matches: the table x 0.3..1.1 (solid, 0.9 m), the holder at
x -0.2."""
import math

import kit
import materials as M

HW = 1.5            # half the width across
FRONT, BACK = 1.1, -1.1
TABLE_X0, TABLE_Z = 0.3, 0.9
POLE_X, POLE_Y = 1.0, 1.42
ROOF_F, ROOF_B = 2.25, 2.48


def ball(name, c, r, col, mat, n=8, squash=1.0):
    prof = [(-r * squash * math.cos(math.pi * k / 5), r * math.sin(math.pi * k / 5)) for k in range(6)]
    return kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c)


def dome(name, c, r, col, mat, n=6):
    """The top of a ball, heaped in a tray: only that much of it shows."""
    prof = [(0.0, r), (r * 0.55, r * 0.84), (r, 0.0)]
    return kit.lathe(name, prof, col, mat, n=n, axis='Z', at=c, caps=False)


def _jitter(k, s=0.012):
    """A small fixed wobble, so heaped produce doesn't sit in a grid."""
    return s * math.sin(k * 12.9898) * 1.7, s * math.cos(k * 78.233) * 1.7


def _frame(col, stripe):
    """Poles, the awning (striped if `stripe` is cream-paired), the table and its cloth, the crates."""
    out = []
    pole = M.get("mk_pole")
    for x, top in ((POLE_X, ROOF_F + 0.02), (-POLE_X, ROOF_B - 0.02)):
        for s in (-1, 1):
            out.append(kit.tube("pole", [(x, s * POLE_Y, 0.0), (x, s * POLE_Y, top)], 0.025, col, pole, n=8))
            out.append(kit.box("foot", x - 0.12, x + 0.12, s * POLE_Y - 0.12, s * POLE_Y + 0.12, 0.0, 0.03, col, pole))
    # The canvas, sloping down to the front, in panels across.
    roof = [(BACK - 0.05, ROOF_B), (FRONT + 0.08, ROOF_F), (FRONT + 0.08, ROOF_F + 0.03), (BACK - 0.05, ROOF_B + 0.03)]
    n = 8 if stripe else 1
    for k in range(n):
        y0, y1 = -HW - 0.05 + (2 * HW + 0.1) * k / n, -HW - 0.05 + (2 * HW + 0.1) * (k + 1) / n
        mat = M.get(stripe[k % 2] if stripe else "mk_canvas_b")
        out.append(kit.prism("canvas", roof, y0, y1, col, mat))
        out.append(kit.box("valance", FRONT + 0.06, FRONT + 0.09, y0, y1, ROOF_F - 0.24, ROOF_F + 0.01, col, mat))
    # The canvas down the back, to keep the wind off.
    back = M.get(stripe[0] if stripe else "mk_canvas_b")
    out.append(kit.box("backdrop", BACK - 0.05, BACK - 0.03, -HW, HW, 0.9, ROOF_B, col, back))
    # The trestle table and its cloth hanging down the front.
    board, cloth = M.get("mk_board"), M.get("mk_cloth")
    out.append(kit.box("top", TABLE_X0, FRONT, -HW + 0.05, HW - 0.05, TABLE_Z - 0.04, TABLE_Z - 0.01, col, board))
    for s in (-1, 1):
        for x in (TABLE_X0 + 0.08, FRONT - 0.08):
            out.append(kit.box("leg", x - 0.025, x + 0.025, s * 1.2 - 0.025, s * 1.2 + 0.025, 0.0, TABLE_Z - 0.04, col, board))
    out.append(kit.box("cloth", TABLE_X0 - 0.01, FRONT + 0.01, -HW + 0.03, HW - 0.03, TABLE_Z - 0.01, TABLE_Z, col, cloth))
    out.append(kit.box("drape", FRONT, FRONT + 0.012, -HW + 0.03, HW - 0.03, 0.42, TABLE_Z, col, cloth))
    # Crates stacked at the back.
    crate = M.get("mk_crate")
    for y, z in ((-1.05, 0.0), (-1.05, 0.34), (-0.5, 0.0), (1.0, 0.0)):
        out.append(kit.box("crate", BACK + 0.05, BACK + 0.5, y - 0.27, y + 0.27, z + 0.005, z + 0.33, col, crate, bev=0.01))
    return out


def _tray(col, x, y, w, d, mat, r, out, k0):
    """A shallow wooden tray at (x, y), w across, d deep, heaped with balls of `mat`, radius r."""
    out.append(kit.box("tray", x - d / 2, x + d / 2, y - w / 2, y + w / 2, TABLE_Z, TABLE_Z + 0.06, col, M.get("mk_crate")))
    nx, ny = max(1, int(d / (2 * r))), max(1, int(w / (2 * r)))
    k = k0
    for i in range(nx):
        for j in range(ny):
            jx, jy = _jitter(k)
            px, py = x - d / 2 + r + i * 2 * r + jx, y - w / 2 + r + j * 2 * r + jy
            out.append(dome("produce", (px, py, TABLE_Z + 0.05), r, col, M.get(mat)))
            k += 1
    return k


def market_stall_0(col):
    """The greengrocer's."""
    out = _frame(col, ("mk_canvas_g", "mk_canvas_w"))
    k = 0
    for y, mat, r in ((-1.0, "mk_apple", 0.045), (-0.33, "mk_orange", 0.048), (0.33, "mk_potato", 0.05), (1.0, "mk_greens", 0.07)):
        k = _tray(col, 0.72, y, 0.6, 0.62, mat, r, out, k)
    return out


def market_stall_1(col):
    """The flower seller's."""
    out = _frame(col, ("mk_canvas_r", "mk_canvas_w"))
    bucket, stem = M.get("mk_bucket"), M.get("mk_greens")
    petals = ("mk_petal_p", "mk_petal_y", "mk_petal_w", "mk_apple")
    k = 0
    for i, y in enumerate((-1.15, -0.7, -0.25, 0.25, 0.7, 1.15)):
        for x in (0.55, 0.88):
            out.append(kit.lathe("bucket", [(TABLE_Z, 0.0), (TABLE_Z, 0.1), (TABLE_Z + 0.24, 0.125), (TABLE_Z + 0.24, 0.0)], col, bucket, n=10, axis='Z', at=(x, y, 0)))
            out.append(ball("leaves", (x, y, TABLE_Z + 0.33), 0.13, col, stem, n=7, squash=0.7))
            mat = M.get(petals[(i + int(x * 10)) % len(petals)])
            for a in range(5):
                jx, jy = _jitter(k, 0.04)
                t = a * 2 * math.pi / 5
                out.append(dome("bloom", (x + 0.07 * math.cos(t) + jx * 0.3, y + 0.07 * math.sin(t) + jy * 0.3, TABLE_Z + 0.4), 0.045, col, mat, n=5))
                k += 1
    return out


def market_stall_2(col):
    """The baker's and cheesemonger's."""
    out = _frame(col, None)
    board, bread, cheese = M.get("mk_board"), M.get("mk_bread"), M.get("mk_cheese")
    # Loaves on two boards, long ways front to back.
    for yb in (-0.95, -0.25):
        out.append(kit.box("board", TABLE_X0 + 0.06, FRONT - 0.06, yb - 0.3, yb + 0.3, TABLE_Z, TABLE_Z + 0.025, col, board))
        for j in range(4):
            y = yb - 0.22 + j * 0.147
            for x in (0.55, 0.86):
                prof = [(-0.13 + 0.26 * k / 6, 0.055 * math.sin(math.pi * k / 6) + 0.001) for k in range(7)]
                out.append(kit.lathe("loaf", prof, col, bread, n=8, axis='X', at=(x, y, TABLE_Z + 0.06)))
    # Cheese wheels, a stack and a cut one.
    for (x, y, z, r) in ((0.6, 0.45, 0.0, 0.17), (0.6, 0.45, 0.1, 0.16), (0.88, 0.45, 0.0, 0.12), (0.62, 1.05, 0.0, 0.17), (0.9, 1.1, 0.0, 0.11)):
        out.append(kit.lathe("wheel", [(TABLE_Z + z, 0.0), (TABLE_Z + z, r), (TABLE_Z + z + 0.09, r), (TABLE_Z + z + 0.09, 0.0)], col, cheese, n=14, axis='Z', at=(x, y, 0)))
    return out


MODELS = {"market_stall_0": market_stall_0, "market_stall_1": market_stall_1, "market_stall_2": market_stall_2}
