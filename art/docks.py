"""The docks (street audit T2): an ISO 20 ft shipping container, drawn by the client in place of the
container yards' boxes (render/containerModels.ts), each in its yard colour (material `ct_paint`, role
`paint`).

The container stands at the origin on the ground, its length along +X, Z up: 6.06 m long, 2.44 m wide,
2.59 m high. Walls set in between the top and bottom rails, corner posts with steel castings top and
bottom, and the cargo doors at +X with their four locking bars, cam keepers and handles. The
corrugation (walls, roof, ends, doors) is the client's shading, not geometry: there are thousands."""
import kit
import materials as M

L, W, H = 6.06, 2.44, 2.59
X0, X1, Y = -L / 2, L / 2, W / 2


def container(col):
    paint, steel = M.get("ct_paint"), M.get("st_galv")
    out = []
    # The box, set in from the rails. Its corrugation (walls, roof, ends, doors) is shading: the
    # client's container material ripples the normals, so 2,000-odd containers stay cheap.
    out.append(kit.box("walls", X0 + 0.04, X1 - 0.04, -Y + 0.03, Y - 0.03, 0.15, H - 0.05, col, paint))
    # Top and bottom side rails, end rails.
    for y0, y1 in ((-Y, -Y + 0.1), (Y - 0.1, Y)):
        out.append(kit.box("toprail", X0, X1, y0, y1, H - 0.12, H, col, paint))
        out.append(kit.box("botrail", X0, X1, y0, y1, 0.0, 0.16, col, paint))
    for x0, x1 in ((X0, X0 + 0.12), (X1 - 0.12, X1)):
        out.append(kit.box("endtop", x0, x1, -Y, Y, H - 0.2, H, col, paint))
        out.append(kit.box("endbot", x0, x1, -Y, Y, 0.0, 0.18, col, paint))
    # Corner posts, with castings (the twistlock holes' blocks) at all eight corners.
    for x in (X0, X1 - 0.16):
        for y in (-Y, Y - 0.16):
            out.append(kit.box("post", x, x + 0.16, y, y + 0.16, 0.0, H, col, paint))
            for z0, z1 in ((0.0, 0.12), (H - 0.12, H)):
                out.append(kit.box("casting", x - 0.005, x + 0.165, y - 0.005, y + 0.165, z0, z1, col, steel))
    # Doors (+X): two leaves meeting in the middle, two locking bars each with their handles.
    out.append(kit.box("seam", X1 - 0.04, X1 + 0.01, -0.012, 0.012, 0.18, H - 0.2, col, M.get("st_liner")))
    for side in (-1, 1):
        for bar in (0.2, 0.47):
            y = side * bar
            out.append(kit.box("bar", X1 + 0.015, X1 + 0.05, y - 0.018, y + 0.018, 0.12, H - 0.1, col, steel))
            out.append(kit.box("keeper", X1 + 0.0, X1 + 0.06, y - 0.04, y + 0.04, 0.12, 0.2, col, steel))
            out.append(kit.box("keeper", X1 + 0.0, X1 + 0.06, y - 0.04, y + 0.04, H - 0.18, H - 0.1, col, steel))
            h0, h1 = sorted((y - side * 0.02, y + side * 0.22))
            out.append(kit.box("handle", X1 + 0.05, X1 + 0.08, h0, h1, 1.08, 1.12, col, steel))
    # The forklift pockets in the bottom side rails.
    for x in (-1.05, 1.05):
        for y0, y1 in ((-Y - 0.004, -Y + 0.02), (Y - 0.02, Y + 0.004)):
            out.append(kit.box("pocket", x - 0.18, x + 0.18, y0, y1, 0.03, 0.13, col, M.get("st_liner")))
    return out


MODELS = {"container": container}


def build(mid, col):
    return MODELS[mid](col)
