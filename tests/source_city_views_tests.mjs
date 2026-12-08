import assert from 'node:assert/strict';
import {isPath,streetPose,validateFurnishings} from '../tools/source_city_views.mjs';
for(const highway of ['footway','steps','path','cycleway','pedestrian'])assert.equal(isPath({highway}),true);
assert.equal(isPath({highway:'residential'}),false);
const road={sourceId:'way/1',nodeIds:[1,2,3,4],points:[[0,0],[0,0],[10,0],[10,20]]},before=JSON.stringify(road),pose=streetPose(road,[10,15]);
assert.deepEqual(pose.position,[10,1.7,-5]);assert.deepEqual(pose.target,[10,1.7,-15]);assert.deepEqual(pose.nodeIds,[3,4]);assert.equal(pose.sourceId,'way/1');assert.equal(pose.collision,false);assert.equal(streetPose({points:[[0,0],[1,0]],nodeIds:[1,2]}),null);assert.equal(streetPose(null),null);assert.equal(JSON.stringify(road),before);
const receipt={id:'test',commit:'pin',xmlSha256:'xml',compressedSha256:'gzip'},manifest={sourceReceipt:receipt,tiles:[{id:'x0_y0'}]};
const record={sourceId:'node/1',anchorNodeId:1,latLon:[0,36],tileId:'x0_y0',kind:'bench',name:'',tags:{amenity:'bench'},renderStatus:'illustrative-form',dimensionsStatus:'illustrative-not-surveyed',orientationStatus:'illustrative-not-source-bearing',collision:false};
const data={schemaVersion:1,kind:'source-city-furnishings',manifestSha256:'digest',sourceReceipt:receipt,navigationReady:false,constructionReady:false,counts:{bench:1},records:[record]};
assert.equal(validateFurnishings(data,manifest,'digest'),data);
for(const mutate of [d=>d.manifestSha256='stale',d=>d.sourceReceipt.id='other',d=>d.records[0].tags.amenity='shelter',d=>d.records[0].tags.bridge='yes',d=>d.records[0].renderStatus='surveyed',d=>d.records[0].collision=true,d=>d.records[0].latLon[0]=NaN,d=>d.records[0].tileId='other',d=>d.counts.bench=2,d=>d.records.push(d.records[0])]){const clone=structuredClone(data);mutate(clone);assert.throws(()=>validateFurnishings(clone,manifest,'digest'));}
const reference=structuredClone(data);reference.records[0].tags={highway:'crossing'};reference.records[0].kind='crossing';reference.records[0].renderStatus='reference-symbol';reference.counts={crossing:1};validateFurnishings(reference,manifest,'digest');reference.records[0].renderStatus='illustrative-form';assert.throws(()=>validateFurnishings(reference,manifest,'digest'));
console.log('PASS source-edge street camera / path classification, degenerate-edge fallback, immutable inputs, furniture identity/count/tag/grade/form/position validation and reference-only crossing policy.');
