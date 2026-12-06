"""Farm fencing along the field edges (Artist 3; the view lays the runs out from world/farms.ts).
Same frame as the ranch's panels (ranch_pieces.py): a panel runs along Y, stands on the origin, its
post at the -Y end so a run of panels has a post every panel; its outside is +X.
  farm_wire       barbed-wire field fence, 4 m: a weathered round wood post, a green steel T-post
                  in the middle, four strands
  farm_wire_brace the H-brace that stands at a corner or either side of a gate, 2.4 m: two wood
                  posts, a rail across the top, a tensioned wire X between them
  farm_gate_tube  a 4.8 m galvanized tube gate, shut across the gap: hinged on a heavy wood post at
                  -Y, its latch end resting on the brace at +Y, five rails and a diagonal
Two materials each (wood, steel), a few hundred triangles at most: they're laid out by the
hundred."""
import kit
import rural_materials as R

PANEL, GATE, BRACE = 4.0, 4.8, 2.4
WIRES = (0.38, 0.66, 0.94, 1.2)


def _post(out, col, y, h=1.32, r=0.075, n=6):
    out.append(kit.lathe("post", [(0.0, r), (h, r), (h + 0.05, r * 0.6), (h + 0.07, 0.0)], col, R.get("ru_fn_post"), n=n, axis='Z', at=(0, y, 0)))


def farm_wire(col):
    steel = R.get("ru_fn_wire")
    out = []
    y0 = -PANEL / 2 + 0.08
    _post(out, col, y0)
    # The T-post: a thin green steel stake, its anchor plate a hand's width under the bottom wire.
    out.append(kit.box("t_post", -0.025, 0.025, -0.02, 0.02, 0.0, 1.25, col, R.get("ru_fn_tpost")))
    out.append(kit.box("t_flange", -0.005, 0.045, -0.005, 0.005, 0.0, 1.25, col, R.get("ru_fn_tpost")))
    for z in WIRES:
        sag = 0.025
        pts = [(0.08, -PANEL / 2, z), (0.06, -PANEL / 4, z - sag), (0.05, 0.0, z), (0.06, PANEL / 4, z - sag), (0.08, PANEL / 2, z)]
        out.append(kit.tube("wire", pts, 0.009, col, steel, n=3, caps=False))
        # A couple of barbs per strand: tiny ticks, only seen up close.
        for yb in (-0.9, 1.1):
            out.append(kit.box("barb", 0.04, 0.11, yb - 0.012, yb + 0.012, z - 0.04 - sag * 0.5, z + 0.03 - sag * 0.5, col, steel))
    return out


def farm_wire_brace(col):
    wood, steel = R.get("ru_fn_post"), R.get("ru_fn_wire")
    out = []
    ya, yb = -BRACE / 2 + 0.1, BRACE / 2 - 0.1
    _post(out, col, ya, h=1.45, r=0.1, n=8)
    _post(out, col, yb, h=1.45, r=0.1, n=8)
    out.append(kit.tube("rail", [(0.0, ya, 1.1), (0.0, yb, 1.1)], 0.06, col, wood, n=6))
    for za, zb in ((1.05, 0.15), (0.15, 1.05)):
        out.append(kit.tube("brace_wire", [(0.03, ya, za), (0.03, yb, zb)], 0.012, col, steel, n=3, caps=False))
    out.append(kit.box("twitch", 0.0, 0.06, -0.03, 0.03, 0.4, 0.8, col, wood))
    for z in WIRES:
        out.append(kit.tube("wire", [(0.1, -BRACE / 2, z), (0.1, BRACE / 2, z)], 0.009, col, steel, n=3, caps=False))
    return out


def farm_gate_tube(col):
    wood, galv = R.get("ru_fn_post"), R.get("ru_fm_galv")
    out = []
    y0, y1 = -GATE / 2, GATE / 2
    _post(out, col, y0 - 0.05, h=1.5, r=0.12, n=8)
    a, b = y0 + 0.12, y1 - 0.08
    frame = [(0.16, a, 0.2), (0.16, a, 1.3), (0.16, b, 1.3), (0.16, b, 0.2), (0.16, a, 0.2)]
    out.append(kit.tube("frame", frame, 0.026, col, galv, n=5, caps=False))
    for z in (0.47, 0.74, 1.02):
        out.append(kit.tube("rail", [(0.16, a, z), (0.16, b, z)], 0.02, col, galv, n=4, caps=False))
    out.append(kit.tube("brace", [(0.16, a, 0.22), (0.16, (a + b) / 2, 1.28)], 0.018, col, galv, n=4, caps=False))
    for z in (0.35, 1.15):
        out.append(kit.tube("hinge", [(0.0, y0 - 0.05, z), (0.16, a, z)], 0.022, col, galv, n=4))
    # The chain hooked round the latch post (the brace's, standing just past +Y).
    out.append(kit.tube("chain", [(0.16, b, 1.0), (0.12, y1 + 0.08, 0.95), (0.05, y1 + 0.12, 1.0)], 0.012, col, galv, n=3, caps=False))
    return out


MODELS = {"farm_wire": farm_wire, "farm_wire_brace": farm_wire_brace, "farm_gate_tube": farm_gate_tube}
