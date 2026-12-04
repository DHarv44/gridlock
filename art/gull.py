"""A herring gull, in the parts the client moves (render/gulls.ts): about 0.6 m long, 1.4 m across
the wings. Blender X is forward, Z up, the body's middle at the origin.
  gull_body  the white body and head, the yellow bill, the tail fanned behind
  gull_wing  the left wing from its root at the origin out along +Y: gray, its tip black (the client
             mirrors it for the right, flaps it about X, and folds it back along the body perched)
  gull_legs  pink legs and feet under the body, for a gull standing"""
import kit
import materials as M


def body(col):
    white = M.get("fs_gull")
    out = [kit.lathe("body", [(-0.27, 0.0), (-0.2, 0.04), (-0.05, 0.075), (0.08, 0.068), (0.15, 0.04), (0.17, 0.0)], col, white, n=8, axis='X')]
    out.append(kit.lathe("head", [(0.13, 0.0), (0.15, 0.04), (0.21, 0.042), (0.26, 0.0)], col, white, n=8, axis='X', at=(0.0, 0.0, 0.05)))
    out.append(kit.lathe("bill", [(0.25, 0.014), (0.31, 0.009), (0.33, 0.0)], col, M.get("fs_beak"), n=5, axis='X', at=(0.0, 0.0, 0.045)))
    out.append(kit.plan_prism("tail", [(-0.24, -0.035), (-0.36, -0.06), (-0.37, 0.0), (-0.36, 0.06), (-0.24, 0.035)], -0.008, 0.008, col, white))
    # The gray mantle over the back, where the wings meet it.
    out.append(kit.plan_prism("mantle", [(0.08, -0.05), (0.08, 0.05), (-0.2, 0.035), (-0.2, -0.035)], 0.06, 0.07, col, M.get("fs_gull_back")))
    return out


def wing(col):
    grey, tip = M.get("fs_gull_back"), M.get("fs_gull_tip")
    inner = [(0.06, 0.0), (0.04, 0.35), (0.004, 0.5), (-0.136, 0.5), (-0.12, 0.3), (-0.08, 0.0)]
    outer = [(0.004, 0.5), (-0.04, 0.68), (-0.14, 0.55), (-0.136, 0.5)]
    return [kit.plan_prism("wing", inner, -0.008, 0.008, col, grey), kit.plan_prism("tip", outer, -0.007, 0.007, col, tip)]


def legs(col):
    pink = M.get("fs_gull_leg")
    out = []
    for s in (-1, 1):
        out.append(kit.tube("leg", [(-0.02, s * 0.03, -0.04), (-0.01, s * 0.035, -0.2)], 0.008, col, pink, n=4))
        out.append(kit.plan_prism("foot", [(-0.03, s * 0.035), (0.05, s * 0.06), (0.05, s * 0.01)], -0.2, -0.195, col, pink))
    return out
