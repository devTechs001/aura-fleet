/* Reference-informed authored details. Studies are LOCAL, not surveyed replicas.
 * Only the explicit pinned source-ID allowlist may enter the mapped city.
 */
(function(root){
 'use strict';
 const node=typeof module!=='undefined'&&module.exports,N=node?require('./nairobi_detail'):root.AuraNairobiDetail,P=node?require('./source_building_mesh'):root.AuraSourceBuildingMesh;
 const mirror='7343dd971f147d5380f63da0125e396c6a6dc4ccd75bdc05a34b8c2cbbc6a0b3';
 const profiles={'way/1396270912':'kicc-tower','way/123414930':'kicc-amphitheatre','way/1436349700':'times-tower'};
 const models={
  kicc:{name:'KICC complex',subtitle:'Terracotta drum · shaded crown · conical amphitheatre',height:105,angle:32,distance:225,notice:'Reference-informed proportional study: terracotta floor lips, recessed ribbon glazing, radial divisions, shaded roof disc and conical amphitheatre. 105 m follows the unverified source tower height. Widths, roof details, bay count and the relative study arrangement are authored, not surveyed. No new map placement or operating helipad claim.',references:[['KICC operator / history','https://kicc.co.ke/kicc-history/'],['BUILDesign / architectural account','https://buildesign.co.ke/the-kenyatta-international-conference-centre/']]},
  britam:{name:'Britam Tower',subtitle:'Faceted ceramic veil · blue glass seams · helical mast',height:200,angle:34,distance:335,notice:'Architect/engineer-informed proportional study, not an as-built survey. Inclined prismatic faces, fine ceramic shading veil, glazed corner seams, atrium and sculptural helical mast. 200 m is a reported total, not 200 m plus the reported spire. Face slopes, podium and mast dimensions are authored. Britam is not placed into an unverified city parcel.',references:[['GAPP / project architect','https://gapp.net/project/britam-tower/'],['chapmanbdsp / facade engineering','https://www.chapmanbdsp.com/news/britam-tower-wins-prestigious-engineering-award/']]},
  times:{name:'Times Tower',subtitle:'Pale structural piers · dark central glazing · stepped crown',height:134,angle:28,distance:225,notice:'Source-height-informed proportional study: pale solid vertical piers, narrow glass strips and a stepped crown, with a low banking wing. The existing 134 m source height remains unverified. 35-level visual rhythm follows Triad’s description; dimensions, details and wing arrangement are authored. This study is not a measured elevation or a new bank parcel.',references:[['Triad / project architect','https://triad.co.ke/times-tower/']]},
  cooperative:{name:'Co-operative House',subtitle:'Bell-bottom curve · recessed glazing · pale stone end walls',height:83,angle:32,distance:155,notice:'Refined proportional reference: curved lower glass flare, pale stone end walls, recessed side-core slot and slender window divisions. 83 m is a reported, unverified height; widths, depth, curvature and floor rhythm are authored. No verified footprint/placement or collision parcel is claimed.',references:[['Nation / architectural survey (limited direct access)','https://nation.africa/kenya/news/named-kenya-s-top-15-buildings--827344'],['Standard / historical account','https://www.standardmedia.co.ke/business/news/article/2001314497/meet-man-under-whose-watch-cooperative-bank-building-was-built']]}
 };
 function dispose(group){if(!group||group.userData.iconicDisposed)return;group.userData.iconicDisposed=true;const gs=new Set(),ms=new Set();group.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)ms.add(m);});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());group.removeFromParent();}
 function createCity(T,city){
  const group=new T.Group(),ids=[],targets=[];group.name='Source-bound iconic Nairobi architecture';
  try{if(city.id==='nairobi'&&city.source?.mirrorSha256===mirror)for(const b of city.buildings){
   const profile=Object.hasOwn(profiles,b.sourceId)?profiles[b.sourceId]:null;if(!profile)continue;
   const entry={sourceId:b.sourceId,name:b.name,profile,status:'source-bound-authored-detail-not-surveyed',...(profile==='kicc-amphitheatre'?{roofHeightM:25,roofHeightStatus:'pinned-source-roof-tag-unverified'}:{})};
   const detail=N.createLandmark(T,b,entry,P.createPrism);if(!detail)continue;group.add(detail);ids.push(b.sourceId);targets.push({id:b.sourceId,name:b.name,heightM:b.heightM,heightStatus:b.heightStatus,point:N.center(b.footprint),distanceM:Math.max(150,b.heightM*3),identityVerified:false});
  }
  }catch(error){dispose(group);throw error;}
  const result={version:41,sourceIds:ids,targets,sourceGeometryModified:false,collisionModified:false,navigationReady:false,formsStatus:'reference-informed-authored-detail',sourceRoofHeightM:ids.includes('way/123414930')?25:null};
  return {group,result,dispose:()=>dispose(group)};
 }
 function createStudy(T,key){
  if(!Object.hasOwn(models,key))throw Error('Unknown iconic architecture study');
  const group=new T.Group();group.name=models[key].name;group.userData={type:'authoredArchitectureStudy',key,mapPlacement:false,collision:false,navigationReady:false,geometryStatus:'reference-informed-proportional-not-surveyed'};
  const material=(color,roughness=.85,metalness=0)=>N.linearMaterial(new T.MeshStandardMaterial({color,roughness,metalness})),stone=material(0xc1b69e),dark=material(0x263e3e,.4,.13),terra=material(0xae7149),roof=material(0x6b6c63),metal=material(0xa6aaa1,.46,.35);
  function mesh(g,m,kind){const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;o.userData.kind=kind;group.add(o);return o;}
  function box(w,h,d,x,y,z,m=stone,kind='authored-detail'){const o=mesh(new T.BoxGeometry(w,h,d),m,kind);o.position.set(x,y+h/2,z);return o;}
  function cylinder(top,bottom,h,x,y,z,m,kind){const o=mesh(new T.CylinderGeometry(top,bottom,h,64),m,kind);o.position.set(x,y+h/2,z);return o;}
  function prism(ring,h,m,y=0,id='authored-detail'){const s={sourceId:'study/'+key+'/'+id,footprint:ring.map(p=>[p[0],-p[1]]),heightM:h},o=P.createPrism(T,s,N.center(s.footprint),roof,m);o.position.y=y;o.userData.kind=id;group.add(o);return o;}
  const rectangle=(w,d,x=0,z=0)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
  // Independent quads: hard face normals and metre UVs, not projected box windows.
  function quad(a,b,c,d,m,kind,along=0){const vertices=[a,b,d,b,c,d],w=Math.hypot(b[0]-a[0],b[2]-a[2]),coords=[[along,a[1]],[along+w,b[1]],[along,d[1]],[along+w,b[1]],[along+w,c[1]],[along,d[1]]],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));g.setAttribute('facadeUV',new T.Float32BufferAttribute(coords.flat(),2));g.computeVertexNormals();return mesh(g,m,kind);}
  function repeatedBoxes(items,m,kind){const g=new T.BoxGeometry(1,1,1),o=new T.InstancedMesh(g,m,items.length),dummy=new T.Object3D();for(const [i,b]of items.entries()){dummy.position.set(b[0],b[1],b[2]);dummy.scale.set(b[3],b[4],b[5]);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);}o.castShadow=o.receiveShadow=true;o.userData.kind=kind;group.add(o);}
  if(key==='kicc'){
   const kicc=N.kiccMaterial(T,[0,0]);cylinder(14.3,14.3,97,0,0,0,kicc,'terracotta-drum');
   const lips=[];for(let i=1;i<=28;i++){const y=i*3.4;cylinder(14.8,14.8,.35,0,y,0,terra,'terracotta-floor-lip');}
   cylinder(14.7,15.5,2,0,0,0,terra,'tower-plinth');cylinder(12.9,12.9,4,0,97,0,dark,'recessed-rooftop-neck');
   cylinder(17.5,13,2.5,0,101,0,roof,'broad-roof-canopy');cylinder(17.5,17.5,.65,0,103.5,0,stone,'roof-disc-edge');cylinder(16.6,17.5,.85,0,104.15,0,roof,'roof-deck');
   for(let i=0;i<32;i++){const a=i*Math.PI/16;lips.push([Math.sin(a)*14.4,49,Math.cos(a)*14.4,.19,96,.19]);}repeatedBoxes(lips,terra,'radial-pier-divisions');
   // Local study-only complex composition, NOT source-map relative placement.
   const x=-47,z=16;cylinder(20.5,20.5,8,x,0,z,stone,'amphitheatre-drum');cylinder(.45,21,23,x,8,z,roof,'conical-amphitheatre-roof');
   const seams=[];for(let i=0;i<32;i++){const a=i*Math.PI/16;seams.push(new T.Vector3(x+21*Math.sin(a),8.1,z+21*Math.cos(a)),new T.Vector3(x+.45*Math.sin(a),31,z+.45*Math.cos(a)));}
   const seam=new T.LineSegments(new T.BufferGeometry().setFromPoints(seams),new T.LineBasicMaterial({color:0x969383}));seam.userData.kind='radial-roof-seams';group.add(seam);
   box(74,4,34,-14,0,0,stone,'local-study-podium');
  }else if(key==='times'){
   prism(rectangle(32,27),128,N.facadeMaterial(T,{color:'#637d7b',style:'times',storeyM:134/35}),0,'recessed-glazing');
   const piers=[];for(const side of [-1,1])for(const x of [-7.7,7.7])piers.push([x,65,side*13.65,8.5,126,.8]);
   for(const side of [-1,1])for(const z of [-6.4,6.4])piers.push([side*16.15,65,z,.8,126,7]);repeatedBoxes(piers,stone,'solid-vertical-piers');
   box(34,3,29,0,126,0,stone,'projecting-crown');box(25,3,24,0,129,0,stone,'stepped-crown');box(17,2,16,0,132,0,stone,'top-service-crown');
   box(50,11,42,0,0,0,stone,'banking-podium');prism(rectangle(24,17,-26,10),12,N.facadeMaterial(T,{color:'#b5b1a1',style:'times',storeyM:3}),0,'banking-wing');
  }else if(key==='cooperative'){
   const levels=Array.from({length:25},(_,i)=>{const y=3+i*79/24,t=Math.max(0,1-(y-3)/33);return [y,5+12*t*t*t];}),glass=N.facadeMaterial(T,{color:'#657d7b',style:'coop',storeyM:83/26,lightFlavour:'cool'});
   for(let i=0;i<levels.length-1;i++){
    const [y,f]=levels[i],[top,tf]=levels[i+1];quad([-16.6,y,f],[16.6,y,f],[16.6,top,tf],[-16.6,top,tf],glass,'curved-recessed-glass');
    for(const side of [-1,1]){const x=side*18;quad([side*16.6,y,f+.02],[x,y,f+.02],[x,top,tf+.02],[side*16.6,top,tf+.02],stone,'stone-front-margins');quad([x,y,-10],[x,y,f+1],[x,top,tf+1],[x,top,-10],stone,'flared-stone-end-wall');}
   }
   // Make end-wall faces visible from either orbit direction without global double-side.
   group.children.filter(o=>o.userData.kind==='flared-stone-end-wall').forEach(o=>{o.material=stone;});stone.side=T.DoubleSide;
   box(36,79,1,0,3,-10,stone,'rear-stone-elevation');box(1,78,2.8,18,3,-2.5,dark,'recessed-service-slot');
   const trims=[];for(let y=6;y<82;y+=83/26){const t=Math.max(0,1-(y-3)/33),f=5+12*t*t*t;trims.push([0,y,f+.025,33.2,.09,.12]);}repeatedBoxes(trims,metal,'glass-floor-transoms');
   box(38,.7,18,0,82.3,-2.2,stone,'roof-cornice');box(38,3,29,0,0,3.5,stone,'recessed-ground-podium');
  }else{
   const glass=N.facadeMaterial(T,{color:'#648987',style:'coop',storeyM:5.2,lightFlavour:'cool'}),veil=material(0xb5b3a2,.78,.08);veil.extensions={derivatives:true};
   veil.onBeforeCompile=shader=>{shader.vertexShader='attribute vec2 facadeUV; varying vec2 vVeil;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvVeil=facadeUV;');shader.fragmentShader='varying vec2 vVeil;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 veilCell=vVeil/vec2(.95,.24), veilAA=max(fwidth(veilCell),vec2(.001));
    vec2 veilFract=fract(veilCell);
    float ceramicRod=1.0-smoothstep(.18-veilAA.y,.18+veilAA.y,veilFract.y);
    float veilUpright=1.0-smoothstep(.07-veilAA.x,.07+veilAA.x,veilFract.x);
    float resolved=1.0-smoothstep(.3,.8,max(veilAA.x,veilAA.y));
    float veilMask=mix(.29,max(ceramicRod,veilUpright),resolved);
    diffuseColor.rgb=mix(vec3(.055,.12,.13),diffuseColor.rgb,veilMask);
    // Major transoms remain legible after sub-pixel ceramic rods average out.
    vec2 structure=vVeil/vec2(2.8,5.2), structureAA=max(fwidth(structure),vec2(.001));
    vec2 structuralLines=1.0-smoothstep(vec2(.025)-structureAA,vec2(.025)+structureAA,fract(structure));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.47,.41),max(structuralLines.x,structuralLines.y)*.55);`);};veil.customProgramCacheKey=()=> 'britam41-ceramic-veil-aa';
   const bottom=[[-23,4,-20],[23,4,-20],[23,4,20],[-23,4,20]],top=[[-13,145,-12],[13,176,-12],[13,146,12],[-13,137,12]];
   for(let i=0;i<4;i++){
    const j=(i+1)%4,a=bottom[i],b=bottom[j],c=top[j],d=top[i];quad(b,a,d,c,glass,'inclined-glass-facet');
    const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),aa=mix(a,b,.035),bb=mix(b,a,.035),cc=mix(c,d,.035),dd=mix(d,c,.035);
    // Tiny outward stand-off keeps the ceramic veil distinct from its glass backing.
    const normal=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).cross(new T.Vector3().subVectors(new T.Vector3(...d),new T.Vector3(...a))).normalize().multiplyScalar(-.08);
    const lifted=[aa,bb,cc,dd].map(p=>[p[0]+normal.x,p[1]+normal.y,p[2]+normal.z]);quad(lifted[1],lifted[0],lifted[3],lifted[2],veil,'ceramic-rod-veil');
   }
   quad(top[0],top[3],top[2],top[1],roof,'inclined-roof-cap');
   for(let i=0;i<3;i++){const pts=[];for(let j=0;j<=48;j++){const t=j/48,a=i*Math.PI*2/3+t*Math.PI*1.65,r=3*(1-t)+.25;pts.push(new T.Vector3(13+Math.cos(a)*r,176+t*23.6,-12+Math.sin(a)*r));}mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),64,.16,6,false),metal,'helical-sculptural-mast');}
   cylinder(.18,.25,.4,13,199.6,-12,metal,'mast-tip');prism(rectangle(32,23,0,19),10,N.facadeMaterial(T,{color:'#668a88',style:'coop',storeyM:5}),0,'glazed-atrium');
   box(36,22,35,39,0,-5,stone,'study-parkade');const fins=[];for(let z=-21;z<=11;z+=1.8)fins.push([57.1,11,z,.3,21,.4]);repeatedBoxes(fins,metal,'parkade-screen');
  }
  // Materials not used by a preset must not be leaked on repeated model switching.
  const used=new Set();group.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)used.add(m);});for(const m of [stone,dark,terra,roof,metal])if(!used.has(m))m.dispose();
  return group;
 }
 const api={models,mirror,profiles,createCity,createStudy,dispose};if(node)module.exports=api;else root.AuraIconicLandmarks=api;
})(typeof globalThis!=='undefined'?globalThis:this);
