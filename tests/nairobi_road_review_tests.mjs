import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateSourceRoadReview,validateNakuruRoadReview,validateConstructionIndex} from '../tools/source_road_construction.mjs';
const data=JSON.parse(fs.readFileSync('data/sources/nairobi_road_review.json'));
const construction=JSON.parse(fs.readFileSync('data/sources/nairobi_road_construction_index.json'));
const receipt=JSON.parse(fs.readFileSync('data/sources/nairobi_upload.json'));
const manifest={city:{id:'nairobi'},sourceReceipt:receipt,roadRendering:{'grade-separated-ways-not-rendered':1011}};
const before=JSON.stringify({data,construction});
assert.equal(validateSourceRoadReview(data,manifest),data);
assert.deepEqual(data.counts,{deferredRoadWays:1011,constructionTaggedRoadWays:5});
assert.ok(data.records.every(r=>r.renderStatus==='grade-deferred-camera-only'));
assert.equal(validateConstructionIndex(construction,receipt),construction);
assert.deepEqual(construction.counts,{sourceTaggedWays:5,eligibleFlatReviewWays:3,gradeDeferredWays:2});
const reviewIds=new Set(data.records.map(r=>r.sourceId));
for(const r of construction.records){
 assert.equal(reviewIds.has(r.sourceId),r.renderStatus==='grade-deferred-camera-only',r.sourceId);
}
assert.ok(reviewIds.has('way/1053752439'));
assert.ok(reviewIds.has('way/43270172'));
assert.equal(JSON.stringify({data,construction}),before);
assert.throws(()=>validateNakuruRoadReview(data,manifest));
for(const wrongCity of ['nakuru','eldoret','kisumu','kakamega']){
 assert.throws(()=>validateSourceRoadReview(data,{...manifest,city:{id:wrongCity}}));
}
assert.throws(()=>validateSourceRoadReview(data,{...manifest,sourceReceipt:{...receipt,id:'nakuru-bbbike-xml'}}));
assert.throws(()=>validateSourceRoadReview(data,{...manifest,sourceReceipt:{...receipt,xmlSha256:'stale'}}));
assert.throws(()=>validateConstructionIndex(construction,{...receipt,id:'kisumu-bbbike-xml'}));
for(const change of [{anchorNodeId:-1},{latLon:[NaN,36.8]},{latLon:[90,0]},{renderStatus:'flat-road'},{name:'Guessed viaduct'},{tags:{highway:'motorway'}},{nodeIds:[-1,2]},{sourceId:'relation/1'}]){
 const bad=structuredClone(data);Object.assign(bad.records[0],change);assert.throws(()=>validateSourceRoadReview(bad,manifest));
}
for(const bad of [{...data,geometryAdded:true},{...data,records:data.records.slice(1)},{...data,records:[...data.records.slice(1),data.records[1]]}])assert.throws(()=>validateSourceRoadReview(bad,manifest));
console.log('PASS: all 1,011 Nairobi grade-deferred ways + 5 construction-tagged ways (3 flat / 2 bridge-or-layer deferred), pinned city/source/count binding, immutable evidence, invalid and cross-city records rejected; no geometry or live construction claims');
