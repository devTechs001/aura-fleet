/* Nairobi surface work: source polygons/points and authored material detail.
 * No inferred medians, drainage network, wires, grade, road joins or physics.
 */
(function(root){
 'use strict';
 const node=typeof module!=='undefined'&&module.exports,N=node?require('./nairobi_detail'):root.AuraNairobiDetail,L=node?require('./mombasa_local'):root.AuraMombasaLocal,F=node?require('./corridor_frontage'):root.AuraCorridorFrontage,S=node?require('./mombasa_links'):root.AuraMombasaLinks,W=node?require('./mombasa_roadwork'):root.AuraMombasaRoadwork,R=node?require('./road_surface'):root.AuraRoadSurface,A=node?require('./asphalt_wear'):root.AuraAsphaltWear;
 const fields=['areas','islands','drains','poles','trees','waters','barriers','openings','deferred'],limits=[200,100,200,200,400,100,200,200,1000],hash=id=>{let n=2166136261;for(const c of String(id))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n;},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const colors={datum:0x514b3d,soil:0x705239,grass:0x52623a,garden:0x606c41,wood:0x424f33,tile:0x8a8070,clean:0x969386,dirty:0x6c6655,charred:0x30332e,kerb:0x77776a,drain:0x4b4e45,metal:0x545d59};
 function surfaceMaterial(T,kind='datum'){
  if(!Object.hasOwn(colors,kind))throw Error('Unknown realm surface');
  const wet={value:0},m=N.linearMaterial(new T.MeshStandardMaterial({color:colors[kind],roughness:kind==='metal'?.65:.96,metalness:kind==='metal'?.45:0}));
  m.extensions={derivatives:true};m.userData={...m.userData,kind,wet,sourceCondition:false,appearance:'artistic-material-not-inspected-condition'};
  m.onBeforeCompile=s=>{
   s.uniforms.uRealmWet=wet;s.vertexShader='varying vec3 vRealmP;\n'+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vec4 realmP=vec4(transformed,1.0);
    #ifdef USE_INSTANCING
    realmP=instanceMatrix*realmP;
    #endif
    vRealmP=(modelMatrix*realmP).xyz;`);
   s.fragmentShader='varying vec3 vRealmP; uniform float uRealmWet;\nfloat realmHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat realmNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(realmHash(i),realmHash(i+vec2(1,0)),f.x),mix(realmHash(i+vec2(0,1)),realmHash(i+vec2(1,1)),f.x),f.y);}\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float broad=realmNoise(vRealmP.xz*.045),silt=realmNoise(vRealmP.xz*.63);
    float grit=realmHash(floor(vRealmP.xz*95.0)+floor(vRealmP.y*95.0)*vec2(17.0,31.0));
    float fine=1.0-smoothstep(.012,.12,max(length(dFdx(vRealmP)),length(dFdy(vRealmP))));
    diffuseColor.rgb*=.77+.32*broad+.12*silt+(grit-.5)*.19*fine;
    ${kind==='tile'?`vec2 tile=vRealmP.xz/vec2(.4,.2);tile.x+=step(.5,fract(tile.y*.5))*.5;vec2 edge=min(fract(tile),1.0-fract(tile));vec2 aa=max(fwidth(tile),vec2(.001));float joint=1.0-smoothstep(.015-aa.x,.015+aa.x,edge.x)*smoothstep(.03-aa.y,.03+aa.y,edge.y);diffuseColor.rgb*=1.0-joint*.48;`:''}
    ${['datum','soil','dirty','charred'].includes(kind)?'float charcoal=smoothstep(.73,.88,realmNoise(vRealmP.xz*.18));diffuseColor.rgb*=1.0-.18*charcoal;':''}
    ${['grass','garden','wood'].includes(kind)?'float blades=realmHash(floor(vRealmP.xz*vec2(70.0,13.0)));diffuseColor.rgb*=1.0+(blades-.5)*.24*fine;':''}
    diffuseColor.rgb*=1.0-uRealmWet*(.15+.10*silt);`);
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-uRealmWet*.19+(silt-.5)*.06,.38,1.0);');
  };m.customProgramCacheKey=()=> 'nairobi-realm-v1-'+kind;return m;
 }
 async function verifyIntegrity(p){
  const stable=v=>v&&typeof v==='object'?Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v),cryptoApi=node?require('node:crypto').webcrypto:root.crypto;
  if(!/^[a-f0-9]{64}$/.test(p?.evidenceSha256||''))throw Error('Missing public realm integrity');
  const digest=await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(stable(fields.map(k=>p[k]))));
  if(Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')!==p.evidenceSha256)throw Error('Public realm integrity mismatch');return true;
 }
 function validate(p,city){
  if(p?.schemaVersion!==1||p.id!=='nairobi-public-realm-v1'||p.city!=='nairobi'||city?.id!=='nairobi'||p.sourceSha256!=='7343dd971f147d5380f63da0125e396c6a6dc4ccd75bdc05a34b8c2cbbc6a0b3'||p.sourceSha256!==city.source?.mirrorSha256||!same(p.frame,city.geo)||p.frame.referenceLat!==-1.286389||p.frame.referenceLon!==36.817223||p.frame.units!=='metres'||p.frame.scale!==1||p.frame.axis!=='+x east, +y north'||[p.collision,p.navigationReady,p.surveyed].some(v=>v!==false))throw Error('Invalid public realm source/frame/policy');
  const ids=new Set(),point=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=5000);
  fields.forEach((k,i)=>{if(!Array.isArray(p[k])||p[k].length>limits[i])throw Error('Public realm evidence budget');});
  function sourcePoint(v,g){if(!point(v)||!Array.isArray(g)||g.length!==2||!g.every(Number.isFinite))throw Error('Invalid source coordinate');const [lon,lat]=g,expected=[(lon-p.frame.referenceLon)*Math.PI/180*p.frame.earthRadiusM*Math.cos(p.frame.referenceLat*Math.PI/180),(lat-p.frame.referenceLat)*Math.PI/180*p.frame.earthRadiusM];if(expected.some((n,i)=>Math.abs(n-v[i])>.00051))throw Error('Moved public realm source point');}
  for(const k of ['areas','islands','drains','poles','trees','waters','barriers','openings'])for(const r of p[k]){
   if(!/^(way|node)\/[1-9]\d*$/.test(r.sourceId)||ids.has(r.sourceId)||!r.tags)throw Error('Invalid unique realm source');ids.add(r.sourceId);
   if(k==='trees'){if(!point(r.position)||!Number.isFinite(r.heightM)||r.heightM<1||r.heightM>30||r.tags.natural!=='tree')throw Error('Invalid tree');sourcePoint(r.position,r.sourceGeometry);continue;}
   if(r.displayShiftM!==0)throw Error('Moved public realm feature');
   if(k==='poles'||k==='openings'){if(k==='poles'&&r.tags.power!=='pole'||k==='openings'&&!['gate','lift_gate','entrance','swing_gate','kissing_gate','cycle_barrier'].includes(r.tags.barrier))throw Error('Unmapped pole');sourcePoint(r.point,r.sourceGeometry);continue;}
   if(r.nodeIds?.length<2||r.nodeIds.length>512||r.nodeIds.some(n=>!Number.isSafeInteger(n)||n<1)||r.points?.length!==r.nodeIds.length||r.sourceGeometry?.length!==r.points.length)throw Error('Incomplete public realm way');
   r.points.forEach((v,i)=>sourcePoint(v,r.sourceGeometry[i]));
   if(k==='barriers'&&(!['fence','wall','hedge','guard_rail','handrail'].includes(r.tags.barrier)||!Array.isArray(r.gateNodeIds)||r.gateNodeIds.some(n=>!r.nodeIds.includes(n))))throw Error('Invalid source barrier/openings');
   if(!['drains','barriers'].includes(k)&&(r.nodeIds[0]!==r.nodeIds.at(-1)||!same(r.points[0],r.points.at(-1))||r.points.length<4||Math.abs(S.area(r.points.slice(0,-1)))<1))throw Error('Unclosed source area');
   if(k==='areas'&&!['grass','soil','garden','wood','tile'].includes(r.kind)||k==='islands'&&r.tags['area:highway']!=='traffic_island'&&r.tags.highway!=='traffic_island'||k==='drains'&&!['drain','ditch'].includes(r.tags.waterway))throw Error('Unmapped realm feature');
  }return true;
 }
 function treeForm(t){
  const species=String(t.tags?.species||t.tags?.genus||'').toLowerCase(),families=['broadleaf','compound','columnar'];
  const form=/croton|ficus/.test(species)?'broadleaf':/jacaranda|albizia/.test(species)?'compound':/podocarp|juniper|cupress/.test(species)?'columnar':families[hash(t.sourceId)%3];
  return {form,speciesStatus:species?'source-tag-unverified':'artistic-archetype-not-an-identification',flowering:false};
 }
 function leafTexture(T,form){
  const size=64,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=(x-32)/28,v=(y-32)/28,i=(y*size+x)*4;
   let inside=form==='compound'?false:u*u/(form==='columnar'?.035:1)+v*v<1;
   if(form==='compound')for(let row=0;row<6;row++)for(const side of [-1,1])if(((u-side*.35)/.32)**2+((v-(-.82+row*.32)-side*u*.23)/.12)**2<1)inside=true;
   const grain=hash(x+':'+y)%23;data[i]=46+grain;data[i+1]=73+grain;data[i+2]=26+grain/2;data[i+3]=inside?255:0;
  }
  const tex=new T.DataTexture(data,size,size,T.RGBAFormat);tex.encoding=T.sRGBEncoding;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
 }
 function layout(p,city,finish){
  validate(p,city);if(!finish?.roads||!finish.paths)throw Error('Accepted road/path guards required');
  const square=(v,r)=>[[v[0]-r,v[1]-r],[v[0]+r,v[1]-r],[v[0]+r,v[1]+r],[v[0]-r,v[1]+r]],obstacles=city.buildings.map(b=>({id:b.sourceId,kind:'building',poly:b.footprint,gap:.15}));
  for(const r of [...finish.roads,...finish.paths])for(const q of r.strip.quads)obstacles.push({id:r.sourceId,kind:'building',poly:q,gap:.12});
  for(const r of p.waters)obstacles.push({id:r.sourceId,kind:'water',poly:r.points.slice(0,-1),gap:.3});
  // Withheld/service approaches still exclude furniture at their crossings.
  // Their protective envelopes are NOT rendered as new pavement.
  for(const lane of city.lanes||[]){const tags=lane.source.tags||{};if(tags.bridge&&tags.bridge!=='no'||tags.layer&&tags.layer!=='0'||tags.tunnel&&tags.tunnel!=='no')continue;const width=Number(tags.width)||6;for(let i=1;i<lane.points.length;i++)try{const strip=S.openStrip(lane.points.slice(i-1,i+1),Math.max(3,Math.min(12,width))+.5);for(const poly of strip.quads)obstacles.push({id:'way/'+lane.source.wayId,kind:'building',poly,gap:.12});}catch(e){/* invalid reference segment never gains geometry */}}
  const guard=W.createGuard(obstacles),trees=[],withheldTrees=[];
  for(const t of p.trees){const footprint=square(t.position,t.heightM*.28+.05),shape={quads:[footprint]};if(guard(shape).length)withheldTrees.push(t.sourceId);else trees.push({...t,...treeForm(t)});}
  // Kerb blocks stay INSIDE the existing accepted shoulder; skip all junction,
  // path and building conflicts. No new width, central splitter or gap filling.
  const kerbGuard=W.createGuard(obstacles.concat(p.trees.map(t=>({id:t.sourceId,kind:'palm',poly:square(t.position,t.heightM*.28+.05),gap:.1})))),kerbs=[];
  for(const r of finish.roads)for(let i=0;i<r.points.length-1;i++){
   const a=r.points[i],b=r.points[i+1],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<1)continue;
   for(const side of [0,1]){const inner=[r.body.vertices[2*i+side],r.body.vertices[2*(i+1)+side]],outer=[r.strip.vertices[2*i+side],r.strip.vertices[2*(i+1)+side]];
    for(let start=1;start<length-1;start+=3){const end=Math.min(length-1,start+2.9),at=(pair,u)=>pair[0].map((v,k)=>v+(pair[1][k]-v)*u),mix=(u,f)=>at(inner,u).map((v,k)=>v+(at(outer,u)[k]-v)*f),q=[mix(start/length,.35),mix(end/length,.35),mix(end/length,.85),mix(start/length,.85)];
     if(kerbGuard({quads:[q]}).some(o=>o.sourceId!==r.sourceId))continue;
     kerbs.push({sourceId:r.sourceId,edgeIndex:i,side,points:S.area(q)<0?q.reverse():q,heightM:.16});
    }
   }
  }
  const barriers=[],barrierAudit=[];
  for(const b of p.barriers)for(let i=0;i<b.points.length-1;i++){
   const points=b.points.slice(i,i+2),[a,c]=points,length=Math.hypot(c[0]-a[0],c[1]-a[1]),kind=b.tags.barrier,type=String(b.tags.fence_type||'unknown').toLowerCase();
   const parsed=Number(String(b.tags.height||'').replace(/ m$/,'')),heightM=Number.isFinite(parsed)&&parsed>=.4&&parsed<=3?parsed:kind==='hedge'?.8:1.35;
   let status=length<.15||length>500?'reference-segment-length-review':null;
   if(b.nodeIds.slice(i,i+2).some(n=>b.gateNodeIds.includes(n))||p.openings.some(g=>L.segmentDistance(g.point,a,c)<1.5))status='reference-opening-clearance';
   if(!status)try{if(guard(S.openStrip(points,kind==='hedge'?.6:.5)).length)status='reference-known-envelope-conflict';}catch(e){status='reference-segment-geometry';}
   const style=kind==='wall'||type==='stone'?'masonry':kind==='hedge'?'hedge':kind==='guard_rail'?'guardrail':type==='chain_link'?'chainlink':'bars';
   const row={sourceId:b.sourceId,name:b.tags.name||b.sourceId,edgeIndex:i,nodeIds:b.nodeIds.slice(i,i+2),points,heightM,style,status:status||'rendered-source-barrier-segment',formStatus:'artistic-profile-source-position-not-a-fence-survey',displayShiftM:0};barrierAudit.push(row);if(!status)barriers.push(row);
  }
  if(barriers.length>2000)throw Error('Barrier segment budget');
  if(kerbs.length>60000)throw Error('Kerb appearance budget');
  return {trees,withheldTrees,kerbs,barriers,barrierAudit,sourceBarriers:p.barriers.length,sourceOpenings:p.openings.length,sourceAreas:p.areas.length,sourceIslands:p.islands.length,sourceDrains:p.drains.length,sourcePoles:p.poles.length,navigationReady:false,collision:false,newRoadConnections:0,newInferredMedians:0,newInferredDrains:0};
 }
 function createBarrierMeshes(T,segments,{sourceBound=false}={}){
  const group=new T.Group(),resources=new Set(),materials=new Map(),items={post:[],rail:[],bar:[],masonry:[],hedge:[],mesh:[],guardrail:[]},seenPosts=new Set();
  function mat(kind){if(!materials.has(kind)){const m=surfaceMaterial(T,kind==='masonry'?'dirty':kind==='hedge'?'garden':'metal');materials.set(kind,m);resources.add(m);}return materials.get(kind);}
  for(const r of segments){
   const [a,b]=r.points,h=r.heightM,length=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
   if(![...a,...b,h].every(Number.isFinite)||length<.15||length>500||h<.4||h>3)throw Error('Invalid barrier render segment');
   function put(kind,u,y,w,height,depth){items[kind].push({p:[a[0]+(b[0]-a[0])*u,y,-a[1]-(b[1]-a[1])*u],s:[w,height,depth],angle});}
   if(r.style==='masonry'){put('masonry',.5,h/2,length,h,.18);continue;}
   if(r.style==='hedge'){const count=Math.ceil(length/.9);for(let i=0;i<count;i++)put('hedge',(i+.5)/count,h/2,length/count*.56,h*.5,.3);continue;}
   const posts=Math.ceil(length/2.8);
   for(let i=0;i<=posts;i++){const u=i/posts,key=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,h].map(v=>v.toFixed(4)).join(':');if(!seenPosts.has(key)){seenPosts.add(key);put('post',u,h/2,.07,h,.07);}}
   if(r.style==='guardrail'){put('guardrail',.5,h*.65,length,.28,.1);put('rail',.5,h*.55,length,.035,.15);put('rail',.5,h*.75,length,.035,.15);continue;}
   for(const y of [h*.22,h*.87])put('rail',.5,y,length,.045,.045);
   if(r.style==='chainlink')put('mesh',.5,h*.52,length,h*.83,1);
   else {const count=Math.max(1,Math.ceil(length/.2));for(let i=1;i<count;i++)put('bar',i/count,h*.52,.025,h*.72,.025);}
  }
  if(Object.values(items).reduce((s,a)=>s+a.length,0)>40000)throw Error('Barrier instance budget');
  const matrix=new T.Matrix4(),dummy=new T.Object3D();
  for(const [kind,rows]of Object.entries(items)){
   if(!rows.length)continue;const geometry=kind==='mesh'?new T.PlaneGeometry(1,1):kind==='hedge'?new T.SphereGeometry(1,8,5):new T.BoxGeometry(1,1,1),m=mat(kind);resources.add(geometry);
   if(kind==='mesh'){
    m.side=T.DoubleSide;m.extensions={derivatives:true};const before=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();
    m.onBeforeCompile=s=>{before(s);s.vertexShader='varying vec2 vBarrierM;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vBarrierM=uv;
     #ifdef USE_INSTANCING
     vBarrierM*=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
     #endif`);s.fragmentShader='varying vec2 vBarrierM;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 diamond=vec2(vBarrierM.x+vBarrierM.y,vBarrierM.x-vBarrierM.y)/.07;
     float meshFootprint=max(fwidth(diamond.x),fwidth(diamond.y));
     if(meshFootprint>.45)discard;
     float wireDistance=min(abs(fract(diamond.x)-.5),abs(fract(diamond.y)-.5));
     float wire=1.0-smoothstep(.025,.025+max(.001,meshFootprint),wireDistance);
     if(wire<.4)discard;
     diffuseColor.rgb*=.78+.22*wire;`);};m.customProgramCacheKey=()=>key+'-open-diamond-v1';
   }
   const mesh=new T.InstancedMesh(geometry,m,rows.length);rows.forEach((r,i)=>{dummy.position.set(...r.p);dummy.scale.set(...r.s);dummy.rotation.set(0,r.angle,0);dummy.updateMatrix();matrix.copy(dummy.matrix);mesh.setMatrixAt(i,matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;mesh.userData={kind:'source-barrier-'+kind,sourceCondition:false,physical:false};mesh.receiveShadow=true;group.add(mesh);
  }
  group.userData={mapPlacement:sourceBound?'source-segments-only':false,physical:false,instances:Object.fromEntries(Object.entries(items).map(([k,v])=>[k,v.length]))};
  let disposed=false;return {group,setWetness(v){const wet=Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;materials.forEach(m=>m.userData.wet.value=wet);},dispose(){if(disposed)return;disposed=true;resources.forEach(r=>r.dispose());group.removeFromParent();}};
 }
 function create(T,p,city,finish){
  const result=layout(p,city,finish),group=new T.Group(),materials=new Set(),textures=new Set(),geometries=new Set(),layers={ground:new T.Group(),kerbs:new T.Group(),paths:new T.Group(),barriers:new T.Group(),trees:new T.Group(),references:new T.Group()},cache=new Map();group.name='Nairobi source public realm';Object.values(layers).forEach(g=>group.add(g));
  const material=k=>{if(!cache.has(k)){const m=surfaceMaterial(T,k);cache.set(k,m);materials.add(m);}return cache.get(k);};
  function mesh(g,m,parent,data){geometries.add(g);const o=new T.Mesh(g,m);o.userData={...data,physical:false};o.receiveShadow=true;parent.add(o);return o;}
  result.renderedAreas=0;result.withheldAreas=[];
  for(const a of p.areas){
   const ring=a.points.slice(0,-1),holes=p.waters.filter(w=>F.polygonDistance(ring,w.points.slice(0,-1))<.001);
   if(holes.some(w=>w.points.slice(0,-1).some(v=>!L.inside(v,ring)))||holes.some((w,i)=>holes.slice(i+1).some(v=>F.polygonDistance(w.points.slice(0,-1),v.points.slice(0,-1))<.001))){result.withheldAreas.push(a.sourceId);continue;}
   const shape=new T.Shape();ring.forEach((v,i)=>i?shape.lineTo(...v):shape.moveTo(...v));shape.closePath();
   for(const water of holes){const hole=new T.Path();water.points.slice(0,-1).forEach((v,i)=>i?hole.lineTo(...v):hole.moveTo(...v));hole.closePath();shape.holes.push(hole);}
   const g=new T.ShapeGeometry(shape),o=mesh(g,material(a.kind),layers.ground,{kind:'retained-source-ground-area',sourceId:a.sourceId,sourceCondition:false,waterHoles:holes.map(w=>w.sourceId)});o.rotation.x=-Math.PI/2;o.position.y={soil:-.10,grass:-.095,garden:-.09,wood:-.085,tile:-.08}[a.kind];result.renderedAreas++;
  }
  // Retained path footprints: visible raised sides, and metric tile joints only
  // where the source says paving stones. Unknown surfaces remain unknown.
  const pathSides=[],pathIndices=[];
  for(const r of finish.paths){
   const surface=r.tags.surface,kind=['paving_stones','sett'].includes(surface)?'tile':surface==='concrete'?'clean':null;
   if(kind){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(r.body.vertices.flatMap(v=>[v[0],.246,-v[1]]),3));g.setIndex(r.body.indices);g.computeVertexNormals();mesh(g,material(kind),layers.paths,{kind:'source-tagged-path-surface',sourceId:r.sourceId});}
   for(let i=0;i<r.points.length-1;i++)for(const side of [0,1]){const a=r.body.vertices[2*i+side],b=r.body.vertices[2*(i+1)+side],o=pathSides.length/3;for(const [v,y]of [[a,.02],[b,.02],[b,.24],[a,.24]])pathSides.push(v[0],y,-v[1]);pathIndices.push(o,o+1,o+2,o,o+2,o+3);}
  }
  if(pathSides.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pathSides,3));g.setIndex(pathIndices);g.computeVertexNormals();const m=material('dirty');m.side=T.DoubleSide;mesh(g,m,layers.paths,{kind:'artistic-raised-sides-of-accepted-paths'});}
  // Batch raised kerb faces without changing any original road geometry.
  const pos=[],ix=[];for(const k of result.kerbs){const offset=pos.length/3;for(const y of [.22,.38])for(const v of k.points)pos.push(v[0],y,-v[1]);for(const face of [[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]]){const [a,b,c,d]=face.map(n=>n+offset);ix.push(a,b,c,a,c,d);}}
  if(pos.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();mesh(g,material('kerb'),layers.kerbs,{kind:'artistic-raised-kerb-inside-existing-shoulder'});}
  const matrix=new T.Matrix4(),q=new T.Quaternion(),scale=new T.Vector3(),point=new T.Vector3();
  function instances(g,m,rows,kind){if(!rows.length){g.dispose();return;}geometries.add(g);const o=new T.InstancedMesh(g,m,rows.length);rows.forEach((r,i)=>{point.set(...r.p);scale.set(...r.s);q.setFromAxisAngle(new T.Vector3(0,1,0),r.angle||0);matrix.compose(point,q,scale);o.setMatrixAt(i,matrix);});o.userData={kind,physical:false};o.castShadow=o.receiveShadow=true;layers.trees.add(o);}
  const trunks=result.trees.map(t=>({p:[t.position[0],t.heightM*.29,-t.position[1]],s:[.12,t.heightM*.58,.12]}));instances(new T.CylinderGeometry(1,1.3,1,7),material('soil'),trunks,'source-tree-trunks');
  for(const form of ['broadleaf','compound','columnar']){
   const trees=result.trees.filter(t=>t.form===form);if(!trees.length)continue;const tex=leafTexture(T,form);textures.add(tex);
   const m=new T.MeshStandardMaterial({map:tex,vertexColors:true,side:T.DoubleSide,alphaTest:.42,roughness:.94});materials.add(m);
   m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=gl_FrontFacing?1.0:1.28;');};m.customProgramCacheKey=()=> 'nairobi-leaf-underside-v1-'+form;
   const rows=[];for(const t of trees){const h=t.heightM,[x,n]=t.position,r=h*(form==='columnar'?.13:.25);if(form==='broadleaf')for(let j=0;j<3;j++)rows.push({p:[x,h*(.62+j*.12),-n],s:[r*(1-j*.14),h*.14,r*(1-j*.14)],angle:(hash(t.sourceId)%628)/100+j});else rows.push({p:[x,h*.73,-n],s:[r,h*(form==='columnar'?.26:.23),r],angle:hash(t.sourceId)%628/100});}
   instances(N.crownGeometry(T,false),m,rows,'source-tree-'+form+'-artistic-foliage');
  }
  // Missing/incomplete network evidence remains a reference, never a fitted pipe,
  // median or utility network. These counts are exposed for map-upload review.
  for(const r of [...p.islands,...p.drains]){const g=new T.BufferGeometry().setFromPoints(r.points.map(v=>new T.Vector3(v[0],.5,-v[1])));const m=new T.LineBasicMaterial({color:0xb3a476});materials.add(m);geometries.add(g);layers.references.add(new T.Line(g,m));}layers.references.visible=false;
  const barrierModel=createBarrierMeshes(T,result.barriers,{sourceBound:true});layers.barriers.add(barrierModel.group);result.barrierInstances=barrierModel.group.userData.instances;
  let disposed=false;return {group,layers,result,updateWetness(v){const wet=Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;cache.forEach(m=>m.userData.wet.value=wet);barrierModel.setWetness(wet);},dispose(){if(disposed)return;disposed=true;barrierModel.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());group.removeFromParent();}};
 }
 function createStreetStudy(T){
  const group=new T.Group(),resources=new Set(),materials=new Map(),asphaltMaterials=[];group.name='ISOLATED street material study — not a Nairobi location';
  group.userData={mapPlacement:false,sourceGeometry:false,collision:false,navigationReady:false,dimensionsStatus:'artistic-cross-section-not-engineering-design'};
  function mat(kind){if(!materials.has(kind)){const m=surfaceMaterial(T,kind);materials.set(kind,m);resources.add(m);}return materials.get(kind);}
  function box(x,y,z,w,h,d,kind,label){const g=new T.BoxGeometry(w,h,d);resources.add(g);const mesh=new T.Mesh(g,mat(kind));mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;mesh.userData={kind:label||kind,mapPlacement:false,physical:false};group.add(mesh);return mesh;}
  box(0,-.2,0,31,.3,44,'soil','study-support');
  // Two separated authored carriageways: NEVER applied to a source centreline.
  for(const side of [-1,1]){
   const pavement=box(side*5.1,0,0,7.4,.12,36,'charred','study-charcoal-asphalt');
   if(R&&A){const m=A.decorate(T,R.createMaterial(T,'asphalt')),geometry=pavement.geometry,p=geometry.attributes.position,n=geometry.attributes.normal,wear=[],edge=[];
    for(let i=0;i<p.count;i++){wear.push(p.getX(i),p.getZ(i)+18,n.getY(i)>.5?A.seed('study-road:'+side):-1);edge.push(p.getX(i)/3.7);}
    geometry.setAttribute('roadWear',new T.Float32BufferAttribute(wear,3));geometry.setAttribute('roadEdge',new T.Float32BufferAttribute(edge,1));resources.add(m);asphaltMaterials.push(m);pavement.material=[mat('charred'),mat('charred'),m,mat('charred'),mat('charred'),mat('charred')];}

   box(side*11.4,.14,0,3.4,.3,36,'tile','study-raised-tiled-footway');
   for(const x of [side*1.3,side*9.45])for(let i=0;i<18;i++)box(x,.16,-17+i*2,.22,.32,1.92,'kerb','study-kerb-block');
   // Visible open invert/channel and separate slotted covers, not a pipe network.
   box(side*9.02,-.07,0,.5,.10,36,'drain','study-channel-invert');
   for(const x of [side*8.77,side*9.27])box(x,.045,0,.06,.25,36,'dirty','study-channel-wall');
   for(const z of [-12,0,12])for(let j=0;j<8;j++)box(side*9.02,.10,z-.45+j*.13,.46,.045,.045,'metal','study-open-grate-bar');
   for(const z of [-11,11]){box(side*11.6,2.95,z,.13,5.9,.13,'metal','study-pole');box(side*11.3,5.88,z,.7,.08,.12,'metal','study-pole-arm');box(side*11,5.82,z,.38,.09,.23,'clean','study-unpowered-lamp-head');}
  }
  box(0,.07,0,2.35,.28,36,'dirty','study-raised-median');
  box(0,.23,0,1.95,.05,35.6,'garden','study-planted-divider');
  for(const [i,kind]of ['clean','dirty','soil','tile','charred'].entries())box(-10+i*5,.04,20,4,.15,3,kind,'study-surface-sample-'+kind);
  // Three research-informed leaf forms shown at authored, explicitly unmapped sites.
  for(const [i,form]of ['broadleaf','compound','columnar'].entries()){
   const z=-12+i*12;box(0,1.7,z,.18,3.2,.18,'soil','study-tree-trunk');
   const tex=leafTexture(T,form),m=new T.MeshStandardMaterial({map:tex,vertexColors:true,side:T.DoubleSide,alphaTest:.42,roughness:.95}),g=N.crownGeometry(T,false);resources.add(tex);resources.add(m);resources.add(g);const mesh=new T.Mesh(g,m);mesh.position.set(0,4,z);mesh.scale.set(form==='columnar'?.7:1.5,form==='columnar'?2:1.2,form==='columnar'?.7:1.5);mesh.userData={kind:'study-'+form+'-foliage',speciesIdentification:false};mesh.castShadow=true;group.add(mesh);
  }
  const barrierStudy=createBarrierMeshes(T,['bars','chainlink','guardrail'].map((style,i)=>({points:[[15,-14+i*12],[15,-7+i*12]],heightM:1.4,style})));group.add(barrierStudy.group);
  let disposed=false;return {group,setWetness(v){const w=Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;materials.forEach(m=>m.userData.wet.value=w);asphaltMaterials.forEach(m=>R.updateMaterial(m,w));barrierStudy.setWetness(w);},setWear(v){asphaltMaterials.forEach(m=>A.setWear(m,v));},dispose(){if(disposed)return;disposed=true;barrierStudy.dispose();resources.forEach(r=>r.dispose());group.removeFromParent();}};
 }
 const api={createBarrierMeshes,createStreetStudy,hash,surfaceMaterial,verifyIntegrity,validate,treeForm,leafTexture,layout,create};if(node)module.exports=api;else root.AuraNairobiPublicRealm=api;
})(typeof globalThis!=='undefined'?globalThis:this);
