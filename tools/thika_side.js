/* Thika-side construction: supplied clipped waterway geometry, never guessed
 * hydrological joins. Retained stadium perimeter with explicit artistic interior.
 */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 function bounds(p){return [Math.min(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[0])),Math.max(...p.map(p=>p[1]))];}
 function near(a,b){return a[0]<=b[2]+.4&&b[0]<=a[2]+.4&&a[1]<=b[3]+.4&&b[1]<=a[3]+.4;}
 function create(T,p,{frame,layers,keepOut,roads,ribbon,cube,tag,mat,remember}){
  if(p?.schemaVersion!==1||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.connectionPolicy!=='none-no-inferred-joins'||JSON.stringify(p.frame)!==JSON.stringify(frame)||!p.waterways?.length||p.waterways.length>40||p.views?.length!==4||!p.stadium?.footprint||p.crossings?.length>160)throw Error('Invalid isolated Thika study');
  const targets={},audit=[],water=mat('#4e7975',.4),bank=mat('#918c6e'),concrete=mat('#a8aaa0'),grass=mat('#61794b'),track=mat('#a66b50'),paint=mat('#dedcc7'),steel=mat('#6c7b7e',.4);
  for(const [m,f,u]of [[bank,-.35,-.7],[water,-.5,-1],[track,-1,-2],[grass,-2,-3],[paint,-3,-4]]){m.polygonOffset=true;m.polygonOffsetFactor=f;m.polygonOffsetUnits=u;}
  const obstacles=keepOut.map(o=>({...o,bounds:bounds(o.polygon)}));
  // Ground roads must cover water, not become invented bridges. Suppress the
  // artistic strip locally at display envelopes; keep the evidence untouched.
  for(const road of roads){const e=ribbon(road.points,road.name==='Nairobi Expressway'?10:11);for(let i=0;i<road.points.length-1;i++){const q=[e[i*2],e[i*2+1],e[i*2+3],e[i*2+2]];obstacles.push({id:road.sourceId,polygon:q,bounds:bounds(q)});}}
  function conflict(poly){const b=bounds(poly);return obstacles.find(o=>near(b,o.bounds)&&F.polygonDistance(poly,o.polygon)<.4);}
  const evidenceMaterial=remember(new T.LineDashedMaterial({color:0x73a8b7,dashSize:6,gapSize:4,transparent:true,opacity:.85,depthTest:false}));
  let surfaceSegments=0,withheldSegments=0,culvertFeatures=0;
  const seen=new Set();
  for(const r of p.waterways){
   if(!/^way\/[1-9]\d*$/.test(r.sourceId)||seen.has(r.sourceId)||!Array.isArray(r.parts)||!r.parts.length||r.parts.length>8)throw Error('Invalid unique Thika waterway');seen.add(r.sourceId);
   const width=r.properties.waterway==='river'?4:1.6,record={sourceId:r.sourceId,name:r.name,surfaceEligible:r.surfaceEligible,constructedSegments:0,withheldSegments:0,withheldConflicts:[],widthM:width,widthStatus:'Artistic display width, not a mapped bank boundary',displayShiftM:0};
   if(!r.surfaceEligible)culvertFeatures++;
   for(let partIndex=0;partIndex<r.parts.length;partIndex++){
    const points=r.parts[partIndex];if(points.length<2||points.length>1024||points.some(v=>v.length!==2||!v.every(Number.isFinite)))throw Error('Invalid supplied waterway line');
    const line=new T.Line(new T.BufferGeometry().setFromPoints(points.map(v=>new T.Vector3(v[0],.45,-v[1]))),evidenceMaterial);line.computeLineDistances();line.renderOrder=7;line.userData={sourceId:r.sourceId,partIndex,sourceNodeIds:null,geometryStatus:'Retained supplied clipped line; not complete original way or open-water proof'};layers.thikaWaterEvidence.add(line);
    if(!r.surfaceEligible)continue;
    const wet={v:[],idx:[]},banks={v:[],idx:[]};
    function quad(buffer,q,y){const offset=buffer.v.length/3;for(const v of q)buffer.v.push(v[0],y,-v[1]);buffer.idx.push(offset,offset+3,offset+1,offset+1,offset+3,offset+2);}
    for(let i=0;i<points.length-1;i++){
     const pair=[points[i],points[i+1]],outer=ribbon(pair,width+3),inner=ribbon(pair,width),q=[outer[0],outer[1],outer[3],outer[2]],c=conflict(q);
     if(c){record.withheldSegments++;withheldSegments++;record.withheldConflicts.push({partIndex,segment:i,conflictId:c.id});continue;}
     quad(wet,[inner[0],inner[1],inner[3],inner[2]],.015);quad(banks,q,-.005);record.constructedSegments++;surfaceSegments++;
    }
    for(const [buffer,parent,material,kind]of [[wet,layers.thikaWater,water,'artistic-water-strip'],[banks,layers.thikaBanks,bank,'artistic-bank-strip']])if(buffer.idx.length){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(buffer.v,3));geo.setIndex(buffer.idx);geo.computeVertexNormals();const m=new T.Mesh(geo,material);m.receiveShadow=true;m.userData={sourceId:r.sourceId,partIndex,kind,widthM:kind==='artistic-water-strip'?width:width+3,sourceWidthM:null};parent.add(m);}
   }
   audit.push(record);
   const part=r.parts.reduce((a,b)=>a.length>b.length?a:b),point=part[Math.floor(part.length/2)];targets['thika-water:'+r.sourceId]={point:[point[0],-point[1]],distance:400,elevation:.7,name:r.name+' · '+r.sourceId,status:r.surfaceStatus+'. '+record.constructedSegments+' strip segments drawn / '+record.withheldSegments+' display conflicts withheld. Supplied clipped geometry retained separately; no source nodes, terrain incision, hydrological joins or verified flow rate.',url:r.sourceUrl};
  }
  const status='Retained supplied OSM-derived waterway lines, already clipped by the publisher; not complete original ways. Width, banks and flat datum are artistic. Culverts are not rendered as exposed water, and conflicting strips are withheld without moving source geometry.';
  for(const v of p.views){if(!seen.has(v.sourceId)||!v.point?.every(Number.isFinite))throw Error('Unbound Thika water view');targets[v.id]={point:[v.point[0],-v.point[1]],distance:650,elevation:.7,name:v.name,status,url:p.source.url};tag(v.name+' · SOURCE TRACE / ARTISTIC WIDTH',v.point[0],18,-v.point[1],130,layers.thikaStudyLabels);}
  for(let i=0;i<p.crossings.length;i++){const c=p.crossings[i];targets['thika-crossing:'+i]={point:[c.point[0],-c.point[1]],distance:160,elevation:.8,name:c.waterName+' × mapped road · candidate '+(i+1),status:c.status+'. '+c.waterId+' / '+c.roadId+'. This is an audit camera only; no bridge, culvert or approach geometry is invented.',url:p.source.url};}
  const s=p.stadium,ring=s.footprint,c=[0,1].map(i=>ring.reduce((n,p)=>n+p[i],0)/ring.length),block=conflict(ring);
  const stadiumGroup=new T.Group();stadiumGroup.name='kasarani-source-stadium';layers.kasaraniStadium.add(stadiumGroup);
  function shape(outer,inner,y,h,material){const q=new T.Shape(outer.map(v=>new T.Vector2(v[0],v[1])));if(inner)q.holes.push(new T.Path(inner.map(v=>new T.Vector2(v[0],v[1]))));const geo=h?new T.ExtrudeGeometry(q,{depth:h,bevelEnabled:false,steps:1,curveSegments:1}):new T.ShapeGeometry(q);geo.rotateX(-Math.PI/2);const mesh=new T.Mesh(geo,material);mesh.position.y=y;mesh.receiveShadow=true;stadiumGroup.add(mesh);return mesh;}
  const scaled=f=>ring.map(v=>v.map((x,i)=>c[i]+(x-c[i])*f)),angle=s.dimensions.enclosingAngleDeg*Math.PI/180,local=(x,n)=>[c[0]+Math.cos(angle)*x-Math.sin(angle)*n,c[1]+Math.sin(angle)*x+Math.cos(angle)*n];
  if(!block){
   const base=shape(ring,null,.025,.15,concrete);base.userData={sourceId:s.sourceId,kind:'retained-stadium-outer-outline'};
   const seats=[mat('#73877b'),mat('#a27767'),mat('#8b956f')];for(let tier=0;tier<12;tier++)shape(scaled(.72+tier*.022),scaled(.698+tier*.022),.5+tier*1.05,1.05,seats[Math.floor(tier/4)]);
   const ellipse=(x,n)=>Array.from({length:96},(_,i)=>local(Math.cos(i/96*Math.PI*2)*x,Math.sin(i/96*Math.PI*2)*n));
   shape(ellipse(91,59),null,.23,0,track);shape(ellipse(80,48),null,.25,0,grass);shape([local(-52.5,-34),local(52.5,-34),local(52.5,34),local(-52.5,34)],null,.28,0,grass);
   function stroke(points,width,y,material){const e=ribbon(points,width),v=[],idx=[];for(const p of e)v.push(p[0],y,-p[1]);for(let i=0;i<points.length-1;i++){const k=i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();stadiumGroup.add(new T.Mesh(geo,material));}
   for(let i=0;i<8;i++){const e=ellipse(81+i*1.2,49+i*1.2);e.push(e[0]);stroke(e,.1,.3,paint);}
   stroke([local(-52.5,-34),local(52.5,-34),local(52.5,34),local(-52.5,34),local(-52.5,-34)],.18,.34,paint);stroke([local(0,-34),local(0,34)],.18,.34,paint);const centreCircle=Array.from({length:49},(_,i)=>local(Math.cos(i/48*Math.PI*2)*9.15,Math.sin(i/48*Math.PI*2)*9.15));stroke(centreCircle,.15,.34,paint);
   for(const side of [-1,1]){for(const n of [-3.66,3.66]){const q=local(side*53,n);cube(stadiumGroup,.15,2.44,.15,q[0],1.5,-q[1],paint);}const q=local(side*53,0);cube(stadiumGroup,.15,.15,7.5,q[0],2.72,-q[1],paint,angle);}
   for(const x of [-88,88])for(const n of [-65,65]){const q=local(x,n);cube(stadiumGroup,.8,27,.8,q[0],13.5,-q[1],steel);cube(stadiumGroup,6,2.4,.7,q[0],27,-q[1],paint,angle);}
   const score=local(0,83);cube(stadiumGroup,15,6,.6,score[0],19,-score[1],steel,angle);
  }
  const stadiumAudit={sourceId:s.sourceId,status:block?'withheld-display-conflict':'constructed-source-outline-artistic-interior',conflictId:block?.id||null,displayShiftM:0};
  targets['thika-kasarani']={point:[c[0],-c[1]],distance:430,elevation:.9,name:'Kasarani Stadium · retained outline / artistic interior',status:s.status+(block?' Geometry withheld at conflict with '+block.id+'.':' No source footprint was relocated.'),url:s.sourceUrl};tag('KASARANI · SOURCE OUTLINE / ARTISTIC INTERIOR',c[0],35,-c[1],170,layers.thikaStudyLabels);
  targets['thika-overview']={point:[3500,-6500],distance:6000,elevation:.95,name:'Thika side · waterways / Ruaraka → Kasarani',status:status+' Institution models remain provisional candidate areas, not source building plans. No new driving links or certified flyover profiles.',url:p.source.url};
  return {targets,audit,source:p.source,stadium:stadiumAudit,sourceFeatures:p.waterways.length,culvertFeatures,surfaceSegments,withheldSegments,crossings:p.crossings,pending:p.pending};
 }
 const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraThikaSide=api;
})(typeof globalThis!=='undefined'?globalThis:this);
