"""The countryside east of the city (Artist 3's lane, docs/ARTIST-3.md): one set, `rural`, exported to
src/client/models/rural.glb. Each builder module keeps a MODELS table; new kinds are added at the
END of the table below, so ids already placed keep their order.
  trailers.py   trailer homes for the trailer-park zone
  farm_barn.py  the farm barn, its loft and roof (walk-in pieces)
  farm_yard.py  silo, grain bin, machine shed
  farmhouse.py  the farmhouse
  farm_fence.py barbed-wire field fence, its corner brace, a tube gate
  corn.py       corn tiles for the seasons, the scarecrow
  junk_cars.py  junkyard wrecks and a crushed car
  junk_yard.py  the junkyard office shack, chain-link fence and gate
Each model stands on the origin, Z up, its front toward +X (the road or lane it faces)."""
import corn
import farm_barn
import farm_fence
import farm_yard
import farmhouse
import junk_cars
import junk_yard
import trailers

MODELS = {**trailers.MODELS, **farm_barn.MODELS, **farm_yard.MODELS, **farmhouse.MODELS, **farm_fence.MODELS, **corn.MODELS,
          **junk_cars.MODELS, **junk_yard.MODELS}


def build(mid, col):
    return MODELS[mid](col)
