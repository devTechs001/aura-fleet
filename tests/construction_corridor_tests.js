'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),S=require('../tools/south_corridor.js');
const ring=[[-124,-82],[124,-82],[124,82],[-124,82]];
const b={sourceId:'way/1',name:'Fixture',heightM:32,floors:10,footprint:[[200,200],[220,200],[220,220],[200,220]],dimensions:{enclosingLengthM:20}};
const data={schemaVersion:1,mapPlacement:false,navigationReady:false,collision:false,displayAssumptions:{groundCarriagewayWidthM:9,expresswayCarriagewayWidthM:9,expresswayDeckTopM:8,supportPitchM:40},stadium:{sourceId:'way/2',footprint:ring,dimensions:{enclosingAngleDeg:0},sourceUrl:'https://github.com/fixture/source'},buildings:[b],roads:[{sourceId:'way/3',name:'Mombasa Road',points:[[0,200],[100,200]],stationsM:[0,100]},{sourceId:'way/4',name:'Nairobi Expressway',points:[[0,203],[100,203]],stationsM:[0,100]}],roadSource:{url:'https://github.com/fixture/source'},anchors:['airtel','sameer','gm'].map((id,i)=>({id,name:id,point:[1000+i*1000,-1000],positionStatus:'Approximate point only',modelStatus:'Artistic',identityUrl:'https://github.com/fixture/source'}))};
const before=JSON.stringify(data),ribbon=S.ribbon([[0,0],[10,0],[10,10]],9);
assert.equal(ribbon.length,6);for(let i=0;i<3;i++){assert.ok(Math.abs((ribbon[i*2][0]+ribbon[i*2+1][0])/2-[0,10,10][i])<1e-9);assert.ok(Math.abs((ribbon[i*2][1]+ribbon[i*2+1][1])/2-[0,0,10][i])<1e-9);}
for(const [points,width]of [[[],9],[[[0,0],[0,0]],9],[[[0,0],[10,0]],NaN],[[[NaN,0],[10,0]],9]])assert.throws(()=>S.ribbon(points,width));
const model=S.create(T,data);assert.deepEqual(model.inventory,{groundRoads:1,elevatedRoads:1,sourceBuildings:1,referenceLandmarks:3});
const ground=model.layers.ground.children.find(m=>m.userData.sourceId==='way/3'),deck=model.layers.expressway.children.find(m=>m.userData.sourceId==='way/4');
assert.ok(ground&&deck);for(let i=0;i<ground.geometry.attributes.position.count;i++)assert.ok(Math.abs(ground.geometry.attributes.position.getY(i)-.12)<1e-7);
for(let i=0;i<deck.geometry.attributes.position.count;i++)assert.equal(deck.geometry.attributes.position.getY(i),8);
for(const key of ['nyayo','roads','airtel','sameer','gm','overview'])assert.ok(model.targets[key]);
assert.equal(model.layers.buildings.children[0].userData.sourceBuilding.sourceId,'way/1');
assert.ok(model.layers.references.children.filter(m=>m.userData.sourceBuilding).every(m=>m.userData.sourceBuilding.sourceId==='artistic-reference-not-source-footprint'));
model.layers.expressway.visible=false;assert.equal(model.layers.ground.visible,true);assert.equal(JSON.stringify(data),before);
let geometries=0;const all=new Set();model.group.traverse(o=>{if(o.geometry)all.add(o.geometry);});for(const g of all){g.addEventListener('dispose',()=>geometries++);for(const x of g.attributes.position.array)assert.ok(Number.isFinite(x));}
model.group.userData.dispose();model.group.userData.dispose();assert.equal(geometries,all.size);
assert.throws(()=>S.create(T,{...data,mapPlacement:true}));assert.throws(()=>S.create(T,{...data,roads:Array(81).fill(data.roads[0])}));
console.log('PASS: source-centred bounded road ribbons, separate ground/elevated surfaces, independent layers, source/reference identity separation, finite mesh buffers and idempotent shared-resource disposal.');
// Optional CBD extension is independently bounded and must never mutate the southern source.
const frame={referenceLat:-1.3064,referenceLon:36.8255,axes:'metres east/north; renderer x/up/-north'};
const cbdRoad={...data.roads[0],name:'Mombasa Road',tags:{highway:'secondary'},sourceUrl:'https://github.com/fixture/roads'};
const cbd={schemaVersion:1,frame,mapPlacement:false,navigationReady:false,collision:false,roads:[cbdRoad],alignments:[],buildings:[{...b,sourceId:'way/9',tags:{name:'Odeon'}}],stages:['bs','commercial','odeon'].map(id=>({id,point:[0,200],name:id,status:'Reference area only',researchUrl:'https://github.com/fixture/roads'})),junctions:['haile','bunyala','nyayo-junction'].map(id=>({id,point:[0,200],name:id,precision:'No inferred island',sourceIds:['way/3']}))};
const extendedData={...data,frame},extensionBefore=JSON.stringify(cbd),withCbd=S.create(T,extendedData,{cbd});
assert.equal(withCbd.inventory.cbdRoads,1);assert.equal(withCbd.inventory.cbdBuildings,1);assert.equal(withCbd.inventory.supersededSimplified,1);assert.equal(withCbd.inventory.groundRoads,0);
assert.equal(withCbd.layers.cbdRoads.children.filter(m=>m.userData.sourceId==='way/3').length,1,'detailed source replaces the same simplified way ID, not an extra overlapping copy');
for(const key of ['haile','bunyala','nyayo-junction','bs','commercial','odeon'])assert.ok(withCbd.targets[key]);
withCbd.layers.cbdRoads.visible=false;assert.equal(withCbd.layers.expressway.visible,true);assert.equal(JSON.stringify(cbd),extensionBefore);assert.equal(JSON.stringify(data),before);
assert.throws(()=>S.create(T,extendedData,{cbd:{...cbd,frame:{...frame,referenceLat:0}}}));withCbd.group.userData.dispose();withCbd.group.userData.dispose();
console.log('PASS: independent bounded CBD extension, six source-area targets, exact-ID supersession, separate evidence layers and unmodified source arrays.');
