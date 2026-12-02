import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { inviteRows } from '../src/client/hud/inviteLinks';
import { publicOrigin } from '../src/server/invites';
import { hostScope, type InviteAddresses } from '../src/shared/invites';

for (const name of ['localhost', 'host.localhost', '127.2.3.4', '[::1]', '::ffff:127.0.0.1', '[::ffff:7f00:1]', '0.0.0.0'])
  assert.equal(hostScope(name), 'loopback', name);
for (const name of ['travis-pc', 'gridlock.local', 'room.home.arpa', '192.168.1.2', '172.31.4.1', '10.2.3.4', '100.65.1.2', '[fd00::1]'])
  assert.equal(hostScope(name), 'lan', name);
assert.equal(publicOrigin('https://play.example.com:444/'), 'https://play.example.com:444');
for (const value of ['localhost', 'http://127.0.0.1', 'http://[::ffff:c0a8:101]', 'file:///game', 'https://user:password@play.example.com', 'https://play.example.com/path'])
  assert.equal(publicOrigin(value), undefined, value);

async function links(origin: string, addresses: InviteAddresses) {
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { origin } });
  globalThis.fetch = async () => Response.json(addresses);
  const rows = inviteRows('TFNK', 'redrock');
  rows();
  await setImmediate();
  return rows().filter(row => row.onClick).map(row => row.sub);
}
const lan = [{ adapter: 'Wi-Fi', host: '192.168.1.8' }];
const internet = 'https://play.example.com:444';
const room = '/?u=redrock#TFNK';
assert.deepEqual(await links('http://localhost:5229', { sharing: 'ready', publicOrigin: internet, lan }),
  ['http://192.168.1.8:5229' + room, internet + room]);
assert.deepEqual(await links('http://[::1]:5228', { sharing: 'off', lan: [{ adapter: 'en0', host: '[fd00::9]' }] }),
  ['http://[fd00::9]:5228' + room]);
assert.deepEqual(await links('http://192.168.1.8:5228', { sharing: 'off', lan: [] }), ['http://192.168.1.8:5228' + room]);
assert.deepEqual(await links('http://localhost:5228', { sharing: 'failed', lan: [] }), []);
assert.deepEqual(await links(internet, { sharing: 'off', lan: [] }), [internet + room]);
console.log('Localhost, LAN, public, IPv6, development port and unavailable invite routes passed.');
