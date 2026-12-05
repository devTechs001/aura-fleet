/* Reversible, evidence-led Thika pilot. Historical lane counts + explicitly
 * estimated widths, never a claim of surveyed/current geometry or permissions.
 */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 const names=new Set(['Thika Road','Thika Rd','Meru-Nairobi Highway','Ruiru Entry Off Thika Road']);
 const fields=['laneWidthM','shoulderM','paintWidthM','dashLengthM','dashPeriodM','endpointHoldbackM','bendHoldbackM','patchLengthM','clearanceM','topM'];
 function bounds(ps){return [Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))];}
 function near(a,b,gap){return a[0]<=b[2]+gap&&b[0]<=a[2]+gap&&a[1]<=b[3]+gap&&b[1]<=a[3]+gap;}
 function validate(p,roads,sourceSha){
  if(p?.schemaVersion!==1||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.roadSourceSha256!==sourceSha||!p.evidenceUrl?.startsWith('https://www.afdb.org/')||!Array.isArray(p.sections)||p.sections.length<2||p.sections.length>8||p.sections[0]?.id!=='thika-pilot-four'||p.sections[1]?.id!=='thika-pilot-three'||p.sections[0]?.lanesPerPiece!==4||p.sections.slice(1).some(s=>s.lanesPerPiece!==3)||p.junctionWork?.length!==4)throw Error('Invalid bounded Thika pilot');
  const e=p.displayEstimates;
  if(!e||fields.some(k=>!Number.isFinite(e[k])||e[k]<=0)||e.laneWidthM<3||e.laneWidthM>4||e.shoulderM>1.5||e.paintWidthM>.2||e.paintWidthM<.05||e.dashLengthM<1||e.dashLengthM>5||e.dashPeriodM<6||e.dashPeriodM>18||e.clearanceM>5||e.endpointHoldbackM>100||e.bendHoldbackM>10||e.patchLengthM>25||e.patchLengthM<5||e.endpointHoldbackM<30||e.bendHoldbackM<1||e.dashPeriodM<=e.dashLengthM||e.topM<.16||e.topM>.3||e.clearanceM<.5)throw Error('Unsafe Thika display estimates');
  const seen=new Set(),ids=new Set();
  for(const s of p.sections){
   if(!/^thika-pilot-[a-z]+$/.test(s.id)||ids.has(s.id)||s.role!=='provisional-mainline-candidate'||s.wayIds?.length!==2)throw Error('Invalid Thika section');ids.add(s.id);
   for(const id of s.wayIds){
    if(!Number.isSafeInteger(id)||id<=0||seen.has(id))throw Error('Repeated Thika pilot source');seen.add(id);
    const rs=roads.filter(r=>r.sourceId==='way/'+id);if(rs.length!==1)throw Error('Missing/duplicate Thika pilot road');const r=rs[0];
    if(r.name!=='Thika Road'||r.properties?.highway!=='trunk'||r.points?.length<2||r.points.length>512||r.points.some(v=>v.length!==2||!v.every(Number.isFinite)))throw Error('Invalid Thika candidate geometry/identity');
    let length=0;for(let i=1;i<r.points.length;i++){const d=Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1]);if(d<.01||d>5000)throw Error('Invalid Thika candidate segment');length+=d;}
    if(length<=2*e.endpointHoldbackM)throw Error('Pilot piece too short');
   }
  }
  return true;
 }
 function quad(a,b,width,offset=0){const d=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/d,ny=(b[0]-a[0])/d;return [[a[0]+nx*(offset-width/2),a[1]+ny*(offset-width/2)],[a[0]+nx*(offset+width/2),a[1]+ny*(offset+width/2)],[b[0]+nx*(offset+width/2),b[1]+ny*(offset+width/2)],[b[0]+nx*(offset-width/2),b[1]+ny*(offset-width/2)]];}
 function create(T,p,{roads,sourceSha,keepOut,layers,roadProfile,ribbon,mat,tag,remember}){
  validate(p,roads,sourceSha);const e=p.displayEstimates,targets={},audit=[],selected=new Map(p.sections.flatMap(s=>s.wayIds.map(id=>['way/'+id,s]))),obstacles=keepOut.map(o=>({...o,bounds:bounds(o.polygon)}));
  for(const r of roads){
   const width=selected.has(r.sourceId)?selected.get(r.sourceId).lanesPerPiece*e.laneWidthM+2*e.shoulderM:roadProfile(r).widthM+2*roadProfile(r).shoulderM;
   const edges=ribbon(r.points,width);for(let i=1;i<r.points.length;i++){const poly=[edges[2*i-2],edges[2*i-1],edges[2*i+1],edges[2*i]];obstacles.push({id:r.sourceId,polygon:poly,bounds:bounds(poly)});}
  }
  const conflict=(poly,id)=>{const b=bounds(poly);return obstacles.find(o=>o.id!==id&&near(b,o.bounds,e.clearanceM)&&F.polygonDistance(poly,o.polygon)<e.clearanceM);};
  const asphalt=mat('#29312f'),shoulder=mat('#686552'),white=mat('#e0dcc6');for(const [m,n]of [[shoulder,4],[asphalt,5],[white,6]]){m.polygonOffset=true;m.polygonOffsetFactor=-n;m.polygonOffsetUnits=-n;}
  function pack(buffer,q,y){const n=buffer.v.length/3;for(const [x,north]of q)buffer.v.push(x,y,-north);buffer.i.push(n,n+2,n+1,n,n+3,n+2);}
  function mesh(buffer,material,parent,kind){if(!buffer.i.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(buffer.v,3));g.setIndex(buffer.i);g.computeVertexNormals();const m=new T.Mesh(g,material);m.receiveShadow=true;m.userData={kind,dimensions:'artistic-estimates-not-survey',navigationReady:false};parent.add(m);}
  function between(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}
  const conflictVertices=[],patchLookup=new Map(),inspection={active:null,sourceId:null,status:null};
  const inspectionGeometry=new T.BufferGeometry();inspectionGeometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(15),3));inspectionGeometry.setDrawRange(0,0);
  const inspectionMaterial=remember(new T.LineBasicMaterial({color:0x20c7e0,depthTest:false,depthWrite:false,toneMapped:false})),inspectionLine=new T.Line(inspectionGeometry,inspectionMaterial);inspectionMaterial.color.convertSRGBToLinear();inspectionLine.name='selected-thika-patch-evidence';inspectionLine.frustumCulled=false;inspectionLine.renderOrder=51;inspectionLine.userData={kind:'inspection-outline-only-not-road-furniture'};layers.thikaPilotInspection.add(inspectionLine);
  function inspectPatch(key){const selected=patchLookup.get(key);inspection.active=selected?key:null;inspection.sourceId=selected?.sourceId||null;inspection.status=selected?.patch.status||null;inspectionGeometry.setDrawRange(0,selected?5:0);if(!selected)return;const attr=inspectionGeometry.attributes.position;for(let i=0;i<5;i++){const q=selected.patch.envelope[i%4];attr.setXYZ(i,q[0],e.topM+.08,-q[1]);}attr.needsUpdate=true;inspectionGeometry.computeBoundingSphere();}
  let enhancedPatches=0,withheldPatches=0;const sectionAudit=[];
  for(const s of p.sections){
   const representatives=[];
   for(const id of s.wayIds){
    const r=roads.find(r=>r.sourceId==='way/'+id),width=s.lanesPerPiece*e.laneWidthM,buffers=Array.from({length:3},()=>({v:[],i:[]})),accepted=[],patches=[];
    const lengths=r.points.slice(1).map((b,i)=>Math.hypot(b[0]-r.points[i][0],b[1]-r.points[i][1])),total=lengths.reduce((a,b)=>a+b,0);let station=0;
    for(let i=0;i<lengths.length;i++){
     const len=lengths[i],a=r.points[i],b=r.points[i+1],start=Math.max(station+(i?e.bendHoldbackM:e.endpointHoldbackM),e.endpointHoldbackM),end=Math.min(station+len-(i===lengths.length-1?e.endpointHoldbackM:e.bendHoldbackM),total-e.endpointHoldbackM);
     for(let from=start;from<end-.01;from+=e.patchLengthM){const to=Math.min(end,from+e.patchLengthM),at=x=>between(a,b,(x-station)/len),v=at(from),w=at(to),envelope=quad(v,w,width+2*e.shoulderM),c=conflict(envelope,r.sourceId),record={fromM:from,toM:to,sourceSegment:i,status:c?'withheld-display-conflict':'enhanced-estimated-section',conflictId:c?.id||null,envelope};patches.push(record);
      if(c){withheldPatches++;continue;}enhancedPatches++;accepted.push({from,to,point:at((from+to)/2)});pack(buffers[0],envelope,e.topM-.02);pack(buffers[1],quad(v,w,width),e.topM);
      for(const side of [-1,1])pack(buffers[2],quad(v,w,e.paintWidthM,side*(width/2-.2)),e.topM+.012);
      for(let lane=1;lane<s.lanesPerPiece;lane++)for(let k=Math.floor(from/e.dashPeriodM);k*e.dashPeriodM<to;k++){const lo=Math.max(from,k*e.dashPeriodM),hi=Math.min(to,k*e.dashPeriodM+e.dashLengthM);if(hi-lo>.01)pack(buffers[2],quad(at(lo),at(hi),e.paintWidthM,-width/2+lane*e.laneWidthM),e.topM+.014);}
     }station+=len;
    }
    const group=new T.Group();group.name='thika-pilot-'+r.sourceId;group.userData={sourceId:r.sourceId,role:s.role,lanesPerPiece:s.lanesPerPiece,widthM:width,sourceWidthM:null,displayShiftM:0};layers.thikaPilot.add(group);mesh(buffers[0],shoulder,group,'estimated-shoulders');mesh(buffers[1],asphalt,group,'estimated-mainline-pavement');mesh(buffers[2],white,group,'estimated-lane-markings');
    const rep=accepted[Math.floor(accepted.length/2)]?.point||r.points[Math.floor(r.points.length/2)];representatives.push(rep);
    const evidence=s.evidence+' Pilot overlay: '+s.lanesPerPiece+' lanes × '+e.laneWidthM+' m = '+width+' m per candidate piece, plus '+e.shoulderM+' m shoulders (ALL dimensions are display estimates). '+accepted.length+' clear patches enhanced / '+(patches.length-accepted.length)+' conflicting patches unchanged. '+e.endpointHoldbackM+' m endpoint and '+e.bendHoldbackM+' m bend holdbacks are display safety margins, NOT engineered tapers. No legal direction, turns, service road, median barrier or bridge grade inferred.';
    audit.push({sourceId:r.sourceId,section:s.id,role:s.role,sourceWidthM:null,lanesPerPiece:s.lanesPerPiece,estimatedWidthM:width,displayShiftM:0,enhancedPatches:accepted.length,withheldPatches:patches.length-accepted.length,patches});
    targets['thika-pilot-road:'+r.sourceId]={point:[rep[0],-rep[1]],distance:180,elevation:.8,name:r.name+' · '+s.lanesPerPiece+'-lane candidate · '+r.sourceId,status:evidence,url:p.evidenceUrl,pilotSection:s.id,pilotRoad:r.sourceId};
    for(const [index,patch]of patches.entries()){
     const key='thika-pilot-patch:'+r.sourceId+':'+index,c=patch.envelope.reduce((a,v)=>[a[0]+v[0]/4,a[1]+v[1]/4],[0,0]);patch.targetId=key;patchLookup.set(key,{sourceId:r.sourceId,patch});
     if(patch.conflictId)for(let i=0;i<4;i++)for(const q of [patch.envelope[i],patch.envelope[(i+1)%4]])conflictVertices.push(q[0],e.topM+.04,-q[1]);
     targets[key]={point:[c[0],-c[1]],distance:100,elevation:.8,name:r.sourceId+' · patch '+(index+1)+' · '+(patch.conflictId?'unchanged':'enhanced'),status:(patch.conflictId?'Enhancement withheld because the estimated width envelope conflicts with '+patch.conflictId+'. Original study surface remains; no source or existing asset moved.':'This clear patch receives the estimated '+s.lanesPerPiece+'-lane profile. Not a surveyed current cross-section.')+' Source-piece station '+patch.fromM.toFixed(1)+'–'+patch.toM.toFixed(1)+' m on segment '+patch.sourceSegment+'. Stations are along this one independent source piece, NOT highway chainage. Cyan/orange outlines are inspection evidence only, not barriers, markings or construction works. '+evidence,url:p.evidenceUrl,pilotSection:s.id,pilotRoad:r.sourceId,pilotPatch:index};
    }
   }
   const point=[(representatives[0][0]+representatives[1][0])/2,(representatives[0][1]+representatives[1][1])/2];targets[s.id]={point:[point[0],-point[1]],distance:350,elevation:.85,name:s.name,status:s.evidence+' '+p.policy+' '+p.serviceRoadPolicy,url:s.lanesPerPiece===4?p.evidenceUrl:p.sectionEvidenceUrl,pilotSection:s.id};
   tag('THIKA PILOT · '+s.lanesPerPiece+' LANES / PIECE · ESTIMATED WIDTHS',point[0],18,-point[1],125,layers.thikaPilotLabels);sectionAudit.push({id:s.id,lanesPerPiece:s.lanesPerPiece,role:s.role,sourceIds:s.wayIds.map(id=>'way/'+id)});
  }
  if(conflictVertices.length){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(conflictVertices,3));const material=remember(new T.LineBasicMaterial({color:0xef8d38,depthTest:false,depthWrite:false,toneMapped:false,transparent:true,opacity:.85})),lines=new T.LineSegments(geo,material);material.color.convertSRGBToLinear();lines.renderOrder=50;lines.userData={kind:'withheld-envelope-evidence-not-road-furniture'};layers.thikaPilotConflicts.add(lines);}
  const named=roads.filter(r=>names.has(r.name));return {targets,audit,inspectPatch,inspection,sections:sectionAudit,enhancedPatches,withheldPatches,candidatePieces:selected.size,roleUnresolvedPieces:named.filter(r=>!selected.has(r.sourceId)).length,verifiedServicePieces:0,currentExactReconstructionVerified:false,displayEstimates:{...e},junctionWork:p.junctionWork,serviceRoadPolicy:p.serviceRoadPolicy,pending:p.pending};
 }
 const api={validate,create,quad};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraThikaEnhancement=api;
})(typeof globalThis!=='undefined'?globalThis:this);
