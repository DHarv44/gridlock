"""Named materials. The game reads each material's name (weapons: the gun shop's looks) or its role
(vehicles: how the part is drawn), so names and roles are the contract with the client.

Vehicle roles: paint (tinted by the car's color), fixed (keeps its color, baked to vertex colors),
shiny (glass and chrome: the mirror-like material), head / tail (lamp lenses that light up at
night), siren_red / siren_blue (light bar halves that flash), beacon (a work vehicle's amber lamps,
flashing while it works).
"""
import bpy

# name: (sRGB color, metallic, roughness, role)
PALETTE = {
    # vehicles
    # Paint is tinted per car in the game; red here so models read as cars in review.
    "paint":      ((0.60, 0.10, 0.08), 0.35, 0.32, "paint"),
    "trim":       ((0.07, 0.07, 0.08), 0.10, 0.65, "fixed"),
    "grille":     ((0.035, 0.035, 0.04), 0.30, 0.55, "fixed"),
    "tyre":       ((0.05, 0.05, 0.05), 0.00, 0.90, "fixed"),
    "rim":        ((0.62, 0.64, 0.66), 0.90, 0.30, "fixed"),
    "rim_dark":   ((0.16, 0.16, 0.17), 0.80, 0.40, "fixed"),
    "underbody":  ((0.09, 0.09, 0.10), 0.20, 0.80, "fixed"),
    "interior":   ((0.12, 0.11, 0.11), 0.00, 0.80, "fixed"),
    "seat":       ((0.20, 0.17, 0.15), 0.00, 0.75, "fixed"),
    # The inside of the roof and pillars (car.py greenhouse inner skin), seen only from the seats.
    "headliner":  ((0.46, 0.44, 0.41), 0.00, 0.92, "fixed"),
    # Cabin trim (cabin.py), lighter than the outside's black plastics: seen in the shade of the roof.
    "cabin":      ((0.30, 0.29, 0.27), 0.00, 0.85, "fixed"),
    "cabin_dark": ((0.16, 0.16, 0.17), 0.05, 0.70, "fixed"),
    "cabin_seat": ((0.36, 0.32, 0.28), 0.00, 0.95, "fixed"),
    # Per class (specs/cabins.json): cheap cloth, tan leather, hard-wearing vinyl, painted metal.
    "cabin_cloth": ((0.25, 0.27, 0.31), 0.00, 0.97, "fixed"),
    "cabin_tan":   ((0.54, 0.38, 0.24), 0.00, 0.60, "fixed"),
    "cabin_vinyl": ((0.21, 0.21, 0.22), 0.00, 0.55, "fixed"),
    "cabin_metal": ((0.36, 0.38, 0.31), 0.30, 0.70, "fixed"),
    # A city bus's seat fabric, transit blue (it has to read through the windows from the street).
    "cabin_transit": ((0.10, 0.22, 0.52), 0.00, 0.95, "fixed"),
    # The floor's carpet, the seat belts' webbing, a head unit's dark glass (cabin_dash.py).
    "cabin_carpet": ((0.11, 0.11, 0.12), 0.00, 0.98, "fixed"),
    "cabin_belt":   ((0.09, 0.09, 0.10), 0.00, 0.80, "fixed"),
    "head_unit":    ((0.03, 0.04, 0.05), 0.20, 0.25, "fixed"),
    # The head unit's screen: the game shows the station on air on it, dark with the radio off
    # (render/radioFace.ts). Legends and markings lit from behind at night (render/cabinView.ts).
    "radio_screen": ((0.03, 0.04, 0.05), 0.20, 0.25, "radio_screen"),
    "backlit":      ((0.55, 0.57, 0.60), 0.00, 0.60, "backlit"),
    # A police laptop's screen, on (fixed: it doesn't change).
    "mdt_screen":  ((0.12, 0.24, 0.40), 0.10, 0.20, "fixed"),
    # The instrument cluster's face: the game draws the live dials on it (render/dashFace.ts).
    "dash_screen": ((0.02, 0.03, 0.04), 0.00, 0.40, "dash_screen"),
    # The rear-view mirror's glass: the game shows the road behind you on it (render/mirrorView.ts).
    "mirror_glass": ((0.55, 0.58, 0.60), 0.90, 0.10, "mirror_glass"),
    # A door mirror's glass: chrome from outside; from the seat, the road behind (render/mirrorView.ts).
    "door_mirror": ((0.85, 0.87, 0.90), 1.00, 0.08, "door_mirror"),
    "plate":      ((0.88, 0.86, 0.74), 0.10, 0.50, "fixed"),
    "amber":      ((0.95, 0.52, 0.08), 0.10, 0.30, "fixed"),
    "white":      ((0.90, 0.90, 0.88), 0.20, 0.40, "fixed"),
    "red":        ((0.72, 0.07, 0.06), 0.20, 0.40, "fixed"),
    "navy":       ((0.08, 0.15, 0.30), 0.30, 0.40, "fixed"),
    # The Swift Pulse watch (swift_pulse.py): its sport band, and the screen the client draws the
    # live face on (`pulse_screen`).
    "pulse_band":   ((0.07, 0.11, 0.22), 0.00, 0.75, "fixed"),
    "pulse_screen": ((0.02, 0.03, 0.05), 0.10, 0.15, "pulse_screen"),
    "pink":       ((0.98, 0.55, 0.76), 0.20, 0.40, "fixed"),
    "yellow":     ((0.92, 0.70, 0.08), 0.20, 0.45, "fixed"),
    "olive":      ((0.29, 0.32, 0.20), 0.10, 0.75, "fixed"),
    "canvas":     ((0.33, 0.33, 0.22), 0.00, 0.90, "fixed"),
    "steel":      ((0.45, 0.46, 0.48), 0.85, 0.40, "fixed"),
    "stainless":  ((0.70, 0.71, 0.72), 0.85, 0.32, "fixed"),
    "chrome":     ((0.85, 0.87, 0.90), 1.00, 0.08, "shiny"),
    "glass":      ((0.10, 0.13, 0.16), 0.10, 0.05, "shiny"),
    "head":       ((0.95, 0.94, 0.86), 0.20, 0.10, "head"),
    "tail":       ((0.70, 0.05, 0.05), 0.20, 0.20, "tail"),
    "siren_red":  ((0.90, 0.10, 0.10), 0.10, 0.20, "siren_red"),
    "siren_blue": ((0.15, 0.30, 0.95), 0.10, 0.20, "siren_blue"),
    "beacon":     ((1.00, 0.55, 0.05), 0.10, 0.20, "beacon"),
    "works_orange": ((0.85, 0.40, 0.11), 0.30, 0.40, "fixed"),  # Bayhaven Public Works' orange
    # horses, tack and wagons (Redrock); the coat is `paint`
    "hair":         ((0.055, 0.045, 0.04), 0.00, 0.85, "fixed"),
    "hoof":         ((0.15, 0.13, 0.11), 0.00, 0.70, "fixed"),
    "eye":          ((0.02, 0.02, 0.02), 0.20, 0.15, "fixed"),
    "leather":      ((0.40, 0.24, 0.12), 0.00, 0.60, "fixed"),
    "leather_dark": ((0.21, 0.13, 0.08), 0.00, 0.60, "fixed"),
    "leather_black": ((0.07, 0.06, 0.055), 0.00, 0.55, "fixed"),
    "blanket_red":  ((0.56, 0.17, 0.10), 0.00, 0.95, "fixed"),
    "blanket_blue": ((0.14, 0.19, 0.34), 0.00, 0.95, "fixed"),
    "blanket_grey": ((0.45, 0.41, 0.35), 0.00, 0.95, "fixed"),
    "blanket_stripe": ((0.82, 0.50, 0.14), 0.00, 0.95, "fixed"),
    "rope":         ((0.66, 0.56, 0.38), 0.00, 0.90, "fixed"),
    "tack_tint":    ((1.00, 1.00, 1.00), 0.00, 0.75, "fixed"),  # tinted per horse in the game (fitted_tack.py)
    "tack_band":    ((0.09, 0.08, 0.08), 0.00, 0.95, "fixed"),
    "wood":         ((0.47, 0.33, 0.20), 0.00, 0.80, "fixed"),
    "wood_dark":    ((0.27, 0.18, 0.11), 0.00, 0.75, "fixed"),
    "wood_grey":    ((0.52, 0.47, 0.40), 0.00, 0.90, "fixed"),
    "iron":         ((0.13, 0.13, 0.14), 0.60, 0.55, "fixed"),
    "brass":        ((0.72, 0.56, 0.24), 0.90, 0.30, "fixed"),
    "canvas_white": ((0.87, 0.83, 0.73), 0.00, 0.95, "fixed"),
    "coach_red":    ((0.50, 0.10, 0.07), 0.10, 0.45, "fixed"),
    "coach_yellow": ((0.80, 0.58, 0.17), 0.10, 0.50, "fixed"),
    "lacquer":      ((0.035, 0.035, 0.04), 0.20, 0.30, "fixed"),
    "army_blue":    ((0.17, 0.21, 0.31), 0.10, 0.70, "fixed"),
    # The festive attack helicopter (festive_heli.py): candy-cane red and white, the wreath's
    # evergreen, gold for the lights and the rotor hub.
    "fh_red":       ((0.76, 0.07, 0.08), 0.15, 0.35, "fixed"),
    "fh_white":     ((0.93, 0.92, 0.89), 0.10, 0.35, "fixed"),
    "fh_green":     ((0.08, 0.30, 0.13), 0.00, 0.80, "fixed"),
    "fh_gold":      ((0.90, 0.70, 0.22), 0.80, 0.30, "fixed"),
    # Nicky's crash site (sleigh_wreck.py): the snow it plowed up.
    "wk_snow":      ((0.90, 0.92, 0.95), 0.00, 0.90, "fixed"),
    # casino and card-room furniture (furniture.py): the client prints each game's layout on
    # `felt`, shows the reels on `screen` and lights `sign`
    "felt":         ((0.10, 0.40, 0.23), 0.00, 0.95, "felt"),
    "green":        ((0.07, 0.45, 0.20), 0.10, 0.40, "fixed"),
    "screen":       ((0.92, 0.92, 0.88), 0.10, 0.20, "screen"),
    "sign":         ((0.98, 0.78, 0.25), 0.10, 0.30, "sign"),
    # bar games (bar.py): pool baize, the dartboard's cream segments, shuffleboard's waxed maple
    "baize":        ((0.10, 0.30, 0.46), 0.00, 0.95, "fixed"),
    "dart_cream":   ((0.90, 0.84, 0.66), 0.00, 0.85, "fixed"),
    "maple":        ((0.80, 0.60, 0.36), 0.00, 0.25, "fixed"),
    # the jukebox (bar.py): its neon tubes glow (`neon`), its touchscreen shows what's playing
    # (`jb_screen`), the speaker cloth behind its grille
    "neon_amber":   ((1.00, 0.62, 0.16), 0.00, 0.30, "neon"),
    "neon_magenta": ((0.95, 0.18, 0.62), 0.00, 0.30, "neon"),
    "neon_cyan":    ((0.20, 0.82, 0.95), 0.00, 0.30, "neon"),
    "jb_screen":    ((0.05, 0.06, 0.08), 0.10, 0.15, "jb_screen"),
    # the keno screen (bar.py): the client draws the bar's live draw on it
    "keno_screen":  ((0.03, 0.10, 0.27), 0.10, 0.15, "keno_screen"),
    "speaker_cloth": ((0.06, 0.055, 0.05), 0.00, 0.95, "fixed"),
    # arcade cabinets (arcade.py): the client draws the game on `arc_screen`, its name on
    # `arc_marquee`, every cabinet's best on the board's `arc_board`, and tints `arc_trim` per game
    "arc_body":     ((0.025, 0.025, 0.03), 0.10, 0.55, "fixed"),
    "arc_trim":     ((0.90, 0.30, 0.20), 0.15, 0.35, "arc_trim"),
    "arc_screen":   ((0.02, 0.02, 0.03), 0.10, 0.12, "arc_screen"),
    "arc_marquee":  ((0.90, 0.90, 0.90), 0.00, 0.30, "arc_marquee"),
    "arc_board":    ((0.02, 0.02, 0.03), 0.10, 0.20, "arc_board"),
    "arc_glow":     ((0.50, 0.50, 0.90), 0.00, 1.00, "arc_glow"),
    "smoked_glass": ((0.08, 0.07, 0.06), 0.10, 0.06, "fixed"),
    # trees & shrubs (trees.py, shrubs.py): leaves & blooms white, tinted per instance by the client
    "leaf":        ((1.00, 1.00, 1.00), 0.00, 0.85, "leaf"),
    "bark":        ((0.36, 0.28, 0.21), 0.00, 0.90, "bark"),
    "bloom":       ((1.00, 1.00, 1.00), 0.00, 0.82, "bloom"),
    # street furniture (street.py): the client draws `lamp` with the lamp heads' night glow
    "st_iron":     ((0.18, 0.19, 0.21), 0.35, 0.55, "fixed"),
    "st_concrete": ((0.58, 0.57, 0.54), 0.00, 0.90, "fixed"),
    "st_lens":     ((0.91, 0.89, 0.78), 0.00, 0.30, "lamp"),
    "st_hydrant":  ((0.75, 0.16, 0.12), 0.20, 0.50, "fixed"),
    "st_cap":      ((0.85, 0.82, 0.74), 0.20, 0.50, "fixed"),
    "st_bin":      ((0.26, 0.43, 0.32), 0.30, 0.60, "fixed"),
    "st_bin_dirty": ((0.24, 0.31, 0.24), 0.20, 0.85, "fixed"),
    "st_rust":     ((0.40, 0.25, 0.16), 0.15, 0.90, "fixed"),
    "st_cart_blue": ((0.13, 0.21, 0.34), 0.10, 0.55, "fixed"),
    "st_cart_lid": ((0.76, 0.72, 0.62), 0.05, 0.60, "fixed"),
    "st_dump_green": ((0.16, 0.38, 0.24), 0.25, 0.62, "fixed"),
    "st_dump_brown": ((0.44, 0.24, 0.16), 0.20, 0.82, "fixed"),
    "st_dump_lid": ((0.11, 0.12, 0.13), 0.08, 0.55, "fixed"),
    "st_cardboard": ((0.56, 0.43, 0.27), 0.00, 0.92, "fixed"),
    "st_liner":    ((0.06, 0.06, 0.06), 0.00, 0.80, "fixed"),
    "st_bag":      ((0.10, 0.11, 0.12), 0.05, 0.35, "fixed"),
    "st_news":     ((0.72, 0.14, 0.12), 0.22, 0.42, "fixed"),
    "st_mail":     ((0.11, 0.25, 0.49), 0.22, 0.44, "fixed"),
    "st_galv":     ((0.55, 0.56, 0.56), 0.60, 0.50, "fixed"),
    "st_glass":    ((0.20, 0.25, 0.28), 0.10, 0.10, "fixed"),
    "st_paper":    ((0.86, 0.84, 0.78), 0.00, 0.90, "fixed"),
    # zoo animals (animals.py): coats and hides authored here, kept as they are (fixed)
    "lion_coat":     ((0.74, 0.56, 0.33), 0.00, 0.90, "fixed"),
    "lion_mane":     ((0.40, 0.25, 0.12), 0.00, 0.95, "fixed"),
    "lion_pale":     ((0.88, 0.78, 0.60), 0.00, 0.90, "fixed"),
    "tuft_black":    ((0.08, 0.06, 0.05), 0.00, 0.95, "fixed"),
    "nose_dark":     ((0.20, 0.13, 0.12), 0.00, 0.50, "fixed"),
    "elephant_hide": ((0.45, 0.43, 0.41), 0.00, 0.95, "fixed"),
    "ivory":         ((0.90, 0.86, 0.74), 0.00, 0.45, "fixed"),
    "toenail":       ((0.66, 0.63, 0.56), 0.00, 0.70, "fixed"),
    "giraffe_coat":  ((0.87, 0.78, 0.58), 0.00, 0.90, "fixed"),
    "giraffe_patch": ((0.48, 0.27, 0.12), 0.00, 0.90, "fixed"),
    "zebra_white":   ((0.90, 0.89, 0.85), 0.00, 0.90, "fixed"),
    "zebra_black":   ((0.06, 0.06, 0.06), 0.00, 0.90, "fixed"),
    "rhino_hide":    ((0.50, 0.48, 0.45), 0.00, 0.95, "fixed"),
    "rhino_horn":    ((0.42, 0.38, 0.32), 0.00, 0.70, "fixed"),
    "bear_fur":      ((0.35, 0.23, 0.13), 0.00, 0.95, "fixed"),
    "bear_grizzle":  ((0.52, 0.39, 0.25), 0.00, 0.95, "fixed"),
    "bear_dark":     ((0.20, 0.13, 0.08), 0.00, 0.95, "fixed"),
    "claw":          ((0.62, 0.58, 0.50), 0.00, 0.60, "fixed"),
    "penguin_black": ((0.07, 0.075, 0.09), 0.00, 0.60, "fixed"),
    "penguin_white": ((0.93, 0.93, 0.91), 0.00, 0.70, "fixed"),
    "penguin_orange": ((0.95, 0.40, 0.10), 0.00, 0.55, "fixed"),
    "camel_coat":    ((0.72, 0.56, 0.36), 0.00, 0.95, "fixed"),
    "camel_pad":     ((0.30, 0.25, 0.21), 0.00, 0.90, "fixed"),
    "panther_coat":  ((0.035, 0.033, 0.036), 0.00, 0.55, "fixed"),
    "panther_eye":   ((0.78, 0.66, 0.16), 0.10, 0.25, "fixed"),
    # parks and the zoo (park.py, zoo_pieces.py): render/parkView.ts and zooView.ts draw `water` glossy,
    # `glass` see-through, `sign` with the exhibit's name, `leaf` tinted like the trees
    "pk_wood":      ((0.58, 0.36, 0.16), 0.00, 0.68, "fixed"),
    "pk_wood_lt":   ((0.67, 0.45, 0.22), 0.00, 0.70, "fixed"),
    "pk_wood_dk":   ((0.35, 0.22, 0.12), 0.00, 0.74, "fixed"),
    "pk_wood_worn": ((0.46, 0.42, 0.36), 0.00, 0.85, "fixed"),
    "pk_iron":      ((0.09, 0.28, 0.27), 0.40, 0.50, "fixed"),
    "pk_iron_worn": ((0.17, 0.26, 0.26), 0.25, 0.72, "fixed"),
    "pk_recycle":   ((0.12, 0.34, 0.62), 0.32, 0.46, "fixed"),
    "pk_pet_green": ((0.11, 0.31, 0.21), 0.30, 0.50, "fixed"),
    "pk_brass":     ((0.72, 0.57, 0.26), 0.85, 0.34, "fixed"),
    "pk_stone":     ((0.68, 0.65, 0.58), 0.00, 0.90, "fixed"),
    "pk_coping":    ((0.78, 0.75, 0.68), 0.00, 0.85, "fixed"),
    "pk_water":    ((0.16, 0.36, 0.44), 0.10, 0.08, "water"),
    "pk_spray":    ((0.80, 0.88, 0.92), 0.00, 0.10, "water"),
    "pk_soil":     ((0.22, 0.15, 0.10), 0.00, 1.00, "fixed"),
    # grow gear (grow.py, docs/GROW.md): black molded plastic, potting compost, a clamp lamp's
    # spun-aluminum reflector, its spring clamp, and the bulb (lamp: lit by the client)
    "grow_pot":    ((0.055, 0.055, 0.06), 0.00, 0.55, "fixed"),
    "grow_soil":   ((0.17, 0.12, 0.08), 0.00, 1.00, "fixed"),
    "grow_shade":  ((0.78, 0.79, 0.80), 0.80, 0.32, "fixed"),
    "grow_clamp":  ((0.10, 0.10, 0.11), 0.30, 0.45, "fixed"),
    "grow_bulb":   ((1.00, 0.86, 0.62), 0.00, 0.20, "lamp"),
    "pk_shrub":    ((0.20, 0.36, 0.17), 0.00, 0.90, "fixed"),
    "pk_shrub_lt": ((0.29, 0.48, 0.22), 0.00, 0.88, "fixed"),
    "pk_flower_r": ((0.78, 0.16, 0.20), 0.00, 0.80, "fixed"),
    "pk_flower_y": ((0.93, 0.76, 0.20), 0.00, 0.80, "fixed"),
    "pk_flower_w": ((0.92, 0.90, 0.86), 0.00, 0.80, "fixed"),
    "pk_flower_p": ((0.56, 0.30, 0.66), 0.00, 0.80, "fixed"),
    # town squares (square_pieces.py): weathered bronze, gray granite, a clock's enamel face and
    # black hands, a bandstand's verdigris roof, cream-painted cast iron and its boards
    "sq_bronze":   ((0.24, 0.30, 0.24), 0.75, 0.45, "fixed"),
    "sq_granite":  ((0.56, 0.55, 0.53), 0.00, 0.75, "fixed"),
    "sq_face":     ((0.95, 0.94, 0.88), 0.00, 0.35, "fixed"),
    "sq_hand":     ((0.05, 0.05, 0.05), 0.30, 0.50, "fixed"),
    "sq_roof":     ((0.38, 0.55, 0.48), 0.40, 0.55, "fixed"),
    "sq_cream":    ((0.86, 0.83, 0.72), 0.20, 0.50, "fixed"),
    "sq_boards":   ((0.42, 0.30, 0.20), 0.00, 0.80, "fixed"),
    # civic porticos (civic_pieces.py): pale limestone, its weathered moldings, the leaded roof
    "civ_stone":   ((0.80, 0.77, 0.69), 0.00, 0.85, "fixed"),
    "civ_trim":    ((0.70, 0.67, 0.60), 0.00, 0.85, "fixed"),
    "civ_roof":    ((0.34, 0.35, 0.36), 0.30, 0.60, "fixed"),
    # market stalls (market_pieces.py): awning canvases, trestles and crates, a cloth, the produce
    "mk_canvas_g": ((0.30, 0.45, 0.32), 0.00, 0.90, "fixed"),
    "mk_canvas_r": ((0.62, 0.20, 0.17), 0.00, 0.90, "fixed"),
    "mk_canvas_b": ((0.24, 0.34, 0.50), 0.00, 0.90, "fixed"),
    "mk_canvas_w": ((0.90, 0.87, 0.78), 0.00, 0.90, "fixed"),
    "mk_pole":     ((0.20, 0.21, 0.22), 0.60, 0.45, "fixed"),
    "mk_board":    ((0.58, 0.45, 0.31), 0.00, 0.85, "fixed"),
    "mk_crate":    ((0.66, 0.53, 0.36), 0.00, 0.90, "fixed"),
    "mk_cloth":    ((0.82, 0.78, 0.66), 0.00, 0.95, "fixed"),
    "mk_apple":    ((0.66, 0.12, 0.10), 0.00, 0.60, "fixed"),
    "mk_orange":   ((0.88, 0.48, 0.10), 0.00, 0.60, "fixed"),
    "mk_greens":   ((0.30, 0.52, 0.20), 0.00, 0.80, "fixed"),
    "mk_potato":   ((0.62, 0.50, 0.34), 0.00, 0.95, "fixed"),
    "mk_bread":    ((0.74, 0.52, 0.28), 0.00, 0.85, "fixed"),
    "mk_cheese":   ((0.92, 0.80, 0.42), 0.00, 0.70, "fixed"),
    "mk_bucket":   ((0.55, 0.57, 0.58), 0.70, 0.40, "fixed"),
    "mk_petal_p":  ((0.88, 0.45, 0.60), 0.00, 0.80, "fixed"),
    "mk_petal_y":  ((0.95, 0.82, 0.25), 0.00, 0.80, "fixed"),
    "mk_petal_w":  ((0.94, 0.92, 0.88), 0.00, 0.80, "fixed"),
    "zoo_steel":   ((0.13, 0.14, 0.15), 0.50, 0.50, "fixed"),
    "zoo_brick":   ((0.52, 0.28, 0.20), 0.00, 0.90, "fixed"),
    "zoo_render":  ((0.86, 0.81, 0.70), 0.00, 0.90, "fixed"),
    "zoo_roof":    ((0.22, 0.30, 0.24), 0.30, 0.60, "fixed"),
    "zoo_timber":  ((0.50, 0.40, 0.29), 0.00, 0.85, "fixed"),
    "zoo_cable":   ((0.55, 0.56, 0.57), 0.70, 0.40, "fixed"),
    "zoo_glass":   ((0.55, 0.68, 0.72), 0.10, 0.05, "glass"),
    "zoo_sign":    ((0.95, 0.93, 0.86), 0.00, 0.80, "sign"),
    "zoo_green":   ((0.36, 0.62, 0.22), 0.20, 0.55, "fixed"),
    "zoo_cream":   ((0.95, 0.92, 0.82), 0.00, 0.80, "fixed"),
    "zoo_hay":     ((0.78, 0.65, 0.34), 0.00, 1.00, "fixed"),
    "zoo_rock":    ((0.52, 0.48, 0.43), 0.00, 0.95, "fixed"),
    "zoo_rock_dk": ((0.38, 0.35, 0.32), 0.00, 0.95, "fixed"),
    # the zoo's stands (zoo_stands.py): each kind's awning color, lemonade, a tiled restroom block
    "zs_red":      ((0.72, 0.16, 0.14), 0.00, 0.70, "fixed"),
    "zs_blue":     ((0.16, 0.40, 0.64), 0.00, 0.70, "fixed"),
    "zs_lemon":    ((0.96, 0.84, 0.30), 0.10, 0.20, "fixed"),
    "zs_tile":     ((0.80, 0.84, 0.82), 0.10, 0.35, "fixed"),
    "zs_dark":     ((0.16, 0.17, 0.18), 0.30, 0.60, "fixed"),
    # the tuning garage's parts (garage_parts.py): chain and studs, a lift shock's body, rod and
    # coil, push bar tube and armor plate, nitrous bottles with their bands and braided line
    "gp_chain":    ((0.56, 0.57, 0.58), 0.80, 0.45, "fixed"),
    "gp_stud":     ((0.78, 0.79, 0.80), 0.80, 0.30, "fixed"),
    "gp_shock":    ((0.14, 0.14, 0.15), 0.40, 0.50, "fixed"),
    "gp_rod":      ((0.80, 0.81, 0.82), 0.90, 0.20, "fixed"),
    "gp_spring":   ((0.85, 0.20, 0.10), 0.20, 0.40, "fixed"),
    "gp_bar":      ((0.10, 0.10, 0.11), 0.40, 0.60, "fixed"),
    "gp_armor":    ((0.30, 0.32, 0.30), 0.60, 0.55, "fixed"),
    "gp_bottle":   ((0.74, 0.75, 0.77), 0.85, 0.30, "fixed"),
    "gp_band":     ((0.95, 0.48, 0.10), 0.10, 0.40, "fixed"),
    "gp_line":     ((0.35, 0.35, 0.37), 0.70, 0.50, "fixed"),
    # The park's skating rink (rink_pieces.py): dasher boards, ice and roller surfaces, the rental hut.
    "rk_board":    ((0.92, 0.92, 0.90), 0.00, 0.55, "fixed"),
    "rk_kick":     ((0.95, 0.76, 0.14), 0.00, 0.60, "fixed"),
    "rk_cap":      ((0.14, 0.30, 0.62), 0.10, 0.50, "fixed"),
    "rk_ice":      ((0.84, 0.91, 0.95), 0.00, 0.30, "fixed"),
    "rk_red":      ((0.74, 0.12, 0.12), 0.00, 0.40, "fixed"),
    "rk_blue":     ((0.16, 0.32, 0.66), 0.00, 0.40, "fixed"),
    "rk_court":    ((0.20, 0.46, 0.52), 0.00, 0.55, "fixed"),
    "rk_court_rim": ((0.62, 0.30, 0.20), 0.00, 0.70, "fixed"),
    "rk_white":    ((0.94, 0.94, 0.92), 0.00, 0.60, "fixed"),
    "rk_siding":   ((0.55, 0.16, 0.13), 0.00, 0.85, "fixed"),
    "rk_roof":     ((0.20, 0.22, 0.24), 0.20, 0.70, "fixed"),
    "rk_mat":      ((0.07, 0.07, 0.08), 0.00, 0.95, "fixed"),
    # Horse-drawn sleighs (sleigh.py): the bobsled's painted planks, the seats' velvet.
    "sl_green":    ((0.10, 0.27, 0.17), 0.05, 0.50, "fixed"),
    "sl_velvet":   ((0.40, 0.05, 0.07), 0.00, 0.90, "fixed"),
    # Nicky Claus's reindeer (reindeer.py): the pale ruff and tail, antler, Blitzen's ad-screen
    # banner (Swiftbox orange, the Pay Later tag on the runners too).
    "rd_ruff":     ((0.82, 0.78, 0.70), 0.00, 0.95, "fixed"),
    "rd_antler":   ((0.62, 0.52, 0.40), 0.00, 0.70, "fixed"),
    "rd_ad":       ((0.98, 0.52, 0.08), 0.10, 0.25, "fixed"),
    # Nicky's sleigh (north_pole.py): hand-painted lettering and trim, the sack, the re-wrapped boxes.
    "np_gold":     ((0.80, 0.64, 0.30), 0.30, 0.55, "fixed"),
    "np_sack":     ((0.55, 0.44, 0.30), 0.00, 0.95, "fixed"),
    "np_paper":    ((0.60, 0.45, 0.28), 0.00, 0.85, "fixed"),
    "np_twine":    ((0.86, 0.80, 0.66), 0.00, 0.90, "fixed"),
    "np_stamp":    ((0.72, 0.08, 0.07), 0.00, 0.60, "fixed"),
    # Nicky's gifts (gifts.py): the coal, and a scrap of Swiftbox's orange tape left on a parcel.
    "gf_coal":     ((0.05, 0.05, 0.055), 0.10, 0.35, "fixed"),
    "gf_tape":     ((0.94, 0.54, 0.14), 0.00, 0.45, "fixed"),
    # horse ranches (ranch_buildings.py, ranch_pieces.py)
    "rn_white":    ((0.92, 0.91, 0.87), 0.00, 0.70, "fixed"),
    "rn_rail":     ((0.50, 0.44, 0.36), 0.00, 0.95, "fixed"),
    "rn_red":      ((0.52, 0.15, 0.11), 0.00, 0.85, "fixed"),
    "rn_siding":   ((0.88, 0.85, 0.74), 0.00, 0.85, "fixed"),
    "rn_shingle":  ((0.26, 0.26, 0.27), 0.00, 0.90, "fixed"),
    "rn_tin":      ((0.38, 0.40, 0.40), 0.55, 0.55, "fixed"),
    "rn_floor":    ((0.30, 0.25, 0.19), 0.00, 1.00, "fixed"),
    "rn_stall":    ((0.36, 0.25, 0.15), 0.00, 0.80, "fixed"),
    "rn_bar":      ((0.10, 0.10, 0.10), 0.40, 0.50, "fixed"),
    "rn_green":    ((0.20, 0.30, 0.22), 0.20, 0.60, "fixed"),
    "rn_blue":     ((0.16, 0.30, 0.55), 0.10, 0.60, "fixed"),
    # homeless camps (camp.py): sun-faded tent nylon and canvas, one near-black for everything dark
    # (trash bags, poles, handles, the barrel's char), tarps, cardboard (dry and rain-dark), gray
    # pallet wood, a mattress, blankets, a duffel, bottles, crates, a rusted burn barrel and its
    # coals (lamp: they glow at night). Each prop keeps to three of them (ART.md, section 5).
    "camp_nylon":   ((0.34, 0.42, 0.48), 0.00, 0.85, "fixed"),
    "camp_canvas":  ((0.50, 0.46, 0.34), 0.00, 0.95, "fixed"),
    "camp_dark":    ((0.07, 0.07, 0.075), 0.00, 0.90, "fixed"),
    "camp_tarp":    ((0.24, 0.37, 0.52), 0.00, 0.85, "fixed"),
    "camp_tarp_g":  ((0.36, 0.40, 0.27), 0.00, 0.85, "fixed"),
    "camp_card":    ((0.60, 0.47, 0.31), 0.00, 0.95, "fixed"),
    "camp_card_dk": ((0.41, 0.31, 0.21), 0.00, 0.97, "fixed"),
    "camp_pallet":  ((0.53, 0.47, 0.38), 0.00, 0.92, "fixed"),
    "camp_mattress": ((0.74, 0.71, 0.63), 0.00, 0.95, "fixed"),
    "camp_blanket": ((0.42, 0.22, 0.18), 0.00, 0.97, "fixed"),
    "camp_blanket_g": ((0.33, 0.34, 0.30), 0.00, 0.97, "fixed"),
    "camp_duffel":  ((0.17, 0.21, 0.29), 0.00, 0.90, "fixed"),
    "camp_bottle":  ((0.17, 0.30, 0.16), 0.00, 0.40, "fixed"),
    "camp_can":     ((0.64, 0.64, 0.62), 0.30, 0.50, "fixed"),
    "camp_crate_b": ((0.16, 0.30, 0.60), 0.00, 0.70, "fixed"),
    "camp_crate_r": ((0.58, 0.14, 0.11), 0.00, 0.70, "fixed"),
    "camp_wire":    ((0.55, 0.56, 0.55), 0.50, 0.55, "fixed"),
    "camp_rust":    ((0.38, 0.20, 0.11), 0.20, 0.92, "fixed"),
    "camp_coals":   ((0.45, 0.16, 0.06), 0.00, 1.00, "lamp"),
    "camp_brick":   ((0.45, 0.22, 0.16), 0.00, 0.95, "fixed"),
    # the camps' igloos (igloo.py): packed snow blocks, a little blue in the shade of the cuts
    "ig_snow":      ((0.80, 0.84, 0.90), 0.00, 0.85, "fixed"),
    # the glue works (glue_works.py): sooty old brick, its darker courses and soot, stone dressings,
    # corrugated doors, grimy glass, the painted sign band, concrete, rust and steel drums
    "gw_brick":    ((0.36, 0.17, 0.12), 0.00, 0.92, "fixed"),
    "gw_brick_dk": ((0.24, 0.12, 0.09), 0.00, 0.95, "fixed"),
    "gw_soot":     ((0.09, 0.08, 0.08), 0.00, 1.00, "fixed"),
    "gw_stone":    ((0.62, 0.58, 0.50), 0.00, 0.90, "fixed"),
    "gw_door":     ((0.40, 0.42, 0.40), 0.45, 0.60, "fixed"),
    "gw_glass":    ((0.22, 0.24, 0.22), 0.10, 0.30, "fixed"),
    "gw_sign":     ((0.12, 0.20, 0.16), 0.00, 0.80, "fixed"),
    "gw_cream":    ((0.86, 0.82, 0.68), 0.00, 0.80, "fixed"),
    "gw_conc":     ((0.55, 0.54, 0.50), 0.00, 0.95, "fixed"),
    "gw_rust":     ((0.42, 0.22, 0.12), 0.30, 0.85, "fixed"),
    "gw_drum_b":   ((0.18, 0.28, 0.45), 0.40, 0.60, "fixed"),
    "gw_drum_r":   ((0.55, 0.16, 0.12), 0.40, 0.60, "fixed"),
    "gw_tread":    ((0.30, 0.31, 0.31), 0.60, 0.55, "fixed"),
    # docks (docks.py): a container's paint, tinted per container by the client
    "ct_paint":    ((1.00, 1.00, 1.00), 0.30, 0.60, "paint"),
    "qy_rail":     ((0.10, 0.28, 0.30), 0.40, 0.48, "fixed"),
    "qy_cope":     ((0.74, 0.72, 0.67), 0.00, 0.86, "fixed"),
    "qy_brass":    ((0.70, 0.56, 0.28), 0.82, 0.36, "fixed"),
    "qy_bollard":  ((0.15, 0.16, 0.18), 0.32, 0.58, "fixed"),
    "qy_rope":     ((0.68, 0.57, 0.39), 0.00, 0.92, "fixed"),
    "qy_pile":     ((0.34, 0.26, 0.19), 0.00, 0.90, "fixed"),
    "qy_pile_wet": ((0.19, 0.15, 0.12), 0.00, 0.84, "fixed"),
    # industrial kit (industrial.py): safety yellow, cabinet gray, buttons; the chain-link panel
    # (`chain`: the client cuts its diamonds out)
    "in_yellow":   ((0.88, 0.68, 0.08), 0.20, 0.50, "fixed"),
    "in_grey":     ((0.62, 0.63, 0.60), 0.30, 0.55, "fixed"),
    "in_green":    ((0.15, 0.55, 0.22), 0.00, 0.40, "fixed"),
    "in_red":      ((0.72, 0.12, 0.10), 0.00, 0.40, "fixed"),
    "in_wire":     ((0.42, 0.43, 0.43), 0.60, 0.50, "fixed"),
    "in_chain":    ((0.60, 0.62, 0.62), 0.60, 0.50, "chain"),
    # December (holiday.py): the tree's needles, ornaments and wrapping; the bulbs (role `bulb`:
    # lit in their own color at night, render/holidayView.ts) in a warm white and four colors
    "hl_needle":   ((0.07, 0.20, 0.10), 0.00, 0.85, "fixed"),
    "hl_red":      ((0.66, 0.05, 0.07), 0.40, 0.30, "fixed"),
    "hl_gold":     ((0.85, 0.62, 0.18), 0.85, 0.30, "fixed"),
    "hl_silver":   ((0.78, 0.80, 0.84), 0.90, 0.20, "fixed"),
    "hl_white":    ((0.92, 0.92, 0.90), 0.00, 0.60, "fixed"),
    "hl_green":    ((0.10, 0.42, 0.20), 0.10, 0.50, "fixed"),
    "hl_bulb_warm":  ((1.00, 0.78, 0.45), 0.00, 0.30, "bulb"),
    "hl_bulb_red":   ((1.00, 0.15, 0.12), 0.00, 0.30, "bulb"),
    "hl_bulb_green": ((0.20, 1.00, 0.30), 0.00, 0.30, "bulb"),
    "hl_bulb_blue":  ((0.25, 0.45, 1.00), 0.00, 0.30, "bulb"),
    "hl_bulb_gold":  ((1.00, 0.70, 0.15), 0.00, 0.30, "bulb"),
    # yard snowmen (snowmen.py): packed snow, coal, a carrot, hats and knits
    "sm_snow":     ((0.86, 0.88, 0.92), 0.00, 0.90, "fixed"),
    "sm_coal":     ((0.04, 0.04, 0.05), 0.00, 0.70, "fixed"),
    "sm_carrot":   ((0.92, 0.38, 0.06), 0.00, 0.60, "fixed"),
    "sm_hat":      ((0.05, 0.05, 0.06), 0.10, 0.50, "fixed"),
    "sm_knit_blue":  ((0.12, 0.25, 0.62), 0.00, 0.95, "fixed"),
    "sm_knit_cream": ((0.86, 0.80, 0.66), 0.00, 0.95, "fixed"),
    "sm_yellow":   ((0.92, 0.72, 0.10), 0.00, 0.90, "fixed"),
    "sm_orange":   ((0.90, 0.40, 0.08), 0.00, 0.90, "fixed"),
    "sm_pail":     ((0.78, 0.10, 0.08), 0.00, 0.45, "fixed"),
    # the public works depot (works.py)
    "wk_siding":   ((0.60, 0.65, 0.69), 0.40, 0.55, "fixed"),
    "wk_roof":     ((0.30, 0.32, 0.34), 0.50, 0.50, "fixed"),
    "wk_door":     ((0.86, 0.86, 0.84), 0.20, 0.50, "fixed"),
    "wk_shingle":  ((0.27, 0.24, 0.22), 0.00, 0.85, "fixed"),
    "wk_salt":     ((0.84, 0.83, 0.80), 0.00, 0.95, "fixed"),
    "wk_brick":    ((0.50, 0.25, 0.19), 0.00, 0.85, "fixed"),
    # the fishing harbor (harbour.py): weathered deck planks, tarred piles, weed at the waterline,
    # rough concrete and rubble, the light's white and red; armor stone (colored per stone)
    "hb_deck":     ((0.47, 0.41, 0.34), 0.00, 0.85, "fixed"),
    "hb_deck_dk":  ((0.42, 0.36, 0.30), 0.00, 0.88, "fixed"),
    "hb_deck_lt":  ((0.51, 0.46, 0.39), 0.00, 0.85, "fixed"),
    "hb_pile":     ((0.17, 0.14, 0.11), 0.00, 0.85, "fixed"),
    "hb_kerb":     ((0.33, 0.27, 0.20), 0.00, 0.85, "fixed"),
    "hb_weed":     ((0.14, 0.18, 0.10), 0.00, 0.95, "fixed"),
    "hb_conc_dk":  ((0.48, 0.47, 0.44), 0.00, 0.95, "fixed"),
    "hb_rubble":   ((0.30, 0.29, 0.27), 0.00, 1.00, "fixed"),
    "hb_white":    ((0.92, 0.91, 0.87), 0.00, 0.60, "fixed"),
    "hb_red":      ((0.68, 0.12, 0.10), 0.00, 0.50, "fixed"),
    "hb_door":     ((0.16, 0.26, 0.30), 0.10, 0.60, "fixed"),
    "hb_rock":     ((1.00, 1.00, 1.00), 0.00, 0.95, "fixed"),
    # the fishing harbor's dressing (fishing.py): canopy sheeting and steelwork, the cannery's flue,
    # pipework, the flag, picnic tables, nets and their floats, a fishing boat's paint
    "fs_sheet":    ((0.50, 0.55, 0.56), 0.40, 0.55, "fixed"),
    "fs_steel":    ((0.24, 0.33, 0.38), 0.30, 0.55, "fixed"),
    "fs_flue":     ((0.36, 0.33, 0.30), 0.40, 0.70, "fixed"),
    "fs_copper":   ((0.60, 0.38, 0.22), 0.80, 0.40, "fixed"),
    "fs_brass":    ((0.72, 0.58, 0.26), 0.90, 0.30, "fixed"),
    "fs_flag":     ((0.14, 0.27, 0.52), 0.00, 0.80, "fixed"),
    "fs_table":    ((0.55, 0.45, 0.33), 0.00, 0.85, "fixed"),
    "fs_net":      ((0.28, 0.50, 0.38), 0.00, 0.95, "chain"),
    "fs_net_pile": ((0.27, 0.37, 0.30), 0.00, 0.95, "fixed"),
    "fs_float":    ((0.92, 0.62, 0.10), 0.00, 0.60, "fixed"),
    "fs_topside":  ((0.17, 0.38, 0.58), 0.00, 0.50, "fixed"),
    "fs_antifoul": ((0.64, 0.22, 0.15), 0.00, 0.85, "fixed"),
    "fs_deck":     ((0.44, 0.44, 0.42), 0.00, 0.90, "fixed"),
    "fs_trawl_door": ((0.20, 0.21, 0.22), 0.50, 0.60, "fixed"),
    "fs_pot":      ((0.36, 0.46, 0.26), 0.20, 0.70, "fixed"),
    "fs_box_blue": ((0.12, 0.36, 0.66), 0.00, 0.55, "fixed"),
    "fs_box_red":  ((0.70, 0.16, 0.12), 0.00, 0.55, "fixed"),
    "fs_box_grey": ((0.62, 0.64, 0.64), 0.00, 0.55, "fixed"),
    "fs_rope":     ((0.80, 0.62, 0.22), 0.00, 0.90, "fixed"),
    "fs_ice":      ((0.90, 0.95, 0.97), 0.00, 0.45, "fixed"),
    "fs_fish":     ((0.74, 0.78, 0.80), 0.10, 0.35, "fixed"),
    "fs_fish_dark": ((0.30, 0.44, 0.48), 0.05, 0.40, "fixed"),
    "fs_fish_red": ((0.78, 0.30, 0.22), 0.20, 0.40, "fixed"),
    "fs_enamel":   ((0.86, 0.86, 0.82), 0.00, 0.35, "fixed"),
    "fs_board":    ((0.08, 0.09, 0.09), 0.00, 0.90, "fixed"),
    "fs_gull":     ((0.90, 0.90, 0.88), 0.00, 0.80, "fixed"),
    "fs_gull_back": ((0.55, 0.58, 0.62), 0.00, 0.80, "fixed"),
    "fs_gull_tip": ((0.06, 0.06, 0.07), 0.00, 0.80, "fixed"),
    "fs_beak":     ((0.90, 0.72, 0.12), 0.00, 0.60, "fixed"),
    "fs_gull_leg": ((0.82, 0.58, 0.52), 0.00, 0.70, "fixed"),
    # weapons (names match the client's looks in render/weaponMesh.ts)
    "w_steel":    ((0.44, 0.46, 0.48), 0.80, 0.38, "steel"),
    "w_black":    ((0.12, 0.125, 0.135), 0.50, 0.50, "black"),
    "w_polymer":  ((0.17, 0.175, 0.19), 0.05, 0.75, "polymer"),
    "w_wood":     ((0.48, 0.29, 0.15), 0.00, 0.60, "wood"),
    "w_chrome":   ((0.83, 0.85, 0.86), 1.00, 0.15, "chrome"),
    "w_olive":    ((0.31, 0.35, 0.21), 0.10, 0.70, "olive"),
    "w_brass":    ((0.69, 0.55, 0.24), 0.90, 0.30, "brass"),
    "w_red":      ((0.64, 0.15, 0.12), 0.30, 0.45, "red"),
    "w_glass":    ((0.25, 0.42, 0.23), 0.10, 0.10, "glass"),
    "w_cloth":    ((0.85, 0.82, 0.75), 0.00, 0.95, "cloth"),
}


def lin(c):
    return tuple(x ** 2.2 for x in c)


def get(name):
    """The material by name, (re)set from the palette so edits here show on the next build."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    col, metal, rough, role = PALETTE[name]
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = lin(col) + (1.0,)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    m.diffuse_color = lin(col) + (1.0,)
    m.metallic, m.roughness = metal, rough
    m["role"] = role
    return m


def role(m):
    return PALETTE[m.name][3] if m and m.name in PALETTE else "fixed"


def colour(m):
    return PALETTE[m.name][0] if m and m.name in PALETTE else (1, 0, 1)
