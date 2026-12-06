"""The harbor's pleasure boats (packs: bayhaven/vehicles.ts), on the hull workhull.py lofts (a deeper
vee for these), fitted to the game's box (length along X, the bow forward; Z up from the keel). The
game floats them down to 22 % of their height (render/boats.ts), which is where their bottom paint
stops. Each has a helm (boat_helm.py) and the skipper's eye at it:
  speedboat  an open bowrider: the cockpit sunk in the hull behind a wraparound windshield, the
             helm console on the starboard side and its twin to port, two helm seats, the stern
             bench, an outboard on the transom, the bow rails
  skiff      a small open skiff: floorboards, three thwarts, oars, the fuel tank, and a tiller
             outboard whose tiller is the helm (it swings as you steer)
  cruiser    a cabin cruiser: white hull and the color's band, a deckhouse with windows all round
             and the lower helm inside it, the settee and table, the galley; the aft cockpit and
             swim platform, the flybridge rail and radar mast on the roof, bow rails
Blender frame: x forward, y to the left (the helm is to starboard, -y), z up."""
import boat_cruiser
import boat_helm as helm
import kit
import materials as M
import workhull
from boat_hull import Vee, at, half, plan, t_at, well, bow_rails, outboard, nav_lights, screen


def speedboat(dims, col):
    L, H = dims["length"], dims["height"]
    wl = 0.22 * H
    h = Vee(L - 0.6, 1.08, 1.0, sheer=0.16, forefoot=0.42, rake=0.6, x0=-0.3, vee=1.6)
    hull = workhull.painted(h, col, M.get("paint"), M.get("white"), M.get("trim"), wl)
    floor, x_stern, x_screen = 0.45, -L / 2 + 0.3, 1.0
    well(h, hull[0], x_stern, x_screen, 0.1, floor, col)
    out = hull + workhull.strakes(h, col, M.get("white"))
    out.append(kit.plan_prism("sole", plan(h, x_stern + 0.02, x_screen - 0.02, 0.11, z=floor + 0.02), floor, floor + 0.02, col, M.get("fs_deck")))
    t, b, zs = at(h, x_screen)
    out += screen(col, x_screen + 0.05, 0.5, zs, 0.55, 0.22, (x_screen - 0.25, b - 0.04))
    # The helm to starboard, its twin (a glovebox, a grab rail) to port.
    hc, (lo, hi) = helm.console(col, 0.42, 0.95, -0.95, -0.35, floor, floor + 0.6, floor + 0.76, face=(0.3, 0.13))
    out += hc
    hub = (0.3, -0.65, floor + 0.55)
    out += helm.wheel(col, hub, 0.17, 30)
    out += helm.throttle(col, 0.62, -0.35, floor + 0.62, side=1)
    out += helm.compass(col, 0.86, -0.65, floor + 0.76)
    out.append(kit.prism("console_port", [(0.42, floor), (0.95, floor), (0.95, floor + 0.76), (0.71, floor + 0.76), (0.42, floor + 0.6)],
                         0.35, 0.95, col, M.get("white"), bev=0.02))
    out.append(kit.box("glovebox", 0.415, 0.43, 0.48, 0.82, floor + 0.25, floor + 0.5, col, M.get("trim"), bev=0.008))
    out.append(kit.tube("grab", [(0.5, 0.45, floor + 0.66), (0.47, 0.45, floor + 0.74), (0.47, 0.85, floor + 0.74), (0.5, 0.85, floor + 0.66)],
                        0.012, col, M.get("stainless"), n=5))
    for y in (-0.65, 0.65):
        out += helm.bucket(col, -0.28, y, floor, floor + 0.42)
    # The stern bench across the transom, the engine well's lid behind it.
    tb = half(h, t_at(h, x_stern + 0.4), floor + 0.3) - 0.11
    out += helm.bench(col, x_stern + 0.05, x_stern + 0.55, -tb, tb, floor, floor + 0.42, back="aft")
    out.append(kit.box("transom_cap", x_stern - 0.02, x_stern + 0.06, -tb, tb, floor + 0.42, at(h, x_stern)[2] + 0.02, col, M.get("white")))
    ob, _ = outboard(col, -L / 2 + 0.3, at(h, -L / 2 + 0.3)[2] - 0.05, scale=1.15)
    out += ob
    out += bow_rails(h, col, x_screen + 0.45)
    out.append(kit.box("bow_hatch", 1.5, 2.1, -0.32, 0.32, at(h, 1.8)[2] - 0.02, at(h, 1.8)[2] + 0.05, col, M.get("white"), bev=0.02))
    out += nav_lights(h, col, 2.4)
    out.append(kit.tube("stern_light", [(x_stern + 0.25, 0.7, at(h, x_stern)[2]), (x_stern + 0.25, 0.7, at(h, x_stern)[2] + 0.75)],
                        0.012, col, M.get("stainless"), n=5))
    out.append(kit.box("stern_lamp", x_stern + 0.22, x_stern + 0.28, 0.67, 0.73, at(h, x_stern)[2] + 0.75, at(h, x_stern)[2] + 0.81, col, M.get("head")))
    out.append(helm.eye(col, -0.13, -0.65, floor + 0.42 + 0.76))
    return out


def skiff(dims, col):
    L, H = dims["length"], dims["height"]
    wl = 0.22 * H
    h = Vee(L - 0.4, 0.78, 0.62, sheer=0.14, forefoot=0.2, rake=0.4, x0=-0.2, vee=2.2)
    hull = workhull.painted(h, col, M.get("paint"), M.get("fs_antifoul"), M.get("trim"), wl)
    floor, x_stern = 0.3, -L / 2 + 0.06   # the floor 10 cm over the water (it rocks)
    well(h, hull[0], x_stern + 0.06, h.x(0.86), 0.05, floor, col, liner="paint")
    out = hull + workhull.strakes(h, col, M.get("wood"))
    out.append(kit.plan_prism("floorboards", plan(h, x_stern + 0.2, 1.3, 0.08, z=floor + 0.035), floor, floor + 0.035, col, M.get("wood_grey")))
    # Three thwarts, wall to wall: at the stern (the skipper's), amidships and forward.
    for x0, x1 in ((x_stern + 0.16, x_stern + 0.62), (-0.32, -0.08), (0.82, 1.04)):
        y = min(half(h, t_at(h, x0), 0.5), half(h, t_at(h, x1), 0.5)) - 0.05
        out.append(kit.box("thwart", x0, x1, -y, y, 0.5, 0.54, col, M.get("wood"), bev=0.01))
        out.append(kit.box("knee", x0 + 0.04, x1 - 0.04, -0.05, 0.05, floor, 0.5, col, M.get("wood")))
    # Oars along the sides, blades aft; the red fuel tank and its hose; a coil of line and the anchor.
    for s in (1, -1):
        y = s * 0.42
        out.append(kit.tube("oar", [(0.7, y, 0.57), (-1.1, y, 0.57)], 0.02, col, M.get("wood"), n=6))
        out.append(kit.box("oar_blade", -1.6, -1.05, y - 0.07, y + 0.07, 0.56, 0.58, col, M.get("wood")))
    out.append(kit.box("fuel_tank", x_stern + 0.7, x_stern + 1.05, -0.45, -0.2, floor + 0.03, floor + 0.25, col, M.get("red"), bev=0.03, seg=2))
    out.append(kit.tube("fuel_hose", [(x_stern + 0.72, -0.32, floor + 0.2), (x_stern + 0.4, -0.2, floor + 0.12), (x_stern + 0.05, -0.05, 0.55)],
                        0.01, col, M.get("trim"), n=5))
    out.append(kit.lathe("line_coil", [(0.0, 0.08), (0.0, 0.16), (0.06, 0.16), (0.06, 0.08)], col, M.get("fs_rope"), n=12, axis='Z', at=(1.45, 0.0, floor + 0.04)))
    out.append(kit.box("anchor", 1.4, 1.55, -0.2, -0.05, floor + 0.04, floor + 0.09, col, M.get("steel")))
    # The tiller outboard: it all swings on its clamp as you steer (the helm, turning 1:1).
    zt = at(h, x_stern)[2]
    out.append(kit.box("clamp", x_stern - 0.12, x_stern + 0.05, -0.08, 0.08, zt - 0.14, zt + 0.03, col, M.get("trim")))
    motor, pivot = outboard(col, x_stern - 0.08, zt + 0.05, scale=0.8, cowl="white")
    motor.append(kit.tube("tiller", [(x_stern - 0.12, 0.0, zt + 0.2), (x_stern + 0.25, 0.0, zt + 0.17), (x_stern + 0.55, 0.0, zt + 0.12)],
                          0.025, col, M.get("trim"), n=8))
    motor.append(kit.tube("tiller_grip", [(x_stern + 0.42, 0.0, zt + 0.14), (x_stern + 0.62, 0.0, zt + 0.11)], 0.032, col, M.get("tyre"), n=8))
    for o in motor:
        o["anim"], o["pivot"] = "helm", pivot
    out += motor
    note = kit.marker("steer", pivot, col)
    note["steer_axis"], note["steer_ratio"] = [0.0, 1.0, 0.0], 1
    out.append(note)
    out.append(helm.eye(col, x_stern + 0.45, -0.32, 0.54 + 0.74))
    return out


def build(vid, st, dims, col):
    return {"speedboat": speedboat, "skiff": skiff, "cruiser": boat_cruiser.cruiser}[st["type"]](dims, col)
