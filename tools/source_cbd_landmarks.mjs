// Reference-informed CBD studies, not surveyed elevations or replacement source data.
// IDs refer only to the current canonical Nairobi upload, never legacy /drive IDs.
export const CBD_PROFILES = Object.freeze({
  'way/1393762602': {kind:'afya',name:'afya center',levels:'21',aliases:['afya centre','afya center']},
  'way/101987509': {kind:'teleposta',wikidata:'Q7696767',aliases:['telposta towers','teleposta towers']},
  'way/222009878': {kind:'nyayo',wikidata:'Q7070962',aliases:['nyayo house']},
  'way/140320795': {kind:'jamia',wikidata:'Q6146433',aliases:['jamia mosque']},
  'way/123357804': {kind:'mcmillan',name:'McMillan Library',amenity:'library',aliases:['mcmillan library','mcmillan memorial library','macmillan library']},
  'way/123357801': {kind:'mcmillan-wing',name:'McMillan Library',amenity:'library',aliases:['mcmillan library','mcmillan memorial library','macmillan library']},
  'way/123357803': {kind:'mcmillan-wing',name:'McMillan Library',amenity:'library',aliases:['mcmillan library','mcmillan memorial library','macmillan library']},
});
export function cbdProfile(city, model) {
  if(city!=='nairobi')return null;
  const p=CBD_PROFILES[model?.sourceId],t=model?.tags;
  if(!Object.hasOwn(CBD_PROFILES,model?.sourceId)||!p||!t||!t.building)return null;
  if(p.wikidata&&t.wikidata!==p.wikidata)return null;
  if(p.name&&t.name!==p.name)return null;
  if(p.levels&&t['building:levels']!==p.levels)return null;
  if(p.amenity&&t.amenity!==p.amenity)return null;
  return p.kind;
}
// Alias search never renames a source record. Used only inside the verified city.
export function cbdAliasMatches(city,model,query){
  return city==='nairobi'&&Object.hasOwn(CBD_PROFILES,model?.sourceId)&&!!CBD_PROFILES[model.sourceId].aliases.some(s=>s.includes(query));
}
export function canonicalPolishKind(kind){
  return ['times','archives',...Object.values(CBD_PROFILES).map(p=>p.kind)].includes(kind);
}
export function createCbdMaterials(T){
  const materials={};
  const profiles={afya:[0x699968,67.2/21],teleposta:[0xcab57b,120/27],nyayo:[0xcbb779,84/27],jamia:[0xd8d5c6,5.18],mcmillan:[0xb9ad91,4.8],'mcmillan-wing':[0xb9ad91,4.8]};
  for(const[kind,[color,storey]]of Object.entries(profiles)){
    const m=new T.MeshStandardMaterial({color,roughness:kind==='teleposta'?.72:.87,metalness:0});
    m.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 vCBD; varying float vCBDWall;\n'+s.vertexShader;
      s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCBD=position;vCBDWall=1.-step(.5,abs(normal.y));');
      s.fragmentShader='varying vec3 vCBD; varying float vCBDWall;\n'+s.fragmentShader;
      const bay=kind.startsWith('mcmillan')?3.8:kind==='jamia'?4.2:kind==='nyayo'?2.7:2.1;
      s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float level=fract(vCBD.y/${storey.toFixed(5)}),bay=fract((abs(vCBD.x)+abs(vCBD.z))/${bay.toFixed(2)});
        float ay=max(fwidth(vCBD.y/${storey.toFixed(5)}),.002),ax=max(fwidth(bay),.002);
        float sill=smoothstep(.19-ay,.19+ay,level),lintel=1.-smoothstep(.83-ay,.83+ay,level);
        float pier=smoothstep(.15-ax,.15+ax,bay)*(1.-smoothstep(.85-ax,.85+ax,bay));
        ${kind==='jamia'?'lintel=1.-smoothstep(.65,.72,level+pow((bay-.5)*1.5,2.));':''}
        float windowMask=sill*lintel*pier*vCBDWall;
        diffuseColor.rgb=mix(diffuseColor.rgb,${kind==='teleposta'?'vec3(.075,.14,.18)':'vec3(.035,.065,.06)'},windowMask*.94);
        ${kind==='afya'?'float whiteBand=(1.-smoothstep(.07,.13,level))*vCBDWall;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.81,.70),whiteBand*.9);':''}
        diffuseColor.rgb*=1.-.09*(1.-smoothstep(.02,.07,level))*vCBDWall;`);
    };m.customProgramCacheKey=()=>`source-cbd-${kind}-v1`;m.userData={visualEstimate:true,sourceCondition:false};materials[kind]=m;
  }
  for(const[kind,color,metalness]of [['cbd-cream',0xddd8bd,0],['cbd-stone',0x9e967f,0],['cbd-silver',0xbfc8c4,.45]]){
    materials[kind]=new T.MeshStandardMaterial({color,roughness:metalness?.48:.87,metalness});
  }
  return materials;
}
// Work only with circles completely inside the source plan; no roof feature may
// occupy an assumed neighbouring parcel. Heights remain in the source envelope.
export function cbdRoofPlan(points,inside,distance){
  const edges=points.map((a,i)=>({a,b:points[(i+1)%points.length],length:Math.hypot(a[0]-points[(i+1)%points.length][0],a[1]-points[(i+1)%points.length][1])})).sort((a,b)=>b.length-a.length);
  const edge=edges[0];if(!edge||edge.length<12)return {domes:[],minarets:[]};
  const dx=(edge.b[0]-edge.a[0])/edge.length,dy=(edge.b[1]-edge.a[1])/edge.length;
  const fits=(p,r)=>inside(p,points)&&distance(p,points)>r+.12;
  for(const sign of [1,-1]){
    const at=(t,inset)=>[edge.a[0]+dx*edge.length*t-dy*inset*sign,edge.a[1]+dy*edge.length*t+dx*inset*sign];
    const radius=Math.min(5.6,edge.length*.07),domes=[.28,.50,.72].map(t=>({point:at(t,radius+5),radius}));
    if(!domes.every(d=>fits(d.point,d.radius)))continue;
    const minarets=[.10,.90].map(t=>({point:at(t,2.4),radius:1.05})).filter(d=>fits(d.point,d.radius)&&domes.every(c=>Math.hypot(c.point[0]-d.point[0],c.point[1]-d.point[1])>c.radius+d.radius+.3));
    return {domes,minarets};
  }
  return {domes:[],minarets:[]};
}
export function makeCbdLandmark(T,model,kind,materials,{prism,inside,polygonDistance}){
  const group=new T.Group(),points=model.footprint,height=model.heightM,bottom=model.minHeightM||0;
  const center=points.reduce((s,p)=>[s[0]+p[0]/points.length,s[1]+p[1]/points.length],[0,0]);
  const radialInset=amount=>points.map(p=>{const x=center[0]-p[0],y=center[1]-p[1],l=Math.hypot(x,y);return[p[0]+x*amount/Math.max(l,1),p[1]+y*amount/Math.max(l,1)];});
  // Reject unsafe concave-plan offsets; the original plan is always the fallback.
  const safeInset=amount=>{const inset=radialInset(amount);return inset.every((p,i)=>[p,[(p[0]+inset[(i+1)%inset.length][0])/2,(p[1]+inset[(i+1)%inset.length][1])/2]].every(q=>inside(q,points)))?inset:points;};
  const add=(geometry,material,x,y,z)=>{const m=new T.Mesh(geometry,material);m.position.set(x,y,-z);group.add(m);return m;};
  const relief=kind==='mcmillan'?1.3:['afya','teleposta','nyayo'].includes(kind)?.32:0;
  const roofPlan=kind==='jamia'?cbdRoofPlan(points,inside,polygonDistance):null;
  const bodyHeight=kind==='jamia'&&roofPlan.domes.length?height*.54:height;
  prism(T,group,relief?safeInset(relief):points,bottom,bodyHeight,materials[kind]);
  let columns=0,lions=0;
  const edges=points.map((a,i)=>({a,b:points[(i+1)%points.length],length:Math.hypot(a[0]-points[(i+1)%points.length][0],a[1]-points[(i+1)%points.length][1])})).sort((a,b)=>b.length-a.length);
  const insetAnchor=(edge,t,depth)=>{
    const p=[edge.a[0]+(edge.b[0]-edge.a[0])*t,edge.a[1]+(edge.b[1]-edge.a[1])*t];
    const dx=(edge.b[0]-edge.a[0])/edge.length,dy=(edge.b[1]-edge.a[1])/edge.length;
    for(const sign of [1,-1]){const q=[p[0]-dy*depth*sign,p[1]+dx*depth*sign];if(inside(q,points)&&polygonDistance(q,points)>.45)return q;}return null;
  };
  if(kind==='mcmillan'){
    const edge=edges[0];
    // Six column impression on the principal retained edge, not three invented
    // copies of the monumental entrance on the library's detached source rings.
    for(let i=0;i<6;i++){
      const p=insetAnchor(edge,.18+i*.128,.75);if(!p)continue;
      const h=height*.66;add(new T.CylinderGeometry(.28,.34,h,10),materials['cbd-stone'],p[0],bottom+h*.5+height*.12,p[1]);columns++;
    }
    for(const t of [.09,.91]){
      const p=insetAnchor(edge,t,1.3);if(!p||polygonDistance(p,points)<1.0)continue;
      // Small stylised stone guardian studies; no carved likeness is claimed.
      add(new T.BoxGeometry(1.25,.45,.9),materials['cbd-stone'],p[0],bottom+.225,p[1]);
      add(new T.SphereGeometry(.42,10,6),materials['cbd-stone'],p[0],bottom+.8,p[1]);
      add(new T.SphereGeometry(.27,10,6),materials['cbd-stone'],p[0],bottom+1.18,p[1]);lions++;
    }
  }
  if(['afya','teleposta','nyayo','mcmillan','mcmillan-wing'].includes(kind)){
    const bands=kind==='afya'?Array.from({length:11},(_,i)=>(i*2+1)/21):kind==='teleposta'?[.08,.30,.55,.78,.94,.98]:kind==='nyayo'?[.04,.94,.98]:[.10,.78,.94];
    for(const f of bands){const y=height*f;prism(T,group,points,y,Math.min(height,y+(['mcmillan','mcmillan-wing'].includes(kind)?.18:.22)),materials['cbd-cream']);}
  }
  if(kind==='jamia'&&roofPlan.domes.length){
    const profile=[[0,0],[.65,0],[.95,.13],[1,.32],[.83,.61],[.45,.85],[.10,.97],[0,1]];
    for(const [i,d]of roofPlan.domes.entries()){
      const domeHeight=height*(i===1?.43:.37),base=bodyHeight;
      const shape=profile.map(([r,h])=>new T.Vector2(r*d.radius,h*domeHeight));
      add(new T.LatheGeometry(shape,24),materials['cbd-silver'],d.point[0],base,d.point[1]);
    }
    for(const m of roofPlan.minarets){
      const shaftTop=height*.88;
      add(new T.CylinderGeometry(.68,.88,shaftTop,10),materials['cbd-cream'],m.point[0],shaftTop*.5,m.point[1]);
      add(new T.CylinderGeometry(m.radius,m.radius,height*.055,10),materials['cbd-stone'],m.point[0],height*.81,m.point[1]);
      add(new T.ConeGeometry(.86,height*.12,12),materials['cbd-silver'],m.point[0],height*.94,m.point[1]);
    }
  }
  group.userData={domes:roofPlan?.domes.length||0,minarets:roofPlan?.minarets.length||0,columns,lions,sourceEnvelopeUnchanged:true,detailDimensions:'reference-informed-estimate',historicReplica:false};
  return group;
}
