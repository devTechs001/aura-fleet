// Flat display-only ground context. A land-use boundary is not a paving survey.
export const CITY_GROUND_COLOR=0x969c9f;
export const CITY_SURFACE_STYLES=Object.freeze({
 residential:{color:0xa1a7aa,order:1},commercial:{color:0xa5abad,order:2},retail:{color:0xaab0b2,order:3},industrial:{color:0x969fa2,order:4},
 'parking-unknown':{color:0x90999c,order:5},'pedestrian-unknown':{color:0xaab1b4,order:6},
 asphalt:{color:0x515956,order:7},concrete:{color:0xafb6b9,order:7},pavers:{color:0xa5aeb1,order:7},dirt:{color:0xa18d73,order:7},gravel:{color:0x9b9a8a,order:7},
});
export function citySurfaceKind(t={}){
 if(t.covered==='yes'||!['0','0.0','0 m'].includes(t.min_height??'0')||t.building||t['building:part']||t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||t.layer&&t.layer!=='0'||t.location==='underground'||t.parking&&t.parking!=='surface')return null;
 if(t.amenity==='parking'||t.highway==='pedestrian'&&t.area==='yes'){
  if(t.surface==='asphalt')return 'asphalt';
  if(['concrete','concrete:plates','concrete:lanes'].includes(t.surface))return 'concrete';
  if(['paving_stones','sett','cobblestone'].includes(t.surface))return 'pavers';
  if(['gravel','fine_gravel','compacted','pebblestone'].includes(t.surface))return 'gravel';
  if(['ground','earth','dirt','unpaved','mud','sand'].includes(t.surface))return 'dirt';
  // Never tint explicitly vegetated / water areas as hardscape.
  if(t.surface&&t.surface!=='paved')return null;
  return t.amenity==='parking'?'parking-unknown':'pedestrian-unknown';
 }
 return ['residential','commercial','retail','industrial'].includes(t.landuse)?t.landuse:null;
}
// User-selected mixed finish. "paved" establishes paving, NOT actual tiles;
// the square joints remain an explicitly illustrative material treatment.
export function citySurfaceFinish(r){
 const t=r.tags||{};
 return citySurfaceKind(t)&&t.highway==='pedestrian'&&t.area==='yes'&&['paved','paving_stones','concrete:plates'].includes(t.surface)?'pedestrian-tiles':r.surfaceKind;
}
export function validateCitySurface(data,manifest){
 if(data.surfaceAreas===undefined)return;
 if(!Array.isArray(data.surfaceAreas)||data.surfaceAreas.length>2000||JSON.stringify(data.surfaceFrameOriginLatLon)!==JSON.stringify(manifest.sourceFrameOriginLatLon))throw Error('Invalid surface binding/budget');
 let vertices=0;const ids=new Set();
 for(const r of data.surfaceAreas){
  if(!r||!/^way\/\d+$/.test(r.sourceId)||ids.has(r.sourceId)||citySurfaceKind(r.tags)!==r.surfaceKind||!Object.hasOwn(CITY_SURFACE_STYLES,r.surfaceKind)||r.boundaryStatus!=='whole-simple-source-way-no-relation-members'||!Array.isArray(r.points)||r.points.length<3||r.points.length>512||!r.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=150000)))throw Error('Invalid source surface area');
  vertices+=r.points.length;ids.add(r.sourceId);
 }
 if(vertices>200000)throw Error('Surface vertex budget exceeded');
}
export function makeCitySurface(T,records=[],materialFactory){
 const group=new T.Group(),buckets=new Map();
 for(const r of records){
  if(!Object.hasOwn(CITY_SURFACE_STYLES,r.surfaceKind))continue;
  const finish=citySurfaceFinish(r);
  let b=buckets.get(finish);if(!b){b={positions:[],ranges:[]};buckets.set(finish,b);}
  const contour=r.points.map(p=>new T.Vector2(...p)),faces=T.ShapeUtils.triangulateShape(contour,[]),start=b.positions.length/3;
  const context=['residential','commercial','retail','industrial'].includes(r.surfaceKind),y=context?-.065:-.045;
  for(const face of faces)for(const i of face){const p=r.points[i];b.positions.push(p[0],y,-p[1]);}
  b.ranges.push({start,count:b.positions.length/3-start,sourceId:r.sourceId});
 }
 for(const [kind,b]of buckets){
  const style=kind==='pedestrian-tiles'?{color:0xb0b8bc,order:6}:CITY_SURFACE_STYLES[kind],geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));geometry.computeVertexNormals();
  const material=materialFactory?materialFactory(T,kind,{color:style.color,worldProjected:true,depthLayer:style.order<=4?3:2,allowPhoto:kind==='asphalt'}):new T.MeshStandardMaterial({color:style.color,roughness:.96});
  // Read existing roads/vegetation/water/building depth, but never write depth
  // between coplanar contextual areas. Fixed category order removes z-fighting.
  material.depthWrite=false;material.polygonOffset=true;material.polygonOffsetFactor=style.order<=4?3:2;material.polygonOffsetUnits=material.polygonOffsetFactor;
  const mesh=new T.Mesh(geometry,material);mesh.renderOrder=style.order;mesh.userData={surfaceKind:kind,surfaceRanges:b.ranges,sourceCondition:false};group.add(mesh);
 }
 group.userData={finish:'mostly-grey-selective-pedestrian-tiles',tiledAreas:records.filter(r=>citySurfaceFinish(r)==='pedestrian-tiles').length,areas:records.length,batches:group.children.length,vertices:[...buckets.values()].reduce((n,b)=>n+b.positions.length/3,0),boundaryStatus:'source-way',pavingSurvey:false,terrain:false,collision:false};return group;
}
export function disposeCitySurface(group){group?.removeFromParent();group?.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
