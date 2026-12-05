/* Mapped horizontal lines and bridge/layer tags, estimated vertical display.
 * Allsops footbridge explainer stays in an UNPLACED model bay, not on the map.
 */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh.js'):root.AuraSourceBuildingMesh;
 const ids=[321619713,321619718,1107841614,1107852203,321619704,1108002398,1107852204,231502117,231502134,321619707,321619710];
 function project(p,frame){const rad=Math.PI/180,R=6371008.8;return [R*(p[1]-frame.referenceLon)*rad*Math.cos(frame.referenceLat*rad),R*(p[0]-frame.referenceLat)*rad];}
 function validate(p,frame){
  if(p?.schemaVersion!==1||p.mapPlacement!==false||p.navigationReady!==false||p.collision!==false||p.currentExactReconstructionVerified!==false||JSON.stringify(p.frame)!==JSON.stringify(frame)||frame.referenceLat!==-1.3064||frame.referenceLon!==36.8255||p.roads?.length!==11||p.buildings?.length!==1||!p.nodes||Object.keys(p.nodes).length>120||p.dataLicense!=='ODbL-1.0'||p.footbridge?.mapPlacement!==false||JSON.stringify(p.footbridge.displayPoint)!=='[-35000,-35000]'||p.footbridge.id!=='allsops-walkover-study')throw Error('Invalid bounded junction study');
  const expected={upperTopM:7.2,lowerTopM:.2,deckThicknessM:.65,roysambuWidthM:8.5,allsopsWidthM:7,roundaboutWidthM:6,parapetHeightM:.8,buildingHeightM:6.4};if(JSON.stringify(p.estimates)!==JSON.stringify(expected))throw Error('Changed unvalidated junction display estimates');
  for(const [id,c]of Object.entries(p.nodes)){if(!/^[1-9]\d*$/.test(id)||!Array.isArray(c)||c.length!==2||!c.every(Number.isFinite)||c[0]<-1.25||c[0]>-1.21||c[1]<36.86||c[1]>36.9)throw Error('Invalid bounded junction coordinate');}
  const seen=new Set();for(const [i,r]of [...p.roads,...p.buildings].entries()){
   const id=i<11?ids[i]:1074137089;if(r.sourceId!=='way/'+id||seen.has(r.sourceId)||!Number.isInteger(r.version)||r.version<1||!/^\d{4}-\d\d-\d\dT/.test(r.timestamp)||r.sourceUrl!=='https://www.openstreetmap.org/api/0.6/way/'+id+'/full.json'||!r.tags||!Array.isArray(r.nodes)||r.nodes.length<2||r.nodes.length>64||r.nodes.some(n=>!Number.isSafeInteger(n)||!p.nodes[n]))throw Error('Invalid junction source record');seen.add(r.sourceId);
   if(i<11){const high=i<2||(i>6&&i<9),approach=i>8;if(r.role!==(high?'upper':approach?'lower-approach':'lower')||r.area!==(i>6&&i<9?'allsops':'roysambu')||r.tags.oneway!=='yes'||(high&&(r.tags.bridge!=='yes'||r.tags.layer!=='1'))||(!high&&((approach?r.tags.highway!=='trunk_link':r.tags.junction!=='roundabout')||r.tags.bridge||r.tags.layer))||(i>6&&i<9&&r.tags.lanes!=='2'))throw Error('Unmatched mapped bridge or roundabout role');}
   else if(r.tags.building!=='yes'||r.nodes.length<4||r.nodes[0]!==r.nodes.at(-1)||new Set(r.nodes.slice(0,-1)).size!==r.nodes.length-1)throw Error('Invalid closed building plan');
   for(let j=1;j<r.nodes.length;j++){const a=project(p.nodes[r.nodes[j-1]],frame),b=project(p.nodes[r.nodes[j]],frame),len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.1||len>1000)throw Error('Invalid junction segment length');}
  }
  const ring=p.roads.slice(2,7);for(let i=0;i<ring.length;i++)if(ring[i].nodes.at(-1)!==ring[(i+1)%ring.length].nodes[0])throw Error('Lower roundabout endpoint nodes do not close');
  if(p.roads[9].nodes.at(-1)!==p.roads[3].nodes.at(-1)||p.roads[10].nodes[0]!==p.roads[6].nodes[0])throw Error('Approach endpoints not source-connected to roundabout');
  if(JSON.stringify(p.nearbyBuildingIds)!=='["way/1318774682","way/1318780935","way/1318784849"]')throw Error('Changed surrounding source-building allowlist');
  return true;
 }
 // Suppress only the superseded flat copies, including packed shoulder/paint
 // triangles. Restore original GPU indices exactly when the grade study is off.
 function flatMask(group,sourceIds){
  const meshes=[],buffers=[];group.traverse(o=>{if(!o.isMesh)return;if(o.userData.kind==='constructed-pavement'&&sourceIds.has(o.userData.sourceId))meshes.push({mesh:o,visible:o.visible});
   if(o.userData.spans&&o.geometry?.index){const spans=o.userData.spans.filter(s=>sourceIds.has(s.sourceId));if(spans.length){const attr=o.geometry.index,original=attr.array.slice(),masked=original.slice();for(let i=0;i<masked.length;i+=3)if(spans.some(s=>[original[i],original[i+1],original[i+2]].some(v=>v>=s.firstVertex&&v<s.firstVertex+s.vertexCount)))masked[i]=masked[i+1]=masked[i+2]=0;buffers.push({attr,original,masked});}}
  });
  function setEnabled(on){for(const {mesh,visible}of meshes)mesh.visible=on?false:visible;for(const {attr,original,masked}of buffers){attr.array.set(on?masked:original);attr.needsUpdate=true;}}
  return {setEnabled,maskedFlatPieces:meshes.length,maskedDetailBuffers:buffers.length};
 }
 function create(T,p,{frame,group,layers,roads,keepOut,nearbyBuildings,ribbon,cube,tag,mat,facade,roof}){
  validate(p,frame);const e=p.estimates,targets={},audit=[],buildingAudit=[],url='/thika-junction-research',records=p.roads.map(r=>({...r,points:r.nodes.map(n=>project(p.nodes[n],frame))}));
  const asphalt=mat('#36423e'),concrete=mat('#a19d89'),paint=mat('#e4d4a1'),end=mat('#bb8348'),steel=mat('#4c777c',.45),blue=mat('#3f6874');for(const m of [asphalt,paint,end]){m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-4;}
  function strip(parent,points,width,y,material,offset=0,thickness=0){
   const edge=ribbon(points,width,offset),v=[],idx=[];for(const [x,n]of edge)v.push(x,y,-n);for(let i=0;i<points.length-1;i++){const k=i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}
   if(thickness){const base=v.length/3;for(const [x,n]of edge)v.push(x,y-thickness,-n);for(let i=0;i<points.length-1;i++){const k=i*2;idx.push(k,k+base,k+2,k+2,k+base,k+2+base,k+1,k+3,k+1+base,k+3,k+3+base,k+1+base,k+base,k+1+base,k+2+base,k+1+base,k+3+base,k+2+base);}for(const k of [0,edge.length-2])idx.push(k,k+1,k+base,k+1,k+1+base,k+base);}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();const mesh=new T.Mesh(geo,material);mesh.castShadow=!!thickness;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  // No source plan/building moves. Deck support locations are not invented.
  for(const r of records){
   const high=r.role==='upper',width=high?(r.area==='roysambu'?e.roysambuWidthM:e.allsopsWidthM):e.roundaboutWidthM,y=high?e.upperTopM:e.lowerTopM,edges=ribbon(r.points,width+.5),polys=r.points.slice(1).map((_,i)=>[edges[2*i],edges[2*i+1],edges[2*i+3],edges[2*i+2]]),c=keepOut.find(o=>polys.some(q=>F.polygonDistance(q,o.polygon)<.35)),row={sourceId:r.sourceId,area:r.area,role:r.role,sourceBridge:r.tags.bridge||null,sourceLayer:r.tags.layer||null,sourceLanes:r.tags.lanes?Number(r.tags.lanes):null,estimatedWidthM:width,estimatedTopM:y,sourceElevationM:null,displayShiftM:0,sourceNodes:r.nodes.slice(),status:c?'withheld-known-building-conflict':'constructed-mapped-alignment-estimated-height',conflictId:c?.id||null};audit.push(row);
   const mid=r.points[Math.floor(r.points.length/2)];targets['junction-piece:'+r.sourceId]={point:[mid[0],-mid[1]],distance:r.area==='roysambu'&&high?390:140,elevation:.57,name:(r.area==='roysambu'?'Roysambu':'Allsops')+' · '+r.role+' · '+r.sourceId,status:p.policy+' '+(c?'This display withheld at '+c.id+'.':'Mapped node alignment retained; display width '+width+' m / top '+y+' m are ESTIMATES, not a clearance. No supports or connecting ramps inferred.'),url:r.sourceUrl};
   if(c)continue;const parent=high?layers.junctionUpper:layers.junctionLower,g=new T.Group();g.name='junction-study-'+r.sourceId;g.userData={...row,kind:'junction-level-study'};parent.add(g);
   strip(g,r.points,width,y,asphalt,0,high?e.deckThicknessM:0);
   for(const side of [-1,1]){strip(g,r.points,.12,y+.015,paint,side*(width/2-.3));if(high)strip(g,r.points,.25,y+e.parapetHeightM,concrete,side*(width/2+.05),e.parapetHeightM);}
   // Only the Allsops road pieces have tagged lane counts; no guessed Roysambu
   // splits, arrows, turn permissions or current BRT lane assignment.
   if(high&&r.tags.lanes==='2'){const a=r.points[0],b=r.points[1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=3;s<len-3;s+=9){const pair=[s,Math.min(s+3,len-3)].map(d=>[a[0]+(b[0]-a[0])*d/len,a[1]+(b[1]-a[1])*d/len]);strip(g,pair,.12,y+.02,paint);}}
   if(high)for(const k of [0,r.points.length-2]){const a=r.points[k],b=r.points[k+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]),start=k===0?0:Math.max(0,len-.3),finish=k===0?.3:len,pair=[start,finish].map(d=>[a[0]+(b[0]-a[0])*d/len,a[1]+(b[1]-a[1])*d/len]);strip(g,pair,width,y+.025,end);}
  }
  const masking=flatMask(group,new Set(audit.filter(r=>r.role==='upper'&&r.status.startsWith('constructed')).map(r=>r.sourceId))),lowerMask=flatMask(group,new Set(audit.filter(r=>r.role.startsWith('lower')&&r.status.startsWith('constructed')).map(r=>r.sourceId)));masking.setEnabled(true);lowerMask.setEnabled(true);
  // One newly acquired anonymous low-rise plan; existing higher-rise neighbors
  // remain in their approved layer and get inspection targets, not duplicates.
  const obstacles=keepOut.slice();for(const r of roads.concat(records)){const width=r.tags?.bridge==='yes'?(r.area==='roysambu'?e.roysambuWidthM:e.allsopsWidthM):9,edges=ribbon(r.points,width+1);for(let i=0;i<r.points.length-1;i++)obstacles.push({id:r.sourceId,polygon:[edges[2*i],edges[2*i+1],edges[2*i+3],edges[2*i+2]]});}
  for(const b of p.buildings){const footprint=b.nodes.slice(0,-1).map(n=>project(p.nodes[n],frame)),c=obstacles.find(o=>F.polygonDistance(footprint,o.polygon)<.35),centre=footprint.reduce((a,v)=>[a[0]+v[0]/footprint.length,a[1]+v[1]/footprint.length],[0,0]),source={sourceId:b.sourceId,footprint,heightM:e.buildingHeightM,floors:2,tags:b.tags};buildingAudit.push({sourceId:b.sourceId,status:c?'withheld-known-display-conflict':'constructed-retained-source-plan',conflictId:c?.id||null,footprint,sourceHeightM:null,estimatedHeightM:e.buildingHeightM,displayShiftM:0});
   if(!c){const mesh=P.createPrism(T,source,centre,roof,facade('#a89980','city',3.2));mesh.userData.sourceId=b.sourceId;layers.junctionBuildings.add(mesh);}
   targets['junction-building:'+b.sourceId]={point:[centre[0],-centre[1]],distance:160,elevation:.65,name:'Allsops · unnamed source building '+b.sourceId,status:'Retained OSM footprint, no business or estate identity assigned. Height 6.4 m and two facade storeys are artistic, not source height/level tags. '+(c?'Model withheld at '+c.id+'.':'Constructed without shifting the plan.'),url:b.sourceUrl};
  }
  for(const id of p.nearbyBuildingIds){const b=nearbyBuildings.find(b=>b.sourceId===id);if(!b)continue;const centre=b.footprint.reduce((a,v)=>[a[0]+v[0]/b.footprint.length,a[1]+v[1]/b.footprint.length],[0,0]);targets['junction-building:'+id]={point:[centre[0],-centre[1]],distance:280,elevation:.65,name:(id==='way/1318774682'?'Allsops':'Roysambu')+' · existing surrounding building '+id,status:'Existing retained neighborhood source footprint, not duplicated or relocated. Height from levels and facade are artistic. No TRM, campus or apartment business identity inferred.',url:'https://www.openstreetmap.org/'+id};}
  const ringPoints=records.slice(2,7).flatMap(r=>r.points.slice(0,-1)),royal=ringPoints.reduce((a,v)=>[a[0]+v[0]/ringPoints.length,a[1]+v[1]/ringPoints.length],[0,0]),allsops=records[7].points[0];
  for(const [id,name,point,distance]of [['roysambu-levels','Roysambu · lower roundabout / upper mainway',royal,230],['allsops-levels','Allsops · tagged Outer Ring spans / lower-road context',allsops,210]]){targets[id]={point:[point[0],-point[1]],distance,elevation:.50,name,status:p.policy+' Amber deck end strips mark unmatched study termini, NOT road closures. Constant-height decks are a topology illustration: profiles, approach transitions and support positions remain unverified. Toggle the grade study off to restore flat source-road defaults.',url};tag(name.toUpperCase()+' · HEIGHTS ESTIMATED',point[0]+65,18,-point[1]-65,140,layers.junctionLabels);}
  // Separated teaching bay, not a falsely geolocated Allsops walkway.
  const bay=new T.Group();bay.name='unplaced-allsops-walkover';bay.position.set(-35000,0,35000);bay.userData={mapPlacement:false,kind:'unplaced-generic-footbridge-explainer',sourceFootprint:null};layers.junctionWalkover.add(bay);
  cube(bay,115,.3,80,0,-.05,0,blue);cube(bay,72,.5,3,0,6,0,concrete);
  for(const z of [-1.8,1.8]){cube(bay,72,.14,.14,0,8.4,z,steel);cube(bay,72,.18,.18,0,6.2,z,steel);for(let x=-36;x<=36;x+=6){cube(bay,.12,2.2,.12,x,7.3,z,steel);const beam=new T.Mesh(new T.BoxGeometry(Math.hypot(6,2.2),.12,.12),steel);beam.position.set(x+3,7.3,z);beam.rotation.z=Math.atan2((Math.round((x+36)/6)%2?1:-1)*2.2,6);if(x<36)bay.add(beam);else beam.geometry.dispose();}}
  for(const side of [-1,1]){const x=side*34;cube(bay,1,5.8,2,x,2.9,0,concrete);cube(bay,4,.5,5,x,6,side*3,concrete);}
  // Separate two illustrative stair flights with regular treads, not a claim
  // about the real bridge's stair count, ramp gradient or accessibility.
  for(const side of [-1,1])for(let i=0;i<30;i++){const x=side*34,z=side*(5+i*.4),y=6-i*.2;cube(bay,3,.2,.4,x,y,z,concrete);for(const dx of [-1.65,1.65])if(i%3===0)cube(bay,.08,1,.08,x+dx,y+.5,z,steel);}
  for(const side of [-1,1])for(const dx of [-1.65,1.65]){const rail=new T.Mesh(new T.BoxGeometry(.08,.08,Math.hypot(11.6,5.8)),steel);rail.position.set(side*34+dx,4.1,side*10.8);rail.rotation.x=side*Math.atan2(5.8,11.6);bay.add(rail);}
  tag('UNPLACED WALKOVER EXPLAINER · NOT THE ACTUAL PLAN',-35000,12,34962,100,layers.junctionWalkover);
  targets[p.footbridge.id]={point:[-35000,35000],distance:145,elevation:.57,name:'Allsops walkover · UNPLACED SCHEMATIC',status:p.footbridge.status+' Dimensions, truss pattern and stair count are authored teaching geometry. The real pedestrian bridge is distinct from road overpasses; no actual location, ramp alignment, public access or compliant design is asserted.',url};
  return {targets,audit,buildingAudit,policy:p.policy,currentExactReconstructionVerified:false,sourceRoads:11,upperPieces:audit.filter(a=>a.role==='upper'&&a.status.startsWith('constructed')).length,lowerPieces:audit.filter(a=>a.role.startsWith('lower')&&a.status.startsWith('constructed')).length,footbridge:p.footbridge,maskedFlatPieces:masking.maskedFlatPieces+lowerMask.maskedFlatPieces,maskedDetailBuffers:masking.maskedDetailBuffers+lowerMask.maskedDetailBuffers,setEnabled:masking.setEnabled,setLowerEnabled:lowerMask.setEnabled};
 }
 const api={validate,project,flatMask,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraThikaJunctions=api;
})(typeof globalThis!=='undefined'?globalThis:this);
