// The city as drawn: generated from its seed, and everything standing in it (streets, buildings,
// water, the railway, shopfronts, interiors). Built once: the front end's backdrop (front/backdrop.ts)
// shows it behind the menus, and the game takes it over when you join (game/game.ts), so going in
// doesn't build the city a second time.
import { CityMap, generateCity } from '../../shared/world/city';
import type { City } from '../../shared/world/cityTypes';
import { StaticWorld } from '../../shared/world/collision';
import { atmsOf } from '../../shared/world/atms';
import { raisedPavements, streetLift } from '../../shared/world/pavement';
import { installGroundLift, installTerrain } from '../../shared/world/terrain';
import { installWays } from '../../shared/world/ways';
import { RULES } from '../../shared/packs';
import { addAtms } from './atms';
import { buildFuelTanks, JetBridges } from './airportView';
import { CityMeshes } from './cityMeshes';
import { frozen } from './freeze';
import { GameTables } from './gameTables';
import { GasStations } from './gasStations';
import { Graffiti } from './graffiti';
import { Ground } from './ground';
import { Gulls } from './gulls';
import { Interiors } from './interiors';
import { RailwayView } from './railway';
import { Stage } from './scene';
import { Storefronts } from './storefronts';
import { Tumbleweeds } from './tumbleweeds';
import { Water } from './water';

export interface CityScene {
  seed: number;
  city: City;
  map: CityMap;
  statics: StaticWorld;
  stage: Stage;
  ground: Ground;
  tumbleweeds: Tumbleweeds;
  gulls: Gulls;
  meshes: CityMeshes;
  railway: RailwayView;
  water: Water;
  storefronts: Storefronts;
  gas: GasStations;
  interiors: Interiors;
  jetBridges: JetBridges;
}

export function buildCityScene(seed: number, canvas: HTMLCanvasElement): CityScene {
  const city = generateCity(seed);
  installWays(city.ways);
  installTerrain(city.terrain);
  const map = new CityMap(city);
  // The road a kerb's height below the land (world/pavement.ts): everything on it stands on it, the
  // street props and trees built just below included.
  installGroundLift(raisedPavements(map) ? (x, y) => streetLift(map, x, y) : null);
  const stage = new Stage(canvas);
  const scene = stage.scene;
  // What never moves is frozen out of the per-frame matrix walk (render/freeze.ts); trains,
  // tumbleweeds, water and the rooms keep theirs.
  const meshes = frozen(scene, () => new CityMeshes(scene, city));
  const built: CityScene = {
    seed, city, map, statics: new StaticWorld(city), stage, meshes,
    ground: new Ground(scene, map, stage.renderer),
    tumbleweeds: new Tumbleweeds(scene, map),
    gulls: new Gulls(scene, city),
    railway: new RailwayView(scene, city, (x, y) => map.isWater(x, y)),
    water: new Water(scene, map),
    storefronts: frozen(scene, () => new Storefronts(scene, city)),
    gas: frozen(scene, () => new GasStations(scene, city)),
    interiors: new Interiors(scene, city, new GameTables(scene, city)),
    jetBridges: new JetBridges(scene, city),
  };
  frozen(scene, () => {
    addAtms(scene, atmsOf(city));
    buildFuelTanks(scene, city);
    if (RULES.graffiti) new Graffiti(scene, city, meshes.graffitiSpots);
  });
  return built;
}
