import assert from 'node:assert/strict';
import fs from 'node:fs';
import {waterWidth,waterRibbon,loadedWaterways} from '../tools/source_waterways.mjs';
import {advanceSkyTime,birdPose,ATMOSPHERE_POLICY} from '../tools/source_atmosphere.mjs';
const feature={kind:'waterway',sourceId:'way/123',tags:{waterway:'river',width:'8 m',name:'Test reach'},points:[[1,2],[1,2],[4,6],[9,6]]},before=JSON.stringify(feature),r=waterRibbon(feature);
assert.equal(JSON.stringify(feature),before);assert.equal(r.width.metres,8);assert.equal(r.width.status,'source-width-tag-unverified');assert.equal(r.positions.length,36);assert.equal(r.uvs.length,24);
// Opposite displayed edges average to each original centerline endpoint, without joins.
for(const [base,points]of [[0,[[1,2],[4,6]]],[18,[[4,6],[9,6]]]]){
 for(const [offset,expected]of [[0,points[0]],[6,points[1]]]){
  const a=base+offset,b=base+(offset===0?3:12);
  assert.ok(Math.abs((r.positions[a]+r.positions[b])/2-expected[0])<1e-12);
  assert.ok(Math.abs(-(r.positions[a+2]+r.positions[b+2])/2-expected[1])<1e-12);
 }
}
for(const width of ['20 ft','bad','99999','-2','0','8;9'])assert.equal(waterWidth({...feature,tags:{width}}).status,'illustrative-display-width-not-bank');
assert.equal(waterWidth({...feature,tags:{waterway:'stream'}}).metres,1.3);
assert.equal(loadedWaterways([{summary:{id:'tile'},data:{details:[feature,{kind:'tree',points:[[0,0]]}]}}])[0].key,'tile:way/123');
assert.equal(advanceSkyTime(3,200),3.05);assert.equal(advanceSkyTime(3,.03,{motion:false}),3);assert.equal(advanceSkyTime(3,.03,{hidden:true}),3);assert.equal(advanceSkyTime(3,NaN),3);assert.equal(advanceSkyTime(3,-2),3);
for(let i=0;i<24;i++){assert.deepEqual(birdPose(i,10),birdPose(i,10));assert.ok(Object.values(birdPose(i,1e6)).every(Number.isFinite));assert.ok(birdPose(i,0).y>=140);}
assert.equal(ATMOSPHERE_POLICY.cloudStatus,'procedural-not-live');assert.equal(ATMOSPHERE_POLICY.birdCount,24);
const evidence=JSON.parse(fs.readFileSync('data/sources/nairobi_authority_evidence.json'));assert.equal(evidence.geometryAccepted,false);assert.equal(evidence.sources.length,6);assert.equal(evidence.referenceViews.length,7);assert.ok(evidence.referenceViewStatus.includes('Camera-only'));
for(const source of evidence.sources){assert.equal(new URL(source.url).protocol,'https:');assert.ok(source.geometryGap.length>50);}
assert.deepEqual(evidence.referenceViews[0].latLon,[-1.2788632,36.8219819]);
console.log('PASS source rivers/sky: original waterway anchors/segments immutable, honest width provenance, bounded deterministic birds, pause/reduced-motion clock, six authority/data reviews and seven camera-only proposal references.');
