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
    # farm buildings (farm_barn.py, farm_yard.py, farmhouse.py): each building's siding is role
    # `paint` in its pack color (country.ts), so the view can recolor a farm from the pack; trim
    # reuses the trailers' white, roofs are tin and galvanized steel, light from above against
    # the fields
    "ru_fm_barn":    ((0.54, 0.18, 0.15), 0.00, 0.85, "paint"),
    "ru_fm_house":   ((0.91, 0.89, 0.82), 0.00, 0.80, "paint"),
    "ru_fm_silo":    ((0.72, 0.74, 0.74), 0.00, 0.95, "paint"),
    "ru_fm_bin":     ((0.75, 0.77, 0.77), 0.50, 0.45, "paint"),
    "ru_fm_shed":    ((0.48, 0.50, 0.52), 0.30, 0.60, "paint"),
    "ru_fm_tin":     ((0.38, 0.39, 0.40), 0.40, 0.55, "fixed"),
    "ru_fm_galv":    ((0.74, 0.76, 0.76), 0.50, 0.40, "fixed"),
    "ru_fm_seam":    ((0.56, 0.58, 0.58), 0.40, 0.50, "fixed"),
    "ru_fm_stone":   ((0.55, 0.53, 0.49), 0.00, 0.95, "fixed"),
    "ru_fm_floor":   ((0.42, 0.36, 0.29), 0.00, 1.00, "fixed"),
    "ru_fm_hay":     ((0.82, 0.70, 0.40), 0.00, 1.00, "fixed"),
    "ru_fm_ochre":   ((0.84, 0.62, 0.18), 0.00, 0.80, "fixed"),
    "ru_fm_wains":   ((0.27, 0.29, 0.31), 0.30, 0.60, "fixed"),
    "ru_fm_pane":    ((0.27, 0.32, 0.37), 0.10, 0.20, "fixed"),
    "ru_fm_lit":     ((0.27, 0.32, 0.37), 0.10, 0.20, "lamp"),
    "ru_fm_shutter": ((0.47, 0.19, 0.16), 0.00, 0.80, "fixed"),
    "ru_fm_brick":   ((0.55, 0.29, 0.22), 0.00, 0.95, "fixed"),
    "ru_fm_porch":   ((0.50, 0.52, 0.52), 0.00, 0.85, "fixed"),
    "ru_fm_green":   ((0.22, 0.44, 0.20), 0.20, 0.50, "fixed"),
    "ru_fm_yellow":  ((0.90, 0.74, 0.16), 0.20, 0.50, "fixed"),
    # farm fences (farm_fence.py): gray weathered posts, dark wire that still shows against the
    # fields, green-painted T-posts
    "ru_fn_post":    ((0.47, 0.42, 0.35), 0.00, 0.95, "fixed"),
    "ru_fn_wire":    ((0.30, 0.30, 0.29), 0.60, 0.50, "fixed"),
    "ru_fn_tpost":   ((0.24, 0.38, 0.24), 0.40, 0.60, "fixed"),
    # corn (corn.py): fixed, not `leaf` (the trees' seasons would turn it and drop it); the view
    # swaps whole tiles with the time of year instead
    "ru_cn_leaf":    ((0.25, 0.45, 0.18), 0.00, 0.80, "fixed"),
    "ru_cn_top":     ((0.42, 0.56, 0.22), 0.00, 0.80, "fixed"),
    "ru_cn_husk":    ((0.68, 0.58, 0.36), 0.00, 0.90, "fixed"),
    "ru_cn_tassel":  ((0.85, 0.70, 0.32), 0.00, 0.85, "fixed"),
    "ru_cn_stubble": ((0.72, 0.62, 0.42), 0.00, 0.95, "fixed"),
    "ru_cn_trash":   ((0.58, 0.50, 0.36), 0.00, 1.00, "fixed"),
    # the scarecrow (corn.py): burlap and straw, a faded red shirt, dark overalls, pole and crow
    "ru_sc_straw":   ((0.78, 0.66, 0.42), 0.00, 1.00, "fixed"),
    "ru_sc_shirt":   ((0.58, 0.22, 0.18), 0.00, 0.90, "fixed"),
    "ru_sc_dark":    ((0.16, 0.17, 0.19), 0.00, 0.90, "fixed"),
    # the junkyard (junk_cars.py, junk_yard.py): wrecks' bodywork role `paint` in a faded red (the
    # view gives each pile its colors), rust, the shack's weathered corrugated steel, a white plate
    "ru_jy_paint":   ((0.55, 0.33, 0.27), 0.10, 0.80, "paint"),
    "ru_jy_rust":    ((0.47, 0.29, 0.18), 0.20, 0.90, "fixed"),
    "ru_jy_tin":     ((0.58, 0.55, 0.50), 0.40, 0.70, "fixed"),
    "ru_jy_sign":    ((0.88, 0.86, 0.80), 0.00, 0.80, "fixed"),
    # the state prison (prison_perimeter.py, prison_yard.py): tan and gray concrete, green-gray
    # steel, a dark trim, white and orange for the court, the weight bench's pad
    "ru_pr_tan":     ((0.70, 0.64, 0.53), 0.00, 0.90, "fixed"),
    "ru_pr_gray":    ((0.56, 0.56, 0.54), 0.00, 0.90, "fixed"),
    "ru_pr_steel":   ((0.38, 0.44, 0.40), 0.40, 0.60, "fixed"),
    "ru_pr_dark":    ((0.16, 0.17, 0.17), 0.30, 0.70, "fixed"),
    "ru_pr_white":   ((0.88, 0.88, 0.85), 0.00, 0.70, "fixed"),
    "ru_pr_orange":  ((0.86, 0.40, 0.12), 0.30, 0.60, "fixed"),
    "ru_pr_pad":     ((0.17, 0.20, 0.26), 0.00, 0.60, "fixed"),
    # inside the walk-ins (prison_parts.py): cream paint over a green-gray wainscot, sealed concrete
    # floors, kitchen tile, stainless, the flat roofs' membrane, window panes (fixed: no see-through)
    "ru_pr_cream":   ((0.83, 0.80, 0.71), 0.00, 0.85, "fixed"),
    "ru_pr_green":   ((0.43, 0.51, 0.45), 0.00, 0.70, "fixed"),
    "ru_pr_floor":   ((0.52, 0.52, 0.50), 0.00, 0.60, "fixed"),
    "ru_pr_tile":    ((0.66, 0.60, 0.50), 0.00, 0.50, "fixed"),
    "ru_pr_stain":   ((0.72, 0.73, 0.74), 0.70, 0.35, "fixed"),
    "ru_pr_roof":    ((0.46, 0.46, 0.45), 0.00, 0.95, "fixed"),
    "ru_pr_pane":    ((0.22, 0.27, 0.31), 0.10, 0.20, "fixed"),
    # the livestock auction (auction_barn.py, auction_yard.py): cream steel siding with green trim and
    # a green tin roof, the ring's sawdust, the stands' boards, the chute's sheet steel, trough water
    "ru_la_siding":  ((0.84, 0.82, 0.75), 0.10, 0.75, "fixed"),
    "ru_la_trim":    ((0.22, 0.34, 0.26), 0.20, 0.60, "fixed"),
    "ru_la_roof":    ((0.26, 0.37, 0.29), 0.40, 0.55, "fixed"),
    "ru_la_dirt":    ((0.64, 0.53, 0.37), 0.00, 1.00, "fixed"),
    "ru_la_board":   ((0.56, 0.45, 0.32), 0.00, 0.90, "fixed"),
    "ru_la_sheet":   ((0.58, 0.60, 0.60), 0.50, 0.55, "fixed"),
    "ru_la_water":   ((0.28, 0.36, 0.38), 0.20, 0.15, "fixed"),
    # the packing plant (packing_plant.py, packing_yard.py): white insulated panels, their seams and
    # coping, a blue band, roll-up doors, black dock shelters, the boom arm's red
    "ru_pp_panel":   ((0.88, 0.89, 0.87), 0.10, 0.60, "fixed"),
    "ru_pp_seam":    ((0.72, 0.74, 0.74), 0.30, 0.50, "fixed"),
    "ru_pp_band":    ((0.27, 0.40, 0.55), 0.20, 0.55, "fixed"),
    "ru_pp_door":    ((0.76, 0.77, 0.76), 0.30, 0.50, "fixed"),
    "ru_pp_seal":    ((0.10, 0.10, 0.11), 0.00, 0.90, "fixed"),
    "ru_pp_red":     ((0.70, 0.16, 0.13), 0.20, 0.60, "fixed"),
    "ru_pp_roof":    ((0.74, 0.75, 0.74), 0.00, 0.85, "fixed"),  # the white membrane roofs
    "ru_glass":      ((0.10, 0.13, 0.16), 0.10, 0.05, "glass"),
    "ru_lamp":       ((1.00, 0.86, 0.62), 0.00, 0.50, "lamp"),
}

M.PALETTE.update(RURAL)


def get(name):
    return M.get(name)
