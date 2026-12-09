/* Synthetic-site geometry. East/north/up at API boundaries; Three uses east/up/south.
 * Does not alter source geometry or claim DEM/engineering accuracy. No remote assets.
 */
(function(root){
 'use strict';
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 function project(x,y,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;
  const u=l?clamp(((x-a[0])*dx+(y-a[1])*dy)/l,0,1):0;
  return {distance:Math.hypot(x-a[0]-u*dx,y-a[1]-u*dy),u};
 }
 function lanePoint(lane,station){
  const pts=lane?.pts;if(!pts?.length)return null;
  const tuple=p=>[p[0],p[1],p[2],Number.isFinite(p[3])?p[3]:0];
  if(station<=pts[0][2])return tuple(pts[0]);
  for(let i=1;i<pts.length;i++)if(station<=pts[i][2]){
   const a=tuple(pts[i-1]),b=tuple(pts[i]),u=clamp((station-a[2])/Math.max(1e-9,b[2]-a[2]),0,1);
   return a.map((v,k)=>v+(b[k]-v)*u);
  }
  return tuple(pts[pts.length-1]);
 }
 function resample(points,step=6){
  if(!(step>0)||points.length>100000)throw Error('Invalid polyline budget');
  const out=[];let station=0;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
   if(len<1e-7)continue;
   const count=Math.ceil(len/step);
   if(out.length+count>100000)throw Error('Polyline budget exceeded');
   for(let j=0;j<count;j++){const t=j/count;out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,station+t*len]);}
   station+=len;
  }
  if(out.length)out.push([points.at(-1)[0],points.at(-1)[1],station]);
  return out;
 }
 function frame(pts,i){
  const p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
  let ax=p[0]-a[0],ay=p[1]-a[1],bx=b[0]-p[0],by=b[1]-p[1];
  const al=Math.hypot(ax,ay),bl=Math.hypot(bx,by);
  if(al<1e-8){ax=bx;ay=by;}if(bl<1e-8){bx=ax;by=ay;}
  const l0=Math.hypot(ax,ay)||1,l1=Math.hypot(bx,by)||1;
  ax/=l0;ay/=l0;bx/=l1;by/=l1;
  let nx=-ay-by,ny=ax+bx,length=Math.hypot(nx,ny);
  if(length<1e-6)return {x:-ay,y:ax,p};
  nx/=length;ny/=length;
  // Bounded miter preserves lane width at bends without a spike at hairpins.
  const miter=Math.min(2,1/Math.max(0.05,nx*(-ay)+ny*ax));
  return {x:nx*miter,y:ny*miter,p};
 }
 function groundAt(lane,station){
  const pts=lane?.pts,g=lane?.ground;
  if(!pts?.length||!g?.length||g.length!==pts.length)return 0;
  if(station<=pts[0][2])return Number.isFinite(g[0])?g[0]:0;
  for(let i=1;i<pts.length;i++)if(station<=pts[i][2]){
   const s0=pts[i-1][2],s1=pts[i][2],u=clamp((station-s0)/Math.max(1e-9,s1-s0),0,1);
   const g0=Number.isFinite(g[i-1])?g[i-1]:0,g1=Number.isFinite(g[i])?g[i]:0;
   return g0+(g1-g0)*u;
  }
  const last=g[g.length-1];return Number.isFinite(last)?last:0;
 }
 function createSite(world,N){
  const bins=new Map(),size=64,halo=world.sourceDraft?6:170;let refs=0;
  function add(a,b,half,kind,laneIndex=-1,pavementKey=null){
   const radius=half+halo;
   if(![...a.slice(0,2),...b.slice(0,2),radius].every(Number.isFinite)||radius<0)throw Error('Invalid site geometry');
   for(let x=Math.floor((Math.min(a[0],b[0])-radius)/size);x<=Math.floor((Math.max(a[0],b[0])+radius)/size);x++)
    for(let y=Math.floor((Math.min(a[1],b[1])-radius)/size);y<=Math.floor((Math.max(a[1],b[1])+radius)/size);y++){
     if(++refs>2500000)throw Error('Site spatial budget exceeded');
     const k=x+','+y;if(!bins.has(k))bins.set(k,[]);bins.get(k).push({a,b,half,kind,laneIndex,pavementKey});
    }
  }
  // Do not raise ground to an elevated deck: keep an underpass below it.
  for(let li=0;li<(world.lanes||[]).length;li++){
   const l=world.lanes[li],pk=l.pavementKey||null;
   for(let i=1;i<l.pts.length;i++)add(l.pts[i-1],l.pts[i],l.w/2,'road',li,pk);
  }
  for(const [ri,r]of (world.rivers||[]).entries())for(let i=2;i<r.length;i+=2)add(r.slice(i-2,i),r.slice(i,i+2),(world.riverWidths?.[ri]||8)/2,'river');
  for(const b of world.buildings||[])add([b[0]-b[2]/2,b[1]],[b[0]+b[2]/2,b[1]],b[3]/2+2,'pad');
  for(const g of world.gasStations||[])add([g.x-g.w/2,g.y],[g.x+g.w/2,g.y],g.d/2+4,'pad');
  for(const t of world.terminals||[])add([t[0],t[1]],[t[0],t[1]],14,'pad');
  const candidates=(x,y)=>bins.get(Math.floor(x/size)+','+Math.floor(y/size))||[];
  function grade(t){
   if(world.sourceDraft)return t;
   const sample=N.terrainSampler(t),width=(t.c-1)*t.cell,height=(t.r-1)*t.cell;
   // Fine enough for road/channel transitions; enforce the shared 262k vertex cap.
   const cell=Math.max(Math.min(t.cell,8),Math.max(width,height)/480);
   const c=Math.ceil(width/cell)+1,r=Math.ceil(height/cell)+1;
   if(c*r>262144)throw Error('Graded terrain budget exceeded');
   const h=new Float32Array(c*r);
   for(let row=0;row<r;row++)for(let col=0;col<c;col++){
    const x=t.x0+col*cell,y=t.y0+row*cell;
    const edge=Math.min(x-t.x0,y-t.y0,t.x0+width-x,t.y0+height-y);
    const blend=smooth(edge/80);
    const base=(sample(Math.min(x,t.x0+width),Math.min(y,t.y0+height))?.height||0)*blend-0.08*(1-blend);
    let landWeight=0,waterWeight=0,bedWeight=0;
    for(const s of candidates(x,y)){
     const distance=project(x,y,s.a,s.b).distance;
     if(s.kind==='river'){
      // Extra cell margin guarantees whole terrain triangles stay below water.
      bedWeight=Math.max(bedWeight,1-smooth((distance-s.half-cell)/12));
      waterWeight=Math.max(waterWeight,1-smooth((distance-s.half-cell-12)/18));
     }else landWeight=Math.max(landWeight,1-smooth((distance-s.half-cell-18)/130));
    }
    let z=base+( -0.08-base)*landWeight;
    // A bank shelf contains the horizontal game water even in negative valleys.
    z+=(Math.max(z,-0.20)-z)*waterWeight;
    z+=(-1.5-z)*bedWeight;
    h[row*c+col]=z;
   }
   return {c,r,cell,x0:t.x0,y0:t.y0,h};
  }
  function pierAllowed(x,y,laneIndex){
   const ownKey=world.lanes?.[laneIndex]?.pavementKey||null;
   for(const s of candidates(x,y)){
    if(s.kind==='road'){
     if(s.laneIndex===laneIndex||(ownKey&&s.pavementKey===ownKey))continue;
     if(project(x,y,s.a,s.b).distance<s.half+2)return false;
    }else if(s.kind==='river'){
     if(project(x,y,s.a,s.b).distance<s.half+2)return false;
    }else if(s.kind==='pad'){
     if(project(x,y,s.a,s.b).distance<s.half)return false;
    }
   }
   return true;
  }
  return {grade,pierAllowed};
 }
 function skirtGeometry(THREE,pts,groundFn,width,deckDrop=0.65){
  if(!pts||pts.length<2)return null;
  const pos=[],uv=[],idx=[];let dist=0;
  for(let i=0;i<pts.length;i++){
   const p=pts[i],f=frame(pts,i);
   if(i)dist+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]);
   const g=Number(groundFn?groundFn(p[2]):0)||0;
   const top=Math.max(g,(p[3]||0)-deckDrop*0.85);
   const halfTop=width*0.5,halfBot=width*0.5+Math.max(0,(top-g)*0.35);
   // 4 vertices per station: left-bottom, left-top, right-top, right-bottom
   pos.push(
    p[0]+f.x*halfBot,g,-(p[1]+f.y*halfBot),
    p[0]+f.x*halfTop,top,-(p[1]+f.y*halfTop),
    p[0]-f.x*halfTop,top,-(p[1]-f.y*halfTop),
    p[0]-f.x*halfBot,g,-(p[1]-f.y*halfBot)
   );
   uv.push(0,dist*0.12, 1,dist*0.12, 0,dist*0.12, 1,dist*0.12);
   if(i){
    const a=(i-1)*4,b=i*4;
    // Left battered embankment face + right battered embankment face
    idx.push(a,b,a+1, a+1,b,b+1, a+2,b+2,a+3, a+3,b+2,b+3);
   }
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  return geom;
 }
 function beam(THREE,a,b,width,height,material,lift=0){
  const d=new THREE.Vector3(b[0]-a[0],(b[3]||0)-(a[3]||0),-(b[1]-a[1]));
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(d.length(),height,width),material);
  mesh.position.set((a[0]+b[0])/2,((a[3]||0)+(b[3]||0))/2+lift,-(a[1]+b[1])/2);
  if(d.lengthSq()>1e-12)mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),d.normalize());
  return mesh;
 }
 function channelGeometry(THREE,pts,width,sample){
  const pos=[],uv=[],idx=[];
  // Bed -> waterline -> bank top on both sides. One continuous cross-section.
  for(let i=0;i<pts.length;i++){
   const f=frame(pts,i),p=pts[i];
   for(const off of [-width/2-30,-width/2,-width/2+0.3,width/2-0.3,width/2,width/2+30]){
    const x=p[0]+f.x*off,y=p[1]+f.y*off;
    const z=Math.abs(off)>width/2+1?(sample(x,y)?.height??-0.2):Math.abs(off)>=width/2?-0.40:-1.48;
    pos.push(x,z,-y);uv.push(off*0.2,p[2]*0.2);
   }
   if(i)for(let j=0;j<5;j++){const a=(i-1)*6+j,b=a+6;idx.push(a,b,a+1,a+1,b,b+1);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 const api={project,lanePoint,groundAt,resample,frame,createSite,beam,skirtGeometry,channelGeometry};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;root.AuraWorldGeometry=api;
})(typeof globalThis!=='undefined'?globalThis:this);
