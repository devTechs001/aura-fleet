import assert from 'node:assert/strict';
import {CLOUD_PRESETS,cloudSettings,advanceCloudDrift} from '../tools/source_atmosphere.mjs';
assert.deepEqual(Object.keys(CLOUD_PRESETS),['fair','cumulus','overcast','wispy']);
for(const preset of Object.keys(CLOUD_PRESETS)){const s=cloudSettings({cloudPreset:preset});assert.equal(s.preset,preset);assert.equal(s.coverage,CLOUD_PRESETS[preset].coverage);}
assert.equal(cloudSettings({cloudPreset:'toString'}).preset,'fair');
assert.equal(cloudSettings({cloudSpeed:Infinity}).speed,1);
assert.equal(cloudSettings({cloudCoverage:-10,cloudContrast:4}).coverage,0);
assert.equal(cloudSettings({cloudContrast:4}).contrast,1);
assert.equal(cloudSettings({cloudDirection:-90}).direction,270);
const start={x:1,y:2,evolution:3};
for(const options of [{motion:false},{hidden:true}])assert.deepEqual(advanceCloudDrift(start,1,options),start);
assert.deepEqual(advanceCloudDrift(start,1,{cloudSpeed:0,cloudEvolve:false}),start);
const east=advanceCloudDrift(start,.05,{cloudEvolve:false}),north=advanceCloudDrift(start,.05,{cloudDirection:270});
assert.ok(east.x>start.x);assert.equal(east.y,start.y);assert.equal(east.evolution,3);assert.ok(north.y<start.y);
assert.deepEqual(advanceCloudDrift(start,200,{}),advanceCloudDrift(start,.05,{}));
assert.deepEqual(start,{x:1,y:2,evolution:3});
console.log('PASS cloud presets, bounded settings, integrated travel, independent evolution, pause/hidden and capped resume.');
