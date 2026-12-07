// Boot: installs the universe's packs and browser assets, and only then loads the front end and
// game, whose modules read the packs when they load. Players always get the default (Bayhaven);
// ?u=id loads another, for development.
import { installUniverse } from '../shared/packs';
import { DEFAULT_UNIVERSE, isUniverse, loadUniverse } from '../universes';
import { loadClientAssets } from '../universes/client';
import { setAssets } from './assets';

void (async () => {
  const asked = new URLSearchParams(location.search).get('u');
  const id = isUniverse(asked) ? asked : DEFAULT_UNIVERSE.id;
  const [u, assets] = await Promise.all([loadUniverse(id), loadClientAssets(id)]);
  installUniverse(u);
  setAssets(assets);
  await import('./lobby');
})().catch((error: unknown) => {
  console.error('The front end could not start', error);
  const loading = document.getElementById('loading')!;
  loading.textContent = 'Gridlock could not start. Reload the page to try again.';
  loading.hidden = false;
});
