"""The zoo's stands (park.py builds them in the `park` set; render/zooPens.ts puts them up in the
promenade's slots as the owner builds them; places.ts ZooSpec.stands sizes them):
  food_stand    a kiosk with a red-and-cream awning over the counter, a griddle behind, FOOD
  drinks_stand  a narrower kiosk, blue-and-cream, a lemonade dispenser and cups on the counter, DRINKS
  gift_stand    the zoo's own green-and-cream kiosk, shelves of plush animals, balloons, GIFTS
  toilet_block  a small stucco block on a brick plinth, two doors (WOMEN, MEN), RESTROOMS
A kiosk's counter runs across its front with its vendor's room behind it (a door in the back);
shared/zoo/stands.ts collides it the same way. Each stands on the origin, Z up, its front toward +X;
its width along Y, 2.3 m deep."""
import math

import bpy  # noqa: F401  (parts.text needs Blender's curves)

import kit
import materials as M
from parts import text

FACE_X = (math.radians(90), 0, math.radians(90))
D = 1.15  # half the depth
WALL_H, ROOF_Z = 2.4, 2.45


def _awning(col, w, stripe, out, n_per_m=2.6):
    """A striped awning out over the counter, from the fascia down and out, with a valance."""
    n = max(4, round(w * n_per_m))
    for k in range(n):
        y0, y1 = -w / 2 - 0.1 + (w + 0.2) * k / n, -w / 2 - 0.1 + (w + 0.2) * (k + 1) / n
        mat = M.get(stripe if k % 2 == 0 else "zoo_cream")
        out.append(kit.prism("awning", [(D, ROOF_Z), (D + 0.8, ROOF_Z - 0.38), (D + 0.8, ROOF_Z - 0.34), (D, ROOF_Z + 0.04)], y0, y1, col, mat))
        out.append(kit.box("valance", D + 0.78, D + 0.81, y0, y1, ROOF_Z - 0.58, ROOF_Z - 0.36, col, mat))


def _kiosk(col, w, stripe, word, roof="zoo_green"):
    """The shell every counter stand shares: plinth, sides, back with its door, the counter across the
    front, the fascia lettered with what it sells, a flat roof and the awning."""
    out = [kit.box("plinth", -D, D, -w / 2, w / 2, 0.0, 0.12, col, M.get("pk_coping"))]
    render, timber = M.get("zoo_render"), M.get("zoo_timber")
    for s in (-1, 1):
        out.append(kit.box("side", -D, D - 0.55, s * w / 2 - 0.075, s * w / 2 + 0.075, 0.12, WALL_H, col, render))
        out.append(kit.box("back", -D, -D + 0.2, s * 0.5, s * w / 2, 0.12, WALL_H, col, render))
        # The posts at the counter's ends, holding the fascia up.
        out.append(kit.box("post", D - 0.15, D, s * w / 2 - 0.15, s * w / 2, 0.12, ROOF_Z, col, timber))
    out.append(kit.box("door", -D + 0.04, -D + 0.12, -0.5, 0.5, 0.12, 2.1, col, timber))
    out.append(kit.box("lintel", -D, -D + 0.2, -0.5, 0.5, 2.1, WALL_H, col, render))
    # The counter: clad in the stand's color, a timber top proud of it.
    out.append(kit.box("counter", D - 0.55, D, -w / 2 + 0.15, w / 2 - 0.15, 0.12, 1.02, col, M.get(stripe), bev=0.01))
    out.append(kit.box("top", D - 0.6, D + 0.12, -w / 2 + 0.1, w / 2 - 0.1, 1.02, 1.08, col, timber, bev=0.01))
    out.append(kit.box("fascia", D - 0.2, D + 0.02, -w / 2, w / 2, 2.05, ROOF_Z, col, M.get("zoo_cream")))
    out.append(kit.box("roof", -D - 0.12, D + 0.05, -w / 2 - 0.12, w / 2 + 0.12, ROOF_Z, ROOF_Z + 0.14, col, M.get(roof), bev=0.02))
    # The name board stood along the roof's front edge, over the awning, lettered in the stand's color.
    bw = min(w - 0.4, 0.26 * len(word) + 0.5)
    out.append(kit.box("board", D - 0.16, D - 0.06, -bw / 2, bw / 2, ROOF_Z + 0.14, ROOF_Z + 0.62, col, M.get("zoo_cream"), bev=0.015))
    out.append(kit.box("board_edge", D - 0.18, D - 0.04, -bw / 2 - 0.03, bw / 2 + 0.03, ROOF_Z + 0.6, ROOF_Z + 0.66, col, M.get(stripe)))
    out.append(text("word", word, 0.3, (D - 0.05, 0, ROOF_Z + 0.37), FACE_X, col, stripe, depth=0.015))
    _awning(col, w, stripe, out)
    # Inside: a back counter along the back wall.
    out.append(kit.box("bench", -D + 0.2, -D + 0.7, -w / 2 + 0.15, -0.55, 0.12, 0.92, col, M.get("zs_tile")))
    out.append(kit.box("bench", -D + 0.2, -D + 0.7, 0.55, w / 2 - 0.15, 0.12, 0.92, col, M.get("zs_tile")))
    return out


def _bottle(name, x, y, mat, col, h=0.2, r=0.035, z=1.08):
    return kit.lathe(name, [(0.0, r), (h * 0.75, r), (h * 0.85, r * 0.5), (h, r * 0.35), (h + 0.001, 0.0)], col, M.get(mat), n=8, axis='Z', at=(x, y, z))


def food_stand(col):
    w = 3.4
    out = _kiosk(col, w, "zs_red", "FOOD")
    # The griddle and its hood on the back counter; a menu board above.
    out.append(kit.box("griddle", -D + 0.25, -D + 0.68, -w / 2 + 0.25, -0.65, 0.92, 0.98, col, M.get("zs_dark")))
    out.append(kit.box("hood", -D + 0.2, -D + 0.6, -w / 2 + 0.2, -0.6, 1.75, 1.95, col, M.get("steel")))
    out.append(kit.box("menu", -D + 0.2, -D + 0.23, 0.6, w / 2 - 0.3, 1.35, 1.95, col, M.get("zs_dark")))
    for k, y in enumerate((0.75, 0.95, 1.15)):
        out.append(kit.box("menu_line", -D + 0.23, -D + 0.235, y - 0.08, y + 0.08, 1.5 + 0.12 * (k % 3), 1.56 + 0.12 * (k % 3), col, M.get("zoo_cream")))
    # Sauces and a napkin box on the counter.
    out.append(_bottle("ketchup", D - 0.2, 0.9, "zs_red", col))
    out.append(_bottle("mustard", D - 0.2, 1.0, "zs_lemon", col))
    out.append(kit.box("napkins", D - 0.32, D - 0.12, -1.2, -1.0, 1.08, 1.2, col, M.get("white")))
    return out


def drinks_stand(col):
    w = 2.6
    out = _kiosk(col, w, "zs_blue", "DRINKS")
    # A lemonade dispenser and a stack of cups on the counter; a glass-fronted fridge behind.
    out.append(kit.box("base", D - 0.45, D - 0.1, -0.95, -0.55, 1.08, 1.16, col, M.get("steel")))
    out.append(kit.lathe("lemonade", [(0.0, 0.15), (0.38, 0.15), (0.4, 0.0)], col, M.get("zs_lemon"), n=12, axis='Z', at=(D - 0.27, -0.75, 1.16)))
    out.append(kit.lathe("lid", [(0.0, 0.16), (0.05, 0.16), (0.08, 0.0)], col, M.get("steel"), n=12, axis='Z', at=(D - 0.27, -0.75, 1.56)))
    out.append(kit.lathe("cups", [(0.0, 0.035), (0.3, 0.045), (0.301, 0.0)], col, M.get("white"), n=8, axis='Z', at=(D - 0.25, 0.8, 1.08)))
    out.append(kit.box("fridge", -D + 0.2, -D + 0.75, 0.55, w / 2 - 0.15, 0.12, 1.9, col, M.get("white"), bev=0.02))
    out.append(kit.box("fridge_door", -D + 0.75, -D + 0.77, 0.62, w / 2 - 0.22, 0.25, 1.8, col, M.get("glass")))
    for k in range(3):
        for j in range(2):
            out.append(_bottle("can", -D + 0.65, 0.75 + j * 0.22, ("zs_red", "zs_blue", "zs_lemon")[(k + j) % 3], col, h=0.14, r=0.03, z=0.45 + k * 0.45))
    return out


def gift_stand(col):
    w = 3.6
    out = _kiosk(col, w, "zoo_green", "GIFTS", roof="zoo_roof")
    # Shelves of plush animals up the back and sides; balloons tied to the counter's end.
    toys = ("zoo_hay", "zoo_rock", "pk_flower_r", "zs_blue", "zoo_cream", "pk_flower_p", "zs_lemon")
    for k, z in enumerate((1.2, 1.6, 2.0)):
        for s in (-1, 1):
            out.append(kit.box("shelf", -D + 0.2, -D + 0.5, s * 0.55, s * (w / 2 - 0.15), z, z + 0.04, col, M.get("zoo_timber")))
            for j in range(3):
                y = s * (0.75 + j * 0.38)
                m = M.get(toys[(k * 3 + j + (s > 0)) % len(toys)])
                out.append(kit.lathe("plush", [(0.0, 0.0), (0.02, 0.1), (0.12, 0.11), (0.2, 0.07), (0.27, 0.0)], col, m, n=8, axis='Z', at=(-D + 0.35, y, z + 0.04)))
    for j, (dy, dz, m) in enumerate(((0.0, 0.0, "zs_red"), (0.18, 0.22, "zs_lemon"), (-0.16, 0.3, "zs_blue"), (0.05, 0.5, "pk_flower_p"))):
        cx, cy, cz = D + 0.05, w / 2 + 0.35 + dy, 2.55 + dz
        out.append(kit.lathe("balloon", [(0.0, 0.0), (0.05, 0.12), (0.2, 0.17), (0.34, 0.12), (0.42, 0.0)], col, M.get(m), n=10, axis='Z', at=(cx, cy, cz)))
        out.append(kit.tube("string", [(D - 0.05, w / 2 - 0.1, 1.08), (cx, cy, cz)], 0.006, col, M.get("white"), n=4))
    return out


def toilet_block(col):
    w, brick, render = 3.6, M.get("zoo_brick"), M.get("zoo_render")
    out = [kit.box("plinth", -D, D, -w / 2, w / 2, 0.0, 0.6, col, brick)]
    out.append(kit.box("walls", -D + 0.03, D - 0.03, -w / 2 + 0.03, w / 2 - 0.03, 0.6, 2.7, col, render))
    out.append(kit.box("roof", -D - 0.2, D + 0.3, -w / 2 - 0.2, w / 2 + 0.2, 2.7, 2.88, col, M.get("zoo_roof"), bev=0.02))
    out.append(kit.box("fascia", D - 0.03, D + 0.0, -w / 2 + 0.2, w / 2 - 0.2, 2.25, 2.62, col, M.get("zoo_green")))
    out.append(text("word", "RESTROOMS", 0.24, (D + 0.01, 0, 2.43), FACE_X, col, "zoo_cream", depth=0.012))
    for s, word in ((-1, "WOMEN"), (1, "MEN")):
        y = s * 0.95
        out.append(kit.box("door", D - 0.03, D + 0.03, y - 0.45, y + 0.45, 0.02, 2.1, col, M.get("zoo_green")))
        out.append(kit.box("frame", D - 0.04, D + 0.02, y - 0.52, y + 0.52, 0.02, 2.17, col, M.get("pk_coping")))
        out.append(kit.box("step", D, D + 0.35, y - 0.6, y + 0.6, 0.0, 0.02, col, M.get("pk_coping")))
        out.append(kit.box("plate", D + 0.03, D + 0.04, y - 0.25, y + 0.25, 1.55, 1.75, col, M.get("zoo_cream")))
        out.append(text("who", word, 0.09, (D + 0.045, y, 1.65), FACE_X, col, "zoo_green", depth=0.005))
        # A high window either side, frosted.
        out.append(kit.box("window", -D + 0.02, -D + 0.04, y - 0.4, y + 0.4, 1.9, 2.3, col, M.get("zs_tile")))
    return out


MODELS = {"food_stand": food_stand, "drinks_stand": drinks_stand, "gift_stand": gift_stand, "toilet_block": toilet_block}
