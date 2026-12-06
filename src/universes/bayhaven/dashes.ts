// Each Bayhaven vehicle's dash (VehicleSpec.dash): what kind it is. Listed, your phone rides on it
// on its side (client hud/phone.ts landscape). Not listed: no dash to put it on (a trailer).
export const DASHES: Record<string, string> = {
  // Everyday cars: a small head unit in the cheap ones, a wide one in the rest.
  compact: 'economy', hatchback: 'economy', minivan: 'economy',
  sedan: 'standard', wagon: 'standard', coupe: 'standard',
  // Fast and flash.
  sports: 'sport', roadster: 'sport', supercar: 'hyper', limo: 'luxury',
  muscle: 'classic', lowrider: 'classic',
  // Off-road and trucks.
  pickup: 'utility', dually: 'utility', horse_rig: 'utility', goose_rig: 'utility', suv: 'utility', monster: 'utility',
  // Working vehicles.
  taxi: 'cab', icecream: 'vendor', bus: 'transit', metro: 'transit',
  van: 'fleet', boxtruck: 'fleet', swiftbox_van: 'fleet', swiftbox_truck: 'fleet',
  semi: 'trucker', semi_cab: 'trucker', garbage: 'trucker', towtruck: 'trucker', wrecker: 'trucker', yardtractor: 'trucker',
  plow: 'trucker', sweeper: 'fleet',
  // Services.
  police: 'mdt', police_suv: 'mdt', federal: 'mdt', swat: 'mdt',
  ambulance: 'rescue', firetruck: 'rescue',
  jeep: 'military', army_truck: 'military', tank: 'military', humvee: 'military', humvee_gun: 'military', mrap: 'military', mrap_gun: 'military',
  // Two wheels and small boats: a phone clamped to the bars.
  streetbike: 'moto', dirtbike: 'moto', chopper: 'moto', police_bike: 'moto', skiff: 'moto',
  speedboat: 'marine', cruiser: 'marine', trawler: 'marine', lobster_boat: 'marine',
  heli_police: 'avionics', heli_news: 'avionics', heli_civil: 'avionics', gunship: 'avionics',
};
