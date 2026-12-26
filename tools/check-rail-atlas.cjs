// Verify atlas connectivity independently of the model timetable and garage.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({window:{}});
for (const script of ['fleet-atlas-data.js','rail-geometry.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',script),'utf8'),context);
}
const { RAIL_GEOMETRY: geo, RAIL_FLEET_ATLAS: atlas } = context.window;
assert.deepEqual(Object.keys(geo.routes).sort(),Object.keys(atlas.ROUTES).sort());
const stations = new Set();
for (const [id, route] of Object.entries(geo.routes)) {
  const { segments, paths, stations: coordinates } = route;
  assert.equal(segments.length,paths.length,id);
  for (const original of atlas.ROUTES[id].stations) assert.ok(coordinates[original.name],original.name);
  segments.forEach((segment,i) => {
    if (i) assert.ok(segment.some(n => segments[0].includes(n)),id+' disconnected branch');
    let prev = -1;
    for (const name of segment) {
      assert.ok(geo.readings[name],name);
      const [lon,lat] = coordinates[name];
      const next = paths[i].findIndex(([x,y],j) => j>prev && lon===x && lat===y);
      assert.ok(next>prev,id+' missing or out of order: '+name);
      stations.add(name);
      prev = next;
    }
  });
}
console.log('Rail atlas: '+Object.keys(geo.routes).length+' routes, '+stations.size+' stations, connected branches PASS');
