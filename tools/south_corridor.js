/* Source-plan corridor scenery. Display geometry never changes source arrays or driving topology. */
(function(root){
 'use strict';
 const N=typeof module!=='undefined'&&module.exports?require('./nairobi_detail.js'):root.AuraNairobiDetail;
 const D=typeof module!=='undefined'&&module.exports?require('./corridor_district.js'):root.AuraCorridorDistrict;
 const B=typeof module!=='undefined'&&module.exports?require('./corridor_bulk.js'):root.AuraCorridorBulk;
 const H=typeof module!=='undefined'&&module.exports?require('./corridor_neighborhoods.js'):root.AuraCorridorNeighborhoods;
 const Z=typeof module!=='undefined'&&module.exports?require('./park_finish.js'):root.AuraParkFinish;
 const G=typeof module!=='undefined'&&module.exports?require('./landmark_guide.js'):root.AuraLandmarkGuide;
 const W=typeof module!=='undefined'&&module.exports?require('./southern_ecosystem.js'):root.AuraSouthernEcosystem;
 const V=typeof module!=='undefined'&&module.exports?require('./thika_ecosystem.js'):root.AuraThikaEcosystem;
 const Q=typeof module!=='undefined'&&module.exports?require('./mwiki_finishing.js'):root.AuraMwikiFinishing;
 const M=typeof module!=='undefined'&&module.exports?require('./thika_mwiki.js'):root.AuraThikaMwiki;
 const J=typeof module!=='undefined'&&module.exports?require('./thika_junctions.js'):root.AuraThikaJunctions;
 const C=typeof module!=='undefined'&&module.exports?require('./thika_concepts.js'):root.AuraThikaConcepts;
 const E=typeof module!=='undefined'&&module.exports?require('./thika_enhancement.js'):root.AuraThikaEnhancement;
 const O=typeof module!=='undefined'&&module.exports?require('./ordered_roads.js'):root.AuraOrderedRoads;
 const K=typeof module!=='undefined'&&module.exports?require('./thika_side.js'):root.AuraThikaSide;
 const L=typeof module!=='undefined'&&module.exports?require('./corridor_landscape.js'):root.AuraCorridorLandscape;
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh.js'):root.AuraSourceBuildingMesh;
 function ribbon(points,width,offset=0){
  if(!Array.isArray(points)||points.length<2||points.length>512||!Number.isFinite(width)||width<=0||!Number.isFinite(offset))throw Error('Invalid road ribbon');
  const out=[];
  for(let i=0;i<points.length;i++){
   const p=points[i];if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('Invalid road point');
   const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
   const incoming=i?[p[0]-a[0],p[1]-a[1]]:[b[0]-p[0],b[1]-p[1]],outgoing=i<points.length-1?[b[0]-p[0],b[1]-p[1]]:incoming;
   const l=Math.hypot(...incoming),r=Math.hypot(...outgoing);if(l<.01||r<.01)throw Error('Degenerate road segment');
   const n1=[-incoming[1]/l,incoming[0]/l],n2=[-outgoing[1]/r,outgoing[0]/r],sum=[n1[0]+n2[0],n1[1]+n2[1]],len=Math.hypot(...sum);
   const n=len>.01?sum.map(v=>v/len):n2,den=Math.max(.5,n[0]*n2[0]+n[1]*n2[1]);
   for(const side of [-1,1]){const d=(offset+side*width/2)/den;out.push([p[0]+n[0]*d,p[1]+n[1]*d]);}
  }return out;
 }
 // These are explicit game-construction defaults, never source width/grade tags.
 function roadProfile(r){
  const elevated=r.name==='Nairobi Expressway';
  return {widthM:elevated?8:r.name==='Southern Bypass'?7:r.properties?.highway==='trunk'||['Mombasa Road','Nairobi - Mombasa Road'].includes(r.name)?9:6,
   topM:elevated?8:.12,shoulderM:.5,edgePaintM:.10,sourceWidthM:null,sourceElevationM:null,
   status:'Game-scale construction defaults on retained map alignment; source width, grade, lane count and junction connectivity unknown'};
 }
 function create(T,data,{cbd=null,expansion=null,thika=null,ordered=null,pilot=null,concepts=null,junctions=null,mwiki=null,finishing=null,finishingSourceSha=null,ecosystem=null,southern=null,southernContext=null,landmarks=null,parkFinish=null}={}){
  if(data?.schemaVersion!==1||data.mapPlacement!==false||data.navigationReady!==false||data.collision!==false||!data.stadium||!data.roads?.length||data.roads.length>80||!data.buildings?.length||data.buildings.length>128||data.anchors?.length!==3)throw Error('Invalid isolated corridor');
  if(cbd&&(cbd.schemaVersion!==1||JSON.stringify(cbd.frame)!==JSON.stringify(data.frame)||cbd.mapPlacement!==false||cbd.navigationReady!==false||cbd.collision!==false||cbd.roads?.length>200||(cbd.alignments?.length||0)>2||cbd.buildings?.length>160||cbd.stages?.length!==3||cbd.junctions?.length!==3))throw Error('Invalid CBD evidence');
  const group=new T.Group(),layers={},materials=new Set(),textures=new Set(),batches=new Map(),targets={},inventory={groundRoads:0,elevatedRoads:0,sourceBuildings:0,referenceLandmarks:3};
  group.userData={mapPlacement:false,collision:false,navigationReady:false,appearance:'source-plan-plus-explicit-artistic-dimensions'};
  for(const key of ['parkFinishGround','parkFinishNature','parkFinishRoads','parkFinishTraces','parkFinishLabels','landmarkGuide','southernSource','southernBuildings','southernGrounds','southernNature','southernFixtures','southernLabels','ecosystemBuildings','ecosystemGrounds','ecosystemNature','ecosystemFixtures','ecosystemLabels','mwikiFinishEntries','mwikiFinishShade','mwikiFinishRear','mwikiFinishRoofs','mwikiFinishBalconies','mwikiFinishFrontages','mwikiFinishYards','mwikiFinishLabels','mwikiRoads','mwikiBuildings','mwikiInfill','mwikiDetails','mwikiPiers','mwikiLabels','mwikiWalkover','junctionUpper','junctionLower','junctionBuildings','junctionLabels','junctionWalkover','thikaConcept','thikaConceptLabels','thikaPilot','thikaPilotLabels','thikaPilotConflicts','thikaPilotInspection','orderedSouth','orderedRoundaboutRoads','orderedHighway','orderedDecor','orderedLabels','thikaWater','thikaBanks','thikaWaterEvidence','thikaStudyLabels','kasaraniStadium','expansionRoads','parkBoundary','parkNature','jkiaRunway','expansionReferences','expansionLabels','streetscapeKit','ground','expressway','buildings','stadium','references','sameerDetails','district','districtMarkers','bulkRoads','bulkSurfaces','bulkBuildings','bulkReferences','bulkLabels','upperHillBuildings','upperHillRoads','thikaBuildings','thikaRoads','neighborhoodLabels','airtelSurfaces','airtelRoutes','labels','landscape','cbdRoads','cbdBuildings','markers']){layers[key]=new T.Group();layers[key].name=key;group.add(layers[key]);}
  const remember=m=>{materials.add(m);return m;},mat=(color,roughness=.85)=>remember(N.linearMaterial(new T.MeshStandardMaterial({color,roughness,metalness:roughness<.5?.18:0})));
  const concrete=remember(N.streetMaterial(T)),asphalt=mat('#282f2f'),paint=mat('#d9d3b5'),metal=mat('#56676a',.45),leaf=mat('#596f47'),bark=mat('#695d47'),red=mat('#a73435'),roof=mat('#777d72'),earth=mat('#8b8069');
  const facades=new Map();function facade(color,style='city',storeyM=3.2){const key=color+style+storeyM.toFixed(4);if(!facades.has(key))facades.set(key,remember(N.facadeMaterial(T,{color,style,storeyM})));return facades.get(key);}
  function cube(parent,w,h,d,x,y,z,material,angle=0){const key=parent.name+':'+material.uuid;let batch=batches.get(key);if(!batch){batch={parent,material,items:[]};batches.set(key,batch);}batch.items.push({w,h,d,x,y,z,angle});}
  function surface(parent,points,width,y,material,offset=0){const edges=ribbon(points,width,offset),v=[],index=[];for(const p of edges)v.push(p[0],y,-p[1]);for(let i=0;i<points.length-1;i++){const n=i*2;index.push(n,n+2,n+1,n+1,n+2,n+3);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(index);geo.computeVertexNormals();const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  let constructedMaterials=null;
  function buildRoads(records,parent){
   if(!Array.isArray(records)||records.length<1||records.length>160)throw Error('Invalid bounded road construction batch');
   if(!constructedMaterials){
    const asphalt=mat('#303937',.94),shoulder=mat('#726d5d',.96),edge=mat('#c7c2a5',.9);
    // Layered negative depth bias avoids coplanar flicker without pushing long,
    // narrow road triangles below the ground datum at distant map coordinates.
    for(const [m,factor,units]of [[shoulder,-.5,-1],[asphalt,-1,-2],[edge,-2,-3]]){m.polygonOffset=true;m.polygonOffsetFactor=factor;m.polygonOffsetUnits=units;}
    asphalt.extensions={derivatives:true};
    asphalt.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 vConstructedRoadP;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvConstructedRoadP=position;');shader.fragmentShader='varying vec3 vConstructedRoadP;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float fade=1.0-smoothstep(0.025,0.15,max(fwidth(vConstructedRoadP.x),fwidth(vConstructedRoadP.z)));
     float grain=fract(sin(dot(floor(vConstructedRoadP.xz*29.0),vec2(12.9898,78.233)))*43758.5453);
     diffuseColor.rgb*=0.96+(grain-0.5)*0.12*fade;`);};asphalt.customProgramCacheKey=()=> 'source-road-construction-grain-v1';
    constructedMaterials={asphalt,shoulder,edge};
   }
   const shoulder={vertices:[],indices:[],spans:[]},paint={vertices:[],indices:[],spans:[]},audit=[],seen=new Set();
   function pack(buffer,points,width,y,offset,id){const edges=ribbon(points,width,offset),start=buffer.vertices.length/3;for(const p of edges)buffer.vertices.push(p[0],y,-p[1]);for(let i=0;i<points.length-1;i++){const n=start+i*2;buffer.indices.push(n,n+2,n+1,n+1,n+2,n+3);}buffer.spans.push({sourceId:id,firstVertex:start,vertexCount:edges.length});}
   for(const r of records){
    if(!r.sourceId||seen.has(r.sourceId)||!r.points||r.points.length<2||r.points.length>512)throw Error('Invalid unique construction road');seen.add(r.sourceId);
    const p=roadProfile(r),mesh=surface(parent,r.points,p.widthM,p.topM,constructedMaterials.asphalt);
    mesh.userData={sourceId:r.sourceId,kind:'constructed-pavement',geometryStatus:'retained-source-alignment; artistic road cross-section; not navigation topology',profile:p};
    pack(shoulder,r.points,p.widthM+p.shoulderM*2,p.topM-.025,0,r.sourceId);
    for(const side of [-1,1])pack(paint,r.points,p.edgePaintM,p.topM+.012,side*(p.widthM/2-.18),r.sourceId);
    audit.push({sourceId:r.sourceId,...p});
   }
   for(const [kind,b,material]of [['shoulders',shoulder,constructedMaterials.shoulder],['edge-paint',paint,constructedMaterials.edge]]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.vertices,3));g.setIndex(b.indices);g.computeVertexNormals();const m=new T.Mesh(g,material);m.receiveShadow=true;m.userData={kind,spans:b.spans,geometryStatus:'batched-artistic-detail; triangles stay within each source piece; no joins'};parent.add(m);}
   return {count:audit.length,profiles:audit,connectionPolicy:'none-no-inferred-joins',status:'Constructed visual roads from retained map data. Widths, shoulders, edge paint and flat/default elevations are artistic; visual crossings do not establish junctions.'};
  }
  function at(points,station){let left=station;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(left<=l||i===points.length-1){const t=Math.min(1,left/l);return {x:a[0]+(b[0]-a[0])*t,n:a[1]+(b[1]-a[1])*t,angle:Math.atan2(b[1]-a[1],b[0]-a[0]),normal:[-(b[1]-a[1])/l,(b[0]-a[0])/l]};}left-=l;}}
  function tag(text,x,y,z,width=105,parent=layers.labels){
   if(typeof document==='undefined')return;const c=document.createElement('canvas');c.width=768;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='rgba(17,39,37,.91)';ctx.fillRect(0,0,768,96);ctx.fillStyle='#ddc390';ctx.fillRect(0,0,8,96);ctx.fillStyle='#f0ebd9';ctx.font='500 29px system-ui';ctx.textBaseline='middle';ctx.fillText(text,25,48,720);const texture=new T.CanvasTexture(c);texture.encoding=T.sRGBEncoding;textures.add(texture);const sprite=new T.Sprite(remember(new T.SpriteMaterial({map:texture,depthTest:false,toneMapped:false})));sprite.position.set(x,y,z);sprite.scale.set(width*.6,width*.6/8,1);sprite.renderOrder=8;parent.add(sprite);
  }
  const assumptions=data.displayAssumptions;
  const detailedIds=new Set([...(cbd?.roads||[]),...(cbd?.alignments||[])].map(r=>r.sourceId));
  const renderRoads=[...data.roads.filter(r=>!detailedIds.has(r.sourceId)),...(cbd?.roads||[]),...(cbd?.alignments||[])];
  if(cbd){inventory.cbdRoads=cbd.roads.length;inventory.cbdElevated=cbd.alignments?.length||0;inventory.cbdBuildings=cbd.buildings.length;inventory.supersededSimplified=data.roads.filter(r=>detailedIds.has(r.sourceId)).length;}
  for(const road of renderRoads){
   const detailed=detailedIds.has(road.sourceId),shared=road.tags?.highway==='living_street';
   const elevated=road.name==='Nairobi Expressway',parent=elevated?layers.expressway:detailed?layers.cbdRoads:layers.ground,y=elevated?assumptions.expresswayDeckTopM:.12,w=shared?6:elevated?assumptions.expresswayCarriagewayWidthM:assumptions.groundCarriagewayWidthM;
   if(!Number.isFinite(y)||y<0||y>20||!Number.isFinite(w)||w<3||w>16)throw Error('Unsafe display dimensions');
   const m=surface(parent,road.points,w,y,asphalt);m.userData={sourceId:road.sourceId,geometryStatus:'retained-source-centreline; artistic width and elevation'};
   if(!detailed||elevated)inventory[elevated?'elevatedRoads':'groundRoads']++;
   if(elevated){
    // Authored slab edge/underside around the retained horizontal trace.
    const edges=ribbon(road.points,w),v=[],index=[];
    for(const p of edges)v.push(p[0],y-.05,-p[1],p[0],y-.65,-p[1]);
    for(let i=0;i<road.points.length-1;i++)for(const side of [0,1]){const a=(i*2+side)*2,b=((i+1)*2+side)*2;index.push(a,a+1,b,b,a+1,b+1);}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(index);geo.computeVertexNormals();const edge=new T.Mesh(geo,concrete);edge.material.side=T.DoubleSide;edge.castShadow=true;parent.add(edge);surface(parent,road.points,w,y-.65,concrete);
   }

   for(const side of [-1,1])surface(parent,road.points,elevated?.35:.32,y+(elevated?.65:.05),elevated?concrete:paint,side*(w/2-.2));
   // Authored road paint and sample supports; no inferred joins or restrictions.
   const length=road.stationsM.at(-1);
   for(let s=7;!shared&&s<length-4;s+=14){const p=at(road.points,s);cube(parent,4,.025,.13,p.x,y+.035,-p.n,paint,p.angle);}
   if(elevated){
    if(!Number.isFinite(assumptions.supportPitchM)||assumptions.supportPitchM<20)throw Error('Invalid illustrative support pitch');
    for(let s=20;s<length-12;s+=assumptions.supportPitchM){const p=at(road.points,s);cube(parent,1.5,y-1,1.5,p.x,(y-1)/2,-p.n,concrete);cube(parent,w-.6,.6,2,p.x,y-.7,-p.n,concrete,p.angle);}
   }
  }
  for(const [i,b]of data.buildings.entries()){
   const m=P.createPrism(T,b,N.center(b.footprint),roof,facade(N.buildingAppearance(b).color,N.buildingAppearance(b).style));m.castShadow=m.receiveShadow=true;m.userData.sourceId=b.sourceId;layers.buildings.add(m);inventory.sourceBuildings++;
  }
  if(cbd){
   for(const [i,b]of cbd.buildings.entries()){
    const archives=b.tags?.name==='Kenya National Archives',odeon=b.tags?.name==='Odeon';
    const m=P.createPrism(T,b,N.center(b.footprint),archives?mat('#527b51'):roof,facade(archives?'#c5b991':odeon?'#a99b7d':N.buildingAppearance(b).color,archives?'heritage':odeon?'city':N.buildingAppearance(b).style));m.userData.sourceId=b.sourceId;layers.cbdBuildings.add(m);
   }
   for(const s of cbd.stages){const [x,n]=s.point;targets[s.id]={point:[x,-n],distance:s.id==='bs'?270:210,elevation:.8,name:s.name,status:s.status+' Streets and surrounding building plans are retained source geometry; widths, facade details and untagged heights are artistic.',url:s.researchUrl};tag(s.name+' · area reference',x,32,-n,105);}
   for(const j of cbd.junctions){const [x,n]=j.point;targets[j.id]={point:[x,-n],distance:210,elevation:1.2,name:j.name,status:j.precision+'. Circulating surfaces follow supplied pieces separately. Widths are artistic; no island boundary, traffic signal layout or legal turns have been inferred.',url:j.id==='haile'?cbd.roads.find(r=>r.sourceId===j.sourceIds[0]).sourceUrl:data.roadSource.url};tag(j.name+' · source road pieces',x,22,-n,120);}
   const marker=remember(new T.LineBasicMaterial({color:0xd5b879,depthTest:false,toneMapped:false}));
   for(const s of [...cbd.stages,...cbd.junctions]){const [x,n]=s.point,points=Array.from({length:49},(_,i)=>new T.Vector3(x+Math.cos(i/48*Math.PI*2)*5,.4,-n+Math.sin(i/48*Math.PI*2)*5)),m=new T.Line(new T.BufferGeometry().setFromPoints(points),marker);m.renderOrder=6;m.userData.geometryStatus='Camera annotation only, not an island or terminal boundary';layers.markers.add(m);}
  }
  const stadium=data.stadium,ring=stadium.footprint,c=N.center(ring),angle=stadium.dimensions.enclosingAngleDeg*Math.PI/180;
  // These scaled rings are authored terraces, not source interior boundaries.
  function flatShape(parent,outer,inner,y,material,depth=0){const shape=new T.Shape(outer.map(p=>new T.Vector2(p[0],p[1])));if(inner){const hole=new T.Path(inner.map(p=>new T.Vector2(p[0],p[1])));shape.holes.push(hole);}const geo=depth?new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1,curveSegments:1}):new T.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);const m=new T.Mesh(geo,material);m.position.y=y;parent.add(m);return m;}
  const scaled=f=>ring.map(p=>[c[0]+(p[0]-c[0])*f,c[1]+(p[1]-c[1])*f]);
  flatShape(layers.stadium,ring,null,.04,earth).userData.sourceId=stadium.sourceId;
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dn=b[1]-a[1];cube(layers.stadium,Math.hypot(dx,dn),7.5,.7,(a[0]+b[0])/2,3.75,-(a[1]+b[1])/2,concrete,Math.atan2(dn,dx));}
  const seating=[mat('#396f4e'),mat('#a94b40'),mat('#3d4944')];
  for(let tier=0;tier<9;tier++)flatShape(layers.stadium,scaled(.76+tier*.027),scaled(.733+tier*.027),.15+tier*.85,seating[Math.floor(tier/3)],.85);
  function local(x,z){return [c[0]+Math.cos(angle)*x-Math.sin(angle)*z,c[1]+Math.sin(angle)*x+Math.cos(angle)*z];}
  function ellipse(a,b){return Array.from({length:97},(_,i)=>{const t=i/96*Math.PI*2;return local(Math.cos(t)*a,Math.sin(t)*b);});}
  flatShape(layers.stadium,ellipse(98,55),null,.16,mat('#a35b44'));
  flatShape(layers.stadium,ellipse(87,44),null,.19,mat('#5f794a'));
  for(let lane=0;lane<8;lane++)surface(layers.stadium,ellipse(88+lane*1.25,45+lane*1.25),.10,.26,paint);
  flatShape(layers.stadium,[local(-52.5,-34),local(52.5,-34),local(52.5,34),local(-52.5,34)],null,.30,mat('#547641'));
  const field=[local(-52.5,-34),local(52.5,-34),local(52.5,34),local(-52.5,34),local(-52.5,-34)];surface(layers.stadium,field,.16,.39,paint);surface(layers.stadium,[local(0,-34),local(0,34)],.16,.39,paint);
  for(const end of [-1,1]){const x=end*52.5,inside=x-end*16.5;surface(layers.stadium,[local(x,-20.16),local(inside,-20.16),local(inside,20.16),local(x,20.16)],.16,.39,paint);const p=local(end*53.2,0);for(const z of [-3.66,3.66]){const q=local(end*53.2,z);cube(layers.stadium,.12,2.44,.12,q[0],1.48,-q[1],paint);}cube(layers.stadium,.12,.12,7.44,p[0],2.70,-p[1],paint,angle);}
  const circle=Array.from({length:65},(_,i)=>local(Math.cos(i/64*Math.PI*2)*9.15,Math.sin(i/64*Math.PI*2)*9.15));surface(layers.stadium,circle,.13,.39,paint);
  // Partial long-side canopy: reference-inspired, not a reconstruction of 2026 works.
  const canopy=mat('#427d93');
  for(const end of [-1,1]){const p=local(end*35,69);cube(layers.stadium,68,.6,17,p[0],12,-p[1],canopy,angle);for(const x of [-62,-10,10,62]){const q=local(x,73);cube(layers.stadium,.55,11,.55,q[0],5.5,-q[1],metal);}}
  const lamp=remember(new T.MeshStandardMaterial({color:0xc9cfb4,emissive:0xb9cbbb,emissiveIntensity:.35}));
  for(const x of [-85,85])for(const z of [-62,62]){const p=local(x,z);cube(layers.stadium,.7,25,.7,p[0],12.5,-p[1],metal);cube(layers.stadium,5,2,.7,p[0],25,-p[1],metal,angle);for(const dx of [-1.5,0,1.5]){const q=local(x+dx,z-.4);cube(layers.stadium,1.1,1.3,.2,q[0],25,-q[1],lamp,angle);}}
  targets.nyayo={point:[c[0],-c[1]],distance:370,elevation:.95,name:'Nyayo National Stadium',status:'Retained outer outline ≈ 248 × 165 m. Terraces, track, 105 × 68 m field, partial canopy, goals and heights are artistic; not a certified layout or current renovation survey.',url:stadium.sourceUrl};
  targets.roads={point:[350,350],distance:105,elevation:.23,name:'Roads below and beside the Expressway',status:'Source corridor traces with 9 m display carriageways. An 8 m elevated deck and 40 m sample pier spacing are artistic. No junctions, ramps, driving collision or legal access are inferred.',url:data.roadSource.url};
  tag('NYAYO · source outline / artistic interior',c[0],31,-c[1],125);
  function referenceBlock(parent,x,z,w,h,d,style='tower',color='#9ba6a1'){
   const b={footprint:[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],heightM:h,floors:Math.max(1,Math.round(h/3.2)),sourceId:'artistic-reference-not-source-footprint'};
   const m=P.createPrism(T,b,[x,z],roof,facade(color,style));m.userData.geometryStatus='wholly-artistic-reference-massing';parent.add(m);return m;
  }
  const glass=mat('#477684',.35),pale=mat('#b5b09c');
  for(const a of data.anchors){
   const [x,n]=a.point,parent=layers.references;
   if(a.id==='airtel'){
    referenceBlock(parent,x,n,65,5,32,'tower','#a4aba0');
    referenceBlock(parent,x-20,n,23,33,23,'tower','#b4b09d');referenceBlock(parent,x+20,n,23,33,23,'tower','#b4b09d');
    cube(parent,17,39,17,x,19.5,-n,glass);for(const side of [-1,1])cube(parent,2,40,19,x+side*9.5,20,-n,pale);
    for(let floor=0;floor<9;floor++)for(const side of [-1,1])cube(parent,24,.65,1.1,x+side*20,6+floor*3.2,-n+12,pale);
    cube(parent,17,3.2,.6,x+20,35,-n+12,red);
    tag('AIRTEL KENYA · approximate reference',x,48,-n,115);
   }else if(a.id==='sameer'){
    const layout=F.layout(a.point,renderRoads.map(r=>({sourceId:r.sourceId,name:r.name,points:r.points,ribbon:ribbon(r.points,r.tags?.highway==='living_street'?6:r.name==='Nairobi Expressway'?assumptions.expresswayCarriagewayWidthM:assumptions.groundCarriagewayWidthM)})));
    group.userData.sameerFrontage=layout;
    const stones=['#858578','#74766b','#99978a'].map(c=>mat(c)),stone=stones[0],details=layers.sameerDetails,wire=mat('#4e5a56',.45),path=mat('#aba48e');
    for(const asset of layout.assets){
     const [ax,an]=asset.point;
     if(asset.kind==='tree'){
      cube(layers.landscape,.55,5,.55,ax,2.5,-an,bark);const tree=new T.Mesh(new T.IcosahedronGeometry(3.4,1),leaf);tree.position.set(ax,6,-an);tree.scale.set(1,1.25,.9);layers.landscape.add(tree);continue;
     }
     if(['building','glazing','roof','guardhouse'].includes(asset.kind)){
      const m=referenceBlock(parent,ax,an,asset.width,asset.height,asset.depth,'sameer-approved','#b09f7d');
      if(asset.kind==='glazing')m.material[1]=glass;
      m.geometry.rotateZ(layout.angle);m.position.y=asset.elevation;
     }else{
      const material=asset.kind==='path'?path:['fence','gateLeaf'].includes(asset.kind)?wire:['gabion','gatePier'].includes(asset.kind)?stone:earth;
      // Open rail fencing, not a solid wall; all dimensions are authored.
      if(asset.kind==='fence'){
       const alongX=asset.width>asset.depth,length=Math.max(asset.width,asset.depth),count=Math.ceil(length/3);
       for(let i=0;i<=count;i++){const t=(i/count-.5)*length,p=layout.point(asset.local[0]+(alongX?t:0),asset.local[1]+(alongX?0:t));cube(details,.1,2.2,.1,p[0],1.1,-p[1],wire,layout.angle);}
       for(const h of [.25,1.1,2.1])cube(details,asset.width,.08,asset.depth,ax,h,-an,wire,layout.angle);
      }else{
       cube(details,asset.width,asset.height,asset.depth,ax,asset.height/2,-an,material,layout.angle);
       if(asset.kind==='gabion'){
        for(let i=0;i<344;i++){const p=layout.point(-111.5+i*.65,asset.local[1]);for(let row=0;row<2;row++)cube(details,.52,.32,.56,p[0],.2+row*.36,-p[1],stones[(i+row)%3],layout.angle+(i%3-1)*.14);}
        for(let i=-111.5;i<=111.5;i+=.5){const p=layout.point(i,asset.local[1]);cube(details,.025,.84,.64,p[0],.42,-p[1],wire,layout.angle);}
        for(const h of [.08,.42,.8])cube(details,224,.025,.64,ax,h,-an,wire,layout.angle);
       }
      }
     }
    }
    const gp=layout.point(112,55);targets['sameer-gate']={point:[gp[0],-gp[1]],distance:110,elevation:.45,angle:1.2,name:'Sameer · GM-facing reference gate',status:data.district?.sameerGate.status||'User-observed GM-side gate; opening and gatehouse are artistic, not a surveyed entrance. No highway link is added.',url:a.identityUrl};
    const c=layout.displayCentre;tag('SAMEER · reference / authored frontage',c[0],38,-c[1],155);
   }else{
    for(let i=0;i<3;i++){referenceBlock(parent,x+(i-1)*66,n,59,9,108,'mall','#aaa796');cube(parent,61,.4,110,x+(i-1)*66,9.2,-n,roof);for(let r=0;r<5;r++)cube(parent,59,.18,1,x+(i-1)*66,9.5,-n+(-40+r*20),metal);}
    referenceBlock(parent,x,n-78,80,13,20,'city','#aaa99b');tag('GM / ISUZU AREA · reference massing',x,33,-n,150);
   }
   targets[a.id]={point:[x,-n],distance:a.id==='airtel'?150:310,elevation:.48,name:a.name,status:a.positionStatus+'. '+a.modelStatus+'. No building footprint, site entrance or internal road is asserted.',url:a.identityUrl};
   if(a.id==='sameer'){const c=group.userData.sameerFrontage.displayCentre;targets.sameer.point=[c[0],-c[1]];targets.sameer.status=group.userData.sameerFrontage.status;continue;}
   // Authored vegetation only around reference models, not mapped land cover.
   for(let i=0;i<18;i++){const t=i/18*Math.PI*2,r=a.id==='airtel'?65:145;const tx=x+Math.cos(t)*r,tn=n+Math.sin(t)*r*.5;cube(layers.landscape,.55,5,.55,tx,2.5,-tn,bark);const g=new T.Mesh(new T.IcosahedronGeometry(3.4,1),leaf);g.position.set(tx,6,-tn);g.scale.set(1,1.25,.9);layers.landscape.add(g);}
  }
  for(const [id,sourceId,name]of [['nairobi-west','way/878248908','Nairobi West → South C surroundings'],['south-residential','way/364980926','South residential surroundings']]){
   const b=data.buildings.find(b=>b.sourceId===sourceId);if(b){const c=N.center(b.footprint);targets[id]={point:[c[0],-c[1]],distance:650,elevation:.9,name,status:'Historical source building plans and source-tagged levels; facade appearance and 3.2 m storey height are artistic. Sparse coverage is unknown, not vacant land.',url:b.sourceUrl};}
  }
  targets.overview={point:[2400,1400],distance:5600,elevation:.8,name:'Nyayo → Parkside → Sameer / GM area',status:'Partial historical corridor source geometry plus clearly marked reference massing. Blank areas are unknown, not vacant land. No straight-line road joins have been added.',url:data.roadSource.url};
  if(data.district){
   const district=D.create(T,{...data.district,airtelArea:data.anchors.find(a=>a.id==='airtel')},{roads:renderRoads.map(r=>({sourceId:r.sourceId,name:r.name,points:r.points,ribbon:ribbon(r.points,r.tags?.highway==='living_street'?6:r.name==='Nairobi Expressway'?assumptions.expresswayCarriagewayWidthM:assumptions.groundCarriagewayWidthM)})),keepOut:[...data.buildings,...(cbd?.buildings||[])].map(b=>b.footprint).concat(group.userData.sameerFrontage.assets.map(a=>a.polygon)),layers,cube,tag:(text,x,y,z,w,parent)=>tag(text,x,text.startsWith('I&M')&&data.bulk?60:y,z,text.startsWith('I&M')&&data.bulk?100:w,parent),mat,facade,roof});
   Object.assign(targets,district.targets);group.userData.district=district;
  }
  if(data.airtelRoutes){
   const a=data.airtelRoutes;
   if(a.schemaVersion!==1||a.mapPlacement!==false||a.navigationReady!==false||a.collision!==false||a.rendering!=='source-alignments-with-artistic-road-surfaces'||a.connectionPolicy!=='none-no-inferred-joins'||JSON.stringify(a.frame)!==JSON.stringify(data.frame)||!a.approaches?.length||a.approaches.length>24)throw Error('Invalid Airtel trace study');
   const gold=remember(new T.LineBasicMaterial({color:'#e5b76e'})),blue=remember(new T.LineBasicMaterial({color:'#77bdc7'}));
   for(const r of a.approaches){
    if(!r.points?.length||r.points.length<2||r.points.length>512||r.points.some(p=>p.length!==2||!p.every(Number.isFinite)))throw Error('Invalid source trace');
    const geo=new T.BufferGeometry().setFromPoints(r.points.map(p=>new T.Vector3(p[0],.32,-p[1]))),line=new T.Line(geo,r.name==='Southern Bypass'?gold:blue);line.userData={sourceId:r.sourceId,geometryStatus:'retained-horizontal-centreline; no road width, elevation, lanes or joins asserted'};layers.airtelRoutes.add(line);
    const profile=roadProfile(r);
    const middle=r.points[Math.floor(r.points.length/2)];targets['trace:'+r.sourceId]={point:[middle[0],-middle[1]],distance:Math.max(180,Math.min(4000,r.lengthM*.65)),elevation:1.3,name:r.name+' · '+r.sourceId,status:r.displayStatus+'. Constructed pavement uses an artistic '+profile.widthM+' m width with 0.5 m shoulders and edge paint on the retained alignment. Grade is not measured; road crossings are not verified junctions. Optional gold/blue lines show the source evidence. No road name, compound entrance or ramp connection is inferred.',url:a.source.url};
   }
   const p=data.anchors.find(a=>a.id==='airtel').point;targets['airtel-routes']={point:[p[0],-p[1]],distance:1150,elevation:1.25,name:'Airtel / Southern Bypass · constructed roads',status:'Twelve retained map alignments now have constructed road surfaces: six Southern Bypass pieces at an artistic 7 m width and six unnamed primary pieces at 6 m, plus shoulders and edge paint. Flat display datum is not a verified grade profile. Source lines can be overlaid separately. Likoni / Enterprise / Hillocks / Maasai names are not assigned to unnamed pieces. Internal Parkside roads and current turns remain unknown.',url:a.research.find(r=>r.id==='hillocks-maasai')?.url||a.source.url};
   const construction=buildRoads(a.approaches,layers.airtelSurfaces);inventory.airtelConstructedRoads=construction.count;
   inventory.airtelSourceTraces=a.approaches.length;group.userData.airtelRoutes={construction,connectionPolicy:a.connectionPolicy,rendering:a.rendering,source:a.source,missingCoverage:a.missingCoverage,research:a.research};
  }
  if(data.bulk){
   if(JSON.stringify(data.bulk.frame)!==JSON.stringify(data.frame))throw Error('Bulk frame mismatch');
   const bulkSurfaceRoads=data.bulk.approaches;
   // Audit constructed pavement plus shoulders; retain the previous 9 m minimum display guard band.
   const roadKeepOut=renderRoads.map(r=>({sourceId:r.sourceId,name:r.name,points:r.points,ribbon:ribbon(r.points,r.tags?.highway==='living_street'?6:r.name==='Nairobi Expressway'?assumptions.expresswayCarriagewayWidthM:assumptions.groundCarriagewayWidthM)})).concat(data.bulk.approaches.map(r=>({sourceId:r.sourceId,name:r.name,points:r.points,ribbon:ribbon(r.points,Math.max(9,roadProfile(r).widthM+roadProfile(r).shoulderM*2))}))).concat((data.airtelRoutes?.approaches||[]).map(r=>({sourceId:r.sourceId,name:r.name,points:r.points,ribbon:ribbon(r.points,Math.max(9,roadProfile(r).widthM+1))})));
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...data.bulk.buildings].map(b=>b.footprint).concat(group.userData.sameerFrontage.assets.map(a=>a.polygon),(group.userData.district?.audit||[]).filter(a=>a.polygon).map(a=>a.polygon));
   const bulk=B.create(T,data.bulk,{roads:roadKeepOut,keepOut,layers,cube,tag,mat,facade,roof,remember,buildRoads});Object.assign(targets,bulk.targets);group.userData.bulk=bulk;
   inventory.bulkSourceBuildings=data.bulk.buildings.length;inventory.bulkSourceTraces=data.bulk.approaches.length;inventory.bulkArtisticReferences=data.bulk.references.length;inventory.bulkConstructedRoads=bulk.construction.count;inventory.bulkArtisticRoadRibbons=bulkSurfaceRoads.length;
  }
  if(data.neighborhoods){
   const neighborhoodRoads=data.neighborhoods.regions.flatMap(r=>r.approaches);
   const allRoads=renderRoads.map(r=>({...r,ribbon:ribbon(r.points,r.tags?.highway==='living_street'?6:r.name==='Nairobi Expressway'?assumptions.expresswayCarriagewayWidthM:assumptions.groundCarriagewayWidthM)})).concat(data.bulk?.approaches||[],data.airtelRoutes?.approaches||[],neighborhoodRoads);
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...(data.bulk?.buildings||[])].map(b=>({id:b.sourceId,polygon:b.footprint,kind:'existing-source-building'}))
    .concat([{id:'nyayo-stadium',polygon:data.stadium.footprint,kind:'stadium'}],group.userData.sameerFrontage.assets.map(a=>({id:a.name,polygon:a.polygon,kind:'approved-sameer'})),
     (group.userData.district?.audit||[]).concat(group.userData.bulk?.audit||[]).filter(a=>a.polygon).map(a=>({id:a.id,polygon:a.polygon,kind:'artistic-landmark-reference'})));
   const h=H.create(T,data.neighborhoods,{frame:data.frame,layers,roads:allRoads,keepOut,buildRoads,roadProfile,ribbon,roof,facade,tag});Object.assign(targets,h.targets);group.userData.neighborhoods=h;
   inventory.neighborhoodSourceBuildings=h.regions.reduce((n,r)=>n+r.sourceBuildings,0);inventory.neighborhoodConstructedBuildings=h.renderedBuildings.length;inventory.neighborhoodWithheldBuildings=h.audit.filter(a=>a.status==='withheld-display-conflict').length;inventory.neighborhoodConstructedRoads=neighborhoodRoads.length;
  }
  if(expansion){
   const allRoads=renderRoads.concat(data.bulk?.approaches||[],data.airtelRoutes?.approaches||[],data.neighborhoods?.regions.flatMap(r=>r.approaches)||[]);
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...(data.bulk?.buildings||[]),...(group.userData.neighborhoods?.renderedBuildings||[])].map(b=>({id:b.sourceId,polygon:b.footprint,kind:'source-building'}))
    .concat([{id:'nyayo-stadium',polygon:data.stadium.footprint}],group.userData.sameerFrontage.assets.map(a=>({id:a.name,polygon:a.polygon})),(group.userData.district?.audit||[]).concat(group.userData.bulk?.audit||[]).filter(a=>a.polygon).map(a=>({id:a.id,polygon:a.polygon})));
   const l=L.create(T,expansion,{frame:data.frame,layers,roads:allRoads,keepOut,buildRoads,roadProfile,ribbon,cube,tag,mat,facade,roof,structuralConcrete:concrete});Object.assign(targets,l.targets);group.userData.expansion=l;
   inventory.expansionRoads=l.constructedRoads;inventory.expansionWithheldRoads=l.withheldRoads;inventory.expansionReferences=l.artisticReferences;inventory.parkTrees=l.treePositions.length;
  }
  if(thika){
   const roads=renderRoads.concat(data.bulk?.approaches||[],data.airtelRoutes?.approaches||[],data.neighborhoods?.regions.flatMap(r=>r.approaches)||[]);
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...(data.bulk?.buildings||[]),...(group.userData.neighborhoods?.renderedBuildings||[])].map(b=>({id:b.sourceId,polygon:b.footprint}))
    .concat(group.userData.sameerFrontage.assets.map(a=>({id:a.name,polygon:a.polygon})),(group.userData.district?.audit||[]).concat(group.userData.bulk?.audit||[],group.userData.expansion?.audit||[]).filter(a=>a.polygon).map(a=>({id:a.id,polygon:a.polygon})));
   const k=K.create(T,thika,{frame:data.frame,layers,roads,keepOut,ribbon,cube,tag,mat,remember});Object.assign(targets,k.targets);group.userData.thika=k;
   inventory.thikaWaterFeatures=k.sourceFeatures;inventory.thikaCulvertFeatures=k.culvertFeatures;inventory.thikaWaterSegments=k.surfaceSegments;inventory.thikaWithheldSegments=k.withheldSegments;inventory.kasaraniConstructed=k.stadium.status==='constructed-source-outline-artistic-interior';
  }
  if(ordered){
   const roads=renderRoads.concat(data.bulk?.approaches||[],data.airtelRoutes?.approaches||[],data.neighborhoods?.regions.flatMap(r=>r.approaches)||[],expansion?.cbdRoads||[],expansion?.airportRoads||[]);
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...(data.bulk?.buildings||[]),...(group.userData.neighborhoods?.renderedBuildings||[])].map(b=>({id:b.sourceId,polygon:b.footprint}))
    .concat([{id:'nyayo-stadium',polygon:data.stadium.footprint}],thika&&group.userData.thika?.stadium.status.startsWith('constructed')?[{id:thika.stadium.sourceId,polygon:thika.stadium.footprint}]:[],group.userData.sameerFrontage.assets.map(a=>({id:a.name,polygon:a.polygon})),(group.userData.district?.audit||[]).concat(group.userData.bulk?.audit||[],group.userData.expansion?.audit||[]).filter(a=>a.polygon).map(a=>({id:a.id,polygon:a.polygon})));
   if(expansion){const e=ribbon(expansion.runway.points,expansion.runway.widthM+12);keepOut.push({id:'jkia-runway',polygon:[e[0],e[1],e[3],e[2]]});}
   const o=O.create(T,ordered,{frame:data.frame,layers,roads,keepOut,buildRoads,roadProfile,ribbon,cube,tag,mat});Object.assign(targets,o.targets);group.userData.ordered=o;
   inventory.orderedConstructedRoads=o.constructedRoads;inventory.orderedWithheldRoads=o.withheldRoads;inventory.orderedDecorations=o.decorationAudit.filter(a=>a.status==='constructed-artistic-inset').length;
  }
  if(pilot||concepts){
   const roads=renderRoads.concat(data.bulk?.approaches||[],data.airtelRoutes?.approaches||[],data.neighborhoods?.regions.flatMap(r=>r.approaches)||[],expansion?.cbdRoads||[],expansion?.airportRoads||[],ordered?.phases.flatMap(p=>p.roads)||[]);
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...(data.bulk?.buildings||[]),...(group.userData.neighborhoods?.renderedBuildings||[])].map(b=>({id:b.sourceId,polygon:b.footprint}))
    .concat([{id:'nyayo-stadium',polygon:data.stadium.footprint}],thika?[{id:thika.stadium.sourceId,polygon:thika.stadium.footprint}]:[],group.userData.sameerFrontage.assets.map(a=>({id:a.name,polygon:a.polygon})),(group.userData.district?.audit||[]).concat(group.userData.bulk?.audit||[],group.userData.expansion?.audit||[]).filter(a=>a.polygon).map(a=>({id:a.id,polygon:a.polygon})),(group.userData.ordered?.decorationAudit||[]).filter(a=>a.status==='constructed-artistic-inset').map(a=>({id:a.id,polygon:a.polygon})));
   if(pilot){const enhanced=E.create(T,pilot,{roads,sourceSha:data.neighborhoods?.roadSource.sha256,keepOut,layers,roadProfile,ribbon,mat,tag,remember});Object.assign(targets,enhanced.targets);group.userData.thikaPilot=enhanced;
   inventory.thikaPilotPieces=enhanced.candidatePieces;inventory.thikaPilotPatches=enhanced.enhancedPatches;}
   if(concepts){const conceptKeepOut=keepOut.slice();for(const water of thika?.waterways||[])for(const points of water.parts){const edges=ribbon(points,water.properties.waterway==='river'?7:4.6);for(let i=1;i<points.length;i++)conceptKeepOut.push({id:water.sourceId,polygon:[edges[i*2-2],edges[i*2-1],edges[i*2+1],edges[i*2]]});}
   const invented=C.create(T,concepts,{roads,sourceSha:data.neighborhoods?.roadSource.sha256,keepOut:conceptKeepOut,layers,pilot:group.userData.thikaPilot,ribbon,roadProfile,cube,mat,tag});Object.assign(targets,invented.targets);group.userData.thikaConcepts=invented;inventory.thikaConceptSites=invented.constructedSites;}
  }
  if(junctions){
   const roads=renderRoads.concat(data.bulk?.approaches||[],data.airtelRoutes?.approaches||[],data.neighborhoods?.regions.flatMap(r=>r.approaches)||[],expansion?.cbdRoads||[],expansion?.airportRoads||[],ordered?.phases.flatMap(p=>p.roads)||[]),nearbyBuildings=group.userData.neighborhoods?.renderedBuildings||[];
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...(data.bulk?.buildings||[]),...nearbyBuildings].map(b=>({id:b.sourceId,polygon:b.footprint})).concat([{id:'nyayo-stadium',polygon:data.stadium.footprint}],thika?[{id:thika.stadium.sourceId,polygon:thika.stadium.footprint}]:[],group.userData.sameerFrontage.assets.map(a=>({id:a.name,polygon:a.polygon})),(group.userData.district?.audit||[]).concat(group.userData.bulk?.audit||[],group.userData.expansion?.audit||[]).filter(a=>a.polygon).map(a=>({id:a.id,polygon:a.polygon})));
   const j=J.create(T,junctions,{frame:data.frame,group,layers,roads,keepOut,nearbyBuildings,ribbon,cube,tag,mat,facade,roof});Object.assign(targets,j.targets);group.userData.thikaJunctions=j;inventory.junctionUpperPieces=j.upperPieces;inventory.junctionLowerPieces=j.lowerPieces;
  }
  if(mwiki){
   const roads=renderRoads.concat(data.bulk?.approaches||[],data.airtelRoutes?.approaches||[],data.neighborhoods?.regions.flatMap(r=>r.approaches)||[],expansion?.cbdRoads||[],expansion?.airportRoads||[],ordered?.phases.flatMap(p=>p.roads)||[]);
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...(data.bulk?.buildings||[]),...(group.userData.neighborhoods?.renderedBuildings||[])].map(b=>({id:b.sourceId,polygon:b.footprint})).concat([{id:'nyayo-stadium',polygon:data.stadium.footprint}],thika?[{id:thika.stadium.sourceId,polygon:thika.stadium.footprint}]:[],group.userData.sameerFrontage.assets.map(a=>({id:a.name,polygon:a.polygon})),(group.userData.district?.audit||[]).concat(group.userData.bulk?.audit||[],group.userData.expansion?.audit||[],group.userData.thikaConcepts?.audit||[]).filter(a=>a.polygon).map(a=>({id:a.id,polygon:a.polygon})),(group.userData.thikaJunctions?.buildingAudit||[]).filter(a=>a.status==='constructed-retained-source-plan').map(a=>({id:a.sourceId,polygon:a.footprint})));
   for(const water of thika?.waterways||[])for(const points of water.parts){const edges=ribbon(points,water.properties.waterway==='river'?9:6);for(let i=1;i<points.length;i++)keepOut.push({id:water.sourceId,polygon:[edges[i*2-2],edges[i*2-1],edges[i*2+1],edges[i*2]]});}
   const m=M.create(T,mwiki,{frame:data.frame,group,layers,roads,keepOut,junctions,junctionAudit:group.userData.thikaJunctions?.audit,ribbon,cube,mat,tag,facade,roof});Object.assign(targets,m.targets);group.userData.mwiki=m;
   if(finishing){const q=Q.create(T,finishing,mwiki,finishingSourceSha,m,{layers,roads,keepOut,ribbon,cube,mat,tag});Object.assign(targets,q.targets);group.userData.mwikiFinishing=q;inventory.mwikiFinishedBuildings=q.roofTerraces;inventory.mwikiBalconyFloors=q.balconyFloors;inventory.mwikiServicePads=q.servicePads;}
   inventory.mwikiSourceRoads=m.sourceRoads;inventory.mwikiSourceBuildings=m.buildingAudit.filter(a=>a.status==='constructed-source-plan').length;inventory.mwikiFictionalBuildings=m.infillAudit.filter(a=>a.status==='constructed-fictional-massing').length;inventory.mwikiPiers=m.pierAudit.filter(a=>a.status==='constructed-generic-estimated-pier').length;
  }
  if(ecosystem||southern||parkFinish){
   const roads=renderRoads.concat(data.bulk?.approaches||[],data.airtelRoutes?.approaches||[],data.neighborhoods?.regions.flatMap(r=>r.approaches)||[],expansion?.cbdRoads||[],expansion?.airportRoads||[],ordered?.phases.flatMap(p=>p.roads)||[],mwiki?.roads.map(r=>({...r,points:r.nodes.map(n=>J.project(mwiki.nodes[n],data.frame))}))||[]);
   const keepOut=[...data.buildings,...(cbd?.buildings||[]),...(data.bulk?.buildings||[]),...(group.userData.neighborhoods?.renderedBuildings||[])].map(b=>({id:b.sourceId,polygon:b.footprint})).concat([{id:'nyayo-stadium',polygon:data.stadium.footprint}],thika?[{id:thika.stadium.sourceId,polygon:thika.stadium.footprint}]:[],group.userData.sameerFrontage.assets.map(a=>({id:a.name,polygon:a.polygon})));
   for(const key of ['district','bulk','expansion','thikaConcepts'])for(const a of group.userData[key]?.audit||[])if(a.polygon)keepOut.push({id:a.id,polygon:a.polygon});
   for(const a of group.userData.ordered?.decorationAudit||[])if(a.polygon)keepOut.push({id:a.id,polygon:a.polygon});
   for(const a of group.userData.thikaJunctions?.buildingAudit||[])if(a.footprint)keepOut.push({id:a.sourceId,polygon:a.footprint});
   for(const key of ['buildingAudit','infillAudit','detailAudit','pierAudit'])for(const a of group.userData.mwiki?.[key]||[])if(a.footprint||a.polygon)keepOut.push({id:a.id||a.sourceId,polygon:a.footprint||a.polygon});
   for(const b of [...(group.userData.mwikiFinishing?.audit||[]),...(group.userData.mwikiFinishing?.groundDetails.audit||[])])for(const f of b.features)if(f.status==='constructed-fictional-detail')keepOut.push({id:b.id+'-'+f.kind,polygon:f.polygon});
   for(const water of thika?.waterways||[])for(const points of water.parts){const edges=ribbon(points,water.properties.waterway==='river'?9:6);for(let i=1;i<points.length;i++)keepOut.push({id:water.sourceId,polygon:[edges[i*2-2],edges[i*2-1],edges[i*2+1],edges[i*2]]});}
   if(expansion){const e=ribbon(expansion.runway.points,expansion.runway.widthM+12);keepOut.push({id:'jkia-runway',polygon:[e[0],e[1],e[3],e[2]]});}
   if(ecosystem){const v=V.create(T,ecosystem,{roads,sourceSha:data.neighborhoods?.roadSource.sha256,keepOut,ribbon,roadProfile,pilot:group.userData.thikaPilot,layers,mat,tag});Object.assign(targets,v.targets);group.userData.thikaEcosystem=v;inventory.ecosystemEnsembles=v.constructed;inventory.ecosystemBuildingVolumes=v.stats.buildingVolumes;}
   if(southern){const southernKeepOut=keepOut.concat((group.userData.thikaEcosystem?.audit||[]).filter(a=>a.polygon).map(a=>({id:a.id,polygon:a.polygon}))),v=W.create(T,southern,southernContext,{roads,sourceSha:data.neighborhoods?.roadSource.sha256,keepOut:southernKeepOut,ribbon,roadProfile,pilot:group.userData.thikaPilot,layers,mat,tag,facade,roof});Object.assign(targets,v.targets);group.userData.southernEcosystem=v;inventory.southernEnsembles=v.constructed;inventory.southernSourceBuildings=v.sourceAudit.filter(a=>a.status==='constructed-source-plan').length;}
   if(parkFinish){
    const parkKeepOut=keepOut.slice();
    for(const key of ['thikaEcosystem','southernEcosystem'])for(const a of group.userData[key]?.audit||[])if(a.polygon)parkKeepOut.push({id:a.id,polygon:a.polygon});
    for(const a of group.userData.southernEcosystem?.sourceAudit||[])parkKeepOut.push({id:a.sourceId,polygon:a.footprint});
    const v=Z.create(T,parkFinish,{frame:data.frame,park:expansion?.park,roads,keepOut:parkKeepOut,ribbon,roadProfile,existingTrees:group.userData.expansion?.treePositions||[],layers,mat,remember,tag,buildRoads});
    Object.assign(targets,v.targets);group.userData.parkFinish=v;inventory.parkFinishTrees=v.counts.tree;inventory.parkFinishRoads=v.constructed.length;
   }

  }
  if(landmarks){const g=G.create(T,landmarks,{frame:data.frame,layers,remember,tag});Object.assign(targets,g.targets);group.userData.landmarkGuide=g;inventory.landmarkReferences=g.records.length;}
  const dummy=new T.Object3D(),unit=new T.BoxGeometry(1,1,1);
  for(const batch of batches.values()){const mesh=new T.InstancedMesh(unit,batch.material,batch.items.length);batch.items.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.angle,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;batch.parent.add(mesh);}
  let disposed=false;group.userData.dispose=()=>{if(disposed)return;disposed=true;const geos=new Set([unit]);group.traverse(o=>{if(o.geometry)geos.add(o.geometry);});geos.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());group.removeFromParent();};
  group.userData.inventory=inventory;return {group,layers,targets,inventory};
 }
 const api={create,ribbon,roadProfile};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraSouthCorridor=api;
})(typeof globalThis!=='undefined'?globalThis:this);
