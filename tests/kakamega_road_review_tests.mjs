import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateSourceRoadReview,validateNakuruRoadReview} from '../tools/source_road_construction.mjs';
const data=JSON.parse(fs.readFileSync('data/sources/kakamega_road_review.json'));
const receipt=JSON.parse(fs.readFileSync('data/sources/kakamega_source_view.json'));
const manifest={city:{id:'kakamega'},sourceReceipt:receipt,roadRendering:{'grade-separated-ways-not-rendered':669}};
const before=JSON.stringify(data);
assert.equal(validateSourceRoadReview(data,manifest),data);
assert.deepEqual(data.counts,{deferredRoadWays:669,constructionTaggedRoadWays:0});
assert.ok(data.records.every(r=>r.renderStatus==='grade-deferred-camera-only'));
assert.equal(JSON.stringify(data),before);
assert.throws(()=>validateNakuruRoadReview(data,manifest));
assert.throws(()=>validateSourceRoadReview(data,{...manifest,city:{id:'kisumu'}}));
assert.throws(()=>validateSourceRoadReview(data,{...manifest,sourceReceipt:{...receipt,xmlSha256:'stale'}}));
for(const change of [{anchorNodeId:-1},{latLon:[NaN,34]},{latLon:[90,0]},{renderStatus:'flat-road'},{name:'Guessed bridge'},{tags:{highway:'trunk'}},{nodeIds:[-1,2]},{sourceId:'relation/1'}]){
 const bad=structuredClone(data);Object.assign(bad.records[0],change);assert.throws(()=>validateSourceRoadReview(bad,manifest));
}
for(const bad of [{...data,geometryAdded:true},{...data,records:data.records.slice(1)},{...data,records:[...data.records.slice(1),data.records[1]]}])assert.throws(()=>validateSourceRoadReview(bad,manifest));
console.log('PASS: all 669 Kakamega grade-deferred ways, pinned city/source/count binding, immutable evidence, invalid and cross-city records rejected; no geometry or live construction claims');
