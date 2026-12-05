/* Ordered scenery pass. Source road lines stay independent; no implied driving
 * joins. Roundabout decoration is an artistic safe inset, never a mapped island.
 */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 const L=typeof module!=='undefined'&&module.exports?require('./corridor_landscape.js'):root.AuraCorridorLandscape;
 const keys=['southern-pass','roundabout-pass','thika-highway-pass'];
 function bounds(poly){return [Math.min(...poly.map(p=>p[0])),Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[0])),Math.max(...poly.map(p=>p[1]))];}
 function near(a,b){return a[0]<=b[2]+.5&&b[0]<=a[2]+.5&&a[1]<=b[3]+.5&&b[1]<=a[3]+.5;}
 function segmentDistance(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],den=x*x+y*y,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/den)):0;return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);}
 function centre(poly){let area=0,x=0,y=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],v=a[0]*b[1]-b[0]*a[1];area+=v;x+=(a[0]+b[0])*v;y+=(a[1]+b[1])*v;}if(Math.abs(area)<.01)throw Error('Degenerate roundabout source cycle');return [x/(3*area),y/(3*area)];}
 function create(T,p,{frame,layers,roads,keepOut,buildRoads,roadProfile,ribbon,cube,tag,mat}){
  if(p?.schemaVersion!==1||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.connectionPolicy!=='none-no-inferred-joins'||JSON.stringify(p.frame)!==JSON.stringify(frame)||JSON.stringify(p.phases?.map(p=>p.id))!==JSON.stringify(keys)||p.roundabouts?.length!==2||p.reviewRoundabouts?.length!==4||p.places?.length!==4)throw Error('Invalid ordered construction');
  const targets={},audit=[],phases=[],decorationAudit=[],seen=new Set(roads.map(r=>r.sourceId)),obstacles=keepOut.map(o=>({...o,bounds:bounds(o.polygon)}));
  const conflict=poly=>{const b=bounds(poly);return obstacles.find(o=>near(b,o.bounds)&&F.polygonDistance(poly,o.polygon)<.5);};
  function quads(r){const e=ribbon(r.points,roadProfile(r).widthM+1);return r.points.slice(1).map((_,i)=>[e[i*2],e[i*2+1],e[i*2+3],e[i*2+2]]);}
  function closestRoadPoint(point,roads){let best=null;for(const r of roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy))),q=[a[0]+dx*t,a[1]+dy*t],distance=Math.hypot(q[0]-point[0],q[1]-point[1]);if(!best||distance<best.distance)best={point:q,distance,sourceId:r.sourceId};}return best;}
  const built=[];
  for(const [index,phase]of p.phases.entries()){
   if(!phase.roads?.length||phase.roads.length>160)throw Error('Invalid bounded phase roads');
   const accepted=[];
   for(const r of phase.roads){
    if(!/^way\/[1-9]\d*$/.test(r.sourceId)||seen.has(r.sourceId))throw Error('Repeated ordered construction road');seen.add(r.sourceId);
    const c=quads(r).map(conflict).find(Boolean);audit.push({id:r.sourceId,phase:phase.id,status:c?'withheld-display-conflict':'constructed-retained-alignment',conflictId:c?.id||null,displayShiftM:0});if(!c){accepted.push(r);built.push(r);}
    const middle=r.points[Math.floor(r.points.length/2)];targets['ordered-road:'+r.sourceId]={point:[middle[0],-middle[1]],distance:Math.max(100,Math.min(1800,r.lengthM*.85)),elevation:.75,name:r.name+' · '+r.sourceId,status:(c?'Display surface withheld at '+c.id+'. No source geometry or approved asset moved.':'Constructed pavement on complete retained supplied road piece; widths, paint and elevation are artistic.')+' No inferred road joins, current traffic permissions or measured flyover profile.',url:r.sourceUrl,phase:phase.id};
   }
   if(accepted.length)buildRoads(accepted,layers[['orderedSouth','orderedRoundaboutRoads','orderedHighway'][index]]);
   const ps=phase.roads.flatMap(r=>r.points),b=bounds(ps),point=[(b[0]+b[2])/2,(b[1]+b[3])/2];
   const representative=closestRoadPoint(point,accepted.length?accepted:phase.roads);
   targets[phase.id]={point:[representative.point[0],-representative.point[1]],sourceId:representative.sourceId,extent:b,distance:index===1?750:2400,elevation:.85,name:phase.name,status:accepted.length+' constructed source-road pieces / '+(phase.roads.length-accepted.length)+' conflicting width envelopes withheld. Camera shows a retained source approach, not the entire phase extent; use the road selector for every piece. Partial historical coverage, not a complete street grid or a continuous drivable route. Road widths/grades remain artistic.',url:p.source.url,phase:phase.id};
   phases.push({id:phase.id,name:phase.name,sourceRoads:phase.roads.length,constructed:accepted.length,withheld:phase.roads.length-accepted.length});
  }
  // All known road envelopes, including elevated reference traces, conservatively
  // keep decoration out. If no safe interior exists, withhold rather than move it.
  for(const r of roads.concat(built))for(const q of quads(r))obstacles.push({id:r.sourceId,polygon:q,bounds:bounds(q)});
  const soil=mat('#8a8268'),green=mat('#718351'),curb=mat('#c6bea3'),shrub=mat('#59734c');
  for(const r of p.roundabouts){
   const poly=r.cycle;if(!poly||poly.length<3||poly.length>512||poly.some(v=>v.length!==2||!v.every(Number.isFinite))||r.islandFootprint!==null||r.legalTurns!==null)throw Error('Invalid roundabout source enclosure');
   const c=centre(poly),clear=Math.min(...poly.map((a,i)=>segmentDistance(c,a,poly[(i+1)%poly.length]))),radius=Math.min(8,clear-7),patch=Array.from({length:48},(_,i)=>[c[0]+Math.cos(i/48*Math.PI*2)*(radius+.25),c[1]+Math.sin(i/48*Math.PI*2)*(radius+.25)]),collision=radius>=2&&L.inside(c,poly)&&patch.every(v=>L.inside(v,poly))?conflict(patch):{id:'insufficient-source-enclosure'};
   const status=collision?'withheld-display-conflict':'constructed-artistic-inset';
   decorationAudit.push({id:r.id,sourceIds:r.sourceIds,status,conflictId:collision?.id||null,centre:c,radiusM:Math.max(0,radius),polygon:patch,sourceCycle:poly,sourceIslandFootprint:null,legalTurns:null,displayShiftM:0});
   if(!collision){
    const g=new T.Group();g.name='artistic-inset-'+r.id;g.position.set(c[0],0,-c[1]);g.userData={id:r.id,kind:'artistic-roundabout-inset',sourceIslandFootprint:null};layers.orderedDecor.add(g);
    const base=new T.Mesh(new T.CylinderGeometry(radius,radius,.22,48),soil);base.position.y=.12;g.add(base);const lawn=new T.Mesh(new T.CylinderGeometry(radius-.5,radius-.5,.1,48),green);lawn.position.y=.26;g.add(lawn);
    for(let i=0;i<32;i++){const angle=i/32*Math.PI*2;cube(g,Math.PI*2*radius/32*.92,.26,.32,Math.cos(angle)*radius,.2,Math.sin(angle)*radius,curb,-angle-Math.PI/2);}
    // Low planting only: no invented memorial, traffic signs, fountains or poles.
    for(let i=0;i<8;i++){const angle=i/8*Math.PI*2;cube(g,1,.55,1,Math.cos(angle)*radius*.52,.55,Math.sin(angle)*radius*.52,shrub,angle);}
   }
   targets[r.id]={point:[c[0],-c[1]],distance:100,elevation:.85,name:r.name,status:r.status+' '+(collision?'Decoration withheld at '+collision.id+'.':'A low planted/kerbed inset is clear of all known display road/building envelopes; radius '+radius.toFixed(2)+' m is artistic, not an island measurement.'),url:r.sourceUrl,phase:'roundabout-pass'};
   tag(r.name+(collision?' · INSET WITHHELD':' · ARTISTIC INSET / NO ISLAND SURVEY'),c[0],12,-c[1],85,layers.orderedLabels);
  }
  for(const r of p.reviewRoundabouts)targets[r.id]={point:[r.point[0],-r.point[1]],distance:240,elevation:1.1,name:r.name,status:r.status,url:p.source.url,phase:'roundabout-pass'};
  for(const v of p.places){const near=closestRoadPoint(v.point,p.phases.find(p=>p.id===v.phase).roads);targets[v.id]={point:[near.point[0],-near.point[1]],sourceTownPoint:v.point.slice(),approachSourceId:near.sourceId,townOffsetM:near.distance,distance:1600,elevation:.85,name:v.name+' · retained road approach / town reference',status:v.status+' Camera is on retained approach '+near.sourceId+', '+Math.round(near.distance)+' m from the published town point. No connector is inferred. Only retained road approaches are constructed; no buildings or junctions have been invented to fill the town.',url:p.source.url.replace('roads_major.geojson','settlements.geojson'),phase:v.phase};}
  return {targets,phases,audit,decorationAudit,pending:p.pending,source:p.source,constructedRoads:built.length,withheldRoads:audit.length-built.length};
 }
 const api={create,centre,segmentDistance};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraOrderedRoads=api;
})(typeof globalThis!=='undefined'?globalThis:this);
