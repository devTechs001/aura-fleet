/* Pure display-placement audit. No source geometry, parcel boundaries or navigation is modified. */
(function(root){
 'use strict';
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function pointSegment(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;if(l<1e-10)throw Error('Degenerate audit segment');const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
 function inside(p,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
 function polygonDistance(a,b){
  if(inside(a[0],b)||inside(b[0],a))return 0;let result=Infinity;
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length];
   const u=cross(p,q,r),v=cross(p,q,s),w=cross(r,s,p),z=cross(r,s,q);
   if(u*v<0&&w*z<0)return 0;
   result=Math.min(result,pointSegment(p,r,s),pointSegment(q,r,s),pointSegment(r,p,q),pointSegment(s,p,q));
  }return result;
 }
 function layout(anchor,roads){
  if(!Array.isArray(anchor)||anchor.length!==2||!anchor.every(Number.isFinite)||!Array.isArray(roads)||!roads.length||roads.length>400)throw Error('Invalid frontage audit input');
  if(roads.reduce((sum,r)=>sum+(r.points?.length||0),0)>10000)throw Error('Excessive frontage audit vertices');
  const quads=[];let nearest=null;
  for(const r of roads){
   if(!Array.isArray(r.points)||r.points.length<2||r.points.length>512||!Array.isArray(r.ribbon)||r.ribbon.length!==r.points.length*2)throw Error('Missing rendered road edges');
   if([...r.points,...r.ribbon].some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Nonfinite rendered road');
   for(let i=0;i<r.points.length-1;i++){
    quads.push([r.ribbon[2*i],r.ribbon[2*i+1],r.ribbon[2*i+3],r.ribbon[2*i+2]]);
    if(r.name!=='Mombasa Road')continue;
    const a=r.points[i],b=r.points[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<.01)throw Error('Degenerate frontage guide');
    const t=Math.max(0,Math.min(1,((anchor[0]-a[0])*dx+(anchor[1]-a[1])*dy)/(l*l))),q=[a[0]+t*dx,a[1]+t*dy],distance=Math.hypot(anchor[0]-q[0],anchor[1]-q[1]);
    if(!nearest||distance<nearest.distance)nearest={point:q,tangent:[dx/l,dy/l],distance,sourceId:r.sourceId};
   }
  }
  if(!nearest)throw Error('No retained Mombasa Road frontage guide');
  let u=nearest.tangent;if(u[0]<0)u=u.map(v=>-v);let n=[-u[1],u[0]];if((anchor[0]-nearest.point[0])*n[0]+(anchor[1]-nearest.point[1])*n[1]<0)n=n.map(v=>-v);
  let origin=nearest.point.slice();
  const point=(x,y)=>[origin[0]+u[0]*x+n[0]*y,origin[1]+u[1]*x+n[1]*y],assets=[];
  function rect(kind,name,x,y,width,depth,height,elevation=0){const aw=width+(kind==='fence'?.1:0),ad=depth+(kind==='fence'?.1:0),polygon=[point(x-aw/2,y-ad/2),point(x+aw/2,y-ad/2),point(x+aw/2,y+ad/2),point(x-aw/2,y+ad/2)];const asset={kind,name,local:[x,y],point:point(x,y),width,depth,height,elevation,polygon};assets.push(asset);return asset;}
  // Restore the user-preferred five-block office/showroom composition.
  // Heights and facade divisions remain artistic, not surveyed storeys.
  for(let i=0;i<5;i++){const x=(i-2)*39;rect('building','Office block '+(i+1),x,70,32,42,22);rect('building','Showroom podium '+(i+1),x,67.5,34,45,5);rect('glazing','Vertical glass bay '+(i+1),x+7,48,11,6,24);rect('roof','Roof canopy '+(i+1),x,70,35,45,.6,22);}
  rect('path','Public-side footpath',0,14.5,224,2.5,.16);
  rect('drainBed','Dry illustrative drainage bed',0,9.2,224,1.5,.06);
  for(const side of [-1,1])rect('gabion','Gabion-lined edge '+side,0,9.2+side*1.05,224,.7,.8);
  rect('fence','Front perimeter fence',0,21,224,.12,2.2);rect('fence','Rear perimeter fence',0,115,224,.12,2.2);
  rect('fence','Opposite end fence',-112,68,.12,94,2.2);
  rect('fence','GM-side front fence segment',112,34.2,.12,26.4,2.2);
  rect('fence','GM-side rear fence segment',112,88.8,.12,52.4,2.2);
  for(const y of [47.4,62.6])rect('gatePier','GM-side gate pier',112,y,1.2,1.2,3);
  rect('gateLeaf','Sliding gate leaf · shown retracted',112,43,.14,8,2.2);
  rect('guardhouse','Artistic gatehouse',105,40,6,6,3);

  for(let i=0;i<16;i++)rect('tree','Interior reference tree '+(i+1),-100+i*13.3,103,7,7,10);
  function audit(){let minimum=Infinity;for(const asset of assets){asset.clearanceM=Math.min(...quads.map(q=>polygonDistance(asset.polygon,q)));minimum=Math.min(minimum,asset.clearanceM);}return minimum;}
  // A bounded display-only landward translation handles nearby curvature; never shift road/source data.
  let minimum=audit(),shift=0;
  while(minimum<2&&shift<60){shift+=2;origin=origin.map((v,i)=>v+n[i]*2);for(const a of assets){a.point=a.point.map((v,i)=>v+n[i]*2);a.polygon=a.polygon.map(p=>p.map((v,i)=>v+n[i]*2));}minimum=audit();}
  if(minimum<2)throw Error('Cannot place reference frontage clear of retained road ribbons');
  return {origin,tangent:u,normal:n,angle:Math.atan2(u[1],u[0]),point,assets,minimumClearanceM:minimum,roadGuideId:nearest.sourceId,displayShiftM:shift,sourceAnchor:anchor.slice(),displayCentre:point(0,70),
   appearanceReview:{model:'previous-office-showroom-reference',bodyTopM:22,glassBayTopM:24,roofPeakM:22.6,heightStatus:'User-preferred earlier artistic model; not surveyed height or verified per-block floor count'},
   status:'User-preferred office/showroom reference model restored. Artistic road-aligned reference layout with geometric clearance; not a surveyed parcel, setback, footpath, drainage course or certified structure'};
 }
 const api={layout,polygonDistance};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCorridorFrontage=api;
})(typeof globalThis!=='undefined'?globalThis:this);
