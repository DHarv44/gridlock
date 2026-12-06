"""The countryside east of the city (Artist 3's lane, docs/ARTIST-3.md): one set, `rural`, exported to
src/client/models/rural.glb. Each builder module keeps a MODELS table; new kinds are added at the
END of the table below, so ids already placed keep their order.
  trailers.py   trailer homes for the trailer-park zone
Each model stands on the origin, Z up, its front toward +X (the road or lane it faces)."""
import trailers

MODELS = {**trailers.MODELS}


def build(mid, col):
    return MODELS[mid](col)
