import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateSourceRoadReview,validateNakuruRoadReview,validateConstructionIndex} from '../tools/source_road_construction.mjs';
const data=JSON.parse(fs.readFileSync('data/sources/kisumu_road_review.json'));
const construction=JSON.parse(fs.readFileSync('data/sources/kisumu_road_construction_index.json'));
const receipt=JSON.parse(fs.readFileSync('data/sources/kisumu_source_view.json'));
const manifest={city:{id:'kisumu'},sourceReceipt:receipt,roadRendering:{'grade-separated-ways-not-rendered':150}};
const before=JSON.stringify({data,construction});
assert.equal(validateSourceRoadReview(data,manifest),data);
assert.deepEqual(data.counts,{deferredRoadWays:150,constructionTaggedRoadWays:5});
assert.ok(data.records.every(r=>r.renderStatus==='grade-deferred-camera-only'));
assert.equal(validateConstructionIndex(construction,receipt),construction);
assert.deepEqual(construction.counts,{sourceTaggedWays:5,eligibleFlatReviewWays:4,gradeDeferredWays:1});
const bridgeConstruction=construction.records.find(r=>r.sourceId==='way/698714114');
assert.equal(bridgeConstruction.renderStatus,'grade-deferred-camera-only');
assert.ok(data.records.some(r=>r.sourceId==='way/698714114'));
assert.equal(JSON.stringify({data,construction}),before);
assert.throws(()=>validateNakuruRoadReview(data,manifest));
assert.throws(()=>validateSourceRoadReview(data,{...manifest,city:{id:'nakuru'}}));
assert.throws(()=>validateSourceRoadReview(data,{...manifest,city:{id:'eldoret'}}));
assert.throws(()=>validateSourceRoadReview(data,{...manifest,sourceReceipt:{...receipt,xmlSha256:'stale'}}));
assert.throws(()=>validateConstructionIndex(construction,{...receipt,id:'nairobi-upload-xml'}));
for(const change of [{anchorNodeId:-1},{latLon:[NaN,34]},{latLon:[90,0]},{renderStatus:'flat-road'},{name:'Guessed bridge'},{tags:{highway:'trunk'}},{nodeIds:[-1,2]},{sourceId:'relation/1'}]){
 const bad=structuredClone(data);Object.assign(bad.records[0],change);assert.throws(()=>validateSourceRoadReview(bad,manifest));
}
for(const bad of [{...data,geometryAdded:true},{...data,records:data.records.slice(1)},{...data,records:[...data.records.slice(1),data.records[1]]}])assert.throws(()=>validateSourceRoadReview(bad,manifest));
console.log('PASS: all 150 Kisumu grade-deferred ways + 5 construction-tagged ways (4 flat / 1 bridge-deferred), pinned city/source/count binding, immutable evidence, invalid and cross-city records rejected; no geometry or live construction claims');
