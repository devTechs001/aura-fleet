/* Independently authored MAN packaging study. No Scania/Irizar assemblies or fictitious OEM CAD. */
(function(root){'use strict';
const VC=(typeof module!=='undefined'&&module.exports)?require('./vehicle_color.js'):(root.AuraVehicleColor||{decodeVehiclePalette(){return 0;},setHexSrgb(c,h){if(c&&c.setHex)c.setHex(h);return c;}});
const Cabin=typeof module!=='undefined'&&module.exports?require('./man_cabin'):root.AuraManCabin
const TouringDriver=typeof module!=='undefined'&&module.exports?require('./touring_driver'):root.AuraTouringDriver
const TransitScene=typeof module!=='undefined'&&module.exports?require('./transit_scene'):root.AuraTransitScene
const RainFx=typeof module!=='undefined'&&module.exports?require('./rain_fx'):root.AuraRainFx
const WindscreenWater=typeof module!=='undefined'&&module.exports?require('./windscreen_water'):root.AuraWindscreenWater
const CabinAcoustics=typeof module!=='undefined'&&module.exports?require('./cabin_acoustics'):root.AuraCabinAcoustics;const Profile=typeof module!=='undefined'&&module.exports?require('./man_profile'):root.AuraManProfile;
function build(T,parent,Parts){const p=Profile.selected,a=p.assumptions,g=new T.Group();g.name='MAN independent Lion’s Coach study';g.userData={profile:p.id,study:true};parent.add(g);const materials=[],geometries=new Set();function mat(color,roughness=.5,metalness=0){const m=new T.MeshStandardMaterial({color,roughness,metalness});materials.push(m);return m;}const m={paint:mat(0xced9d8,.22,.45),navy:mat(0x153944),dark:mat(0x101d22),glass:mat(0x0a131a,.10,.34),alloy:mat(0x9daab0,.3,.7),polish:mat(0xcfd3d6,.16,.92),leather:mat(0x303436),floor:mat(0x363a3a),white:mat(0xd5eeef),red:mat(0xe34232),amber:mat(0xe7a33b)};const shell=new T.Group(),roof=new T.Group(),cabin=new T.Group(),chassis=new T.Group(),cockpit=new T.Group(),doors=[];g.add(shell,roof,cabin,chassis,cockpit);shell.name='MAN body study';roof.name='roof';cabin.name='project-only 41-place layout';chassis.name='two-axle running gear';cockpit.name='independent MAN SmartSelect cockpit study';for(const [node,id]of [[shell,'body_shell'],[roof,'roof'],[cabin,'interior_trim'],[chassis,'rolling_chassis'],[cockpit,'cockpit']])node.userData.partId=id;
 function kitGroup(name,id){const node=new T.Group();node.name=name;node.userData.partId=id;g.add(node);return node;}const cage=kitGroup('project welded body cage','body_cage'),powertrain=kitGroup('D26 driveline packaging','powertrain'),systems=kitGroup('air and electrical packaging','systems'),luggage=kitGroup('underfloor luggage bay study','luggage'),climate=kitGroup('roof HVAC and duct study','climate');
 const geometryCache=new Map();
 function box(group,name,size,pos,material){let geo;const soft=/seat cushion|seat back|headrest|waterfall cushion|woven cushion insert|contoured textile backrest|dashboard|console|front lower mask|rear body|mirror housing|front lamp mask|luggage compartment lid/.test(name);if(soft){const key=size.join(','),cached=geometryCache.get(key);if(cached)geo=cached;else{const [w,h,d]=size,r=Math.min(.055,w*.2,h*.2,d*.25),shape=new T.Shape();shape.moveTo(-w/2+r,-h/2);shape.lineTo(w/2-r,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);shape.lineTo(w/2,h/2-r);shape.quadraticCurveTo(w/2,h/2,w/2-r,h/2);shape.lineTo(-w/2+r,h/2);shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);shape.lineTo(-w/2,-h/2+r);shape.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);geo=new T.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r*.4,bevelSegments:3,curveSegments:5,steps:1});geo.translate(0,0,-d/2+r);geometryCache.set(key,geo);}}else geo=new T.BoxGeometry(...size);const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.position.set(...pos);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;}

 function tube(group,name,pts,r,material){const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),24,r,6,false),material);mesh.name=name;group.add(mesh);return mesh;}
 function label(group,text,pos,w,h,rotation=[0,0,0]){let tex;if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=1024;c.height=192;const ctx=c.getContext('2d');if(ctx){ctx.fillStyle='#dbe8e5';ctx.font='bold 110px sans-serif';ctx.textAlign='center';ctx.fillText(text,512,135,1000);tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;}}const material=new T.MeshBasicMaterial({color:tex?0xffffff:0xdbe8e5,map:tex||null,transparent:true,side:T.DoubleSide});materials.push(material);const plane=new T.Mesh(new T.PlaneGeometry(w,h),material);plane.name='graphic '+text;plane.userData={text,referenceOnly:true};plane.position.set(...pos);plane.rotation.set(...rotation);group.add(plane);return plane;}

 // Original reconstruction surfaces: manufacturer envelope, photo-led proportions,
 // not scans, measured section drawings or strength/clearance certification.
 function sheet(group,name,points,triangles,material,partId){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));geo.setIndex(triangles);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;mesh.userData={partId,visualReconstruction:true,dimensionsStatus:'unmeasured-project-surface'};group.add(mesh);return mesh;
 }
 const frontX=(y,z)=>6.024-Math.max(0,y-1.55)*.115-.092*Math.pow(Math.abs(z)/1.26,4);
 const rearX=(y,z)=>-6.025+Math.max(0,y-3.0)*.14+.085*Math.pow(Math.abs(z)/1.26,4);
 function facePanel(group,name,outline,xf,offset,material,partId,front=true){
  const shape=new T.Shape();outline.forEach(([z,y],i)=>i?shape.lineTo(z,y):shape.moveTo(z,y));shape.closePath();
  const geo=new T.ShapeGeometry(shape,12),pos=geo.attributes.position,points=[],idx=[],source=Array.from(geo.index.array);
  // Tessellate in the face's (z,y) domain BEFORE projecting to the curved cap.
  // Corner-only triangles cut through the skin between their vertices.
  function addTriangle(a,b,c,depth){if(depth){const ab=a.map((v,i)=>(v+b[i])/2),bc=b.map((v,i)=>(v+c[i])/2),ca=c.map((v,i)=>(v+a[i])/2);addTriangle(a,ab,ca,depth-1);addTriangle(ab,b,bc,depth-1);addTriangle(ca,bc,c,depth-1);addTriangle(ab,bc,ca,depth-1);return;}
   const n=points.length;for(const [z,y]of [a,b,c])points.push([xf(y,z)+offset,y,z]);idx.push(...(front?[n,n+2,n+1]:[n,n+1,n+2]));}
  for(let i=0;i<source.length;i+=3)addTriangle(...source.slice(i,i+3).map(j=>[pos.getX(j),pos.getY(j)]),4);
  geo.dispose();return sheet(group,name,points,idx,material,partId);
 }
 function faceGrid(group,name,ys,halfWidths,xf,offset,material,partId,front=true){
  const points=[],indices=[],n=32;
  ys.forEach((y,j)=>{for(let i=0;i<=n;i++){const z=(i/n*2-1)*halfWidths[j];points.push([xf(y,z)+offset,y,z]);}});
  for(let j=1;j<ys.length;j++)for(let i=0;i<n;i++){const a=(j-1)*(n+1)+i,b=a+1,c=j*(n+1)+i,d=c+1;indices.push(...(front?[a,c,b,b,c,d]:[a,b,c,b,d,c]));}
  return sheet(group,name,points,indices,material,partId);
 }
 function pane(group,name,w,h,pos,material,partId,radius=.11){const r=Math.min(radius,w*.22,h*.22),shape=new T.Shape();shape.moveTo(-w/2+r,-h/2);shape.lineTo(w/2-r,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);shape.lineTo(w/2,h/2-r);shape.quadraticCurveTo(w/2,h/2,w/2-r,h/2);shape.lineTo(-w/2+r,h/2);shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);shape.lineTo(-w/2,-h/2+r);shape.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);const geo=new T.ExtrudeGeometry(shape,{depth:.025,bevelEnabled:true,bevelThickness:.004,bevelSize:.003,bevelSegments:2,curveSegments:10,steps:1});geo.translate(0,0,-.0125);const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.position.set(...pos);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);if(partId)mesh.userData.partId=partId;return mesh;}
 function link(group,name,a,b,width,depth,material,partId){const delta=new T.Vector3(...b).sub(new T.Vector3(...a)),mesh=box(group,name,[width,delta.length(),depth],a,material);mesh.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());if(partId)mesh.userData.partId=partId;return mesh;}
 // Model axes: x forward, y up, z right. Published dimensions define the body envelope only.
 const half=p.lengthM/2,frontAxle=half-a.frontOverhangM,rearAxle=frontAxle-p.wheelbaseM;
 // Deck is split around the project right-side mid-entry well, leaving a continuous central aisle.
 for(const [lo,hi] of [[-5.875,-1.28],[-.32,4.245]])box(chassis,'floor slab',[hi-lo,.12,2.4],[(hi+lo)/2,1.43,0],m.floor);box(chassis,'mid-entry aisle bridge',[.96,.12,1.52],[-.8,1.43,-.44],m.floor);box(chassis,'front-entry upper landing',[.835,.12,.50],[4.6625,1.43,.07],m.floor);
 // Flat-floor deck language (research: completely flat floor; continuous warm
 // white LED strips illuminating the floor area) — additive lighting, anti-slip
 // tread inserts and edge nosings inside the existing slab footprints.
 const warm=mat(0xe8dcb8,.42);
 for(const [lo,hi] of [[-5.875,-1.28],[-.32,4.245]]){
  for(const zz of [-1.08,1.08])box(chassis,'warm-white floor LED strip',[hi-lo-.06,.016,.035],[(hi+lo)/2,1.497,zz],warm).userData.partId='deck';
  for(let x=lo+.55;x<hi-.35;x+=1.15)for(const zz of [-.55,.55])box(chassis,'aisle anti-slip tread insert',[.72,.012,.34],[x,1.494,zz],m.dark).userData.partId='deck';
 }
 box(chassis,'warm-white floor LED strip',[.88,.016,.035],[-.8,1.497,-.88],warm).userData.partId='deck';
 for(const x of [-1.0,-.6])box(chassis,'aisle anti-slip tread insert',[.28,.012,.34],[x,1.494,-.55],m.dark).userData.partId='deck';
 box(chassis,'landing edge nosing',[.05,.022,.50],[5.085,1.492,.07],m.polish).userData.partId='deck';
 // Whole-chassis redo (research: MAN brochure — multi-arm all-independent
 // front suspension, low-friction hypoid driven axle, ECAS air suspension with
 // large-capacity bellows): deep C-section rails with inner lips and rivet
 // rows, crossmembers, and a full driveline run to the hypoid drive axle.
 for(const z of [-.80,.80]){const s=Math.sign(z);
  box(chassis,'heavyweight frame web',[11.55,.38,.06],[0,.70,z],m.dark);
  box(chassis,'heavyweight frame top flange',[11.55,.055,.17],[0,.915,z],m.dark);
  box(chassis,'heavyweight frame bottom flange',[11.55,.055,.17],[0,.485,z],m.dark);
  box(chassis,'frame rail inner lip',[11.55,.30,.028],[0,.70,z-s*.045],m.dark);
  for(const x of [-5.4,-4.2,-3.0,-1.8,-.6,.6,1.8,3.0,4.2,5.4]){const rivet=new T.Mesh(new T.CylinderGeometry(.014,.014,.012,8),m.alloy);rivet.name='frame rivet — project row';rivet.rotation.x=Math.PI/2;rivet.position.set(x,.70,z+s*.038);rivet.castShadow=true;chassis.add(rivet);}
 }
 for(const x of [-4.6,-2.4,.4,2.6,4.6])box(chassis,'frame crossmember',[.12,.17,1.52],[x,.70,0],m.dark);
 box(chassis,'heavyweight rear axle carrier',[.40,.40,.42],[rearAxle,a.tyreRadiusM,0],m.dark);
 for(const side of [-1,1])box(chassis,'heavyweight rear axle tube',[.19,.19,.86],[rearAxle,a.tyreRadiusM,side*.72],m.dark);
 box(chassis,'hypoid differential carrier',[.52,.44,.52],[rearAxle+.10,a.tyreRadiusM+.03,0],m.dark);
 box(chassis,'propshaft to hypoid drive axle',[Math.abs(frontAxle-rearAxle)-1.35,.10,.10],[(frontAxle+rearAxle)/2-.45,a.tyreRadiusM+.10,0],m.alloy);
 box(chassis,'heavyweight front axle beam',[.22,.22,1.62],[frontAxle,a.tyreRadiusM,0],m.dark);box(chassis,'steering tie rod',[.06,.06,1.30],[frontAxle+.22,.52,0],m.alloy);tube(chassis,'front anti-roll bar',[[frontAxle-.35,.60,-.85],[frontAxle-.45,.52,0],[frontAxle-.35,.60,.85]],.030,m.alloy);tube(chassis,'rear anti-roll bar',[[rearAxle+.35,.60,-.85],[rearAxle+.45,.52,0],[rearAxle+.35,.60,.85]],.030,m.alloy);box(chassis,'rear axle beam — packaging study',[.20,.20,1.95],[rearAxle,a.tyreRadiusM,0],m.dark);box(chassis,'front suspension cradle — unmeasured',[.55,.16,1.25],[frontAxle,.53,0],m.dark);
 // Multi-arm all-independent front suspension: paired lower + upper links.
 for(const side of [-1,1]){for(const dx of [-.26,.26])link(chassis,'independent front lower-arm proxy',[frontAxle+dx,.47,side*.40],[frontAxle,.46,side*.96],.055,.07,m.alloy,'rolling_chassis');for(const dx of [-.22,.22])link(chassis,'independent front upper-arm link',[frontAxle+dx,.72,side*.40],[frontAxle,.70,side*.93],.05,.06,m.alloy,'rolling_chassis');box(chassis,'front steering knuckle proxy',[.14,.31,.09],[frontAxle,.54,side*.97],m.dark);}
 // ECAS large-capacity air bellows + new-generation shock absorbers at both
 // axles (research: "new generation shock absorbers", ECAS ride-height).
 for(const axle of [frontAxle,rearAxle])for(const side of [-1,1]){
  const bell=new T.Mesh(new T.CylinderGeometry(.145,.145,.30,18),m.dark);bell.name='ECAS large-capacity air bellows';bell.position.set(axle,.72,side*.74);bell.castShadow=bell.receiveShadow=true;chassis.add(bell);
  link(chassis,'new-generation shock absorber',[axle+.22,.52,side*.86],[axle+.06,1.06,side*.66],.055,.055,m.alloy,'rolling_chassis');
 }
 for(const side of [-1,1])link(chassis,'rear trailing arm',[rearAxle+.05,.42,side*.72],[rearAxle+.95,.50,side*.70],.075,.06,m.dark,'rolling_chassis');
 for(const side of [-1,1]){box(chassis,'integral perimeter sill — project section',[10.9,.13,.09],[-.10,.48,side*1.13],m.dark);for(const x of [-4.5,-3.0,-1.5,0,1.5,3.0])link(chassis,'floor support outrigger',[x,.73,side*.73],[x,1.35,side*1.16],.045,.045,m.alloy,'rolling_chassis');}
 const wm=Parts.makeMaterials(T),steerPivots=[],wheels=[];materials.push(...Object.values(wm).filter(v=>v&&v.isMaterial));
 function wheel(x,z,steer){const pivot=new T.Group();pivot.userData.partId='wheel';pivot.position.set(x,a.tyreRadiusM,z);chassis.add(pivot);const w=Parts.buildWheel(T,wm,{r:a.tyreRadiusM}).group;w.rotation.y=z>0?-Math.PI/2:Math.PI/2;pivot.add(w);
 // Heavy-tyre dressing (project tread blocks, hub cap, stud pattern) now
 // lives in the shared commercial wheel study (Parts.buildWheel) this pivot
 // wraps — the MAN name pins resolve into those shared parts.
 wheels.push(pivot);if(steer)steerPivots.push(pivot);return pivot;}
 for(const sign of [-1,1]){wheel(frontAxle,sign*1.08,true);for(const z of [.77,1.09])wheel(rearAxle,sign*z,false);}
 // Smooth large-radius body transitions (research: the real-bus look is big
 // round/curved edges and flowing surface breaks — never framed/sharp trim).
 // Body-paint sweeps that hug the sheets and catch light as soft breaks.
 for(const side of [-1,1]){const sz=side*1.276;
  tube(shell,'shoulder soft swell',[-5.2,-3,0,3,4.05].map(xx=>[xx,1.86,sz]),.055,m.paint).userData.partId='body_shell';
  tube(shell,'skirt soft lower edge',[-2.02,-1,0,1.2,2.62].map(xx=>[xx,.565,side*1.222]),.07,m.paint).userData.partId='body_shell';
  for(const x of [rearAxle,frontAxle]){const pts=Array.from({length:25},(_,i)=>{const ang=i*Math.PI/24;return [x+.69*Math.cos(ang),.54+.69*Math.sin(ang),sz];});tube(shell,'wheel arch soft swell',pts,.05,m.paint).userData.partId='body_shell';}
  tube(shell,'front corner soft radius',[[frontX(.60,side*1.245),.60,side*1.245],[frontX(1.2,side*1.252),1.2,side*1.252],[frontX(2.0,side*1.255),2.0,side*1.255],[frontX(2.8,side*1.255),2.8,side*1.255],[frontX(3.35,side*1.243),3.35,side*1.243]],.09,m.paint).userData.partId='body_shell';
  tube(shell,'rear corner soft radius',[[rearX(.60,side*1.245),.60,side*1.245],[rearX(1.2,side*1.252),1.2,side*1.252],[rearX(2.2,side*1.255),2.2,side*1.255],[rearX(3.1,side*1.255),3.1,side*1.255],[rearX(3.52,side*1.238),3.52,side*1.238]],.09,m.paint).userData.partId='body_shell';
 }
 // The real-bus dark graphic (photo analysis: docs/research/how_real_buses_look.md):
 // a wide black swoosh beside the windscreen flows from the window band down
 // toward the bumper and tapers back past door 1 — one continuous contrast
 // edge with the tinted glass, never a bright trim frame.
 const swooshShape=new T.Shape();swooshShape.moveTo(5.72,1.82);swooshShape.lineTo(5.72,1.02);swooshShape.quadraticCurveTo(5.66,.90,5.48,.94);swooshShape.quadraticCurveTo(4.92,1.16,4.52,1.52);swooshShape.lineTo(4.15,1.76);swooshShape.lineTo(5.02,1.80);swooshShape.closePath();
 const swooshGeo=new T.ExtrudeGeometry(swooshShape,{depth:.016,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.018,bevelThickness:.008});
 for(const side of [-1,1]){const sm=new T.Mesh(swooshGeo,m.dark);sm.name='MAN side mask swoosh';sm.position.set(0,0,side>0?1.252:-1.268);sm.castShadow=sm.receiveShadow=true;sm.userData.partId='body_shell';shell.add(sm);
  box(shell,'side marker lamp — amber',[.014,.05,.17],[3.95,.78,side*1.262],m.amber).userData.partId='lighting';
  box(shell,'side marker lamp — red',[.014,.05,.17],[-4.35,.78,side*1.262],m.red).userData.partId='lighting';
  tube(shell,'flank character crease',[-5.2,-3,-1,1,2.8,4.0].map(xx=>[xx,1.40+.06*(xx+5.2)/9.2,side*1.264]),.026,m.paint).userData.partId='body_shell';
  tube(shell,'luggage zone break line',[[-5.2,1.22],[-3,1.235],[-1,1.25],[1,1.262],[2.8,1.272],[4.0,1.28]].map(([xx,yy])=>[xx,yy,side*1.262]),.016,m.dark).userData.partId='body_shell';
 }
 // Pneumatic tyre pressure service — visual study of the shared physical
 // contract (see scania_irizar + mercedes automation tests): scale clamps to
 // [0.40, 1.45]; static deflection 0.085·sectionHeight/pRatio^0.85 shows as
 // body squat + sidewall bulge.
 const tyrePressure={scale:1,kpaFront:850,kpaRear:850,drop:0,bulge:0};
 const bodyGroups=[shell,roof,cabin,cockpit],bodyBaseY=bodyGroups.map(b=>b.position.y);
 function setTyrePressure(scale){
  const clamped=Math.max(.40,Math.min(1.45,Number.isFinite(scale)?scale:1));
  const swH=.44*a.tyreRadiusM,defl=p=>.085*swH/Math.pow(p,.85);
  tyrePressure.scale=clamped;tyrePressure.kpaFront=850*clamped;tyrePressure.kpaRear=850*clamped;
  const d=defl(clamped)-defl(1);tyrePressure.drop=d?d:0;tyrePressure.bulge=Math.max(0,Math.min(.30,.30*(1-(clamped-.40)/1.05)));
  bodyGroups.forEach((b,i)=>{b.position.y=bodyBaseY[i]-(tyrePressure.drop?tyrePressure.drop:0);});
  for(const w of wheels)w.traverse(o=>{if(o.userData&&o.userData.type==='hollowTyreCasing')o.scale.x=1+tyrePressure.bulge*.55;});
  return {...tyrePressure};
 }
 // Side lower sheet split around real holes, not wheels painted over a solid box.
for(const side of [-1,1]){box(chassis,'styled chassis side fairing',[5.10,.60,.06],[.30,.86,side*1.20],m.paint);box(chassis,'fairing accent rail',[5.10,.05,.068],[.30,.585,side*1.203],m.alloy);box(chassis,'fairing front end cap',[.10,.60,.20],[2.90,.86,side*1.16],m.dark);box(chassis,'fairing rear end cap',[.10,.60,.20],[-2.30,.86,side*1.16],m.dark);}
 for(const side of [-1,1]){const z=side*1.255,splits=side>0?[...a.doorCentresM].sort((a,b)=>a-b):[],intervals=[];let last=-half+.10;for(const x of splits){intervals.push([last,x-.43]);last=x+.43;}intervals.push([last,half-.10]);for(const [lo,hi]of intervals){const shape=new T.Shape();shape.moveTo(lo,.36);for(const axle of [rearAxle,frontAxle])if(axle-.65>=lo&&axle+.65<=hi){shape.lineTo(axle-.65,.54);for(let i=0;i<=32;i++){const ang=Math.PI-i*Math.PI/32;shape.lineTo(axle+.65*Math.cos(ang),.54+.65*Math.sin(ang));}shape.lineTo(axle+.65,.36);}shape.lineTo(hi,.36);shape.lineTo(hi,1.75);shape.lineTo(lo,1.75);shape.closePath();const panel=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:false,steps:1}),m.paint);panel.name='wheel-arch cutout side skin';panel.position.z=side<0?z-.035:z;shell.add(panel);}
  for(const x of [rearAxle,frontAxle]){const pts=Array.from({length:25},(_,i)=>{const ang=i*Math.PI/24;return [x+.65*Math.cos(ang),.54+.65*Math.sin(ang),z+side*.040];});tube(shell,'wheel arch raised lip',pts,.024,m.alloy);const backing=new T.Mesh(new T.CircleGeometry(.70,36),m.dark);backing.name='wheel arch liner backing';backing.rotation.y=side>0?0:Math.PI;backing.position.set(x,.54,side*.89);backing.userData.partId='body_shell';shell.add(backing);}
  if(side<0)pane(shell,'continuous upper saloon glazing',10.78,1.32,[-.35,2.48,z],m.glass);else{for(const [lo,hi]of [[-5.74,-1.23],[-.37,4.22]])pane(shell,'door-separated saloon glazing',hi-lo,1.32,[(hi+lo)/2,2.48,z],m.glass);for(const x of a.doorCentresM)pane(shell,'glazing above entry',.86,.64,[x,2.82,z],m.glass);}for(let x=-5.35;x<4.8;x+=1.38)if(side<0||a.doorCentresM.every(d=>Math.abs(d-x)>.47))box(shell,'saloon pillar',[.075,1.36,.045],[x,2.48,z+side*.008],m.dark);box(shell,'roof side rail',[11.88,.44,.08],[0,3.39,z],m.paint);
  const sealSegments=side<0?[[-5.72,5.02]]:[[-5.72,-1.25],[-.35,4.20]];
  for(const [lo,hi] of sealSegments){box(shell,'side glazing lower seal',[hi-lo,.05,.036],[(lo+hi)/2,1.795,z+side*.012],m.dark).userData.partId='glazing';box(shell,'side glazing upper seal',[hi-lo,.05,.036],[(lo+hi)/2,3.165,z+side*.012],m.dark).userData.partId='glazing';}
  if(side>0)for(const px of [-5.74,-1.23,-.37,4.22])box(shell,'glazing pillar reveal',[.05,1.34,.04],[px,2.48,z+side*.014],m.dark).userData.partId='glazing';
  // Luggage compartment lids (research: functional-area side design; new lid
  // hardware for ease of opening): proud rounded lid panels per bay with
  // continuous seal gaps and flush handles. Pinned names ride as lid hardware.
  for(const [x,w] of [[-4.45,1.15],[-1.85,1.15],[.45,1.15],[1.72,.90]]){
   box(shell,'luggage compartment lid',[w,.80,.036],[x,.94,z+side*.030],m.paint).userData.partId='luggage';
   box(shell,'luggage lid upper seal gap',[w+.06,.018,.014],[x,1.352,z+side*.028],m.dark).userData.partId='luggage';
   box(shell,'luggage lid lower seal gap',[w+.06,.018,.014],[x,.528,z+side*.028],m.dark).userData.partId='luggage';
   box(shell,'luggage seam',[.012,.80,.014],[x-w/2-.045,.94,z+side*.031],m.dark);box(shell,'luggage handle',[.13,.024,.02],[x+w/2-.30,1.16,z+side*.036],m.dark);
  }
  if(side<0){pane(shell,'driver quarter glass',1.05,1.30,[5.21,2.20,z],m.glass);for(let i=0;i<6;i++)box(shell,'driver window heating wire',[.006,1.14,.006],[4.80+i*.164,2.20,z+side*.016],m.polish).userData.partId='glazing';}else pane(shell,'front entry quarter glass',.62,1.30,[5.42,2.20,z],m.glass);tube(shell,'mirror arm',[[5.35,2.96,z],[5.63,3.19,side*1.46],[5.80,3.04,side*1.49]],.030,m.dark);tube(shell,'mirror lower arm',[[5.30,2.58,z],[5.56,2.56,side*1.46],[5.78,2.58,side*1.49]],.023,m.dark).userData.partId='mirrors_wipers';box(shell,'mirror mount boss',[.11,.15,.07],[5.33,2.96,z],m.dark).userData.partId='mirrors_wipers';box(shell,'mirror mount boss',[.10,.13,.07],[5.29,2.58,z],m.dark).userData.partId='mirrors_wipers';box(shell,'mirror housing — conventional mirror assumption',[.21,.62,.17],[5.81,2.82,side*1.49],m.dark);box(shell,'mirror housing chrome cap',[.055,.56,.03],[5.715,2.82,side*1.575],m.polish).userData.partId='mirrors_wipers';box(shell,'mirror glass',[.015,.48,.115],[5.70,2.90,side*1.49],m.alloy);box(shell,'mirror wide-angle glass',[.015,.13,.10],[5.70,2.58,side*1.49],m.alloy).userData.partId='mirrors_wipers';box(shell,'mirror indicator strip',[.022,.035,.13],[5.915,3.05,side*1.49],m.amber).userData.partId='mirrors_wipers';
 }
 // Rounded longitudinal crown: body below the 3.870 m maximum, roof option at the maximum.
 const roofPoints=[],roofIndices=[],stations=[[-5.93,3.48],[-5.70,3.55],[-4.90,3.58],[-2,3.58],[2,3.58],[4.90,3.58],[5.60,3.54],[5.92,3.46]],roofN=32;
 for(const [x,y]of stations)for(let i=0;i<=roofN;i++){const z=(i/roofN*2-1)*1.25;roofPoints.push([x,y+.088*Math.pow(Math.max(0,1-(z/1.25)**2),.55),z]);}
 for(let j=1;j<stations.length;j++)for(let i=0;i<roofN;i++){const a=(j-1)*(roofN+1)+i,b=a+1,c=j*(roofN+1)+i,d=c+1;roofIndices.push(a,b,c,b,d,c);}
 sheet(roof,'MAN continuous crowned roof skin',roofPoints,roofIndices,m.paint,'roof');
 for(const side of [-1,1])tube(roof,'roof shoulder drip channel',stations.map(([x,y])=>[x,y+.043,side*1.17]),.011,m.dark).userData.partId='roof';
 for(const x of [-2.5,1.3]){box(roof,'roof hatch raised surround — project position',[.84,.035,.73],[x,3.688,0],m.dark).userData.partId='roof';box(roof,'roof hatch tinted exterior',[.73,.012,.62],[x,3.714,0],m.glass).userData.partId='roof';box(roof,'roof hatch handle',[.17,.028,.032],[x,3.730,.30],m.polish).userData.partId='roof';}
for(const x of [-4.2,-2.2,0,2.2,4.2])tube(roof,'roof transverse rib',[-1.15,-.72,-.28,0,.28,.72,1.15].map(zz=>[x,3.58+.088*Math.pow(Math.max(0,1-(zz/1.25)**2),.55)+.007,zz]),.011,m.dark).userData.partId='roof';
tube(roof,'roof front edge trim',[-1.15,-.6,0,.6,1.15].map(zz=>[5.92,3.46+.088*Math.pow(Math.max(0,1-(zz/1.25)**2),.55)+.004,zz]),.013,m.polish).userData.partId='roof';
for(const side of [-1,1])tube(roof,'roof side soft transition',[[-5.55,3.588],[-3,3.615],[0,3.615],[3,3.615],[5.45,3.578]].map(([xx,yy])=>[xx,yy,side*1.205]),.11,m.paint).userData.partId='roof';
tube(roof,'roof front visor band',[-1.15,-.6,0,.6,1.15].map(zz=>[5.78,3.50+.088*Math.pow(Math.max(0,1-(zz/1.25)**2),.55),zz]),.045,m.dark).userData.partId='roof';
 const hvac=new T.Group();hvac.name='MAN faired HVAC option — unmeasured';hvac.userData.partId='climate';roof.add(hvac);
 const hp=[],hi=[],rings=[[3.69,.98,.71],[3.76,.92,.69],[3.845,.76,.60]],segments=32;
 for(const [y,hx,hz]of rings)for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2;hp.push([-.65+hx*Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.4),y,hz*Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.4)]);}
 for(let j=1;j<rings.length;j++)for(let i=0;i<segments;i++){const k=(i+1)%segments,a=(j-1)*segments+i,b=(j-1)*segments+k,c=j*segments+i,d=j*segments+k;hi.push(a,c,b,b,c,d);}
 hp.push([-.65,3.845,0]);for(let i=0;i<segments;i++)hi.push(hp.length-1,2*segments+(i+1)%segments,2*segments+i);
 sheet(hvac,'HVAC faired housing — unmeasured option',hp,hi,m.paint,'climate');
 for(let i=0;i<12;i++)box(hvac,'HVAC top intake louvre',[.025,.008,.75],[-1.16+i*.093,3.855,0],m.dark).userData.partId='climate';
 for(const side of [-1,1])box(hvac,'HVAC side intake recess',[1.15,.045,.012],[-.65,3.764,side*.69],m.dark).userData.partId='climate';
 // Front mask: curved paint, shield-shaped black intake, silver wings and separate lamp pockets.
 faceGrid(shell,'front lower mask',[.35,.48,.74,1.10,1.40,1.64],[1.16,1.23,1.255,1.255,1.24,1.20],frontX,0,m.paint,'fascia');
 faceGrid(shell,'front header',[3.40,3.53,3.61],[1.15,1.10,1.0],frontX,0,m.dark,'fascia');
 faceGrid(shell,'single MAN-style windscreen — unmeasured curvature',[1.45,1.70,2.30,3.08,3.40],[1.13,1.19,1.19,1.16,1.10],frontX,.008,m.glass,'glazing');
 facePanel(shell,'windscreen lower black apron',[[-1.18,1.46],[-1.13,1.26],[1.13,1.26],[1.18,1.46],[1.18,1.75],[-1.18,1.75]],frontX,.017,m.dark,'fascia');
 facePanel(shell,'black front grille',[[-.94,1.11],[-.68,.52],[.68,.52],[.94,1.11]],frontX,.019,m.dark,'fascia');
facePanel(shell,'MAN front dark mask band',[[-1.16,1.12],[-1.20,2.42],[1.20,2.42],[1.16,1.12]],frontX,.021,m.dark,'fascia');
 for(const side of [-1,1]){
  const wing=[[-1.20,1.35],[-1.18,1.17],[-.97,1.10],[-.72,.53],[-.66,.53],[-.92,1.18],[-.2,1.24],[-.2,1.36]].map(([z,y])=>[side*-z,y]);
  facePanel(shell,'MAN swept silver grille wing',wing,frontX,.025,m.alloy,'fascia');
  const lampOutline=[[.82,.82],[1.20,.85],[1.19,1.14],[.96,1.12]].map(([z,y])=>[side*z,y]);facePanel(shell,'front lamp mask',lampOutline,frontX,.027,m.dark,'fascia');
  const lens=facePanel(shell,'headlamp',[[.90,.88],[1.16,.90],[1.15,1.04],[.96,1.03]].map(([z,y])=>[side*z,y]),frontX,.033,m.white,'lighting');lens.userData.referenceLens=true;
  // Strip-form brand signature (research: the strip DRL also functions as the
  // turn indicator) — a slim continuous strip plus its amber indicator segment.
  const drl=box(shell,'daylight signature',[.020,.050,.30],[frontX(.96,side*1.05)+.038,.965,side*1.05],m.white);drl.rotation.x=side*.10;drl.userData.partId='lighting';
  const turn=box(shell,'daylight strip — turn indicator segment',[.020,.050,.14],[frontX(.97,side*1.19)+.038,.975,side*1.19],m.amber);turn.rotation.x=side*.10;turn.userData.partId='lighting';
  box(shell,'front low fog-lamp recess',[.032,.09,.14],[frontX(.53,side*1.10)+.018,.53,side*1.10],m.dark).userData.partId='fascia';
  const fog=new T.Mesh(new T.CircleGeometry(.026,20),m.white);fog.name='front round low fog lens';fog.rotation.y=Math.PI/2;fog.position.set(frontX(.53,side*1.10)+.040,.53,side*1.10);fog.userData.partId='lighting';shell.add(fog);

 }
 box(shell,'MAN front badge plinth',[.014,.14,.68],[frontX(.99,0)+.026,.99,0],m.dark).userData.partId='fascia';
 label(shell,'MAN',[frontX(.99,0)+.039,.99,0],.57,.13,[0,Math.PI/2,0]).userData.partId='fascia';
 box(shell,'front registration recess — no real plate',[.020,.12,.56],[frontX(.43,0)+.023,.43,0],m.dark).userData.partId='fascia';
for(const [gy,gw] of [[1.04,.42],[.90,1.50],[.76,1.55],[.62,1.35]])box(shell,'grille chrome blade',[.028,.024,gw],[frontX(gy,0)+.031,gy,0],m.polish).userData.partId='fascia';
box(shell,'MAN badge chrome surround',[.012,.19,.78],[frontX(.99,0)+.020,.99,0],m.polish).userData.partId='fascia';
tube(shell,'front bumper lower lip trim',[-1.02,-.52,0,.52,1.02].map(zz=>[frontX(.42,zz)+.026,.42,zz]),.015,m.polish).userData.partId='fascia';
for(const side of [-1,1]){
 const proj=new T.Mesh(new T.CylinderGeometry(.026,.026,.034,18),m.white);proj.name='headlamp projector lens';proj.rotation.z=Math.PI/2;proj.position.set(frontX(.96,side*1.02)+.048,.96,side*1.02);proj.userData.partId='lighting';shell.add(proj);
 tube(shell,'headlamp bezel trim',[[.90,.88],[1.16,.90],[1.15,1.04],[.96,1.03],[.90,.88]].map(([z,y])=>[frontX(y,side*z)+.036,y,side*z]),.009,m.polish).userData.partId='fascia';
 const ring=new T.Mesh(new T.TorusGeometry(.036,.009,8,22),m.polish);ring.name='front fog bezel ring';ring.rotation.y=Math.PI/2;ring.position.set(frontX(.53,side*1.10)+.046,.53,side*1.10);ring.userData.partId='fascia';shell.add(ring);
}
 label(shell,"LION’S COACH",[-1.6,1.58,1.300],2.1,.12).material.color.setHex(0x16313b);label(shell,"LION’S COACH",[-1.6,1.58,-1.300],2.1,.12,[0,Math.PI,0]).material.color.setHex(0x16313b);
 // Rear cap: black glass/apron within light corner returns, not a white box with red sticks.
 faceGrid(shell,'rear body',[.35,.55,1.0,1.9,2.8,3.40,3.58],[1.16,1.24,1.25,1.25,1.24,1.18,1.05],rearX,0,m.paint,'rear_body',false);
 facePanel(shell,'MAN rear gloss-black service apron',[[-.94,.58],[-1.10,.83],[-1.16,2.75],[-1.08,3.42],[1.08,3.42],[1.16,2.75],[1.10,.83],[.94,.58]],rearX,-.016,m.dark,'rear_body',false);
 facePanel(shell,'rear window',[[-1.06,2.46],[-1.04,3.33],[1.04,3.33],[1.06,2.46]],rearX,-.024,m.glass,'glazing',false);
 box(shell,'MAN rear badge plinth',[.014,.16,.70],[rearX(2.23,0)-.026,2.23,0],m.dark).userData.partId='rear_body';label(shell,'MAN',[rearX(2.23,0)-.04,2.23,0],.57,.14,[0,-Math.PI/2,0]).userData.partId='rear_body';
 tube(shell,'rear engine hatch shut-line',[[-.83,.87],[-.83,1.94],[.83,1.94],[.83,.87],[-.83,.87]].map(([z,y])=>[rearX(y,z)-.024,y,z]),.005,m.alloy).userData.partId='rear_body';
 box(shell,'rear registration recess — no real plate',[.018,.13,.55],[rearX(.67,0)-.027,.67,0],m.navy).userData.partId='rear_body';
 for(const side of [-1,1]){
  // Redone vertical stack (research: strip-form LED signature) — bolder lens
  // arc, inner signature line and segmented LED strips across the stack.
  const lamp=tube(shell,'rear lamp vertical study',[[side*1.03,.62],[side*1.17,.82],[side*1.17,1.46],[side*1.03,1.66],[side*.98,1.52]].map(([z,y])=>[rearX(y,z)-.032,y,z]),.028,m.red);lamp.userData.partId='lighting';
  tube(shell,'rear inner lamp signature',[[side*1.05,.79],[side*1.10,.91],[side*1.10,1.39],[side*1.05,1.49]].map(([z,y])=>[rearX(y,z)-.039,y,z]),.012,m.red).userData.partId='lighting';
  for(let i=0;i<3;i++){const seg=box(shell,'tail LED strip segment',[.026,.048,.145],[rearX(.86+i*.26,side*1.115)-.038,.86+i*.26,side*1.115],i===1?m.amber:m.red);seg.userData.partId='lighting';}
  box(shell,'tail lamp gloss divider',[.022,.62,.020],[rearX(1.16,side*1.115)-.041,1.16,side*1.115],m.dark).userData.partId='lighting';
  box(shell,'rear reverse lens',[.023,.05,.075],[rearX(.88,side*1.08)-.036,.88,side*1.08],m.white).userData.partId='lighting';
  box(shell,'rear side cooling-bank recess',[1.25,.61,.018],[-5.13,.93,side*1.298],m.dark).userData.partId='rear_body';
  for(let y=.70;y<1.20;y+=.075)box(shell,'engine ventilation slot',[1.12,.025,.020],[-5.13,y,side*1.312],m.dark).userData.partId='rear_body';
  for(const x of [-5.70,-4.55])box(shell,'rear cooling-bank surround',[.035,.64,.024],[x,.93,side*1.319],m.paint).userData.partId='rear_body';
 }
 for(const fz of [-.62,-.31,0,.31,.62])box(shell,'rear diffuser fin',[.13,.22,.032],[rearX(.50,fz)-.042,.50,fz],m.dark).userData.partId='rear_body';
 box(shell,'high-level brake strip',[.020,.05,1.06],[rearX(3.44,0)-.034,3.44,0],m.red).userData.partId='lighting';
 for(const side of [-1,1]){
  tube(shell,'rear lamp bezel trim',[[side*1.06,.66],[side*1.15,.82],[side*1.15,1.42],[side*1.06,1.61],[side*1.02,1.50],[side*1.06,.66]].map(([z,y])=>[rearX(y,z)-.042,y,z]),.010,m.polish).userData.partId='lighting';
  tube(shell,'rear corner return trim',[[side*1.13,2.90],[side*1.17,2.35],[side*1.185,1.60],[side*1.155,.95],[side*1.08,.72]].map(([z,y])=>[rearX(y,z)-.040,y,z]),.013,m.polish).userData.partId='rear_body';
 }
 const tow=new T.Mesh(new T.TorusGeometry(.055,.017,10,24),m.polish);tow.name='rear tow eye';tow.rotation.y=Math.PI/2;tow.position.set(rearX(.42,.62)-.062,.42,.62);tow.userData.partId='rear_body';shell.add(tow);
 for(const x of a.doorCentresM){const pivot=new T.Group();pivot.name='MAN entry door pivot';pivot.userData.partId='entry';pivot.position.set(x-.43,0,1.282);g.add(pivot);doors.push(pivot);box(pivot,'right-side entry glazed leaf',[.83,2.18,.04],[.415,1.4,0],m.glass);box(pivot,'entry door handle',[.028,.32,.05],[.62,1.62,.052],m.polish);box(pivot,'entry door kick plate',[.80,.24,.018],[.415,.50,.03],m.polish);box(pivot,'entry door drop seal',[.83,.035,.06],[.415,.30,-.005],m.dark);for(const dx of [0,.83])box(pivot,'entry door stile',[.025,2.20,.055],[dx,1.4,0],m.dark);for(let i=0;i<4;i++){const top=.37+i*.28,z=1.08-i*.21;box(chassis,'closed entry tread',[.79,.05,.23],[x,top-.025,z],m.floor);box(chassis,'closed entry riser',[.79,.28,.025],[x,top-.14,z+.11],m.dark);box(chassis,'entry contrasting nosing',[.79,.012,.023],[x,top+.007,z+.10],m.alloy);}for(const edge of [-1,1]){const wall=new T.Shape();wall.moveTo(1.20,.07);wall.lineTo(1.20,.37);wall.lineTo(.27,1.49);wall.lineTo(.27,1.35);wall.closePath();const geo=new T.ExtrudeGeometry(wall,{depth:.035,bevelEnabled:false}),mesh=new T.Mesh(geo,m.dark);mesh.name='closed stepwell side liner';mesh.rotation.y=-Math.PI/2;mesh.position.set(x+edge*.43,0,0);chassis.add(mesh);}tube(chassis,'entry grab handrail',[[x+.39,.72,1.16],[x+.39,1.14,.98],[x+.39,1.70,.55],[x+.39,1.99,.31]],.022,m.alloy);}

 function seat(group,x,y,z,name){const unit=new T.Group();unit.name=name;unit.position.set(x,y,z);group.add(unit);box(unit,'seat cushion',[.42,.11,.44],[0,.28,0],m.leather);const back=box(unit,'reclined seat back',[.12,.66,.45],[-.22,.59,0],m.navy);back.rotation.z=-.1;box(unit,'headrest',[.15,.19,.40],[-.26,.96,0],m.leather);box(unit,'pedestal',[.15,.26,.21],[0,.13,0],m.dark);for(const side of [-1,1])box(unit,'armrest',[.35,.04,.035],[0,.48,side*.239],m.dark);}
 const saloon=Cabin.build(T,cabin,box,tube),place=saloon.seats.length;materials.push(...saloon.materials);
 const tv=new T.Group();tv.name='MAN passenger television study';tv.userData={partId:'interior_trim',optional:true,staticReference:true};cabin.add(tv);box(tv,'MAN TV ceiling bracket',[.14,.20,.12],[3.95,3.35,0],m.alloy);box(tv,'MAN TV bezel',[.08,.48,.82],[3.95,3.06,0],m.dark);box(tv,'MAN TV screen backing',[.005,.41,.75],[3.906,3.06,0],m.navy);label(tv,'WELCOME · MAN STUDY',[3.900,3.06,0],.71,.15,[0,-Math.PI/2,0]);
 box(powertrain,'rear engine packaging block',[1.4,.68,1.03],[-4.9,.88,0],m.alloy);
 box(powertrain,'D26 engine packaging block',[1.15,.66,.80],[-4.55,.92,0],m.dark);box(powertrain,'TipMatic gearbox packaging casing',[.66,.46,.54],[-3.62,.72,0],m.alloy);const coupler=new T.Mesh(new T.CylinderGeometry(.19,.19,.07,20),m.dark);coupler.name='driveline coupling disc';coupler.rotation.z=Math.PI/2;coupler.position.set(-3.22,.72,0);powertrain.add(coupler);box(powertrain,'dual 120 A generator packaging',[.32,.24,.42],[-4.55,.98,-.70],m.alloy);box(powertrain,'aftertreatment packaging canister',[.83,.27,.29],[-3.45,.58,-.70],m.alloy);
const exhaustDir=new T.Vector3(-.23,.02,-.09).normalize();
tube(powertrain,'formed exhaust outlet',[[-3.18,.58,-.70],[-3.55,.50,-.98],[-3.82,.52,-1.22],[-4.05,.54,-1.31]],.075,m.polish).userData.exit='left side';
const exhaustLip=new T.Mesh(new T.TorusGeometry(.078,.012,10,28),m.polish);exhaustLip.name='MAN open exhaust lip';exhaustLip.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),exhaustDir);exhaustLip.position.set(-4.05,.54,-1.31);powertrain.add(exhaustLip);
const bore=new T.Mesh(new T.CircleGeometry(.062,24),m.dark);bore.name='MAN exhaust dark bore';bore.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),exhaustDir);bore.position.copy(exhaustLip.position).addScaledVector(exhaustDir,.008);powertrain.add(bore);
for(const [cx,cy,cz,cdx,cdy,cdz] of [[-3.365,.54,-.84,-.78,-.17,-.59],[-3.685,.51,-1.10,-.74,.06,-.66],[-3.958,.532,-1.274,-.93,.08,-.36]]){const clamp=new T.Mesh(new T.TorusGeometry(.086,.014,8,22),m.polish);clamp.name='exhaust clamp ring';clamp.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(cdx,cdy,cdz).normalize());clamp.position.set(cx,cy,cz);powertrain.add(clamp);}
const exhaustShield=box(powertrain,'heavy exhaust heat shield',[.62,.22,.025],[-3.72,.70,-1.06],m.polish);exhaustShield.rotation.y=-.75;
link(powertrain,'exhaust mounting bracket',[-3.28,.78,-.80],[-3.34,.58,-.88],.05,.035,m.dark,'powertrain');link(powertrain,'exhaust mounting bracket',[-3.82,.78,-.80],[-3.88,.55,-1.23],.05,.035,m.dark,'powertrain');
 // Project subassemblies for the manufacture-first study; no OEM frame sections or service dimensions implied.
 for(const x of [-5.2,-3.8,-2.5,-1.1,.3,1.7,3.1,4.6])box(chassis,'frame crossmember',[.10,.12,1.50],[x,.72,0],m.dark);
 // Recessed belly pan sits above the frame flanges — from below the ladder
 // frame reads first and the pan closes the noisy floor gap behind it.
 box(chassis,'recessed belly pan',[10.4,.03,1.18],[0,.60,0],m.dark);
 for(const x of [-4.6,-3.3,-2.0,-.7,.7,2.0,3.3])box(chassis,'belly pan rib',[.05,.045,1.16],[x,.575,0],m.dark);
 for(const x of [frontAxle,rearAxle])for(const side of [-1,1]){const spring=new T.Mesh(new T.CylinderGeometry(.115,.125,.23,16),m.dark);spring.name='air spring packaging';spring.position.set(x,.74,side*.70);chassis.add(spring);tube(chassis,'damper packaging',[[x-.16,.56,side*.78],[x-.24,1.04,side*.78]],.027,m.alloy);}
 for(const [cx,cz] of [[frontAxle,-.97],[frontAxle,.97],[rearAxle,-1.03],[rearAxle,1.03]]){const ch=new T.Mesh(new T.CylinderGeometry(.085,.085,.17,18),m.dark);ch.name='brake chamber';ch.rotation.x=Math.PI/2;ch.position.set(cx,.52,cz);chassis.add(ch);}
 const filler=new T.Mesh(new T.CylinderGeometry(.058,.058,.055,16),m.polish);filler.name='fuel filler cap';filler.position.set(-.35,.985,-.94);systems.add(filler);
 const dryer=new T.Mesh(new T.CylinderGeometry(.082,.082,.30,16),m.alloy);dryer.name='air dryer canister';dryer.position.set(-1.35,.92,.54);systems.add(dryer);
 for(const side of [-1,1]){for(const [lo,hi]of side<0?[[-5.825,5.825]]:[[-5.825,-1.23],[-.37,4.22],[5.08,5.825]])box(cage,'body lower longeron',[hi-lo,.07,.07],[(hi+lo)/2,1.48,side*1.235],m.alloy);box(cage,'body upper longeron',[11.65,.07,.07],[0,3.49,side*1.235],m.alloy);for(const x of [-5.3,-3.9,-2.5,-1.1,.3,1.7,3.1,4.4,5.4]){if(side>0&&a.doorCentresM.some(d=>Math.abs(d-x)<.50))continue;box(cage,'body jig upright',[.055,2.0,.055],[x,2.49,side*1.235],m.alloy);}}
 for(const x of [-5.3,-3.9,-2.5,-1.1,.3,1.7,3.1,4.4,5.4])tube(cage,'roof cage bow',[[x,3.49,-1.235],[x,3.57,-.95],[x,3.61,0],[x,3.57,.95],[x,3.49,1.235]],.027,m.alloy);
 for(let i=0;i<6;i++)box(powertrain,'D26 external head-cover study',[.17,.10,.42],[-5.42+i*.19,1.25,0],m.dark);box(powertrain,'12-speed AMT casing proxy',[.60,.38,.52],[-3.91,.83,0],m.alloy);tube(powertrain,'output shaft packaging',[[-3.60,.73,0],[-2.78,.54,0]],.045,m.dark);box(powertrain,'cooling pack proxy',[.14,.55,.88],[-5.70,.89,0],m.dark);
 for(const z of [-.54,.54]){const tank=new T.Mesh(new T.CylinderGeometry(.11,.11,.68,16),m.alloy);tank.name='air reservoir packaging';tank.rotation.z=Math.PI/2;tank.position.set(.8,.91,z);systems.add(tank);}const vres=new T.Mesh(new T.CylinderGeometry(.13,.13,.62,16),m.alloy);vres.name='vertical air reservoir packaging';vres.position.set(-2.05,.86,.54);systems.add(vres);for(const [tname,tlen,tr,tx,tz] of [['fuel tank 480 l project volume',1.42,.30,-.75,-.94],['fuel tank 200 l project volume',.78,.22,1.15,.94]]){const tank=new T.Mesh(new T.CylinderGeometry(tr,tr,tlen,24),m.alloy);tank.name=tname;tank.rotation.z=Math.PI/2;tank.position.set(tx,.66,tz);systems.add(tank);for(const dx of [-tlen*.3,tlen*.3])box(systems,'fuel tank strap',[.055,tr*2.05,.05],[tx+dx,.66,tz],m.dark);}box(systems,'AdBlue tank packaging',[.34,.30,.20],[2.05,.68,-.94],m.dark);tube(systems,'protected harness trunk',[[-5.3,1.29,-.95],[0,1.29,-.95],[4.7,1.29,-.95]],.022,m.dark);box(systems,'electrical junction enclosure',[.35,.20,.26],[3.95,1.13,-.84],m.dark);
 for(const [lo,hi]of [[-2.05,-1.28],[-.30,1.08],[1.12,2.55]]){const mid=(lo+hi)/2;box(luggage,'luggage bay floor',[hi-lo,.055,2.20],[mid,.48,0],m.dark);for(const x of [lo,hi])box(luggage,'luggage bay bulkhead',[.035,.77,2.20],[x,.89,0],m.alloy);}
 for(const side of [-1,1])box(climate,'saloon supply duct',[10.5,.12,.18],[-.4,3.36,side*.99],m.dark);
 // Own cockpit architecture: 12-inch digital cluster + separate 7-inch media + SmartSelect.
 box(cockpit,'lower driver platform',[1.6,.10,1.05],[4.95,.90,-.68],m.floor).userData.partId='deck';
 box(cockpit,'driver nonslip footwell',[.74,.022,.72],[5.20,.963,-.70],m.dark).userData.partId='deck';
 box(cockpit,'driver platform edge nosing',[.05,.022,1.02],[5.755,.955,-.68],m.polish).userData.partId='deck';
 for(let i=0;i<9;i++)box(cockpit,'driver footwell rib',[.64,.004,.008],[5.20,.977,-1.0+i*.075],m.floor).userData.partId='deck';
 for(const [x,y,z,w,d]of [[4.00,1.22,-.40,.40,.55],[4.25,.985,-.40,.30,.55]]){box(cockpit,'driver deck transition tread',[w,.055,d],[x,y,z],m.floor).userData.partId='deck';box(cockpit,'driver transition contrasting nosing',[.025,.008,d],[x+w/2,y+.032,z],m.alloy).userData.partId='deck';}
 seat(cockpit,4.78,.95,-.72,'Driver seat — no reused Irizar cockpit');
 const dashPts=[],dashIdx=[],dashStations=[[-1.17,5.00,1.48],[-.95,5.24,1.70],[-.72,5.24,1.80],[-.43,5.24,1.71],[-.22,5.02,1.79],[.14,4.97,1.76],[.42,5.20,1.72]];
 for(const [z,x,y]of dashStations)dashPts.push([x,y,z],[5.63,y+.01,z],[5.66,1.11,z],[x+.05,1.10,z]);
 for(let j=1;j<dashStations.length;j++)for(let k=0;k<4;k++){const a=(j-1)*4+k,b=(j-1)*4+(k+1)%4,c=j*4+k,d=j*4+(k+1)%4;dashIdx.push(a,b,c,b,d,c);}
 dashIdx.push(0,3,1,1,3,2,24,25,27,25,26,27);
 sheet(cockpit,'MAN wraparound dashboard',dashPts,dashIdx,mat(0x30383c,.86),'cockpit');
 box(cockpit,'driver knee-clearance shadow',[.31,.19,.73],[5.10,1.14,-.72],m.dark);
 box(cockpit,'media console',[.92,.266,.56],[4.91,1.52,.12],m.dark);
 for(const side of [-1,1]){box(cockpit,'driver console trim reveal',[.58,.012,.024],[5.04,1.697,.12+side*.25],m.alloy);}
 for(let i=0;i<6;i++)box(cockpit,'driver left switch bank — unverified layout',[.035,.016,.035],[4.85+i*.055,1.29,-1.10],m.dark);
 box(cockpit,'driver left arm console',[.62,.12,.16],[4.95,1.20,-1.10],m.dark);
 for(const z of [-.99,-.43]){const vent=new T.Mesh(new T.CylinderGeometry(.043,.043,.015,20),m.dark);vent.name='driver directional demist vent';vent.position.set(5.54,1.79,z);cockpit.add(vent);for(let i=-1;i<=1;i++)box(cockpit,'driver demist vent vane',[.058,.006,.004],[5.54,1.801,z+i*.017],m.alloy);}
 tube(cockpit,'driver dash windscreen demist slot',[[5.66,1.73,-1.02],[5.66,1.74,-.72],[5.66,1.70,-.32]],.009,m.dark);
 tube(cockpit,'driver steering-column shroud',[[5.04,1.59,-.72],[5.20,1.28,-.72],[5.32,1.01,-.72]],.052,m.dark);
 const accelerator=box(cockpit,'driver accelerator pedal',[.12,.025,.055],[5.32,1.015,-.91],m.dark);accelerator.rotation.z=.25;
 function display(name,size,pos,lines){const screen=box(cockpit,name,[.035,...size],pos,m.dark);screen.userData={nominalInches:name.includes('12')?12:7,notLive:true};if(typeof document==='undefined'){screen.userData.manDisplay=true;return;}const c=document.createElement('canvas');c.width=640;c.height=320;const ctx=c.getContext('2d');ctx.fillStyle='#0c1920';ctx.fillRect(0,0,640,320);ctx.fillStyle='#dce6e5';ctx.font='bold 48px sans-serif';if(name.includes('12')){for(const [cx,label]of [[145,'km/h'],[495,'rpm']]){ctx.strokeStyle='#7dabb2';ctx.lineWidth=9;ctx.beginPath();ctx.arc(cx,170,106,Math.PI*.82,Math.PI*2.18);ctx.stroke();ctx.fillStyle='#e2eeec';ctx.font='bold 61px sans-serif';ctx.textAlign='center';ctx.fillText('0',cx,177);ctx.font='22px sans-serif';ctx.fillText(label,cx,214);}ctx.textAlign='center';ctx.font='bold 35px sans-serif';ctx.fillText('P',320,110);ctx.font='18px sans-serif';ctx.fillText('PARKED STUDY',320,278);ctx.textAlign='left';}else{ctx.font='bold 30px sans-serif';lines.forEach((v,i)=>ctx.fillText(v,24,64+i*65));}const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;const material=new T.MeshBasicMaterial({map:tex});materials.push(material);const plane=new T.Mesh(new T.PlaneGeometry(size[1]-.01,size[0]-.01),material);plane.name=name+' screen face';plane.userData.manDisplay=true;plane.rotation.y=-Math.PI/2;plane.position.set(pos[0]-.019,pos[1],pos[2]);cockpit.add(plane);}
 display('12-inch cluster reference',[.149,.266],[5.20,1.69,-.72],['MAN  |  P','0 km/h','PARKED STUDY']);display('7-inch media reference',[.087,.155],[4.94,1.88,.12],['MEDIA','STUDY ONLY']);
 // Centre-stack hierarchy follows the reference crop; dimensions/button assignments are illustrative.
 box(cockpit,'centre-stack raised screen bezel',[.045,.127,.20],[4.96,1.88,.12],m.dark);
 box(cockpit,'centre-stack climate fascia',[.036,.12,.40],[4.945,1.742,.10],m.navy);
 for(const z of [-.07,.27]){const dial=new T.Mesh(new T.CylinderGeometry(.026,.026,.018,24),m.alloy);dial.name='centre-stack climate rotary control';dial.rotation.z=Math.PI/2;dial.position.set(4.916,1.735,z);cockpit.add(dial);}
 for(let i=0;i<7;i++)box(cockpit,'centre-stack rocker — illustrative',[.025,.029,.032],[4.918,1.815,-.08+i*.055],m.dark);
 const hazard=box(cockpit,'centre-stack red hazard key',[.027,.035,.034],[4.916,1.785,-.17],m.red);
 for(const z of [-.13,.37]){const vent=new T.Mesh(new T.TorusGeometry(.044,.008,8,24),m.alloy);vent.name='centre-stack round vent bezel';vent.rotation.y=Math.PI/2;vent.position.set(4.916,1.86,z);cockpit.add(vent);for(let i=-1;i<=1;i++)box(cockpit,'centre-stack vent louvre',[.012,.005,.065],[4.91,1.86+i*.018,z],m.dark);}
 const controller=new T.Mesh(new T.CylinderGeometry(.041,.041,.028,24),m.alloy);controller.name='SmartSelect rotary-push controller';controller.position.set(4.69,1.70,.12);cockpit.add(controller);for(const [r,y,name]of [[.034,1.722,'SmartSelect submenu ring'],[.026,1.739,'SmartSelect touchpad']]){const knob=new T.Mesh(new T.CylinderGeometry(r,r,.014,28),name.includes('touchpad')?m.dark:m.alloy);knob.name=name;knob.position.set(4.69,y,.12);cockpit.add(knob);}box(cockpit,'SmartSelect thumb support',[.11,.035,.07],[4.58,1.70,.12],m.dark);box(cockpit,'left parking brake switch',[.07,.026,.05],[4.94,1.24,-1.10],m.dark);const brakePedal=box(cockpit,'service brake pedal',[.055,.115,.028],[5.20,1.12,-.62],m.dark);brakePedal.rotation.x=-.25;
 // MAN OptiView digital mirror-replacement study (research: two cameras per
 // side, A-pillar displays with automatic brightness). Visual packaging only.
 for(const side of [-1,1]){
  box(shell,'OptiView camera pod',[.13,.11,.22],[5.82,2.74,side*1.33],m.dark);
  box(shell,'OptiView camera lens',[.02,.075,.15],[5.93,2.74,side*1.33],m.glass);
  box(cockpit,'OptiView A-pillar display',[.035,.24,.13],[5.28,2.04,side*1.14],m.dark);
 }
 const mount=new T.Group();mount.name='MAN steering column mount';mount.position.set(5.02,1.62,-.72);mount.rotation.z=-.35;cockpit.add(mount);box(mount,'TipMatic touch-action gear stalk',[.032,.035,.20],[.11,.13,-.17],m.dark);box(mount,'TipMatic stalk end cap',[.05,.05,.04],[.11,.13,-.285],m.dark);const handwheel=new T.Group();handwheel.name='MAN handwheel';mount.add(handwheel);const rim=new T.Mesh(new T.TorusGeometry(.205,.0225,10,48),m.leather);rim.rotation.y=Math.PI/2;rim.name='leather wrapped rim';handwheel.add(rim);for(const dz of [-.0165,.0165]){const seam=new T.Mesh(new T.TorusGeometry(.205,.0028,6,48),mat(0x7f8682,.7));seam.rotation.y=Math.PI/2;seam.position.x=dz;seam.name='rim stitch seam';handwheel.add(seam);}for(const side of [-1,1])box(handwheel,'MAN multifunction button island',[.05,.055,.095],[0,.025,side*.12],m.dark);box(handwheel,'wheel hub',[.07,.11,.12],[0,0,0],m.dark);for(const z of [-.16,.16])box(handwheel,'horizontal spoke',[.035,.03,.12],[0,0,z],m.dark);box(handwheel,'lower spoke',[.035,.16,.04],[0,-.10,0],m.alloy);
  // Shared realness driver: MakeHuman CC0 head/eyes, photographic skin albedo,
 // gripping hands, and driver_life motion on this coach's own controls.
 const driver=TouringDriver.build(T,{parent:cockpit,wheelMount:handwheel,handwheel,hip:[4.92,1.52,-.72],partId:'cockpit'});
 // Transit scene: seated passengers, boarding queue and kerb pedestrians on
 // the researched dwell (passenger_flow) with pneumatic door sounds.
 const seatSlots=[];let doorAnchor=[5.4,0,1.25];
 g.traverse(o=>{
  if(o.name==='MAN double-seat module'||o.name==='MAN five-place rear bench'){
   const b=new T.Box3();o.traverse(c=>{if(c.geometry){c.geometry.computeBoundingBox();b.expandByObject(c);}});
   const c=b.getCenter(new T.Vector3());
   if(o.name.includes('five')){for(let i=0;i<5;i++)seatSlots.push({x:c.x-1.44+i*0.72,y:0,z:c.z,yaw:Math.PI/2});}
   else{seatSlots.push({x:c.x,y:0,z:c.z-0.26,yaw:Math.PI/2},{x:c.x,y:0,z:c.z+0.26,yaw:Math.PI/2});}
  }
  if((o.name||'').indexOf('door-separated saloon')===0&&o.geometry){
   const b=new T.Box3();o.geometry.computeBoundingBox();b.expandByObject(o);const c=b.getCenter(new T.Vector3());
   if(c.x>0)doorAnchor=[c.x,0,1.25];
  }
 });
 // Passenger figures removed (user order): the coach carries NO simulated
 // passengers/boarding queue/kerb pedestrians — only the Touring driver stays
 // at the wheel. Door sounds and dwell timing remain available to the studio.
 const transit=TransitScene.create(T,{root:g,seats:[],door:doorAnchor,floorY:1.0,boarding:0,seated:0,pedestrians:0,seed:11});
 // Rain weather: researched flakes + windscreen water/wipers + cabin isolation.
 const rainFx=RainFx.buildVisual(T,{root:g,count:200,rate:0,seed:23,volume:{w:34,h:13,d:26}});
 const windscreen=WindscreenWater.build(T,{root:g,center:[0,0,0],tilt:-Math.atan(.115),planeW:2.16,planeH:1.74,sweepDeg:110,seed:31,partId:'mirrors_wipers'});
 windscreen.group.rotation.y=Math.PI/2;windscreen.group.position.set(frontX(2.4,0)+.04,2.4,0);
 const acoustics=CabinAcoustics.create({aperture:0});
 const ownership={deck:['floor slab','mid-entry aisle bridge','front-entry upper landing','lower driver platform'],climate:['HVAC packaging placeholder'],glazing:['continuous upper saloon glazing','door-separated saloon glazing','glazing above entry','driver quarter glass','front entry quarter glass','single MAN-style windscreen — unmeasured curvature','rear window'],entry:['closed entry tread','closed entry riser','entry contrasting nosing','closed stepwell side liner','entry grab handrail'],fascia:['front header','front lower mask','black front grille','front lamp mask','graphic MAN'],lighting:['daylight signature','headlamp','rear lamp vertical study'],rear_body:['rear body','engine ventilation slot'],mirrors_wipers:['mirror arm','mirror housing — conventional mirror assumption','mirror glass','parked wiper'],optiview:['OptiView camera pod','OptiView camera lens','OptiView A-pillar display'],luggage:['luggage seam','luggage handle']};for(const [id,names]of Object.entries(ownership))g.traverse(o=>{if(names.includes(o.name)&&!o.userData.partId)o.userData.partId=id;});
 let reconstructionView='assembled';const inspectionVisibility=new Map();
 const inspectionSets={chassis:new Set(['rolling_chassis','wheel','powertrain','systems']),roof:new Set(['roof','climate']),deck:new Set(['deck','cockpit','entry']),fascia:new Set(['fascia','lighting','glazing']),rear:new Set(['rear_body','lighting','glazing'])};
 function owner(node){for(let o=node;o;o=o.parent)if(o.userData?.partId)return o.userData.partId;return null;}
 function applyReconstructionView(){if(reconstructionView==='assembled')return;const allowed=inspectionSets[reconstructionView];for(const [o,visible]of inspectionVisibility)o.visible=visible&&allowed.has(owner(o))&&!(reconstructionView==='deck'&&isDriverMesh(o));}
 function isDriverMesh(o){for(let n=o;n;n=n.parent)if(n===driver.group)return true;return false;}
 function setReconstructionView(mode){if(disposed)return false;if(mode!=='assembled'&&!Object.hasOwn(inspectionSets,mode))return false;if(mode==='assembled'){for(const [o,visible]of inspectionVisibility)o.visible=visible;inspectionVisibility.clear();reconstructionView=mode;return true;}if(!inspectionVisibility.size)g.traverse(o=>{if(o.isMesh||o.isLight||o.isPoints)inspectionVisibility.set(o,o.visible);});for(const [o,visible]of inspectionVisibility)o.visible=visible;reconstructionView=mode;applyReconstructionView();return true;}
 const driverSeat=cockpit.children.find(o=>o.name==='Driver seat — no reused Irizar cockpit');let cutaway=false,doorOpen=false,doorAngle=0,steering=0,disposed=false;const setCutaway=on=>{cutaway=Boolean(on);shell.visible=roof.visible=!cutaway;saloon.setCutaway(cutaway);for(const d of doors)d.visible=!cutaway;return cutaway;};
 VC.decodeVehiclePalette(g);
 return {group:g,profile:p,driver,transit,saloon,steerPivots,wheels,setTyrePressure,getTyrePressure:()=>({...tyrePressure}),setReconstructionView,setCutaway,setSeatInspection:saloon.setSeatInspection,setComfort:saloon.setComfort,setPalette:saloon.setPalette,setCabinLighting:saloon.setLighting,setCurtains:saloon.setCurtains,setCockpitView(on){driverSeat.visible=!on;driver.setVisible(!on);driver.setFirstPerson(on);},
  setGear(n){const gear=Math.max(0,Math.min(6,Math.round(Number(n)||0)));const stalk=cockpit.getObjectByName('TipMatic touch-action gear stalk');if(stalk)stalk.rotation.x=-(gear-1)*0.085;return gear;},
  setBrake(v){const amount=Math.max(0,Math.min(1,Number.isFinite(v)?v:0));const pedal=cockpit.getObjectByName('service brake pedal');if(pedal)pedal.rotation.x=-amount*0.55;return amount;},
  setRain(mmPerHour){const r=Math.max(0,Number.isFinite(mmPerHour)?mmPerHour:0);rainFx.setRate(r);windscreen.setRate(r);
   if(r<=0.02)windscreen.setMode('off');else if(r<2.5)windscreen.setMode('int');else if(r<15)windscreen.setMode('lo');else windscreen.setMode('hi');
   windscreen.setRainGainDb(r>0.02?CabinAcoustics.rainDbFor(RainFx.classOf(r))-10:0);return r;},
  setWiper(mode){return windscreen.setMode(mode);},
  setWindows(aperture){return acoustics.setAperture(aperture);},
  getAcoustics(o={}){const rainDb=rainFx.getRate()>0.02?CabinAcoustics.rainDbFor(RainFx.classOf(rainFx.getRate())):0;
   return acoustics.levels({rainDb,engineDb:Number.isFinite(o.engineDb)?o.engineDb:78,trafficDb:o.trafficDb||0,speedKmh:o.speedKmh||0,wet:rainFx.getRate()>0.5});},
  rain:rainFx,windscreen,cabin:acoustics,setDoor(on){doorOpen=Boolean(on);transit.setDoorOpen(Boolean(on));},setSteering(v){steering=Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;const centre=steering*a.maxCentreSteerDeg*Math.PI/180;for(const pivot of steerPivots){const radius=Math.abs(centre)<1e-7?Infinity:p.wheelbaseM/Math.tan(centre);pivot.rotation.y=Math.atan(p.wheelbaseM/(radius-pivot.position.z));}handwheel.rotation.x=-steering*a.handwheelLockDeg*Math.PI/180;},update(dt){driver.update(dt);driver.pose();transit.update(dt);rainFx.update(dt);windscreen.update(dt);const step=(Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0)*1.5,target=doorOpen?1.1:0;doorAngle+=Math.max(-step,Math.min(step,target-doorAngle));for(const d of doors){d.rotation.y=doorAngle;d.visible=!cutaway;}applyReconstructionView();},getState:()=>({profile:p.id,reconstructionView,geometryRevision:'man-reconstruction-v11',axles:2,tyres:6,passengerPlaces:place,cutaway,doorOpen,doorAngle,steering,roadDynamics:false,manufactured:false,cabin:saloon.getState()}),dispose(){if(disposed)return;disposed=true;g.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material){for(const material of Array.isArray(o.material)?o.material:[o.material])if(!materials.includes(material))materials.push(material);}});for(const geo of geometries)geo.dispose();const textures=new Set();for(const material of materials)for(const value of Object.values(material))if(value&&value.isTexture)textures.add(value);for(const t of textures)t.dispose();for(const material of new Set(materials))material.dispose();g.removeFromParent();}};
}
const api={build};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraManCoach=api;
})(typeof globalThis!=='undefined'?globalThis:this);
