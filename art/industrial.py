"""The industrial kit (street audit B2), laid out by the client (render/industrialKit.ts) on the
warehouses' street fronts and walls, and down a modern compound's perimeter.

Wall pieces stand on the ground with their back on the wall at X = 0, facing +X (out), centered on
Y = 0 along the wall:
  roller_hood  what a roller shutter has that the wall's paint can't: the barrel's steel hood over
               the 3.8 m opening (the building shader paints the shutter and its frame,
               render/buildingStreetFloor.ts), the guide channels down both jambs, the push-button
               box, and an LED wall pack over the hood that lights at night (material role `lamp`)
  guard_post   a concrete-filled steel bollard in safety yellow guarding a door's jamb
  gas_meter    a gas service: the meter and regulator on a riser, and the pipe up the wall to a
               bracketed run (gas_run) along it
  gas_run      a 2 m length of that yellow pipe on its stand-off bracket, tiled along the wall
  gas_end      where the run turns into the wall
  elec_panel   the electrical service: a gray switch cabinet and a meter, conduits into the wall
Fence pieces run 3 m along Y (-1.5 to 1.5), standing on the origin, their outside +X:
  chain_bay    chain-link on steel tube posts, top rail and a bottom wire, a barbed-wire outrigger
               leaning out over three strands, on a concrete mow strip. The mesh is a single
               panel (material role `chain`): the client draws the diamonds as a cut-out
  chain_post   a run's end (terminal) post, heavier, braced.
The walls' downspouts, fans, louvers and the office canopy are in industrial_walls.py."""
import industrial_walls
import kit
import materials as M

# The shutter's opening (render/buildingStreetFloor.ts: 3.8 m wide, 3.8 high, frame to 3.95).
OPEN_HALF, OPEN_H, FRAME_H = 1.9, 3.8, 3.95
HALF = 1.5
FENCE_H, POST_R = 2.45, 0.03


def roller_hood(col):
    galv, iron = M.get("st_galv"), M.get("st_iron")
    out = []
    # The hood: a rounded steel box over the coil, a little wider than the opening.
    w = OPEN_HALF + 0.18
    hood = [(0.0, FRAME_H + 0.02), (0.36, FRAME_H + 0.02), (0.48, FRAME_H + 0.14), (0.48, FRAME_H + 0.5),
            (0.4, FRAME_H + 0.6), (0.0, FRAME_H + 0.6)]
    out.append(kit.prism("hood", hood, -w, w, col, galv, bev=0.01))
    for s in (-1, 1):
        y0, y1 = sorted((s * w, s * (w + 0.025)))
        out.append(kit.box("endplate", 0.0, 0.5, y0, y1, FRAME_H, FRAME_H + 0.62, col, galv))
        # Guide channels down the jambs, with their wind-lock lips.
        g0, g1 = sorted((s * (OPEN_HALF - 0.04), s * (OPEN_HALF + 0.08)))
        out.append(kit.box("guide", 0.0, 0.11, g0, g1, 0.0, FRAME_H + 0.02, col, galv))
        l0, l1 = sorted((s * (OPEN_HALF - 0.06), s * (OPEN_HALF - 0.03)))
        out.append(kit.box("lip", 0.09, 0.13, l0, l1, 0.0, FRAME_H, col, galv))
    # The push-button station beside one jamb, and its conduit up to the hood.
    out.append(kit.box("station", 0.0, 0.11, OPEN_HALF + 0.3, OPEN_HALF + 0.52, 1.3, 1.62, col, M.get("in_grey"), bev=0.01))
    for z, m in ((1.53, "in_green"), (1.45, "in_red"), (1.37, "st_iron")):
        out.append(kit.lathe("button", [(0.11, 0.022), (0.13, 0.022), (0.13, 0.0)], col, M.get(m), n=8, axis='X', at=(0, OPEN_HALF + 0.41, z)))
    out.append(kit.tube("conduit", [(0.04, OPEN_HALF + 0.41, 1.62), (0.04, OPEN_HALF + 0.41, FRAME_H + 0.3),
                                    (0.04, OPEN_HALF + 0.2, FRAME_H + 0.3)], 0.013, col, galv, n=6))
    # The wall pack over the hood: a cast bronze body, its lens facing out and down.
    out.append(kit.box("pack", 0.0, 0.2, -0.17, 0.17, FRAME_H + 0.66, FRAME_H + 0.92, col, iron, bev=0.015))
    out.append(kit.prism("lens", [(0.07, FRAME_H + 0.65), (0.205, FRAME_H + 0.65), (0.205, FRAME_H + 0.85), (0.19, FRAME_H + 0.86)],
                         -0.14, 0.14, col, M.get("st_lens")))
    return out


def guard_post(col):
    yellow = M.get("in_yellow")
    out = [kit.lathe("post", [(0.0, 0.0), (0.0, 0.084), (1.12, 0.084), (1.16, 0.07), (1.19, 0.03), (1.2, 0.0)],
                     col, yellow, n=12, axis='Z')]
    # Reflective black bands near the top.
    for z in (0.86, 0.98):
        out.append(kit.lathe("band", [(z, 0.0855), (z + 0.06, 0.0855)], col, M.get("st_liner"), n=12, axis='Z', caps=False))
    return out


GAS_Z = 3.0


def gas_meter(col):
    pipe, grey = M.get("in_yellow"), M.get("in_grey")
    out = [kit.tube("riser", [(0.14, 0.0, 0.25), (0.14, 0.0, GAS_Z), (0.0, 0.0, GAS_Z)], 0.03, col, pipe, n=8)]
    out.append(kit.tube("inlet", [(0.14, -0.35, 0.0), (0.14, -0.35, 0.5), (0.14, -0.2, 0.5)], 0.03, col, pipe, n=8))
    # The meter (a diaphragm meter's box with its dial), the regulator on its side.
    out.append(kit.box("meter", 0.02, 0.3, -0.24, 0.12, 0.45, 0.95, col, grey, bev=0.02))
    out.append(kit.lathe("dial", [(0.3, 0.07), (0.315, 0.07), (0.315, 0.0)], col, M.get("st_paper"), n=10, axis='X', at=(0, -0.06, 0.78)))
    out.append(kit.lathe("regulator", [(-0.11, 0.0), (-0.1, 0.1), (-0.02, 0.11), (0.0, 0.0)], col, M.get("st_iron"), n=10, axis='Z', at=(0.14, 0.0, 1.15)))
    out.append(kit.lathe("valve", [(0.0, 0.035), (0.08, 0.035)], col, M.get("in_red"), n=6, axis='X', at=(0.14, -0.35, 0.36)))
    return out


def gas_run(col):
    pipe, galv = M.get("in_yellow"), M.get("st_galv")
    out = [kit.tube("pipe", [(0.14, -1.0, GAS_Z), (0.14, 1.0, GAS_Z)], 0.03, col, pipe, n=8, caps=False)]
    # A stand-off bracket at each bay's start: a strut off the wall and a U-bolt round the pipe.
    out.append(kit.box("strut", 0.0, 0.18, -1.0, -0.96, GAS_Z - 0.06, GAS_Z - 0.03, col, galv))
    out.append(kit.box("plate", 0.0, 0.01, -1.04, -0.92, GAS_Z - 0.1, GAS_Z + 0.01, col, galv))
    return out


def gas_end(col):
    """Where the run turns into the wall (to a heater inside): an elbow and a wall plate."""
    out = [kit.tube("elbow", [(0.14, 0.0, GAS_Z), (0.0, 0.0, GAS_Z)], 0.03, col, M.get("in_yellow"), n=8)]
    out.append(kit.lathe("fitting", [(-0.045, 0.0), (-0.04, 0.036), (0.04, 0.036), (0.045, 0.0)], col, M.get("in_yellow"),
                         n=8, axis='Y', at=(0.14, 0.0, GAS_Z)))
    out.append(kit.box("plate", 0.0, 0.012, -0.09, 0.09, GAS_Z - 0.09, GAS_Z + 0.09, col, M.get("st_galv")))
    return out


def elec_panel(col):
    grey, galv = M.get("in_grey"), M.get("st_galv")
    out = [kit.box("cabinet", 0.0, 0.26, -0.45, 0.35, 0.45, 1.85, col, grey, bev=0.015)]
    out.append(kit.box("door_seam", 0.258, 0.264, -0.06, -0.05, 0.5, 1.8, col, M.get("st_liner")))
    out.append(kit.box("handle", 0.26, 0.29, -0.02, 0.01, 1.05, 1.2, col, galv))
    out.append(kit.box("meter", 0.0, 0.18, 0.48, 0.74, 1.2, 1.62, col, grey, bev=0.02))
    out.append(kit.box("meter_glass", 0.18, 0.19, 0.52, 0.7, 1.32, 1.56, col, M.get("st_glass")))
    out.append(kit.box("warning", 0.262, 0.266, 0.12, 0.3, 1.55, 1.73, col, M.get("in_yellow")))
    for y in (-0.3, -0.05, 0.2):
        out.append(kit.tube("conduit", [(0.1, y, 1.85), (0.1, y, 2.6), (0.0, y, 2.6)], 0.025, col, galv, n=6))
    out.append(kit.tube("conduit", [(0.09, 0.61, 1.62), (0.09, 0.61, 2.2), (0.0, 0.61, 2.2)], 0.02, col, galv, n=6))
    return out


def chain_bay(col):
    galv, wire = M.get("st_galv"), M.get("in_wire")
    out = [kit.box("strip", -0.15, 0.15, -HALF, HALF, 0.0, 0.08, col, M.get("st_concrete"))]
    out.append(kit.tube("post", [(0, -HALF, 0.08), (0, -HALF, FENCE_H)], POST_R, col, galv, n=8))
    out.append(kit.tube("rail", [(0, -HALF, FENCE_H - 0.04), (0, HALF, FENCE_H - 0.04)], 0.021, col, galv, n=6, caps=False))
    out.append(kit.tube("wire", [(0, -HALF, 0.14), (0, HALF, 0.14)], 0.004, col, wire, n=3, caps=False))
    # The chain-link: one panel, drawn as a cut-out of diamonds by the client.
    out.append(kit.mesh("fabric", [(0.0, -HALF, 0.1), (0.0, HALF, 0.1), (0.0, HALF, FENCE_H - 0.05), (0.0, -HALF, FENCE_H - 0.05)],
                        [(0, 1, 2, 3)], col, M.get("in_chain")))
    # The barbed-wire outrigger leaning out (+X) at 45 degrees, three strands along it.
    arm = 0.42
    out.append(kit.box("arm", -0.02, arm * 0.7, -HALF - 0.02, -HALF + 0.02, FENCE_H - 0.03, FENCE_H + 0.01, col, galv))
    out.append(kit.tube("arm", [(0, -HALF, FENCE_H), (arm * 0.7, -HALF, FENCE_H + arm * 0.7)], 0.015, col, galv, n=4))
    for k in range(3):
        t = (k + 1) / 3 * 0.7 * arm
        out.append(kit.tube("barb", [(t, -HALF, FENCE_H + t), (t, HALF, FENCE_H + t)], 0.005, col, wire, n=3, caps=False))
    return out


def chain_post(col):
    galv = M.get("st_galv")
    out = [kit.box("footing", -0.18, 0.18, -0.18, 0.18, 0.0, 0.1, col, M.get("st_concrete"))]
    out.append(kit.lathe("post", [(0.1, 0.045), (FENCE_H + 0.05, 0.045), (FENCE_H + 0.1, 0.03), (FENCE_H + 0.11, 0.0)],
                         col, galv, n=10, axis='Z'))
    out.append(kit.tube("arm", [(0, 0, FENCE_H), (0.3, 0, FENCE_H + 0.3)], 0.018, col, galv, n=4))
    return out


MODELS = {"roller_hood": roller_hood, "guard_post": guard_post, "gas_meter": gas_meter, "gas_run": gas_run,
          "gas_end": gas_end, "elec_panel": elec_panel, "chain_bay": chain_bay, "chain_post": chain_post,
          **industrial_walls.MODELS}


def build(mid, col):
    return MODELS[mid](col)
