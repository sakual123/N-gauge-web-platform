const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const contents = new Map();
const context = {
  window: {}, location: { hostname: 'example.test', port: '' }, TextEncoder,
  crypto: require('node:crypto').webcrypto,
  localStorage: { getItem: key => contents.get(key) ?? null, setItem: (key, data) => contents.set(key, data) }
};
vm.createContext(context);
for (const name of ['garage-store.js', 'collection-store.js']) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../dist', name), 'utf8'), context);
}
const { RAIL_COLLECTION: store, RAIL_GARAGE: garage } = context.window;

(async () => {
  const train = { id: 'old', name: 'KiHa 40', sku: '', price: 0, currency: 'JPY', note: '', purchaseDate: '',
    runs: [{ id: 'old-run', startedAt: '2026-12-10T10:00:00.000Z', minutes: 60, note: '' }] };
  contents.set(garage.key, JSON.stringify(garage.envelope([train])));
  assert.equal((await store.load()).data.garage.trains[0].runs[0].minutes, 60);
  const item = {
    id: 'trade', status: 'paid', name: '789系', sku: '10-001', location: '待取', channel: '车店', note: '',
    orderedOn: '2026-12-10', receivedOn: '', listedOn: '', soldOn: '',
    buyPrice: 250000, paidAmount: 250000, askPrice: null, salePrice: null,
    buyCurrency: 'JPY', saleCurrency: 'CNY', garageId: ''
  };
  await store.update(current => current.trades.push(item));
  await assert.rejects(store.update(current => store.addToGarage(current, item.id)), /到手/);
  assert.equal((await store.load()).data.garage.trains.length, 1);
  const arrival = await store.update(current => {
    current.trades[0].status = 'owned';
    store.addToGarage(current, item.id);
    store.addToGarage(current, item.id);
  });
  assert.equal(arrival.garage.trains.length, 2);
  assert.equal(arrival.garage.trains[0].id, arrival.trades[0].garageId);
  const backup = store.parse(JSON.stringify(arrival));
  await store.update(current => {
    current.trades[0].status = 'sold';
    store.merge(current, backup);
    store.merge(current, store.parse(contents.get(garage.key)));
  });
  const merged = (await store.load()).data;
  assert.equal(merged.trades.length, 1);
  assert.equal(merged.trades[0].status, 'sold');
  assert.equal(merged.garage.trains.length, 2);
  assert.equal(garage.summarize(merged.garage).runs, 1);
  const before = contents.get(store.key);
  await assert.rejects(store.update(current => { current.trades[0].soldOn = '2026-02-30'; }));
  assert.equal(contents.get(store.key), before);
  console.log('Collection legacy migration, garage linkage and combined backup: PASS');
})().catch(error => { console.error(error); process.exitCode = 1; });
