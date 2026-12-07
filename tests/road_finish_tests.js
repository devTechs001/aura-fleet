'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../tools/web/three.min.js'),R=require('../tools/road_surface');
const shader=()=>({uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader});
const snapshots=[];
for(const key of Object.keys(R.profiles)) {
  const map=new T.Texture(),normalMap=new T.Texture(),roughnessMap=R.createRoughnessTexture(T);
  const maps={map,normalMap,roughnessMap};
  const m=R.createMaterial(T,key,maps),s=shader();m.onBeforeCompile(s);
  const paved=['asphalt','fresh','unknown'].includes(key);
  assert.equal(m.userData.roadProjection,paved?'world-xz-offset-blend':'metric-ribbon');
  assert.equal(m.map,map);assert.equal(m.normalMap,normalMap);assert.equal(m.roughnessMap,roughnessMap);
  if(paved) {
    assert.ok(s.fragmentShader.includes('vec2 roadUV=(vRoadPosition.xz/0.800)'));
    assert.ok(s.fragmentShader.includes('dFdx( (vRoadPosition.xz/0.800) )'),'normal tangent frame must match projected samples');
    assert.ok(s.fragmentShader.includes('texture2D(normalMap,roadUV+roadOffset)'));
    assert.ok(s.fragmentShader.includes('texture2D(map,roadUV+roadOffset)'));
    assert.ok(s.fragmentShader.includes('texture2D( roughnessMap, roadUV )'));
    assert.ok(!s.fragmentShader.includes('texture2D( normalMap, vUv )'));
    assert.ok(s.fragmentShader.indexOf('vec2 roadUV=')<s.fragmentShader.indexOf('texture2D( roughnessMap, roadUV )'));
    assert.ok(R.profiles[key].normal<=.14,'avoid raised fabric relief');
  } else {
    assert.ok(!s.fragmentShader.includes('vec2 roadUV='),'do not reproject gravel/stone/grass');
    assert.ok(s.fragmentShader.includes('#include <normal_fragment_maps>'));
  }
  // Moisture must update the existing shader uniform without allocations/recompiles.
  const cache=m.customProgramCacheKey(),version=m.version,base=m.color.clone();
  for(let i=0;i<80;i++)R.updateMaterial(m,(i%11)/10);
  R.updateMaterial(m,0);assert.ok(m.color.equals(base));assert.equal(m.version,version);
  assert.equal(m.customProgramCacheKey(),cache);assert.equal(s.uniforms.uRoadWet.value,0);
  snapshots.push({key,cache});
  m.dispose();for(const t of Object.values(maps))t.dispose();
}
assert.notEqual(snapshots.find(p=>p.key==='asphalt').cache,snapshots.find(p=>p.key==='concrete').cache);
// Appearance attributes cannot alter road vertices, normals, indices or existing metric UVs.
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,8,0,0,0,.2,12,8,.2,12],3));
g.setAttribute('uv',new T.Float32BufferAttribute([0,0,10,0,0,15,10,15],2));g.setIndex([0,1,2,1,3,2]);g.computeVertexNormals();
const bytes=()=>JSON.stringify(['position','uv','normal'].map(k=>Array.from(g.attributes[k].array)).concat([Array.from(g.index.array)]));
const before=bytes();R.addEdgeAppearance(T,g);assert.equal(bytes(),before);assert.deepEqual([...g.attributes.roadEdge.array],[-1,1,-1,1]);g.dispose();
const html=fs.readFileSync('tools/web_preview3d.html','utf8');
assert.ok(html.includes("cap.userData.type='sourceJunctionPatch'"));
assert.ok(html.includes('AuraRoadSurface.addEdgeAppearance?.(THREE,road.geometry)'));
assert.ok(html.includes('AuraRoadSurface.keyForLane(ln, sourceDraft)'));
console.log('PASS road44: continuous asphalt projection and matching normal derivatives, offset-blended colour/normal, isolated caches, non-asphalt mapping retained, wet/dry stability, existing geometry/UV/index bytes unchanged.');
