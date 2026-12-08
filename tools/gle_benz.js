/* Mercedes-Benz GLE (W167, 2024 facelift) — researched procedural model.
 * Source dimensions (UltimateSpecs V167 GLE 450 4MATIC + MB Birmingham):
 *   length 4924, width 1947 (mirrors 2157), height 1797, wheelbase 2995 mm;
 *   front track 1680, rear track 1726, ground clearance 205, approach 25 deg;
 *   wheels 275/50 R20 (r 0.3915 m); curb 2310 kg (GLE 450), tow 2700 kg;
 *   M256 3.0 I6 mild-hybrid turbo 280 kW / 500 Nm, 9G-Tronic, 4MATIC AWD.
 * Origin at the wheelbase centre on the ground; +x front, +z left. LHD. */
(function(root){'use strict';
const VC=(typeof module!=='undefined'&&module.exports)?require('./vehicle_color.js'):(root.AuraVehicleColor||{decodeVehiclePalette(){return 0;},setHexSrgb(c,h){if(c&&c.setHex)c.setHex(h);return c;}});
const SPECS={length:4.924,width:1.947,height:1.797,wheelbase:2.995,
 trackFront:1.680,trackRear:1.726,groundClearance:0.205,approachDeg:25,
 wheelRadius:0.3915,tire:'275/50 R20',curbKg:2310,towingKg:2700,turnCircleM:12.0,
 engine:'M256 3.0 I6 mild-hybrid turbo',powerKw:280,torqueNm:500,
 gearbox:'9G-Tronic 9-speed',drive:'4MATIC AWD',model:'Mercedes-Benz GLE 450 4MATIC (W167)'};
function build(T,opts={}){
 const parent=opts.root||opts.parent;
 const paint=Number.isFinite(opts.paint)?opts.paint:0x9aa2ab; // selenite grey metallic (BASF gray 17%)
 const group=new T.Group();group.name='Mercedes-Benz GLE (W167)';
 group.userData={partId:opts.partId||'gle',character:'traffic hero vehicle'};
 if(parent)parent.add(group);
 const mats={
  paint:new T.MeshPhysicalMaterial({color:paint,metalness:.72,roughness:.34,clearcoat:.85,clearcoatRoughness:.12}),
  glass:new T.MeshPhysicalMaterial({color:0x101820,metalness:.1,roughness:.12,transparent:true,opacity:.82}),
  chrome:new T.MeshStandardMaterial({color:0xd8dde2,metalness:.95,roughness:.22}),
  dark:new T.MeshStandardMaterial({color:0x15171a,metalness:.35,roughness:.62}),
  blackGloss:new T.MeshStandardMaterial({color:0x0b0d0f,metalness:.5,roughness:.28}),
  rubber:new T.MeshStandardMaterial({color:0x121316,roughness:.92,metalness:.02}),
  silver:new T.MeshStandardMaterial({color:0xb9c0c6,metalness:.9,roughness:.3}),
  lampWhite:new T.MeshStandardMaterial({color:0xf4f7ff,emissive:0xdfe9ff,emissiveIntensity:.85,roughness:.3}),
  lampRed:new T.MeshStandardMaterial({color:0x9a0f14,emissive:0xff2216,emissiveIntensity:.65,roughness:.35}),
  plate:new T.MeshStandardMaterial({color:0xe8e6da,roughness:.7,metalness:.05}),
  interior:new T.MeshStandardMaterial({color:0x23262b,roughness:.85,metalness:.05})
 };
 const meshes=[];
 function box(name,size,pos,mat,rotY,rotX){
  const m=new T.Mesh(new T.BoxGeometry(size[0],size[1],size[2]),mat);
  m.name=name;m.position.set(pos[0],pos[1],pos[2]);
  if(rotY)m.rotation.y=rotY;if(rotX)m.rotation.x=rotX;
  group.add(m);meshes.push(m);return m;
 }
 function cyl(name,rTop,rBot,h,pos,mat,rotX,rotY,seg){
  const m=new T.Mesh(new T.CylinderGeometry(rTop,rBot,h,seg||20),mat);
  m.name=name;m.position.set(pos[0],pos[1],pos[2]);
  if(rotX)m.rotation.x=rotX;if(rotY)m.rotation.y=rotY;
  group.add(m);meshes.push(m);return m;
 }
 /* ---- body shell: extruded side profile up to the beltline ---- */
 const W=1.947,axF=1.4975,axR=-1.4975;
 const s=new T.Shape();
 s.moveTo(2.30,0.26);                       // front lip (25 deg approach)
 s.lineTo(2.412,0.52);
 s.lineTo(2.412,1.13);                      // grille top / hood leading edge
 s.quadraticCurveTo(2.42,1.19,2.10,1.165);  // hood nose
 s.lineTo(1.38,1.12);                       // hood (power dome line)
 s.lineTo(1.12,1.20);                       // cowl step
 s.lineTo(-1.90,1.24);                      // beltline
 s.quadraticCurveTo(-2.16,1.24,-2.26,1.12);
 s.lineTo(-2.412,1.02);
 s.lineTo(-2.412,0.52);
 s.lineTo(-2.34,0.26);
 s.closePath();
 const shell=new T.Mesh(new T.ExtrudeGeometry(s,{depth:W-0.10,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2}),mats.paint);
 shell.name='GLE body shell';shell.position.z=-(W-0.10)/2;group.add(shell);meshes.push(shell);
 /* ---- greenhouse glass: windshield -> roof -> rear glass ---- */
 const g=new T.Shape();
 g.moveTo(1.10,1.20);g.lineTo(0.52,1.70);g.quadraticCurveTo(0.42,1.735,0.20,1.735);
 g.lineTo(-1.12,1.735);g.quadraticCurveTo(-1.35,1.735,-1.52,1.62);
 g.lineTo(-1.85,1.42);g.lineTo(-1.92,1.24);g.closePath();
 const glass=new T.Mesh(new T.ExtrudeGeometry(g,{depth:1.86,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2}),mats.glass);
 glass.name='GLE greenhouse glass';glass.position.z=-0.93;group.add(glass);meshes.push(glass);
 // panoramic black glass roof + painted roof edge band
 box('GLE panoramic roof',[2.55,.035,1.72],[-0.46,1.755,0],mats.blackGloss);
 box('GLE roof edge band',[2.62,.05,1.80],[-0.46,1.715,0],mats.paint);
 // pillars
 for(const [px,pw] of [[1.02,.10],[0.16,.085],[-1.02,.10],[-1.62,.11]]){
  for(const side of [-1,1]){
   const pil=box('GLE pillar',[pw,.56,.05],[px,1.46,side*0.925],mats.paint);
   pil.rotation.z=px>0.9?0.86:(px<-1.5?-1.02:0);
  }
 }
 // chrome window surround along the beltline
 for(const side of [-1,1])box('GLE window trim',[3.05,.022,.022],[-0.42,1.245,side*0.935],mats.chrome);
 /* ---- wheel arch cladding + side steps + doors ---- */
 for(const [ax,track] of [[axF,SPECS.trackFront],[axR,SPECS.trackRear]]){
  for(const side of [-1,1]){
   const arch=new T.Mesh(new T.TorusGeometry(0.475,0.048,10,24,Math.PI),mats.dark);
   arch.name='GLE wheel-arch cladding';arch.position.set(ax,0.392,side*track/2);
   if(side<0)arch.scale.z=-1;
   group.add(arch);meshes.push(arch);
   // dark wheel well behind the wheel
   box('GLE wheel well',[.92,.38,.20],[ax,0.42,side*(track/2-0.045)],mats.dark);
  }
 }
 for(const side of [-1,1]){
  box('GLE rocker step',[2.15,.06,.15],[-0.10,0.335,side*0.965],mats.dark);
  box('GLE door seam',[.012,.80,.012],[0.62,0.80,side*0.968],mats.dark);
  box('GLE door seam',[.012,.80,.012],[-0.56,0.80,side*0.968],mats.dark);
  box('GLE door handle',[.20,.035,.035],[0.50,1.045,side*0.982],mats.chrome);
  box('GLE door handle',[.20,.035,.035],[-0.68,1.045,side*0.982],mats.chrome);
  // wing mirror: arm + painted pod + mirror glass
  box('GLE wing mirror arm',[.08,.03,.08],[1.05,1.235,side*0.985],mats.dark);
  const pod=box('GLE wing mirror',[.17,.10,.075],[1.02,1.255,side*1.035],mats.paint);
  pod.rotation.y=side*0.16;
  box('GLE mirror glass',[.13,.075,.012],[1.02,1.255,side*1.072],mats.glass,side*0.16);
 }
 /* ---- grille, star badge, lamps ---- */
 box('GLE grille',[.10,.40,1.24],[2.428,0.925,0],mats.blackGloss);
 for(const ly of [0.80,0.985,1.10])box('GLE grille louver',[.045,.028,1.18],[2.462,ly,0],mats.chrome);
 // three-pointed star in a ring (Mercedes mark)
 const starRing=new T.Mesh(new T.TorusGeometry(0.135,0.014,8,28),mats.chrome);
 starRing.name='GLE star badge ring';starRing.position.set(2.505,0.925,0);starRing.rotation.y=Math.PI/2;
 group.add(starRing);meshes.push(starRing);
 for(let k=0;k<3;k++){
  const spoke=box('GLE star badge',[0.012,0.235,0.032],[2.505,0.925,0],mats.chrome);
  spoke.rotation.x=k*Math.PI*2/3; // spokes radiate in the YZ plane
 }
 for(const side of [-1,1]){
  const hl=box('GLE headlamp',[.16,.125,.44],[2.335,1.02,side*0.68],mats.blackGloss,side*0.10);
  box('GLE LED headlamp',[.035,.062,.36],[2.405,1.02,side*0.675],mats.lampWhite,side*0.10);
  box('GLE DRL strip',[.03,.028,.40],[2.395,0.945,side*0.675],mats.lampWhite,side*0.10);
  box('GLE tail lamp',[.10,.125,.50],[-2.405,1.14,side*0.60],mats.lampRed);
  box('GLE tail lamp wrap',[.16,.115,.10],[-2.315,1.14,side*0.925],mats.lampRed);
 }
 /* ---- front/rear finishes ---- */
 box('GLE front lower intake',[.06,.16,1.30],[2.425,0.42,0],mats.blackGloss);
 box('GLE rear valance',[.10,.16,1.34],[-2.415,0.42,0],mats.dark);
 box('GLE front plate',[.02,.105,.38],[2.475,0.70,0],mats.plate);
 box('GLE rear plate',[.02,.105,.38],[-2.472,0.86,0],mats.plate);
 for(const side of [-1,1])box('GLE exhaust tip',[.10,.075,.22],[-2.425,0.40,side*0.55],mats.chrome);
 for(const side of [-1,1])box('GLE roof rail',[2.45,.035,.05],[-0.50,1.792,side*0.62],mats.chrome);
 /* ---- interior silhouettes (visible through glass) ---- */
 box('GLE dashboard',[.42,.16,1.55],[0.95,1.28,0],mats.interior);
 const wheel=cyl('GLE steering wheel',0.185,0.185,0.028,[0.80,1.38,-0.42],mats.interior,Math.PI/2-0.42,0,18);
 for(const sx of [[0.28,-0.42],[0.28,0.42],[-0.62,-0.42],[-0.62,0.42]]){
  box('GLE seat base',[.46,.12,.50],[sx[0],1.14,sx[1]],mats.interior);
  const back=box('GLE seat back',[.12,.52,.50],[sx[0]-0.22,1.36,sx[1]],mats.interior);
  back.rotation.x=0.16;
  box('GLE headrest',[.11,.16,.22],[sx[0]-0.28,1.66,sx[1]],mats.interior);
 }
 /* ---- wheels: 275/50 R20 five-twin-spoke ---- */
 const wheels=[];
 for(const [ax,track] of [[axF,SPECS.trackFront],[axR,SPECS.trackRear]]){
  for(const side of [-1,1]){
   const w=new T.Group();w.name='GLE wheel';w.position.set(ax,SPECS.wheelRadius,side*track/2);
   const tire=new T.Mesh(new T.CylinderGeometry(SPECS.wheelRadius,SPECS.wheelRadius,0.275,26),mats.rubber);tire.name='GLE wheel tyre';
   tire.rotation.x=Math.PI/2;w.add(tire);meshes.push(tire);
   const face=side<0?-1:1;
   const rim=new T.Mesh(new T.CylinderGeometry(0.305,0.305,0.24,22),mats.silver);rim.name='GLE wheel rim';
   rim.rotation.x=Math.PI/2;rim.position.z=face*0.022;w.add(rim);meshes.push(rim);
   const dish=new T.Mesh(new T.CylinderGeometry(0.245,0.245,0.02,20),mats.dark);
   dish.rotation.x=Math.PI/2;dish.position.z=face*0.128;w.add(dish);meshes.push(dish);
   for(let k=0;k<5;k++){
    for(const off of [-0.045,0.045]){
     const sp=new T.Mesh(new T.BoxGeometry(0.052,0.245,0.024),mats.silver);
     sp.name='GLE wheel spoke';
     sp.position.set(Math.cos(k*1.2566+off*2)*0.145,Math.sin(k*1.2566+off*2)*0.145,face*0.132);
     sp.rotation.z=k*1.2566+off*2+Math.PI/2;
     w.add(sp);meshes.push(sp);
    }
   }
   const cap=new T.Mesh(new T.CylinderGeometry(0.052,0.052,0.02,14),mats.chrome);
   cap.rotation.x=Math.PI/2;cap.position.z=face*0.148;w.add(cap);meshes.push(cap);
   group.add(w);wheels.push(w);
  }
 }
 function dispose(){
  for(const m of meshes){if(m.geometry)m.geometry.dispose();if(m.material&&m.material.dispose&&!Object.values(mats).includes(m.material))m.material.dispose();}
  for(const k in mats)mats[k].dispose&&mats[k].dispose();
  if(group.parent)group.parent.remove(group);
 }
 VC.decodeVehiclePalette(group);
 // Shadows linked to the hero traffic car: every mesh casts and receives so
 // it grounds under the scene sun shadow.
 group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return {group,mats,wheels,specs:SPECS,meshes,
  setPaint(c){VC.setHexSrgb(mats.paint.color,c,mats.paint);},
  setWheelSpin(rad){for(const w of wheels)w.rotation.z=-rad;},
  dispose};
}
const api={build,SPECS};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraGleBenz=api;
})(typeof globalThis!=='undefined'?globalThis:this);
