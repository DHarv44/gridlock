"""Three distinct Bayhaven park pet waste station styles (varied per park in render/parkView.ts):
1. `pet_station`: classic park-green box bin with recessed dog-bone vent & single side bag dispenser.
2. `pet_station_cyl`: galvanized post, round coastal-teal lidded waste cylinder & tall 3-slot dispenser.
3. `pet_station_hood`: coastal-teal post, large sloped-lid hopper box & 3-bag protruding dispenser.

Every station stands on the origin, Z up, front toward +X, with its top aluminum sign backing plate
at x = 0.018..0.032, z = 1.48..1.84 for the crisp canvas signs drawn by render/parkArt.ts."""
import kit
import materials as M


def pet_station(col):
    """Style 1: classic park-green U-channel post, bone-vent disposal box & single bag dispenser."""
    green = M.get("pk_pet_green")
    bag, steel = M.get("st_bag"), M.get("st_galv")
    return [
        kit.box("base", -0.055, 0.055, -0.055, 0.055, 0.0, 0.03, col, steel),
        kit.box("post", -0.024, 0.024, -0.024, 0.024, 0.02, 1.76, col, green),
        kit.box("bin_box", -0.04, 0.24, -0.145, 0.145, 0.34, 0.82, col, green),
        kit.box("bin_lid", -0.045, 0.255, -0.155, 0.155, 0.815, 0.855, col, green),
        kit.box("bone_bar", 0.238, 0.246, -0.032, 0.032, 0.48, 0.68, col, bag),
        kit.box("bone_top", 0.238, 0.246, -0.068, 0.068, 0.65, 0.72, col, bag),
        kit.box("bone_bot", 0.238, 0.246, -0.068, 0.068, 0.44, 0.51, col, bag),
        kit.box("disp_box", -0.02, 0.15, -0.105, 0.105, 1.00, 1.32, col, green),
        kit.box("disp_lock", 0.148, 0.158, -0.014, 0.014, 1.24, 1.27, col, steel),
        kit.box("disp_slot", 0.148, 0.156, -0.045, 0.045, 1.08, 1.15, col, bag),
        kit.box("bag_tail", 0.152, 0.195, -0.028, 0.028, 1.01, 1.12, col, bag),
        kit.box("sign_plate", 0.018, 0.032, -0.145, 0.145, 1.48, 1.84, col, steel),
    ]


def pet_station_cyl(col):
    """Style 2: galvanized U-channel post, cylindrical park-green lidded waste can & tall 3-slot
    dispenser box with white band."""
    green = M.get("pk_pet_green")
    bag, steel, paper = M.get("st_bag"), M.get("st_galv"), M.get("st_paper")
    out = [
        kit.box("base", -0.055, 0.055, -0.055, 0.055, 0.0, 0.03, col, steel),
        kit.box("post", -0.024, 0.024, -0.024, 0.024, 0.02, 1.76, col, steel),
        # Mounting bracket + round cylindrical park-green waste can with overhanging hinged lid.
        kit.box("bracket", 0.01, 0.06, -0.05, 0.05, 0.46, 0.56, col, steel),
        kit.lathe("can", [(0.24, 0.0), (0.24, 0.165), (0.78, 0.165), (0.78, 0.0)], col, green, n=12, axis='Z', at=(0.18, 0.0, 0.0)),
        # Recessed dark perforated band rings giving the cylindrical bin crisp visual breakup.
        kit.lathe("perf_hi", [(0.56, 0.168), (0.72, 0.168), (0.72, 0.164), (0.56, 0.164)], col, bag, n=12, axis='Z', at=(0.18, 0.0, 0.0)),
        kit.lathe("perf_lo", [(0.30, 0.168), (0.46, 0.168), (0.46, 0.164), (0.30, 0.164)], col, bag, n=12, axis='Z', at=(0.18, 0.0, 0.0)),
        kit.lathe("lid", [(0.77, 0.180), (0.805, 0.180), (0.815, 0.0)], col, green, n=12, axis='Z', at=(0.18, 0.0, 0.0)),
        kit.box("lid_tab", 0.345, 0.385, -0.025, 0.025, 0.775, 0.802, col, green),
        # Tall sleek triple-slot bag dispenser with white header stripe & 3 diamond bag slots.
        kit.box("disp_box", -0.01, 0.135, -0.115, 0.115, 0.96, 1.40, col, green),
        kit.box("disp_band", 0.133, 0.140, -0.110, 0.110, 1.24, 1.32, col, paper),
        kit.box("disp_lock", 0.134, 0.144, -0.012, 0.012, 1.35, 1.375, col, steel),
        kit.box("sign_plate", 0.018, 0.032, -0.145, 0.145, 1.48, 1.84, col, steel),
    ]
    for y in (-0.068, 0.0, 0.068):
        out.append(kit.box("slot", 0.134, 0.144, y - 0.020, y + 0.020, 1.05, 1.13, col, bag))
    return out


def pet_station_hood(col):
    """Style 3: coastal-teal U-channel post, wide sloped-lid disposal hopper & tall 3-bag
    protruding dispenser box."""
    teal = M.get("pk_iron")
    bag, steel, paper = M.get("st_bag"), M.get("st_galv"), M.get("st_paper")
    out = [
        kit.box("base", -0.055, 0.055, -0.055, 0.055, 0.0, 0.03, col, teal),
        kit.box("post", -0.024, 0.024, -0.024, 0.024, 0.02, 1.76, col, teal),
        # Architectural sloped-roof coastal-teal disposal hopper box.
        kit.box("hopper", -0.04, 0.28, -0.175, 0.175, 0.24, 0.79, col, teal),
        kit.box("lid_back", -0.055, 0.12, -0.19, 0.19, 0.79, 0.855, col, teal),
        kit.box("lid_front", 0.08, 0.30, -0.19, 0.19, 0.785, 0.830, col, teal),
        # Tall coastal-teal dispenser with white header stripe & 3 black bags poking out.
        kit.box("disp_box", -0.015, 0.155, -0.125, 0.125, 0.96, 1.40, col, teal),
        kit.box("disp_band", 0.153, 0.160, -0.118, 0.118, 1.24, 1.32, col, paper),
        kit.box("disp_lock", 0.154, 0.164, -0.012, 0.012, 1.35, 1.375, col, steel),
        kit.box("sign_plate", 0.018, 0.032, -0.145, 0.145, 1.48, 1.84, col, steel),
    ]
    for y in (-0.072, 0.0, 0.072):
        out.append(kit.box("slot", 0.154, 0.162, y - 0.020, y + 0.020, 1.06, 1.13, col, bag))
        out.append(kit.box("bag", 0.158, 0.205, y - 0.018, y + 0.018, 1.02, 1.10, col, bag))
    return out


MODELS = {
    "pet_station": pet_station,
    "pet_station_cyl": pet_station_cyl,
    "pet_station_hood": pet_station_hood,
}
