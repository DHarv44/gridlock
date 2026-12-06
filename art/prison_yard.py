"""The state prison's exercise yard (docs/ARTIST-3.md item 7.7). On the origin, Z up, front +X:
  prison_bleachers  three rows of aluminum planks on steel frames, 6 m along Y and 2 m deep, the
                    seats facing +X
  prison_hoop       a basketball hoop on a heavy steel post: the backboard facing +X, the rim at
                    3.05 m, a chain net (role chain)
  prison_weights    a weight bench with its rack and a loaded bar, the bench along X
Few parts and materials each: the yard has a handful of them."""
import kit
import materials as M
import rural_materials as R


def prison_bleachers(col):
    plank, steel = M.get("st_galv"), R.get("ru_pr_steel")
    out = []
    # Each row: a foot plank low in front, the seat behind and higher.
    for k, (x, z) in enumerate(((0.55, 0.45), (-0.15, 0.85), (-0.85, 1.25))):
        out.append(kit.box("seat", x - 0.15, x + 0.15, -3.0, 3.0, z - 0.04, z, col, plank))
        if k:
            out.append(kit.box("foot", x + 0.25, x + 0.5, -3.0, 3.0, z - 0.42, z - 0.38, col, plank))
    # A frame under each end and the middle: a stringer up under the seats, a leg under each row.
    for y in (-2.8, 0.0, 2.8):
        out.append(kit.tube("stringer", [(0.75, y, 0.37), (-1.0, y, 1.17)], 0.035, col, steel, n=4, caps=False))
        for x, z in ((0.55, 0.41), (-0.15, 0.81), (-0.85, 1.21)):
            out.append(kit.box("leg", x - 0.035, x + 0.035, y - 0.035, y + 0.035, 0.0, z, col, steel))
    return out


def prison_hoop(col):
    steel, white, orange = R.get("ru_pr_steel"), R.get("ru_pr_white"), R.get("ru_pr_orange")
    out = []
    out.append(kit.box("base", -1.35, -0.95, -0.2, 0.2, 0.0, 0.15, col, R.get("ru_pr_gray")))
    out.append(kit.box("pole", -1.23, -1.07, -0.08, 0.08, 0.15, 3.4, col, steel))
    out.append(kit.tube("arm", [(-1.07, 0.0, 3.3), (-0.38, 0.0, 3.3)], 0.05, col, steel, n=6))
    out.append(kit.tube("arm_brace", [(-1.07, 0.0, 2.75), (-0.38, 0.0, 3.0)], 0.035, col, steel, n=5))
    out.append(kit.box("board", -0.38, -0.33, -0.9, 0.9, 2.9, 3.95, col, white))
    # The shooter's square, the rim and its bracket.
    for y0, y1, z0, z1 in ((-0.3, 0.3, 3.38, 3.43), (-0.3, -0.25, 3.05, 3.43), (0.25, 0.3, 3.05, 3.43)):
        out.append(kit.box("square", -0.33, -0.32, y0, y1, z0, z1, col, orange))
    out.append(kit.box("bracket", -0.33, -0.1, -0.06, 0.06, 3.0, 3.05, col, orange))
    out.append(kit.lathe("rim", [(3.04, 0.23), (3.06, 0.23)], col, orange, n=10, axis='Z', at=(0.13, 0.0, 0.0), caps=False, smooth=False))
    out.append(kit.lathe("net", [(2.65, 0.15), (3.04, 0.22)], col, M.get("in_chain"), n=10, axis='Z', at=(0.13, 0.0, 0.0), caps=False, smooth=False))
    return out


def prison_weights(col):
    steel, pad, dark = R.get("ru_pr_steel"), R.get("ru_pr_pad"), R.get("ru_pr_dark")
    out = []
    # The bench: a padded board on two legs, the rack's uprights at its head (+X).
    out.append(kit.box("pad", -0.7, 0.55, -0.15, 0.15, 0.38, 0.46, col, pad))
    for x in (-0.55, 0.4):
        out.append(kit.box("leg", x - 0.04, x + 0.04, -0.2, 0.2, 0.0, 0.38, col, steel))
    out.append(kit.box("foot", -0.6, -0.5, -0.25, 0.25, 0.0, 0.04, col, steel))
    for y in (-0.55, 0.55):
        out.append(kit.box("upright", 0.6, 0.66, y - 0.03, y + 0.03, 0.0, 1.15, col, steel))
        out.append(kit.box("upright_foot", 0.4, 0.86, y - 0.04, y + 0.04, 0.0, 0.05, col, steel))
        out.append(kit.box("hook", 0.52, 0.66, y - 0.03, y + 0.03, 1.05, 1.08, col, steel))
    # The bar on the hooks, three plates a side.
    out.append(kit.tube("bar", [(0.58, -1.05, 1.1), (0.58, 1.05, 1.1)], 0.018, col, steel, n=6))
    for s in (-1, 1):
        for k, r in enumerate((0.22, 0.22, 0.16)):
            y = s * (0.72 + 0.05 * k)
            out.append(kit.lathe("plate", [(y - 0.02, r), (y + 0.02, r)], col, dark, n=10, axis='Y', at=(0.58, 0.0, 1.1), smooth=False))
    return out


MODELS = {"prison_bleachers": prison_bleachers, "prison_hoop": prison_hoop, "prison_weights": prison_weights}
