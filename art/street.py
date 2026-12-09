"""Street furniture a car can knock over (packs streetProps: the client draws these in place of the
box parts, render/breakables.ts): lamp post, fire hydrant, trash can, newspaper box, mailbox.

Each stands at the origin on the sidewalk, sized to its pack entry, with +X out toward the road and
Z up. A lamp's head hangs where the pack's lamp part is (2.1 m out, 6.6 m up): the night glow and the
light are put there (render/lampLight.ts). Its lens is material `st_lens` (role `lamp`)."""
import math

import kit
import materials as M
import street_bins as B


# The city has thousands of these (1,577 lamps, 875 bins, 515 hydrants), each in both the main pass
# and the sun's shadows, and they are small on screen from every view: each is kept to ~150-200
# triangles, the shape read by its outline, not its bolts (docs/PERF-BASELINE.md, finding 4).


def lamp(col):
    """AAA tapered steel street lamp on a flanged cast base, curved davit arm, and cobra-head luminaire."""
    iron, galv, dark = M.get("st_iron"), M.get("st_galv"), M.get("st_liner")
    # Stepped bolted base flange, pedestal, tapered pole, arm collar, and finial cap (smooth n=8 for 1,577-lamp budget).
    pole_prof = [
        (0.0, 0.25), (0.05, 0.25), (0.07, 0.19), (0.45, 0.145), (0.54, 0.115),
        (6.22, 0.068), (6.36, 0.088), (6.48, 0.072), (6.74, 0.068), (6.83, 0.0),
    ]
    out = [kit.lathe("pole", pole_prof, col, iron, n=8, axis='Z', caps=False)]
    out.append(kit.box("hatch", -0.122, -0.092, -0.052, 0.052, 0.68, 0.96, col, dark))
    # Smooth curved davit arm rising out of the upper collar and sweeping out over the street.
    pts = [(0.0, 0.0, 6.36)]
    for k in range(1, 6):
        a = (math.pi / 2) * (k / 5.0)
        pts.append((0.68 - 0.68 * math.cos(a), 0.0, 6.36 + 0.56 * math.sin(a)))
    pts.extend([(1.28, 0.0, 6.91), (1.76, 0.0, 6.84)])
    out.append(kit.tube("arm", pts, 0.042, col, iron, n=6, caps=False))
    out.append(kit.lathe("collar", [(1.64, 0.056), (1.82, 0.058)], col, galv, n=8, axis='X', at=(0.0, 0.0, 6.84)))
    # Sculpted streamlined cobra-head housing + metallic upper crown + photocell sensor cap + glowing lens.
    side = [(1.74, 6.86), (2.06, 6.95), (2.42, 6.91), (2.54, 6.81), (2.48, 6.70), (1.84, 6.68), (1.74, 6.77)]
    out.append(kit.prism("head", side, -0.20, 0.20, col, iron, bev=0.018, seg=1))
    out.append(kit.box("crown", 1.84, 2.38, -0.14, 0.14, 6.91, 6.96, col, galv))
    out.append(kit.lathe("sensor", [(6.95, 0.032), (7.02, 0.028), (7.03, 0.0)], col, dark, n=6, axis='Z', at=(2.02, 0.0, 0.0), caps=False))
    out.append(kit.box("lens", 1.88, 2.40, -0.15, 0.15, 6.64, 6.70, col, M.get("st_lens")))
    return out


def wall_lamp(col):
    """AAA alley gooseneck industrial wall lamp: wall junction plate, smooth curved conduit arm, enameled dome shade,
    glowing glass jelly-jar bulb (at x=0.50, z=3.10), and galvanized protective wire cage."""
    iron, galv, cap = M.get("st_iron"), M.get("st_galv"), M.get("st_cap")
    out = [
        kit.lathe("mount", [(-0.06, 0.115), (0.032, 0.105), (0.036, 0.048), (0.072, 0.042)], col, iron, n=8, axis='X', at=(0.0, 0.0, 3.22)),
        kit.lathe("conduit", [(3.22, 0.017), (3.44, 0.017)], col, galv, n=6, axis='Z', at=(0.022, 0.0, 0.0)),
    ]
    # Smooth sweeping gooseneck conduit arm curving up and over to drop straight into the dome shade at x=0.50.
    arm_pts = [
        (0.05, 0.0, 3.22), (0.12, 0.0, 3.30), (0.20, 0.0, 3.44), (0.28, 0.0, 3.53),
        (0.37, 0.0, 3.55), (0.45, 0.0, 3.50), (0.495, 0.0, 3.41), (0.50, 0.0, 3.32),
    ]
    out.append(kit.tube("arm", arm_pts, 0.021, col, iron, n=6, caps=False))
    # Industrial flared barn-style dome shade (slate-iron exterior >= 0.18 sRGB + warm reflective inner liner).
    shade_out = [(3.35, 0.036), (3.30, 0.055), (3.26, 0.135), (3.18, 0.225), (3.165, 0.225), (3.165, 0.205)]
    out.append(kit.lathe("shade", shade_out, col, iron, n=12, axis='Z', at=(0.50, 0.0, 0.0), caps=False))
    shade_in = [(3.168, 0.205), (3.245, 0.125), (3.285, 0.045)]
    out.append(kit.lathe("shade_in", shade_in, col, cap, n=12, axis='Z', at=(0.50, 0.0, 0.0), caps=False))
    # Glowing jelly-jar glass globe centered at (0.50, 0, 3.10) matching pack's lamp part.
    bulb_prof = [(3.24, 0.046), (3.16, 0.068), (3.08, 0.066), (3.02, 0.044), (3.00, 0.0)]
    out.append(kit.lathe("bulb", bulb_prof, col, M.get("st_lens"), n=8, axis='Z', at=(0.50, 0.0, 0.0), caps=False))
    # Protective galvanized wire cage (4 slim ribs + lower guard ring around the glass globe).
    for k in range(4):
        a = k * (math.pi / 2)
        dx, dy = math.cos(a), math.sin(a)
        rib = [(0.50 + dx * 0.072, dy * 0.072, 3.21), (0.50 + dx * 0.088, dy * 0.088, 3.11),
               (0.50 + dx * 0.078, dy * 0.078, 3.01), (0.50 + dx * 0.03, dy * 0.03, 2.98)]
        out.append(kit.tube("rib", rib, 0.006, col, galv, n=4, caps=False))
    ring_pts = [(0.50 + 0.084 * math.cos(2 * math.pi * k / 8), 0.084 * math.sin(2 * math.pi * k / 8), 3.06) for k in range(9)]
    out.append(kit.tube("cage_ring", ring_pts, 0.006, col, galv, n=4, caps=False))
    return out


def hydrant(col):
    """AAA fire hydrant: bolted base & bonnet flanges, pentagon nut, lugged side & pumper nozzles with chains."""
    red, cap, galv, iron = M.get("st_hydrant"), M.get("st_cap"), M.get("st_galv"), M.get("st_iron")
    barrel_prof = [
        (0.0, 0.205), (0.045, 0.205), (0.06, 0.155), (0.11, 0.135),
        (0.49, 0.128), (0.525, 0.168), (0.57, 0.168), (0.59, 0.142),
    ]
    out = [kit.lathe("barrel", barrel_prof, col, red, n=8, axis='Z', caps=False)]
    # Bolted dome bonnet + 5-sided pentagon operating nut.
    bonnet_prof = [(0.59, 0.142), (0.67, 0.118), (0.735, 0.062), (0.755, 0.044)]
    out.append(kit.lathe("bonnet", bonnet_prof, col, cap, n=8, axis='Z', caps=False))
    out.append(kit.lathe("op_nut", [(0.75, 0.042), (0.825, 0.036)], col, galv, n=5, axis='Z'))
    # Base & bonnet flange bolt lugs (4 each).
    for k in range(4):
        a = k * (math.pi / 2) + math.pi / 4
        for r, z in ((0.18, 0.055), (0.15, 0.58)):
            bx, by = math.cos(a) * r, math.sin(a) * r
            out.append(kit.box("bolt", bx - 0.015, bx + 0.015, by - 0.015, by + 0.015, z - 0.014, z + 0.016, col, galv))
    # Twin side hose nozzles (±Y) with lugged caps + hanging chains.
    for s in (-1, 1):
        prof = [(0.0, 0.058), (0.095, 0.058), (0.10, 0.048), (0.14, 0.046)] if s > 0 else [(-0.14, 0.046), (-0.10, 0.048), (-0.095, 0.058), (0.0, 0.058)]
        out.append(kit.lathe("outlet", prof, col, red, n=6, axis='Y', at=(0.0, s * 0.09, 0.40)))
        cprof = [(0.135, 0.056), (0.165, 0.052)] if s > 0 else [(-0.165, 0.052), (-0.135, 0.056)]
        out.append(kit.lathe("out_cap", cprof, col, cap, n=6, axis='Y', at=(0.0, s * 0.09, 0.40)))
        ch = [(0.0, s * 0.24, 0.37), (0.0, s * 0.20, 0.26), (0.0, s * 0.135, 0.29)]
        out.append(kit.tube("chain", ch, 0.006, col, iron, n=4, caps=False))
    # Large front pumper nozzle (+X facing road) with lugged cap + chain.
    out.append(kit.lathe("pumper", [(0.08, 0.086), (0.19, 0.086), (0.20, 0.074), (0.245, 0.072)], col, red, n=6, axis='X', at=(0.0, 0.0, 0.37)))
    out.append(kit.lathe("pump_cap", [(0.235, 0.082), (0.275, 0.074)], col, cap, n=6, axis='X', at=(0.0, 0.0, 0.37)))
    out.append(kit.box("pump_lug", 0.27, 0.295, -0.022, 0.022, 0.348, 0.392, col, galv))
    out.append(kit.tube("pchain", [(0.26, 0.0, 0.31), (0.22, 0.0, 0.20), (0.14, 0.0, 0.24)], 0.007, col, iron, n=4, caps=False))
    return out


def newsbox(col):
    """AAA Type A: Classic tall coin-op newspaper box (floor-standing cabinet + top coin turret)."""
    paint, galv, iron = M.get("st_news"), M.get("st_galv"), M.get("st_iron")
    paper, liner = M.get("st_paper"), M.get("st_liner")
    out = [
        kit.box("plinth", -0.245, 0.245, -0.26, 0.26, 0.0, 0.055, col, iron),
        kit.box("body", -0.24, 0.24, -0.25, 0.25, 0.05, 0.96, col, paint, bev=0.015, seg=1),
        # Raised narrow coin-mechanism turret atop the cabinet (Photo 3 The Sun / Photo 5).
        kit.box("turret", -0.15, 0.12, -0.11, 0.11, 0.95, 1.24, col, paint, bev=0.012, seg=1),
        kit.box("coin_face", -0.165, -0.145, -0.085, 0.085, 1.00, 1.21, col, galv),
        kit.box("coin_chute", -0.185, -0.145, -0.032, 0.032, 0.90, 1.04, col, iron),
        # Recessed upper window bezel + lower headline card frame + horizontal pull handle (-X sidewalk side).
        kit.box("win_bezel", -0.254, -0.236, -0.21, 0.21, 0.54, 0.90, col, galv),
        kit.box("win_back", -0.246, -0.238, -0.185, 0.185, 0.565, 0.875, col, paper),
        kit.box("handle", -0.285, -0.245, -0.11, 0.11, 0.495, 0.525, col, iron),
        kit.box("card_frame", -0.252, -0.238, -0.20, 0.20, 0.13, 0.44, col, galv),
        kit.box("slot", -0.172, -0.162, -0.04, 0.04, 1.08, 1.13, col, liner),
    ]
    return out


def newsbox_free(col):
    """AAA Type B: Chunky rounded-top FREE magazine/newspaper dispenser (flush sidewalk skirt, deep window)."""
    paint, iron, liner, paper = M.get("st_news"), M.get("st_iron"), M.get("st_liner"), M.get("st_paper")
    side = [(-0.25, 0.04), (0.25, 0.04), (0.25, 0.96), (0.16, 1.05), (-0.18, 1.05), (-0.25, 0.98)]
    out = [
        kit.box("plinth", -0.255, 0.255, -0.265, 0.265, 0.0, 0.045, col, iron),
        kit.prism("body", side, -0.255, 0.255, col, paint, bev=0.02, seg=1),
        # Deep recessed display mouth with stacked magazines visible inside + hooded pull handle (-X).
        kit.box("recess", -0.262, -0.22, -0.205, 0.205, 0.46, 0.89, col, liner),
        kit.box("stack", -0.248, -0.222, -0.17, 0.17, 0.48, 0.84, col, paper),
        kit.box("pull_bar", -0.278, -0.248, -0.13, 0.13, 0.86, 0.915, col, iron),
        kit.box("brand_trim", -0.26, -0.246, -0.21, 0.21, 0.11, 0.41, col, iron),
    ]
    return out


def newsbox_ped(col):
    """AAA Type C: Slim floor-standing pedestal FREE kiosk (flared weighted foot + upper magazine head)."""
    paint, iron, liner, paper = M.get("st_news"), M.get("st_iron"), M.get("st_liner"), M.get("st_paper")
    out = [
        # Weighted flared sidewalk pedestal base + slim tapered column.
        kit.prism("foot", [(-0.24, 0.0), (0.24, 0.0), (0.16, 0.09), (-0.16, 0.09)], -0.23, 0.23, col, paint, bev=0.01, seg=1),
        kit.prism("ped", [(-0.14, 0.08), (0.14, 0.08), (0.16, 0.58), (-0.16, 0.58)], -0.15, 0.15, col, paint, bev=0.012, seg=1),
        # Upper wider magazine cabinet head + deep recessed window + stacked papers (-X).
        kit.box("head", -0.22, 0.22, -0.215, 0.215, 0.56, 1.12, col, paint, bev=0.018, seg=1),
        kit.box("recess", -0.232, -0.20, -0.17, 0.17, 0.64, 1.00, col, liner),
        kit.box("stack", -0.22, -0.202, -0.14, 0.14, 0.66, 0.96, col, paper),
        kit.box("pull", -0.246, -0.22, -0.10, 0.10, 0.985, 1.025, col, iron),
    ]
    return out


def mailbox(col):
    """AAA USPS-style municipal blue collection box (real continuous arched side walls, tall riveted
    corner legs with arched under-skirt, carved-in recessed mail hopper & lower collection door)."""
    blue, iron, galv = M.get("st_mail"), M.get("st_iron"), M.get("st_galv")
    red, liner = M.get("st_hydrant"), M.get("st_liner")
    # Continuous arched silhouette profile (X, Z) from leg skirt up over the semicircular crown!
    arch_pts = [(-0.26, 0.29), (0.26, 0.29), (0.26, 0.92)]
    for k in range(1, 10):
        a = math.pi * (k / 10.0)
        arch_pts.append((0.26 * math.cos(a), 0.92 + 0.26 * math.sin(a)))
    arch_pts.append((-0.26, 0.92))
    out = [
        # Main arched body recessed slightly at top-front so the arched side rims frame the mail hopper!
        kit.prism("shell", arch_pts, -0.235, 0.235, col, blue, bev=0.012, seg=1),
        # Raised rolled side flange rims framing the iconic USPS arch on both ±Y faces.
        kit.prism("rim_l", arch_pts, -0.258, -0.232, col, blue, bev=0.008, seg=1),
        kit.prism("rim_r", arch_pts, 0.232, 0.258, col, blue, bev=0.008, seg=1),
        # Recessed dark top mail hopper cavity + angled pull-down drop door + horizontal chrome bar (-X).
        kit.box("hopper_dark", -0.268, -0.15, -0.215, 0.215, 0.90, 1.09, col, liner),
        kit.prism("hood_top", [(-0.26, 1.09), (0.04, 1.175), (0.04, 1.14), (-0.24, 1.06)], -0.235, 0.235, col, blue),
        kit.prism("drop_door", [(-0.268, 0.72), (-0.23, 0.72), (-0.22, 0.90), (-0.282, 0.89)], -0.215, 0.215, col, blue, bev=0.006, seg=1),
        kit.box("pull_bar", -0.305, -0.272, -0.165, 0.165, 0.835, 0.865, col, galv),
        # Lower hinged collection door seam, lock keyhole & classic red-framed pickup schedule holder (-X).
        kit.box("door_seam", -0.272, -0.256, -0.225, 0.225, 0.695, 0.72, col, iron),
        kit.box("sched_rim", -0.27, -0.258, -0.095, 0.095, 0.53, 0.65, col, red),
        kit.box("lock", -0.272, -0.258, -0.018, 0.018, 0.665, 0.695, col, galv),
    ]
    # 4 tall, slim, riveted USPS corner steel legs (z = 0.0 .. 0.34) with bolted sidewalk anchor tabs!
    for x in (-0.225, 0.225):
        for y in (-0.225, 0.225):
            out.append(kit.box("leg", x - 0.024, x + 0.024, y - 0.024, y + 0.024, 0.02, 0.33, col, blue))
            out.append(kit.box("collar", x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0.02, 0.12, col, blue))
            out.append(kit.box("foot", x - 0.044, x + 0.044, y - 0.044, y + 0.044, 0.0, 0.022, col, iron))
    return out


MODELS = {
    "lamp": lamp, "wall_lamp": wall_lamp, "hydrant": hydrant,
    "bin": B.bin, "bin_dirty": B.bin_dirty,
    "alley_bin": B.alley_bin, "alley_bin_dirty": B.alley_bin_dirty, "alley_cart": B.alley_cart,
    "dumpster": B.dumpster, "dumpster_dirty": B.dumpster_dirty,
    "newsbox": newsbox, "newsbox_free": newsbox_free, "newsbox_ped": newsbox_ped,
    "mailbox": mailbox,
}


def build(mid, col):
    return MODELS[mid](col)
