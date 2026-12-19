import { lampArmPose } from './source_road_furniture.mjs';
import { surfaceMaterial } from './source_city_materials.mjs';
// Exact mapped XY; tree/lamp dimensions and shapes are labelled visual estimates.
export const DETAIL_COLORS={boundary:0x7a8067,waterway:0x527d7d,water:0x648681,green:0x64734e,tree:0x52613e,lamp:0xb3a984,utility:0x8e8a79,opening:0xc4b48d,place:0xd1b984};
function metres(value,min,max,fallback){const match=/^\s*(\d+(?:\.\d+)?)\s*(?:m)?\s*$/.exec(value||''),n=match?Number(match[1]):NaN;return Number.isFinite(n)&&n>=min&&n<=max?{value:n,status:'source-tag-unverified'}:{value:fallback,status:'illustrative-dimension'};}
export function pointForm(f){
 const tree=f.kind==='tree',height=metres(f.tags?.height,tree?1:.5,tree?60:20,tree?6:6),crown=metres(f.tags?.diameter_crown??f.tags?.crown_diameter,1,30,3.8);
 return {sourceId:f.sourceId,point:f.points[0].slice(),heightM:height.value,heightStatus:height.status,crownM:crown.value,crownStatus:crown.status};
}
export function coverColor(f){const t=f.tags||{};return f.kind==='water'?DETAIL_COLORS.water:t.landuse==='farmland'?0x887b50:t.natural==='wood'||t.landuse==='forest'?0x4d6041:t.natural==='scrub'?0x6b7050:DETAIL_COLORS.green;}
export function makeDetails(T,tile){
 const group=new T.Group(),lineBuckets={},pointBuckets={},trees=[],lamps=[],cache=new Map();
 function material(kind,color,allowPhoto=false){const key=kind+':'+color+':'+allowPhoto;if(!cache.has(key))cache.set(key,surfaceMaterial(T,kind,{color,allowPhoto}));return cache.get(key);}
 for(const f of tile.details||[]){
  if(['green','water'].includes(f.kind)){
   const shape=new T.Shape();f.points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
   const geometry=new T.ShapeGeometry(shape);geometry.rotateX(-Math.PI/2);
   const mesh=new T.Mesh(geometry,material(f.kind==='green'&&(f.tags.landuse==='forest'||f.tags.natural==='wood')?'forest':f.kind,coverColor(f),f.tags.landuse==='grass'||f.tags.landcover==='grass'||f.tags.natural==='grassland'));mesh.position.y=-.025;mesh.userData.sourceDetail=f;mesh.userData.detailKind=f.kind;group.add(mesh);
  }else if(f.points.length>1){
   const out=lineBuckets[f.kind]||(lineBuckets[f.kind]=[]);
   for(let i=1;i<f.points.length;i++)out.push(f.points[i-1][0],.14,-f.points[i-1][1],f.points[i][0],.14,-f.points[i][1]);
  }else if(f.kind==='tree')trees.push(pointForm(f));
  else if(f.kind==='lamp')lamps.push({...pointForm(f),...lampArmPose(tile,f)});
  else{const out=pointBuckets[f.kind]||(pointBuckets[f.kind]=[]);out.push(f.points[0][0],1,-f.points[0][1]);}
 }
 for(const [kind,points]of Object.entries(lineBuckets)){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const o=new T.LineSegments(g,new T.LineBasicMaterial({color:DETAIL_COLORS[kind]}));o.userData.detailKind=kind;group.add(o);
 }
 for(const [kind,points]of Object.entries(pointBuckets)){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const o=new T.Points(g,new T.PointsMaterial({color:DETAIL_COLORS[kind],size:2.5,sizeAttenuation:true}));o.userData.detailKind=kind;group.add(o);
 }
 function instances(records,geometry,mat,kind,transform){
  const mesh=new T.InstancedMesh(geometry,mat,records.length),dummy=new T.Object3D();
  records.forEach((r,i)=>{transform(dummy,r);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
  mesh.userData={detailKind:kind,forms:records,visualEstimate:true,collision:false};mesh.computeBoundingSphere?.();group.add(mesh);return mesh;
 }
 if(trees.length){
  instances(trees,new T.CylinderGeometry(.10,.16,1,5),new T.MeshStandardMaterial({color:0x645141,roughness:1}),'tree',(o,r)=>{o.position.set(r.point[0],r.heightM*.35,-r.point[1]);o.scale.set(1,r.heightM*.7,1);});
  instances(trees,new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:DETAIL_COLORS.tree,roughness:1}),'tree',(o,r)=>{o.position.set(r.point[0],r.heightM-Math.min(r.crownM*.36,r.heightM*.6),-r.point[1]);o.scale.set(r.crownM*.5,Math.min(r.crownM*.36,r.heightM*.6),r.crownM*.5);});
 }
 if(lamps.length){
  instances(lamps,new T.CylinderGeometry(.055,.085,1,5),new T.MeshStandardMaterial({color:0x777b70,roughness:.8}),'lamp',(o,r)=>{o.position.set(r.point[0],r.heightM*.5,-r.point[1]);o.scale.set(1,r.heightM,1);});
  const armed=lamps.filter(r=>r.reachM>0);
  if(armed.length)instances(armed,new T.BoxGeometry(1,.10,.12),new T.MeshStandardMaterial({color:0x777b70,roughness:.8}),'lamp',(o,r)=>{o.position.set(r.point[0]+Math.cos(r.angle)*r.reachM*.5,r.heightM-.08,-r.point[1]-Math.sin(r.angle)*r.reachM*.5);o.rotation.y=r.angle;o.scale.set(r.reachM,1,1);});
  instances(lamps,new T.BoxGeometry(.20,.14,.20),new T.MeshStandardMaterial({color:0x696f67,roughness:1}),'lamp',(o,r)=>{o.position.set(r.point[0],.07,-r.point[1]);o.scale.set(1,1,1);});
  const head=new T.MeshStandardMaterial({color:0xcac4a7,emissive:0xffcf89,emissiveIntensity:0,roughness:.6});
  const heads=instances(lamps,new T.BoxGeometry(.60,.12,.28),head,'lamp',(o,r)=>{o.position.set(r.point[0]+Math.cos(r.angle)*r.reachM,r.heightM,-r.point[1]-Math.sin(r.angle)*r.reachM);o.rotation.y=r.angle;o.scale.set(1,1,1);});heads.userData.glowPreview=true;
  const poolMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{uDusk:{value:0}},vertexShader:'varying vec2 vPool;void main(){vPool=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:'uniform float uDusk;varying vec2 vPool;void main(){float r=length(vPool);float a=pow(max(0.,1.-r),2.)*.22*uDusk;gl_FragColor=vec4(.94,.69,.35,a);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
  // Avoid preprocessor tokens in the middle of GLSL lines.
  poolMaterial.fragmentShader=poolMaterial.fragmentShader.replace(';#include',';\n#include');
  const poolGeometry=new T.PlaneGeometry(1,1);poolGeometry.rotateX(-Math.PI/2);
  const pools=instances(lamps,poolGeometry,poolMaterial,'lamp',(o,r)=>{o.position.set(r.point[0]+Math.cos(r.angle)*r.reachM,.10,-r.point[1]-Math.sin(r.angle)*r.reachM);o.rotation.set(0,0,0);o.scale.set(r.heightM*1.25,1,r.heightM*.85);});
  pools.userData.lightPoolPreview=true;

 }
 group.userData={sourceDetails:true,mappedTrees:trees.length,mappedLamps:lamps.length,mappedLampPools:lamps.length,mappedLampArms:lamps.filter(r=>r.reachM>0).length,newPointLights:0,dimensionPolicy:'source-height-if-usable-otherwise-labelled-estimate'};return group;
}
export function setDetailPresentation(group,{trees=true,lamps=true,water=true,cover=true,forest=true,dusk=false}={}){group.children.forEach(o=>{if(['water','waterway'].includes(o.userData.detailKind))o.visible=water;if(o.userData.detailKind==='green'){const t=o.userData.sourceDetail.tags;o.visible=cover&&(!(t.landuse==='forest'||t.natural==='wood')||forest);}if(o.userData.detailKind==='tree')o.visible=trees;if(o.userData.detailKind==='lamp')o.visible=lamps;if(o.userData.glowPreview)o.material.emissiveIntensity=dusk?.65:0;if(o.userData.lightPoolPreview)o.material.uniforms.uDusk.value=dusk?1:0;});}
export function disposeDetails(group){const geometries=new Set(),materials=new Set();group?.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}
