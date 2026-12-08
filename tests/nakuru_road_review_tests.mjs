import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateNakuruRoadReview} from '../tools/source_road_construction.mjs';
const data=JSON.parse(fs.readFileSync('data/sources/nakuru_road_review.json'));
const receipt=JSON.parse(fs.readFileSync('data/sources/nakuru_source_view.json'));
const manifest={city:{id:'nakuru'},sourceReceipt:receipt,roadRendering:{'grade-separated-ways-not-rendered':24}};
const before=JSON.stringify(data);
assert.equal(validateNakuruRoadReview(data,manifest),data);
assert.deepEqual(data.counts,{deferredRoadWays:24,constructionTaggedRoadWays:0});
assert.ok(data.records.some(r=>r.name==='Old Nairobi Road'));
assert.ok(data.records.every(r=>r.renderStatus==='grade-deferred-camera-only'));
assert.equal(JSON.stringify(data),before);
assert.throws(()=>validateNakuruRoadReview(data,{...manifest,city:{id:'nairobi'}}));
assert.throws(()=>validateNakuruRoadReview(data,{...manifest,sourceReceipt:{...receipt,xmlSha256:'stale'}}));
assert.throws(()=>validateNakuruRoadReview({...data,records:data.records.slice(1)},manifest));
assert.throws(()=>validateNakuruRoadReview({...data,geometryAdded:true},manifest));
for(const change of [{anchorNodeId:-1},{latLon:[NaN,36]},{latLon:[90,0]},{renderStatus:'eligible-source-fragment-review-only'},{name:'Guessed name'},{tags:{highway:'trunk'}},{nodeIds:[-1,2]},{sourceId:'relation/1'}]){
 const bad=structuredClone(data);Object.assign(bad.records[0],change);assert.throws(()=>validateNakuruRoadReview(bad,manifest));
}
console.log('PASS Nakuru grade review: 24 exact source ways, zero construction-tagged highway ways (not live status), immutable evidence, no cross-city relabeling, invalid anchors/tags/coordinates/render policies rejected.');
