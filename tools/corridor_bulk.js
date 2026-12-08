/* Bulk reference construction: source evidence and authored scenery never share identities. */
(function(root){
 'use strict';
 const D=typeof module!=='undefined'&&module.exports?require('./corridor_district.js'):root.AuraCorridorDistrict;
 const N=typeof module!=='undefined'&&module.exports?require('./nairobi_detail.js'):root.AuraNairobiDetail;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh.js'):root.AuraSourceBuildingMesh;
 function create(T,plan,{roads,keepOut,layers,cube,tag,mat,facade,roof,remember,buildRoads}){
  if(plan?.schemaVersion!==1||plan.mapPlacement!==false||plan.navigationReady!==false||plan.collision!==false||plan.connectionPolicy!=='none-no-inferred-joins'||!plan.approaches?.length||plan.approaches.length>160||!plan.buildings?.length||plan.buildings.length>64||!plan.references?.length||plan.references.length>8||!plan.areas?.length||plan.areas.length>4)throw Error('Invalid bulk corridor context');
  const targets={},audit=[],parent=layers.bulkReferences,markers=layers.bulkLabels;
  const stone=mat('#b6ac92'),cream=mat('#c6bf9f'),oxide=mat('#8b5144'),slate=mat('#5a6260'),glass=mat('#48747f',.35),dark=mat('#314b51',.4),bronze=mat('#8d8064',.45);
  const glow=remember(glass.clone());glow.emissive.set('#edc68b').convertSRGBToLinear();glow.emissiveIntensity=0;
  const blue=remember(new T.LineBasicMaterial({color:'#83b8bd'})),gold=remember(new T.LineBasicMaterial({color:'#d6b879'}));
  for(const r of plan.approaches){
   if(!r.points||r.points.length<2||r.points.length>512||r.points.some(p=>p.length!==2||!p.every(Number.isFinite)))throw Error('Invalid bulk source trace');
   const elevated=r.name==='Nairobi Expressway',a8=['Mombasa Road','Nairobi - Mombasa Road'].includes(r.name);
   const line=new T.Line(new T.BufferGeometry().setFromPoints(r.points.map(p=>new T.Vector3(p[0],.34,-p[1]))),a8||elevated?gold:blue);line.userData={sourceId:r.sourceId,geometryStatus:'retained-independent-horizontal-trace; no inferred joins'};layers.bulkRoads.add(line);
   const xs=r.points.map(p=>p[0]),ns=r.points.map(p=>p[1]),c=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ns)+Math.max(...ns))/2];
   targets['bulk-road:'+r.sourceId]={point:[c[0],-c[1]],distance:Math.max(160,Math.min(5000,r.lengthM*.8)),elevation:1.1,name:r.name+' · '+r.sourceId,status:'Complete pinned simplified horizontal source line. No shared source node IDs, joins, turns, compound entrances, road width or elevation are established. '+'Constructed pavement, shoulders and edge paint use explicit game-scale defaults; a visual crossing is not a verified junction. Source width and grade remain unknown.',url:plan.source.url};
  }
  const construction=buildRoads(plan.approaches,layers.bulkSurfaces);
  for(const b of plan.buildings){const c=[b.footprint.reduce((s,p)=>s+p[0],0)/b.footprint.length,b.footprint.reduce((s,p)=>s+p[1],0)/b.footprint.length],m=P.createPrism(T,b,c,roof,facade(N.buildingAppearance(b).color,N.buildingAppearance(b).style));m.userData.sourceId=b.sourceId;m.castShadow=m.receiveShadow=true;layers.bulkBuildings.add(m);}
  for(const r of plan.references){
   if(r.footprint!==null||!Array.isArray(r.point)||r.point.length!==2||!r.point.every(Number.isFinite))throw Error('Invalid bulk reference identity');
   let p;try{p=D.place(r.point,roads,r.widthM,r.depthM,keepOut,{allowLateralShift:true});}catch(e){throw Error(r.id+': '+e.message);}keepOut.push(p.polygon);const parts=[];
   function box(w,h,d,x,y,n,material){const c=p.point(x,n);cube(parent,w,h,d,c[0],y,-c[1],material,p.angle);parts.push({kind:'box',width:w,height:h,depth:d,local:[x,n],baseM:y-h/2,topM:y+h/2});}
   function pitched(w,d,x,n,base,rise){const points=[[-w/2,-d/2,0],[w/2,-d/2,0],[w/2,d/2,0],[-w/2,d/2,0],[-w/2,0,rise],[w/2,0,rise]],v=[];for(const [dx,dn,y]of points){const c=p.point(x+dx,n+dn);v.push(c[0],base+y,-c[1]);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));const indices=[0,1,5,0,5,4,4,5,2,4,2,3,0,4,3,1,2,5,0,3,2,0,2,1];if(p.tangent[0]*p.normal[1]-p.tangent[1]*p.normal[0]<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];geo.setIndex(indices);const flat=geo.toNonIndexed();geo.dispose();flat.computeVertexNormals();const m=new T.Mesh(flat,slate);m.userData.bulkPitchedRoofBaseM=base;m.castShadow=m.receiveShadow=true;parent.add(m);parts.push({kind:'pitched-roof',width:w,depth:d,local:[x,n],baseM:base,topM:base+rise});}
   function windows(w,levels,x,n,base=2.2,step=3.2){for(let i=0;i<levels;i++){box(w,.95,.18,x,base+i*step,n,glass);for(let j=-Math.floor(w/7);j<=Math.floor(w/7);j++)box(.16,1.1,.28,x+j*3.4,base+i*step,n-.1,cream);for(let j=-Math.floor(w/10);j<=Math.floor(w/10);j++)if((j+i)%3===0)box(2,.7,.24,x+j*3.4,base+i*step,n-.22,glow);}}
   if(r.kind==='retail'){
    for(const side of [-1,1]){box(94,7,20,0,3.5,side*19,stone);pitched(96,23,0,side*19,7,3);windows(88,2,0,side*8.9);}
    windows(88,2,0,-29.2);
    // Long covered shopping arcade is a reference motif, not acquired interior geometry.
    pitched(92,17,0,0,8.5,3);box(88,.18,3,0,9.6,0,glass);
    for(let x=-42;x<=42;x+=7){box(.35,8,.35,x,4,-7,cream);box(.35,8,.35,x,4,7,cream);}
   }else if(r.kind==='eka'){
    for(const side of [-1,1]){box(23,13,60,side*27,6.5,0,cream);pitched(25,62,side*27,0,13,1.2);windows(20,4,side*27,-30.15);}
    box(48,5,19,0,2.5,20,stone);for(const side of [-1,1])box(3,7,5,side*10,3.5,-26,cream);box(23,1,8,0,7,-26,cream);box(15,5,.2,0,2.5,10.3,glass);
   }else if(r.kind==='ole'){
    for(const side of [-1,1]){box(32,14,50,side*26,7,5,stone);pitched(35,53,side*26,5,14,1.6);windows(28,4,side*26,-20.15);}
    box(21,16,24,0,8,-18,oxide);box(13,12,.25,0,6.4,-30.2,dark);for(let i=0;i<4;i++)box(14,.16,.3,0,2+i*3,-30.4,bronze);for(const side of [-1,1])box(2.2,16,2,side*9,8,-30,oxide);pitched(23,26,0,-18,16,1.5);
   }else if(r.kind==='panari'){
    box(66,10,48,0,5,0,stone);box(62,7,.3,0,5,-24.2,glass);for(const y of [1.4,4.6,8.3])box(64,.35,.5,0,y,-24.4,cream);for(let x=-28;x<=28;x+=7)box(.6,9,.8,x,4.5,-24.5,cream);box(51,28,30,0,24,7,glass);box(9,39,14,21,19.5,-8,cream);box(8,32,12,-24,16,-10,glass);
    for(let i=0;i<12;i++){box(51,.3,.35,0,2+i*3.2,-8.2,cream);box(51,.3,.35,0,2+i*3.2,22.2,cream);}for(let row=0;row<8;row++)for(let x=-22;x<=22;x+=4)if((row+Math.round(x))%3===0)box(2.2,1.7,.18,x,12+row*3.2,-8.6,glow);for(let x=-23;x<=23;x+=4)box(.22,28,.3,x,24,-8.3,bronze);box(63,.6,13,0,10.4,-14,cream);
   }else if(r.kind==='boma'){
    box(76,21,51,0,10.5,5,stone);box(74,18,.35,0,11,-20.7,glass);for(let i=0;i<6;i++){box(75,.3,.8,0,2+i*3.3,-21.2,cream);box(75,.12,1.6,0,2.5+i*3.3,-21.6,slate);}for(let row=0;row<6;row++)for(let x=-31.5;x<=31.5;x+=7)if((row+Math.round(x))%3===0)box(3.8,1.8,.18,x,2+row*3.3,-21,glow);for(let x=-35;x<=35;x+=7)box(.25,19,.4,x,11,-21,bronze);
    const c=p.point(19,7),dome=new T.Mesh(new T.SphereGeometry(10,24,12,0,Math.PI*2,0,Math.PI/2),glass);dome.scale.y=.55;dome.position.set(c[0],21,-c[1]);dome.castShadow=true;parent.add(dome);parts.push({kind:'glazed-dome',width:20,depth:20,local:[19,7],baseM:21,topM:26.5});box(23,.8,10,0,4.2,-27,cream);for(const x of [-10,10])box(.5,4,.5,x,2,-28,bronze);
   }else if(r.kind==='southfield'){
    box(68,14,61,0,7,10,stone);box(64,12,.3,0,7,-20.7,glass);for(let i=0;i<4;i++)box(66,.7,3.2,0,1.2+i*3.5,-22,cream);
    for(let row=0;row<4;row++)for(let x=-28;x<=28;x+=7)if((row+Math.round(x))%3===0)box(4,1.8,.2,x,2+row*3.5,-21,glow);
    box(73,1.2,17,0,14,-29,cream);for(let x=-30;x<=30;x+=12){box(.8,13,.8,x,6.5,-33,bronze);box(.7,.6,9,x,13,-28,cream);}box(18,14,18,25,7,-22,stone);for(let i=0;i<3;i++)box(18,.4,12,25,3+i*4,-32,cream);
   }else throw Error('Unknown bulk reference kind');
   for(const a of parts)if(Math.abs(a.local[0])+a.width/2>r.widthM/2+.001||Math.abs(a.local[1])+a.depth/2>r.depthM/2+.001||a.baseM<-.001||a.topM>60)throw Error('Bulk reference part outside audited envelope: '+r.id);
   const top=Math.max(...parts.map(a=>a.topM)),c=p.centre;tag(r.name.replace(' · reference model','').toUpperCase()+' · ARTISTIC REFERENCE',c[0],top+10,-c[1],125,markers);
   targets[r.id]={point:[c[0],-c[1]],distance:Math.max(170,r.widthM*2),elevation:.30,angle:Math.atan2(-p.normal[0],p.normal[1])+.28,name:r.name,status:r.positionStatus+'. '+r.modelStatus+'. Display-only clearance adjustment '+p.displayShiftM+' m; minimum rendered keep-out clearance '+p.minimumClearanceM.toFixed(1)+' m. Neither is a surveyed setback. No compound or entrance road is invented.',url:r.identityUrl};const {point,...record}=p;audit.push({id:r.id,...record,parts,geometryStatus:'artistic-reference-not-source-footprint'});
  }
  for(const a of plan.areas){const [x,n]=a.point;targets[a.id]={point:[x,-n],distance:a.id==='cabanas'?950:450,elevation:1.05,name:a.name,status:a.status,url:a.identityUrl};tag(a.name.toUpperCase()+' · AREA ONLY',x,23,-n,130,markers);}
  const c=plan.areas.find(a=>a.id==='cabanas')||plan.areas[0];targets['mombasa-bulk']={point:[c.point[0]-1500,-c.point[1]],distance:3500,elevation:1.0,name:'Mombasa Road · bulk construction',status:plan.approaches.length+' additional separate source road traces, '+plan.buildings.length+' retained source building plans and '+plan.references.length+' artistic landmark references. Every retained road piece is constructed with paved surfaces, shoulders and edge paint. Cross-section widths and default elevations are artistic, not surveyed. No junction, turn, compound route or current access is inferred.',url:plan.source.url};
  return {targets,audit,construction,source:plan.source,connectionPolicy:plan.connectionPolicy,nextPasses:plan.nextPasses,setNight:t=>{glow.emissiveIntensity=Math.max(0,Math.min(1,t))*1.5;}};
 }
 const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCorridorBulk=api;
})(typeof globalThis!=='undefined'?globalThis:this);
