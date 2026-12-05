/* Research references, never mapped plans. Pending sites have no geometry. */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh.js'):root.AuraSourceBuildingMesh;
 function place(anchor,roads,width,depth,keepOut=[],{allowLateralShift=false}={}){
  if(!Array.isArray(anchor)||anchor.length!==2||!anchor.every(Number.isFinite)||!Number.isFinite(width)||!Number.isFinite(depth)||width<1||depth<1||width>150||depth>150||!roads?.length||roads.length>400)throw Error('Invalid reference envelope');
  if(roads.reduce((sum,r)=>sum+(r.points?.length||0),0)>10000||!Array.isArray(keepOut)||keepOut.length>600||keepOut.some(poly=>!Array.isArray(poly)||poly.length<3||poly.length>512||poly.some(p=>p.length!==2||!p.every(Number.isFinite))))throw Error('Invalid bounded keep-out geometry');
  let nearest=null;const quads=[];
  for(const road of roads){
   if(!Array.isArray(road.points)||road.points.length<2||road.points.length>512||road.ribbon?.length!==road.points.length*2||[...road.points,...road.ribbon].some(p=>p.length!==2||!p.every(Number.isFinite)))throw Error('Invalid retained road ribbon');
   for(let i=1;i<road.points.length;i++){
    quads.push([road.ribbon[2*i-2],road.ribbon[2*i-1],road.ribbon[2*i+1],road.ribbon[2*i]]);
    if(road.name!=='Mombasa Road')continue;
    const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dn=b[1]-a[1],len=Math.hypot(dx,dn);if(len<.01)throw Error('Degenerate guide');
    const t=Math.max(0,Math.min(1,((anchor[0]-a[0])*dx+(anchor[1]-a[1])*dn)/(len*len))),q=[a[0]+dx*t,a[1]+dn*t],distance=Math.hypot(anchor[0]-q[0],anchor[1]-q[1]);
    if(!nearest||distance<nearest.distance)nearest={distance,q,u:[dx/len,dn/len],id:road.sourceId};
   }
  }
  if(!nearest)throw Error('No source Mombasa Road guide');
  let u=nearest.u;if(u[0]<0)u=u.map(v=>-v);let n=[-u[1],u[0]];if((anchor[0]-nearest.q[0])*n[0]+(anchor[1]-nearest.q[1])*n[1]<0)n=n.map(v=>-v);
  let centre=anchor.slice(),shift=0,polygon,clearance=0;
  const point=(x,y)=>[centre[0]+u[0]*x+n[0]*y,centre[1]+u[1]*x+n[1]*y];
  const lateralOffsets=allowLateralShift?[0,...Array.from({length:9},(_,i)=>[(i+1)*20,-(i+1)*20]).flat()]:[0];
  for(const lateral of lateralOffsets)for(shift=0;Math.hypot(shift,lateral)<=180;shift+=2){
   centre=anchor.map((v,i)=>v+n[i]*shift+u[i]*lateral);polygon=[point(-width/2,-depth/2),point(width/2,-depth/2),point(width/2,depth/2),point(-width/2,depth/2)];
   clearance=Math.min(...quads.map(q=>F.polygonDistance(polygon,q)),...keepOut.map(q=>F.polygonDistance(polygon,q)));
   if(clearance>=3)return {sourcePoint:anchor.slice(),centre,polygon,point,tangent:u,normal:n,angle:Math.atan2(u[1],u[0]),displayShiftM:Math.hypot(shift,lateral),minimumClearanceM:clearance,roadGuideId:nearest.id,roadGuidePoint:nearest.q.slice()};
  }
  throw Error('No clear display space for reference envelope');
 }
 function create(T,plan,{roads,keepOut=[],layers,cube,tag,mat,facade,roof}){
  if(plan?.schemaVersion!==1||plan.mapPlacement!==false||plan.navigationReady!==false||plan.collision!==false||plan.references?.length!==3||plan.pending?.length!==2)throw Error('Invalid researched district');
  const parent=layers.district,markers=layers.districtMarkers,targets={},audit=[];
  const cream=mat('#b8aa85'),red=mat('#9b443b'),glass=mat('#3c626e',.4),steel=mat('#5c6b6d',.45),green=mat('#57936a'),amber=mat('#bca465');
  function block(poly,height,y=0,wall=glass){const c=[poly.reduce((s,p)=>s+p[0],0)/poly.length,poly.reduce((s,p)=>s+p[1],0)/poly.length],m=P.createPrism(T,{footprint:poly,heightM:height,sourceId:'artistic-district-not-source-footprint'},c,roof,wall);m.position.y=y;m.userData.geometryStatus='authored-reference-not-source-plan';parent.add(m);return m;}
  function beam(a,b,y,w,h,material){const length=Math.hypot(b[0]-a[0],b[1]-a[1]);cube(parent,length,h,w,(a[0]+b[0])/2,y,-(a[1]+b[1])/2,material,Math.atan2(b[1]-a[1],b[0]-a[0]));}
  for(const r of plan.references){
   if(!Array.isArray(r.point)||!r.point.every(Number.isFinite)||r.footprint!==null)throw Error('Reference must not claim source footprint');
   if(r.kind==='area-marker'){
    const [x,n]=r.point;tag('I&M · PANARI CENTRE AREA / not exact unit',x,25,-n,145,markers);targets[r.id]={point:[x,-n],distance:260,elevation:.65,name:r.name,status:r.positionStatus+'. '+r.modelStatus,url:r.identityUrl};audit.push({id:r.id,kind:r.kind,sourcePoint:r.point.slice(),geometryStatus:'area-label-only'});continue;
   }
   const mall=r.kind==='mall',p=place(r.point,roads,mall?90:74,mall?62:57,keepOut);keepOut.push(p.polygon);
   function box(w,h,d,x,y,n,material){const c=p.point(x,n);cube(parent,w,h,d,c[0],y,-c[1],material,p.angle);}
   if(mall){
    // Authored convex bowed frontage, informed by photographs; no acquired plan.
    const arc=[];for(let i=0;i<=16;i++){const a=i/16*Math.PI;arc.push(p.point(44*Math.cos(a),-12-16*Math.sin(a)));}
    const poly=[p.point(-44,27),p.point(44,27),...arc];block(poly,26,0,glass);
    for(let floor=0;floor<=8;floor++){const y=.8+floor*3.2;for(let i=1;i<arc.length;i++){beam(arc[i-1],arc[i],y,.8,.7,cream);beam(arc[i-1],arc[i],y+.44,.85,.18,red);}beam(p.point(-44,27),p.point(44,27),y,.8,.7,cream);}
    for(let i=0;i<=8;i++){const c=arc[i*2];cube(parent,1.55,25,1.55,c[0],12.5,-c[1],i%2?cream:red,p.angle);}
    box(85,.5,38,0,26.7,7,roof);
   }else{
    // The company profile gives 70 x 53 m / three floors; appearance and height remain authored.
    block([p.point(-35,-26.5),p.point(35,-26.5),p.point(35,26.5),p.point(-35,26.5)],11,0,facade('#acae9c','city'));
    box(68,.45,.5,0,8,-26.6,green);box(68,.45,.5,0,4.3,-26.6,green);
    for(let i=-1;i<=1;i++)box(6,1.1,4,i*17,11.55,10,steel);
   }
   const c=p.centre;tag(mall?'NEXTGEN · reference / not source plan':'LAB & ALLIED · coarse reference / not source plan',c[0],mall?39:23,-c[1],mall?145:135,markers);
   targets[r.id]={point:[c[0],-c[1]],distance:240,elevation:.65,angle:Math.atan2(-p.normal[0],p.normal[1]),name:r.name,status:r.positionStatus+'. '+r.modelStatus+'. Display-only landward shift '+p.displayShiftM+' m to clear retained roads and existing masses; not real building placement.',url:r.identityUrl};
   const {point,...record}=p;audit.push({id:r.id,kind:r.kind,...record,geometryStatus:'authored-reference-not-source-plan'});
  }
  // Area labels use existing landmark representative points, never guessed toll-booth nodes.
  for(const [id,r]of [['toll-nextgen',plan.references.find(r=>r.id==='nextgen')],['toll-airtel',plan.airtelArea]]){
   const [x,n]=place(r.point,roads,1,1).roadGuidePoint;tag('SOUTHERN BYPASS TOLL · area only',x,17,-n,120,markers);targets[id]={point:[x,-n],distance:460,elevation:.9,name:id==='toll-airtel'?'Southern Bypass toll area · Airtel':'Southern Bypass toll area · NextGen',status:plan.tollResearch.status+'. Area camera/label follows the retained road near a landmark, not a booth. Exact ramps are unavailable and no entry/exit link has been invented. A separate unplaced toll assembly is available in the selector.',url:plan.tollResearch.url};
  }
  // Deliberately detached construction bay, clearly outside geographic reference placement.
  const x=7200,n=800;cube(parent,40,.18,40,x,.09,-n,mat('#313a3a'));const a=mat('#d7ceac');
  for(let lane=0;lane<4;lane++){
   const bx=x+(lane-1.5)*8;cube(parent,1.3,.22,12,bx+3.2,.2,-n,a);cube(parent,1.5,2.4,2.8,bx+3.2,1.45,-n,cream);cube(parent,1.6,.9,2.2,bx+3.2,2,-n,glass);
   for(const end of [-1,1])cube(parent,.35,5.8,.35,bx+3.2,3,-n+end*5.5,steel);
   cube(parent,3,.12,.15,bx,1,-n+4,red);cube(parent,.5,.35,.12,bx,5.4,-n+6,lane<2?green:amber);
   for(const dz of [-14,-9,10,15])cube(parent,.16,.035,2,bx-3.6,.2,-n+dz,a);
  }
  cube(parent,35,.65,15,x,6.1,-n,cream);cube(parent,35,.25,15.2,x,6.55,-n,red);
  tag('UNPLACED TOLL ASSEMBLY · NOT A MAP LOCATION',x,14,-n,85,markers);
  targets['toll-assembly']={point:[x,-n],distance:100,elevation:.3,angle:-.45,name:'Unplaced toll assembly · four artistic lanes',status:plan.tollResearch.assemblyStatus+'. Canopy, booths, islands, ETC/MTC-type indicators and barrier arms are authored scenery. No published lane count, exact plaza layout, current fee or functioning payment system is asserted.',url:plan.tollResearch.url};
  audit.push({id:'toll-assembly',geometryStatus:'unplaced-construction-bay',point:[x,n],laneCountStatus:'artistic-four-lane-example'});
  return {targets,audit,pending:plan.pending};
 }
 const api={create,place};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCorridorDistrict=api;
})(typeof globalThis!=='undefined'?globalThis:this);
