"""The rural set's materials (Artist 3's lane: the countryside east of the city). Imported by the
rural builders; adds its entries to materials.PALETTE so materials.get() finds them, without
touching the shared table. Same format as materials.py: sRGB color, metallic, roughness, role.
Every name starts `ru_` so recoloring the countryside never recolors another place."""
import materials as M

RURAL = {
    # trailer homes (trailers.py): skins in faded factory colors, white trim and skirting, a light
    # metal roof (reads apart from the houses' shingles from above), shingled ones on the newer
    # homes, a blue tarp on the rough one; decks in weathered treated lumber
    "ru_tr_cream":   ((0.80, 0.76, 0.64), 0.00, 0.80, "fixed"),
    "ru_tr_blue":    ((0.58, 0.66, 0.71), 0.00, 0.80, "fixed"),
    "ru_tr_sage":    ((0.55, 0.60, 0.48), 0.00, 0.85, "fixed"),
    "ru_tr_tan":     ((0.71, 0.63, 0.51), 0.00, 0.80, "fixed"),
    "ru_tr_gray":    ((0.69, 0.70, 0.68), 0.00, 0.80, "fixed"),
    "ru_tr_stripe":  ((0.42, 0.29, 0.19), 0.00, 0.75, "fixed"),
    "ru_tr_trim":    ((0.85, 0.84, 0.80), 0.00, 0.70, "fixed"),
    "ru_tr_skirt":   ((0.60, 0.57, 0.51), 0.00, 0.90, "fixed"),
    "ru_tr_roof":    ((0.76, 0.77, 0.75), 0.20, 0.60, "fixed"),
    "ru_tr_rust":    ((0.50, 0.39, 0.31), 0.20, 0.80, "fixed"),
    "ru_tr_shingle": ((0.38, 0.35, 0.32), 0.00, 0.90, "fixed"),
    "ru_tr_ridge":   ((0.17, 0.16, 0.15), 0.00, 0.90, "fixed"),
    "ru_tr_brown":   ((0.38, 0.29, 0.22), 0.00, 0.90, "fixed"),
    "ru_tr_tarp":    ((0.16, 0.35, 0.64), 0.00, 0.60, "fixed"),
    "ru_tr_wood":    ((0.56, 0.48, 0.37), 0.00, 0.90, "fixed"),
    "ru_tr_block":   ((0.56, 0.55, 0.52), 0.00, 0.95, "fixed"),
    "ru_tr_shutter": ((0.21, 0.28, 0.23), 0.00, 0.80, "fixed"),
    "ru_tr_dark":    ((0.15, 0.15, 0.15), 0.30, 0.70, "fixed"),
    "ru_glass":      ((0.10, 0.13, 0.16), 0.10, 0.05, "glass"),
    "ru_lamp":       ((1.00, 0.86, 0.62), 0.00, 0.50, "lamp"),
}

M.PALETTE.update(RURAL)


def get(name):
    return M.get(name)
