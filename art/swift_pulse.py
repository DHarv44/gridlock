"""The Swift Pulse (SPRINT queue 36): Swiftbox's smartwatch, worn on the left wrist and raised to
read in first person. A navy case with an orange accent ring, crown and button, a black bezel round
the screen, a navy sport band. In the `swifty` set with the rest of Swiftbox's hardware.

Fitted to the first-person sleeve (render/fpRig.ts: a 0.06 m square box), the band 1 mm clear of it.
Origin on the forearm's axis at the watch's middle; +X along the arm toward the hand, Y across,
+Z out of the back of the wrist, where the face is.

The screen (material `pulse_screen`, role `pulse_screen`: the client draws the live face on it) is a
flat rectangle facing +Z at z 0.047, 0.033 m along x by 0.027 m across y, centered on the origin's
x and y: map it by its bounds."""
import math

import kit
import materials as M

HALF = 0.031  # the sleeve's half-size plus clearance


def rounded(hx, hy, r, k=3):
    """A rounded rectangle in plan, counterclockwise: half-sizes hx, hy, corner radius r."""
    pts = []
    for cx, cy, a0 in ((hx - r, hy - r, 0.0), (-hx + r, hy - r, 0.5 * math.pi), (-hx + r, -hy + r, math.pi), (hx - r, -hy + r, 1.5 * math.pi)):
        for i in range(k + 1):
            a = a0 + 0.5 * math.pi * i / k
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def band(col, w=0.011, t=0.003, r=0.009):
    """The strap round the wrist: a rounded square loop in the y-z plane, w either side of x 0."""
    ring = [(y, z) for y, z in rounded(HALF + t, HALF + t, r)]
    rings = [[(x, y, z) for y, z in ring] for x in (-w, w)]
    v, f = kit.loft(rings, cap0=False, cap1=False)
    ob = kit.recalc(kit.mesh("band", v, f, col, M.get("pulse_band"), smooth=True, sharp=60))
    m = ob.modifiers.new("Solid", 'SOLIDIFY')
    m.thickness, m.offset = t, -1.0
    return ob


def swift_pulse(col):
    navy, amber, black = M.get("navy"), M.get("amber"), M.get("trim")
    z0 = HALF + 0.003
    out = [band(col)]
    # The keeper loop under the wrist, and the pin through it.
    out.append(kit.box("keeper", -0.012, 0.012, -0.007, 0.007, -z0 - 0.003, -z0 + 0.0005, col, M.get("pulse_band"), bev=0.0015))
    out.append(kit.box("pin", -0.0125, 0.0125, -0.0015, 0.0015, -z0 - 0.0035, -z0 - 0.002, col, amber))
    # The case: a rounded block on the band, an orange ring round its waist, bezel and screen.
    out.append(kit.plan_prism("case", rounded(0.021, 0.018, 0.0065), z0 - 0.001, z0 + 0.012, col, navy, bev=0.0018))
    out.append(kit.plan_prism("accent", rounded(0.0214, 0.0184, 0.0067), z0 + 0.003, z0 + 0.0045, col, amber))
    out.append(kit.plan_prism("bezel", rounded(0.0195, 0.0165, 0.0055), z0 + 0.012, z0 + 0.0135, col, black, bev=0.0006))
    out.append(kit.plan_prism("screen", rounded(0.0165, 0.0135, 0.004), z0 + 0.0135, z0 + 0.0137, col, M.get("pulse_screen")))
    # Crown and button on the hand side of the case's right edge (+X toward the hand, -Y).
    out.append(kit.lathe("crown", [(0.0, 0.0), (0.0, 0.0034), (0.0032, 0.0034), (0.0036, 0.0)], col, amber, n=10, axis='Y',
                         at=(0.006, -0.0184 - 0.0002, z0 + 0.0065)))
    out.append(kit.box("button", -0.011, -0.004, -0.0196, -0.0182, z0 + 0.004, z0 + 0.008, col, amber, bev=0.0006))
    # The heart-rate sensor's dome under the case, against the wrist (seen when the watch is off).
    out.append(kit.lathe("sensor", [(0.0, 0.0), (0.0, 0.009), (-0.0015, 0.0075), (-0.002, 0.0)], col, black, n=12, axis='Z', at=(0, 0, z0 - 0.001)))
    return out


MODELS = {"swift_pulse": swift_pulse}
