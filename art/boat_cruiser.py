"""The cabin cruiser (boat.py): a white hull with the boat's color in a band at the waterline, the
deckhouse built as walls with windows all round (glass in them), the lower helm inside it to
starboard, its companion seat, the settee and table to port, the galley aft; the aft cockpit with
its transom bench and swim platform; the flybridge rail, bench and radar mast on the roof; bow rails,
the anchor and a hatch forward. Blender frame: x forward, y to the left, z up."""
import boat_helm as helm
import kit
import materials as M
import workboat
import workhull
from boat_hull import Vee, at, rail, bow_rails, nav_lights, side_wall, well

T = 0.05          # the deckhouse's walls


def _hull(h, col, wl):
    return [workhull.body(h, col, "topsides", M.get("white")),
            workhull.body(h, col, "antifoul", M.get("navy"), wl, grow=0.015),
            workhull.body(h, col, "band", M.get("paint"), wl + 0.3, grow=0.008)]


def _house(col, x0, x1, hw, floor, zw, zr):
    """The deckhouse from x0 (aft) to x1, ±hw: the walls from the floor to the roof's underside zr,
    windows from zw up; the raked windshield; the aft bulkhead with its doorway; the roof."""
    white, glass = M.get("white"), M.get("glass")
    win = [(x0 + 0.3, x0 + 1.4, zw, zr - 0.2), (x0 + 1.6, x1 - 0.4, zw, zr - 0.2)]
    out = []
    for s in (1, -1):
        y0, y1 = sorted((s * hw, s * (hw - T)))
        out += side_wall("house_side", x0, x1, y0, y1, floor, zr, win, col, white)
        for a, b, z0, z1 in win:
            out.append(kit.box("side_glass", a, b, min(y0, y1) + 0.02, max(y0, y1) - 0.02, z0, z1, col, glass))
    # The front: a wall up to the windshield's foot, the glass raked back to the roof, two mullions.
    rake = 0.38
    out.append(kit.box("house_front", x1 - T, x1, -hw, hw, floor, zw, col, white))
    v = [(x1 - 0.02, -hw + 0.02, zw), (x1 - 0.02, hw - 0.02, zw), (x1 - rake, hw - 0.02, zr), (x1 - rake, -hw + 0.02, zr)]
    g = kit.recalc(kit.mesh("windshield", v, [(0, 1, 2, 3)], col, glass))
    g.modifiers.new("Solid", 'SOLIDIFY').thickness = 0.015
    out.append(g)
    for y in (-hw + 0.02, -0.33, 0.33, hw - 0.02):
        out.append(kit.tube("mullion", [(x1 - 0.02, y, zw), (x1 - rake, y, zr)], 0.03, col, white, n=6))
    for s in (1, -1):
        y0, y1 = sorted((s * hw, s * (hw - T)))
        out.append(kit.prism("house_cheek", [(x1 - rake - 0.01, zr), (x1, zw), (x1, zw - 0.01), (x1 - rake - 0.01, zw - 0.01)], y0, y1, col, white))
    # The aft bulkhead: the doorway (about the middle) and a window to starboard.
    holes = [(-0.3, 0.45, floor, zr - 0.2), (-hw + 0.15, -0.35, zw, zr - 0.2)]
    out += _bulkhead(col, x0, x0 + T, -hw, hw, floor, zr, holes, white)
    out.append(kit.box("aft_glass", x0 + 0.01, x0 + T - 0.01, -hw + 0.15, -0.35, zw, zr - 0.2, col, glass))
    out.append(kit.box("roof", x0 - 0.2, x1 - rake + 0.05, -hw - 0.07, hw + 0.07, zr, zr + 0.08, col, white, bev=0.025))
    for x in (x0 + 0.6, x1 - 1.2):
        out.append(kit.box("dome", x - 0.1, x + 0.1, -0.1, 0.1, zr - 0.025, zr, col, M.get("head")))
    for s in (1, -1):
        out.append(kit.tube("roof_grab", [(x0 + 0.2, s * (hw + 0.02), zr + 0.08), (x0 + 0.25, s * (hw + 0.02), zr + 0.16),
                                          (x1 - 1.0, s * (hw + 0.02), zr + 0.16), (x1 - 0.95, s * (hw + 0.02), zr + 0.08)], 0.014, col, M.get("stainless"), n=5))
    return out


def _bulkhead(col, x0, x1, ya, yb, za, zb, holes, mat):
    """A wall across y (ya..yb), x0..x1 thick, with holes [(y0, y1, z0, z1)]."""
    import truck_bodies
    return truck_bodies._wall_with_holes("bulkhead", x0, x1, ya, yb, za, zb, holes, col, mat)


def _saloon(col, x0, x1, hw, floor):
    """Inside: the helm to starboard forward and its companion seat to port, the settee and table
    to port aft, the galley to starboard aft, the door forward down to the cabin below."""
    out = [kit.box("saloon_floor", x0 + T, x1 - T, -hw + T, hw - T, floor, floor + 0.03, col, M.get("wood"))]
    f = floor + 0.03
    hc, _ = helm.console(col, x1 - 0.75, x1 - T, -hw + T, -0.38, f, f + 0.6, f + 0.82, face=(0.34, 0.15), lit=5)
    out += hc
    out += helm.wheel(col, (x1 - 0.92, -0.7, f + 0.72), 0.19, 30, spokes=6, mat="wood_dark")
    out += helm.throttle(col, x1 - 0.45, -0.38, f + 0.7, side=1)
    out += helm.compass(col, x1 - 0.3, -0.7, f + 0.82)
    out.append(kit.box("companion_door", x1 - T - 0.02, x1 - T, -0.25, 0.25, f, f + 0.78, col, M.get("wood_dark")))
    for y in (-0.7, 0.7):
        out += helm.bucket(col, x1 - 1.55, y, f, f + 0.6, mat="white", piping="navy")
        out.append(kit.tube("footrest", [(x1 - 1.1, y - 0.2, f + 0.22), (x1 - 1.1, y + 0.2, f + 0.22)], 0.014, col, M.get("stainless"), n=5))
    # The settee along the port wall, the table on its post.
    out += helm.bench(col, x0 + 0.15, x0 + 1.75, 0.55, hw - T, f, f + 0.45, back="left", mat="cabin_tan", base="wood")
    out.append(kit.box("table", x0 + 0.45, x0 + 1.45, 0.05, 0.52, f + 0.68, f + 0.72, col, M.get("wood_dark"), bev=0.01))
    out.append(kit.tube("table_post", [(x0 + 0.95, 0.28, f), (x0 + 0.95, 0.28, f + 0.68)], 0.035, col, M.get("stainless"), n=8))
    # The galley: cupboards, a wood top, the sink and a two-burner hob.
    gx0, gx1, gy0, gy1 = x0 + 0.15, x0 + 1.25, -hw + T, -0.5
    out.append(kit.box("galley", gx0, gx1, gy0, gy1, f, f + 0.86, col, M.get("white")))
    out.append(kit.box("galley_top", gx0 - 0.01, gx1 + 0.01, gy0, gy1 + 0.02, f + 0.86, f + 0.9, col, M.get("wood_dark")))
    for k in range(3):
        y = gy0 + (k + 0.5) * (gy1 - gy0) / 3
        out.append(kit.box("galley_door", gx1, gx1 + 0.01, y - 0.15, y + 0.15, f + 0.08, f + 0.78, col, M.get("wood")))
    out.append(kit.box("sink", gx0 + 0.15, gx0 + 0.5, gy0 + 0.1, gy1 - 0.08, f + 0.885, f + 0.905, col, M.get("stainless")))
    for k in range(2):
        x = gx0 + 0.7 + k * 0.25
        out.append(kit.lathe("burner", [(0.0, 0.0), (0.0, 0.08), (0.012, 0.08), (0.012, 0.0)], col, M.get("trim"), n=10, axis='Z', at=(x, (gy0 + gy1) / 2, f + 0.9)))
    return out


def cruiser(dims, col):
    L, H = dims["length"], dims["height"]
    wl = 0.22 * H
    h = Vee(L - 0.9, 1.5, 1.3, sheer=0.35, forefoot=0.6, rake=0.9, x0=-0.45, vee=2.0)
    hull = _hull(h, col, wl)
    floor, x_stern, x0, x1, hw = 0.95, -L / 2 + 0.2, -1.6, 1.9, 1.05
    well(h, hull[0], x_stern + 0.06, x1, 0.12, floor, col)
    out = hull + workhull.strakes(h, col, M.get("white"))
    zw, zr = 1.75, 2.55
    out += _house(col, x0, x1, hw, floor, zw, zr)
    out += _saloon(col, x0, x1, hw, floor)
    # The side decks alongside the house, over the cut.
    xs = [x0 + (x1 - x0) * k / 6 for k in range(7)]
    for s in (1, -1):
        edge = [(x, s * at(h, x)[1]) for x in xs]
        poly = edge + [(x, s * hw) for x in reversed(xs)]
        out.append(kit.plan_prism("side_deck", poly if s < 0 else list(reversed(poly)), at(h, 0.0)[2] - 0.03, at(h, 0.0)[2], col, M.get("white")))
    # The aft cockpit: its teak sole, the transom bench, rails down the sides and across the stern.
    out.append(kit.box("cockpit_sole", x_stern + 0.1, x0, -1.2, 1.2, floor, floor + 0.03, col, M.get("wood")))
    tb = 1.15
    out += helm.bench(col, x_stern + 0.12, x_stern + 0.62, -tb, tb, floor + 0.03, floor + 0.47, back="aft")
    for s in (1, -1):
        pts = [(x, s * (at(h, x)[1] - 0.06), at(h, x)[2]) for x in (x_stern + 0.15, x_stern + 1.2, -2.6, x0 + 0.1)]
        out += rail(col, pts, 1, z=0.55)
    out += rail(col, [(x_stern + 0.12, y, at(h, x_stern)[2]) for y in (1.25, 0.4, -0.4, -1.25)], 3, z=0.55)
    # The swim platform under the transom, its ladder.
    zp = wl + 0.15
    out.append(kit.box("swim_platform", -L / 2 - 0.12, x_stern + 0.02, -1.25, 1.25, zp, zp + 0.06, col, M.get("wood")))
    for y in (-0.6, -0.35):
        out.append(kit.tube("ladder", [(-L / 2 - 0.05, y, zp + 0.06), (-L / 2 - 0.05, y, zp + 0.45)], 0.014, col, M.get("stainless"), n=5))
    # On the roof: the flybridge rail, a bench, the radar mast.
    zt = zr + 0.08
    pts = [(x0 + 0.05, -hw + 0.05, zt), (x1 - 0.6, -hw + 0.05, zt), (x1 - 0.6, hw - 0.05, zt), (x0 + 0.05, hw - 0.05, zt)]
    out += rail(col, pts + [pts[0]], 1, z=0.5)
    out += helm.bench(col, x0 + 0.15, x0 + 0.6, -0.85, 0.85, zt, zt + 0.42, back="aft")
    out += workboat.mast(col, x0 + 1.3, zt, 0.95)
    # Forward: the pulpit, the anchor on its roller, a hatch.
    out += bow_rails(h, col, x1 + 0.35)
    zb = at(h, 3.9)[2]
    out.append(kit.box("anchor_roller", 3.7, 4.5, -0.08, 0.08, zb - 0.02, zb + 0.08, col, M.get("stainless")))
    out.append(kit.box("anchor", 4.42, 4.62, -0.12, 0.12, zb - 0.2, zb + 0.05, col, M.get("steel")))
    out.append(kit.box("windlass", 3.3, 3.55, -0.12, 0.12, at(h, 3.4)[2], at(h, 3.4)[2] + 0.14, col, M.get("trim"), bev=0.03))
    zh = at(h, 2.6)[2]
    out.append(kit.box("fore_hatch", 2.3, 2.9, -0.35, 0.35, zh - 0.02, zh + 0.07, col, M.get("smoked_glass"), bev=0.02))
    out += nav_lights(h, col, 2.8)
    out.append(helm.eye(col, x1 - 1.4, -0.7, min(floor + 0.03 + 0.6 + 0.74, zr - 0.30)))
    return out
