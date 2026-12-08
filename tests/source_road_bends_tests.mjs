import assert from 'node:assert/strict';
import {roadBuffers,roadBendBuffers,surfaceMaterial} from '../tools/source_city_materials.mjs';
const road=(points,nodeIds=[1,2,3],sourceId='way/1')=>({points,nodeIds,sourceId,widthM:4,highway:'residential',surface:'asphalt'});
const bend=road([[-12,0],[0,0],[0,12]]),tile={roads:[bend],buildings:[],details:[]},before=JSON.stringify(tile),base=roadBuffers(tile).asphalt,finished=roadBendBuffers(tile);
assert.equal(finished.stats.addedBends,1);assert.equal(finished.stats.addedTriangles,6);
assert.deepEqual(finished.buckets.asphalt.positions.slice(0,base.positions.length),base.positions);
assert.deepEqual(finished.buckets.asphalt.edges.slice(0,base.edges.length),base.edges);
assert.equal(JSON.stringify(tile),before);
for(const points of [[[-12,0],[0,0],[0,12]],[[-12,0],[0,0],[0,-12]]]){
 const t={roads:[road(points)]},original=roadBuffers(t).asphalt,result=roadBendBuffers(t),added=result.buckets.asphalt.positions.slice(original.positions.length);
 assert.equal(result.stats.addedBends,1);
 for(let i=0;i<added.length;i+=9){const [ax,ay,az,bx,by,bz,cx,cy,cz]=added.slice(i,i+9);assert.equal(ay,.03);assert.equal(by,.03);assert.equal(cy,.03);assert.ok((bz-az)*(cx-ax)-(bx-ax)*(cz-az)>1e-6);for(let j=i;j<i+9;j+=3)assert.ok(Math.hypot(added[j],added[j+2])<=2+1e-8);}
}
for(const points of [[[-10,0],[0,0],[10,0]],[[-10,0],[0,0],[-10,.001]],[[-10,0],[0,0],[0,.01]],[[0,0],[0,0],[10,10]]])assert.equal(roadBendBuffers({roads:[road(points)]}).stats.addedBends,0);
const guard=[[.3,-1.5],[1.5,-1.5],[1.5,-.3],[.3,-.3]];
for(const obstacles of [{buildings:[{footprint:guard}]},{details:[{kind:'water',points:guard}]},{details:[{kind:'tree',points:[[1,-1]],tags:{}}]}]){
 const result=roadBendBuffers({...tile,...obstacles});assert.equal(result.stats.addedBends,0);assert.equal(result.stats.skippedObstacle,1);assert.deepEqual(result.buckets,roadBuffers(tile));
}
// A guard whose edge crosses the fan, without contained vertices, still blocks.
assert.equal(roadBendBuffers({...tile,buildings:[{footprint:[[1,-8],[1.1,-8],[1.1,8],[1,8]]}]}).stats.addedBends,0);
const junction={roads:[bend,road([[0,-10],[0,0],[10,0]],[4,2,5],'way/2')]};
assert.equal(roadBendBuffers(junction).stats.addedBends,0);assert.equal(roadBendBuffers(junction).stats.skippedJunction,2);
const gaps={roads:[road([[-10,0],[0,0]],[1,2]),road([[1,1],[1,10]],[3,4],'way/2')]};
assert.deepEqual(roadBendBuffers(gaps).buckets,roadBuffers(gaps));
// No join across a same-ID fragment boundary either: endpoints remain endpoints.
const fragments={roads:[road([[-10,0],[0,0]],[1,2]),road([[0,0],[0,10]],[2,3])]};
assert.equal(roadBendBuffers(fragments).stats.addedTriangles,0);
class Material{constructor(){this.userData={};}}
for(const projected of [false,true]){const m=surfaceMaterial({MeshStandardMaterial:Material},'asphalt',{road:true,worldProjected:projected}),s={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};m.onBeforeCompile(s);assert.equal(s.vertexShader.includes('vSurfacePoint=(modelMatrix*vec4(position,1.0)).xyz'),projected);assert.equal(m.userData.visualEstimate,true);}
assert.notEqual(surfaceMaterial({MeshStandardMaterial:Material},'asphalt',{road:true}).customProgramCacheKey(),surfaceMaterial({MeshStandardMaterial:Material},'asphalt',{road:true,worldProjected:true}).customProgramCacheKey());
console.log('PASS bounded road bend fans: exact original ribbons/centerlines/widths retained, upward winding, half-width bound, no way/fragment joins or junction fills, building/water/tree guards, sharp/short/duplicate fallback, world-metric material isolation.');
