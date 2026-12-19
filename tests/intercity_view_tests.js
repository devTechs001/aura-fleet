'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const core=require('../tools/intercity_view_core.js');
function fixture(){
  const geometryParts=[[[36,-1],[36.01,-1]],[[36.02,-1],[36.03,-1]]];
  const corridor={id:'ab',drivable:false,navigationReady:false,admittedToStudyGraph:true,geometryParts,gapCount:1,gaps:[{fromLonLat:[36.01,-1],toLonLat:[36.02,-1],connectorAdded:false}],reviewAnchors:[{name:'A',lonLat:[36,-1]}]};
  return {kind:'intercity-source-gap-review',drivable:false,navigationReady:false,connectorsAdded:0,corridors:[corridor],network:{drivable:false,cities:[{id:'a',name:'A',originLatLon:[-1,36]},{id:'b',name:'B',originLatLon:[-1,36.03]}],pairs:[{cities:['a','b'],drivable:false,navigationReady:false,chains:[{drivable:false,navigationReady:false,directionAccessVerified:false,legs:[{corridorId:'ab',reversed:false}]}]}]}};
}
let tests=0;
function test(name,fn){fn();tests++;console.log('PASS '+name);}
test('regional projection uses kilometres, east/north order',()=>{const a=core.project([37.5,-1.8]),b=core.project([37.5,-.8]);assert.deepEqual(a,[0,0]);assert.ok(Math.abs(b[1]-111.195)<.001);});
test('parts stay separate with original order and without mutation',()=>{const r=fixture(),before=JSON.stringify(r);core.validate(r);const p=core.parts(r,['ab']);assert.equal(p.length,2);assert.deepEqual(p.map(x=>x.partIndex),[0,1]);p[0].points[0][0]=0;assert.equal(JSON.stringify(r),before);});
test('3D line segments never connect across parts',()=>{const p=core.parts(fixture(),['ab']),v=Array.from(core.segments(p));assert.equal(v.length,12);assert.equal(v[0],Math.fround(p[0].points[0][0]));assert.equal(v[6],Math.fround(p[1].points[0][0]));assert.equal(v[5],Math.fround(-p[0].points[1][1]));});
test('zero geometry remains zero geometry',()=>{assert.equal(core.segments([]).length,0);assert.deepEqual(core.parts(fixture(),['missing']),[]);assert.deepEqual(core.bounds([]),[-250,-280,280,300]);});
test('boundary markers use only original gap endpoints',()=>{assert.deepEqual(core.gapPoints(fixture(),['ab']),[[36.01,-1],[36.02,-1]].map(core.project));});
test('city markers prefer mapped anchors and label origin fallback',()=>{const cities=core.cityPoints(fixture());assert.match(cities[0].locationStatus,/Pinned settlement/);assert.match(cities[1].locationStatus,/Approximate catalogue/);});
test('rejects driving claims, geometry corruption and fabricated boundary markers',()=>{
  const mutations=[r=>r.drivable=true,r=>r.connectorsAdded=1,r=>r.network.drivable=true,r=>r.corridors[0].navigationReady=true,r=>r.corridors[0].geometryParts[0][0]=[0,0],r=>r.corridors[0].geometryParts[0][0]=[36,NaN],r=>r.corridors[0].gaps[0].connectorAdded=true,r=>r.corridors[0].gaps[0].fromLonLat=[36.5,-1],r=>r.network.pairs[0].chains[0].directionAccessVerified=true,r=>r.corridors[0].admittedToStudyGraph=false,r=>r.network.cities.push({...r.network.cities[0]})];
  for(const mutate of mutations){const r=fixture();mutate(r);assert.throws(()=>core.validate(r));}
});
const file='data/generated/intercity_review/review.json';
if(fs.existsSync(file))test('real 15-study report: 324 parts, exact segment counts, all 21 pairs',()=>{
  const r=core.validate(JSON.parse(fs.readFileSync(file))),p=core.parts(r,r.corridors.map(c=>c.id));assert.equal(p.length,324);assert.equal(r.network.pairs.length,21);assert.equal(core.cityPoints(r).length,7);assert.equal(core.segments(p).length/6,p.reduce((n,p)=>n+p.points.length-1,0));assert.equal(core.gapPoints(r,r.corridors.map(c=>c.id)).length,622);
});
console.log(`${tests} intercity geometry tests passed`);
