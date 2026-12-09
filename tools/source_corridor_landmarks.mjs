// Mombasa Road visual studies for the pinned Nairobi upload only.
// Parcel membership and relation parts are checked by build_source_city_polish.py.
export const CORRIDOR_PROFILES=Object.freeze({
 'way/663146547':{kind:'panari',name:'Panari Sky Centre',building:'hotel',aliases:['panari','panari sky centre','panari hotel'],menu:true},
 'way/456321428':{kind:'nextgen',name:'NexGen Mall',levels:'9',shop:'mall',aliases:['nextgen','next gen','nexgen','nextgen shopping mall'],menu:true},
 ...Object.fromEntries([895824926,895824927,895826183,895826184,895826185].map(id=>[`way/${id}`,{kind:'sameer',building:'yes',levels:'4',height:'12',aliases:['sameer','sameer business park'],menu:false}])),
});
export const CORRIDOR_PARTS=Object.freeze({
 'way/1548466202':{kind:'parkside-podium',parent:'relation/21209370',levels:'3'},
 'way/1548466192':{kind:'parkside-tower',parent:'relation/21209370',levels:'11'},
 'way/1228202050':{kind:'emara',parent:'relation/19000643',levels:'12'},
 'way/150473477':{kind:'ole-sereni',parent:'relation/19000643',levels:'5'},
 'way/1549028609':{kind:'hotel-annex',parent:'relation/19000643',building:'hotel'},
 'way/1378264234':{kind:'hotel-annex',parent:'relation/19000643',building:'yes'},
 'way/1378264232':{kind:'hotel-annex',parent:'relation/19000643',building:'yes'},
});
export function corridorProfile(city,b){
 if(city!=='nairobi'||!Object.hasOwn(CORRIDOR_PROFILES,b?.sourceId))return null;
 const p=CORRIDOR_PROFILES[b.sourceId],t=b.tags||{};if(!t.building)return null;
 for(const[k,tag]of [['name','name'],['levels','building:levels'],['height','height'],['building','building'],['shop','shop']])if(p[k]&&t[tag]!==p[k])return null;
 return p.kind;
}
export function corridorPartProfile(b){
 if(!Object.hasOwn(CORRIDOR_PARTS,b?.sourceId))return null;
 const p=CORRIDOR_PARTS[b.sourceId],t=b.tags||{};
 if(b.parentSourceId!==p.parent||p.levels&&(t['building:part']!=='yes'||t['building:levels']!==p.levels)||p.building&&t.building!==p.building)return null;
 return p.kind;
}
export function corridorAliasMatches(city,b,q){
 if(city!=='nairobi'||!Object.hasOwn(CORRIDOR_PROFILES,b?.sourceId))return false;
 const p=CORRIDOR_PROFILES[b.sourceId];return !!(q||p.menu)&&p.aliases.some(a=>a.includes(q));
}
export function corridorPartAliasMatches(b,q){
 const kind=corridorPartProfile(b);
 const aliases={'parkside-tower':['airtel','airtel centre','airtel center','parkside towers'],emara:['emara','emara ole-sereni','emara ole sereni'],'ole-sereni':['ole-sereni','ole sereni','254 ole sereni']};
 return !!aliases[kind]?.some(a=>a.includes(q));
}
export function canonicalCorridorKind(kind){return ['panari','nextgen','sameer'].includes(kind);}
export function isCorridorKind(kind){return canonicalCorridorKind(kind)||Object.values(CORRIDOR_PARTS).some(p=>p.kind===kind);}
export function createCorridorMaterials(T){
 const result={};
 const styles={
  'parkside-podium':[0xcec9b8,3.2,.82], 'parkside-tower':[0xc9cdc7,3.2,.65],
  sameer:[0xd3d2c7,3,.78],panari:[0xc6cbd0,3.2,.66],nextgen:[0xc5cab8,3.2,.74],
  emara:[0x4c7799,3.2,.46],'ole-sereni':[0xb7a17a,3.2,.90],'hotel-annex':[0xb9b29a,3.2,.9],
 };
 for(const[kind,[color,storey,roughness]]of Object.entries(styles)){
  const m=new T.MeshStandardMaterial({color,roughness,metalness:kind==='emara'?.10:0});
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 vCorridor; varying float vCorridorWall;\n'+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCorridor=position;vCorridorWall=1.-step(.5,abs(normal.y));');
   s.fragmentShader='varying vec3 vCorridor; varying float vCorridorWall;\n'+s.fragmentShader;
   const bay=kind==='ole-sereni'?3.5:kind==='emara'?1.8:kind==='sameer'?4.0:2.5;
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float storey=fract(vCorridor.y/${storey.toFixed(2)}),bay=fract((abs(vCorridor.x)+abs(vCorridor.z))/${bay.toFixed(2)});
    float ay=max(fwidth(vCorridor.y/${storey.toFixed(2)}),.002),ax=max(fwidth(bay),.002);
    float floorBand=smoothstep(.20-ay,.20+ay,storey)*(1.-smoothstep(.86-ay,.86+ay,storey));
    float pier=smoothstep(.12-ax,.12+ax,bay)*(1.-smoothstep(.88-ax,.88+ax,bay));
    vec3 glazing=${kind==='emara'?'vec3(.075,.16,.22)':kind==='ole-sereni'?'vec3(.055,.075,.052)':'vec3(.065,.13,.15)'};
    ${kind==='sameer'||kind==='nextgen'?'floorBand=max(floorBand,(1.-step(2.7,vCorridor.y))*.90);':''}
    diffuseColor.rgb=mix(diffuseColor.rgb,glazing,floorBand*pier*vCorridorWall*${kind==='emara'?'.70':'.90'});
    diffuseColor.rgb*=1.-.08*(1.-smoothstep(.025,.07,storey))*vCorridorWall;`);
  };m.customProgramCacheKey=()=>`source-corridor-${kind}-v1`;m.userData={visualEstimate:true,sourceCondition:false};result[kind]=m;
 }
 result['corridor-trim']=new T.MeshStandardMaterial({color:0xd6d5c7,roughness:.83});
 result['corridor-roof']=new T.MeshStandardMaterial({color:0x96724e,roughness:.95});return result;
}
export function makeCorridorLandmark(T,model,kind,materials,{prism,inside,polygonDistance}){
 const group=new T.Group(),pts=model.footprint,bottom=model.minHeightM||0,height=model.heightM;
 // Source parts can occupy the same base volume. Render a contained tower from
 // its sibling podium's top, without changing the record's source min-height.
 const displayBottom=kind==='parkside-tower'&&Number.isFinite(model.occludedBelowM)?Math.max(bottom,Math.min(model.occludedBelowM,height-.1)):bottom;
 prism(T,group,pts,displayBottom,height,materials[kind]);
 const fractions=kind==='parkside-podium'?[.14,.90]:kind==='parkside-tower'?[.08,.91,.98]:kind==='sameer'?[.24,.49,.74,.97]:kind==='nextgen'?[.12,.34,.56,.78,.97]:kind==='panari'?[.12,.89,.97]:kind==='emara'?[.04,.92,.98]:kind==='ole-sereni'?[.20,.40,.60,.80,.97]:[];
 for(const f of fractions){const y=height*f;if(y<displayBottom)continue;prism(T,group,pts,y,Math.min(height,y+.18),kind==='ole-sereni'&&f>.9?materials['corridor-roof']:materials['corridor-trim']);}
 // Bounded fine piers are authored relief, not surveyed window/balcony counts.
 let piers=0;
 if(['sameer','parkside-tower','panari','emara'].includes(kind)){
  for(let i=0;i<pts.length&&piers<36;i++){
   const a=pts[i],b=pts[(i+1)%pts.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<12)continue;
   const dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len,count=Math.min(10,Math.floor(len/7));
   for(let k=1;k<count&&piers<36;k++){
    const p=[a[0]+(b[0]-a[0])*k/count,a[1]+(b[1]-a[1])*k/count];
    const candidates=[1,-1].map(sign=>[p[0]-dy*.24*sign,p[1]+dx*.24*sign]);
    const q=candidates.find(q=>inside(q,pts)&&polygonDistance(q,pts)>.19);if(!q)continue;
    const h=(height-displayBottom)*.94,geometry=new T.CylinderGeometry(.13,.13,h,6),mesh=new T.Mesh(geometry,materials['corridor-trim']);
    mesh.position.set(q[0],displayBottom+h*.5,-q[1]);group.add(mesh);piers++;
   }
  }
 }
 group.userData={sourceEnvelopeUnchanged:true,historicReplica:false,piers,sourceMinHeightM:bottom,displayBottomM:displayBottom,operatingStatusKnown:false,detailDimensions:'reference-informed-estimate'};return group;
}
