import assert from 'node:assert/strict';
import { materialKey, ROAD_MATERIALS } from '../tools/source_city_materials.mjs';
for (const [surface, expected] of Object.entries({asphalt:'asphalt', concrete:'concrete', 'concrete:plates':'concrete', paved:'paved', paving_stones:'pavers', gravel:'gravel', ground:'dirt', unknown:'unknown'})) {
  assert.equal(materialKey({surface}), expected);
  assert(ROAD_MATERIALS[expected]);
}
for (const highway of ['footway', 'track', 'path', 'residential']) {
  assert.equal(materialKey({highway, surface:'unknown'}), 'unknown');
}
assert.equal(materialKey({highway:'construction', surface:'asphalt'}), 'construction');
assert.notEqual(ROAD_MATERIALS.concrete.color, ROAD_MATERIALS.asphalt.color);
assert.notEqual(ROAD_MATERIALS.paved.color, ROAD_MATERIALS.asphalt.color);
console.log('Source-city surface families PASS (no asphalt/dirt assumptions)');
