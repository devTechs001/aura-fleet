import assert from 'node:assert/strict';
import { grassPlacements, inside, segmentDistance, tileLandmarkKind, roundaboutIsland, validateCityPolish, disposePolish, setPolishPresentation, loadPolishTextures } from '../tools/source_city_polish.mjs';
import { setSurfaceTextureLibrary, surfaceMaterial, surfacePolishUniform } from '../tools/source_city_materials.mjs';
const square = [[0,0],[30,0],[30,30],[0,30],[0,0]];
assert(inside([15,15],square));assert(!inside([40,15],square));
assert.equal(segmentDistance([5,3],[0,0],[10,0]),3);
assert.equal(segmentDistance([0,3],[0,0],[0,0]),3);
const tile={details:[{kind:'green',sourceId:'way/5',tags:{landuse:'grass'},points:square}],buildings:[{footprint:[[3,3],[12,3],[12,12],[3,12]]}],roads:[{widthM:4,points:[[20,0],[20,30]]}]};
const before=JSON.stringify(tile),rows=grassPlacements(tile,100);
assert(rows.length>0&&rows.length<=100);assert.deepEqual(rows,grassPlacements(tile,100));assert.equal(JSON.stringify(tile),before);
for(const r of rows){assert(inside([r.x,r.y],square));assert(!inside([r.x,r.y],tile.buildings[0].footprint));assert(Math.abs(r.x-20)>=2.45);assert(r.height>=.09&&r.height<=.34);}
assert.equal(grassPlacements({...tile,details:tile.details.map(d=>({...d,tags:{natural:'wood'}}))}).length,0,'No invented grass in woodland');
assert.equal(grassPlacements(tile,0).length,0);
assert.equal(tileLandmarkKind('nairobi',{sourceId:'way/1579741701',tags:{wikidata:'Q4384864'}}),'times');
assert.equal(tileLandmarkKind('mombasa',{sourceId:'way/1579741701',tags:{wikidata:'Q4384864'}}),null);
assert.equal(tileLandmarkKind('nairobi',{sourceId:'way/1579741701',tags:{wikidata:'wrong'}}),null);
const loop={points:square,widthM:6};assert(roundaboutIsland(loop).radius<11);
assert.equal(roundaboutIsland(loop,[square]),null);
assert.equal(roundaboutIsland({...loop,widthM:60}),null);
const receipt={id:'nairobi-upload-xml',commit:'synthetic',compressedSha256:'synthetic',xmlSha256:'synthetic'};
const manifest={city:{id:'nairobi'},sourceReceipt:receipt};
const data={kind:'source-city-visual-polish',schemaVersion:1,city:'nairobi',manifestSha256:'synthetic',sourceReceipt:receipt,navigationReady:false,collision:false,landmarks:[],roundabouts:[]};
assert.equal(validateCityPolish(data,manifest,'synthetic'),data);
for(const change of [{manifestSha256:'stale'},{collision:true},{city:'nakuru'},{sourceReceipt:{...receipt,commit:'wrong'}},{landmarks:[{sourceId:'invalid'}]}])assert.throws(()=>validateCityPolish({...data,...change},manifest,'synthetic'));
const round={type:'roundabout',sourceId:'way/1',grid:[0,0],originLatLon:[-1,36],ownerBounds:square,points:square,nodeIds:[1,2,3,4,1],widthM:6,islandStatus:'inscribed-visual-estimate-not-source-boundary'};
assert.equal(validateCityPolish({...data,roundabouts:[round]},manifest,'synthetic').roundabouts.length,1);
assert.throws(()=>validateCityPolish({...data,roundabouts:[{...round,nodeIds:[1,2,3,4,5]}]},manifest,'synthetic'));
let geometries=0,instances=0;const geometry={dispose(){geometries++;}},a={isInstancedMesh:true,dispose(){instances++;},geometry};
disposePolish({removeFromParent(){},traverse(fn){fn(a);fn({geometry});}});assert.equal(geometries,1);assert.equal(instances,1);
const grass={userData:{polishCover:true}},landmark={userData:{landmark:'kicc'}},island={userData:{}};
setPolishPresentation({children:[grass,landmark,island]},{cover:false,details:false});assert.equal(grass.visible,false);assert.equal(island.visible,false);assert.notEqual(landmark.visible,false);
class Loader{load(url,ok){ok();return {url};}}
const library=loadPolishTextures({TextureLoader:Loader,RepeatWrapping:1,SRGBColorSpace:'sRGB',NoColorSpace:'linear'},2);
assert.equal(library.loaded,4);assert.equal(library.roadColor.colorSpace,'sRGB');assert.equal(library.roadNormal.colorSpace,'linear');assert.equal(library.roadColor.anisotropy,2);
class Material{constructor(options){Object.assign(this,options);this.userData={};}}
setSurfaceTextureLibrary(library);
for(const key of ['asphalt','green','unknown']){
 const material=surfaceMaterial({MeshStandardMaterial:Material},key,{road:key!=='green'});
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>'};material.onBeforeCompile(shader);
 if(key==='unknown')assert(!shader.uniforms.uSurfacePhoto);else{assert.equal(shader.uniforms.uSurfacePolish,surfacePolishUniform);assert(shader.fragmentShader.includes('texture2D'));assert(shader.vertexShader.includes('modelMatrix'));}
}
setSurfaceTextureLibrary(null);
console.log('PASS source-city polish: deterministic bounded/masked grass, source identity gates, roundabout clearances, stale-sidecar rejection, texture colour spaces, shader hooks and disposal.');
