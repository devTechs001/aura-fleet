/* Traffic fleet: realistic civilian traffic vehicles in the ETS2 spirit —
 * real class proportions, real-world paint colours (BASF 2024 color report:
 * white 34 / black 22 / gray 17 / silver 8 / blue 7 / red 4 / green 2 /
 * yellow 1.5 / beige-brown-orange-violet 1 each), seeded per-vehicle variety
 * (tint, wheel style, ±2% length). Class dimensions are real-world exemplars.
 * The Mercedes GLE (W167) is the hero traffic car (gle_benz.js, researched). */
(function(root){'use strict';
const Gle=typeof module!=='undefined'&&module.exports?require('./gle_benz'):root.AuraGleBenz;
const VC=(typeof module!=='undefined'&&module.exports)?require('./vehicle_color.js'):(root.AuraVehicleColor||{decodeVehiclePalette(){return 0;},setHexSrgb(c,h){if(c&&c.setHex)c.setHex(h);return c;}});
const rnd=(seed,k)=>((Math.sin(seed*91.7+k*37.3)*43758.5453)%1+1)%1;
/* Research: class exemplar dimensions in metres (width incl. mirrors-stowed
 * body; wheel radius from factory tyres). compact=Polo/Vitz, sedan=Allion/
 * Premio, suv=Highlander/X5-class, pickup=Hilux double cab, van=Hiace GL,
 * minibus=Coaster, truck=Canter box. */
const CLASSES={
 compact:{dims:{L:4.05,W:1.75,H:1.46,WB:2.55,trackF:1.50,trackR:1.50,r:0.305},massKg:1150,style:'hatch',seats:5,share:16},
 sedan:{dims:{L:4.70,W:1.82,H:1.47,WB:2.70,trackF:1.55,trackR:1.55,r:0.320},massKg:1350,style:'sedan',seats:5,share:24},
 suv:{dims:{L:4.85,W:1.95,H:1.75,WB:2.85,trackF:1.65,trackR:1.65,r:0.375},massKg:2100,style:'suv',seats:5,share:16},
 gle:{dims:Gle.SPECS,massKg:Gle.SPECS.curbKg,style:'gle',seats:5,share:4},
 pickup:{dims:{L:5.33,W:1.86,H:1.82,WB:3.085,trackF:1.55,trackR:1.55,r:0.365},massKg:2100,style:'pickup',seats:5,share:10},
 van:{dims:{L:5.38,W:1.88,H:2.28,WB:3.11,trackF:1.67,trackR:1.67,r:0.355},massKg:2200,style:'van',seats:12,share:12},
 minibus:{dims:{L:7.00,W:2.05,H:2.62,WB:3.90,trackF:1.70,trackR:1.70,r:0.400},massKg:5200,style:'minibus',seats:26,share:6},
 truck:{dims:{L:5.95,W:1.95,H:2.55,WB:3.35,trackF:1.65,trackR:1.65,r:0.420},massKg:4800,style:'truck',seats:3,share:12}
};
/* BASF 2024 global report, light vehicles. */
const COLORS=[
 {name:'white',hex:0xe9eaeb,w:34},{name:'black',hex:0x111318,w:22},
 {name:'gray',hex:0x6f747b,w:17},{name:'silver',hex:0xb7bcc2,w:8},
 {name:'blue',hex:0x1d3f76,w:7},{name:'red',hex:0x8f1d22,w:4},
 {name:'green',hex:0x20493a,w:2},{name:'yellow',hex:0xd8b428,w:1.5},
 {name:'beige',hex:0xc9b896,w:1},{name:'brown',hex:0x5a4432,w:1},
 {name:'orange',hex:0xb85c1e,w:1},{name:'violet',hex:0x3c2a52,w:1}
];
function pickColor(seed){const r=rnd(seed,101)*99.5;let acc=0;
 for(const c of COLORS){acc+=c.w;if(r<=acc)return c;}
 return COLORS[0];}
function pickClass(seed,roadType){
 const entries=Object.entries(CLASSES);
 let total=0;const w=[];
 for(const [name,c] of entries){let share=c.share;
  if(roadType==='highway'){if(name==='truck'||name==='sedan')share*=1.5;if(name==='van')share*=0.8;}
  if(roadType==='city'){if(name==='truck')share*=0.5;if(name==='compact'||name==='gle')share*=1.4;}
  w.push(share);total+=share;}
 let r=rnd(seed,102)*total;
 for(let i=0;i<entries.length;i++){r-=w[i];if(r<=0)return entries[i][0];}
 return 'sedan';}
function build(T,opts={}){
 const clsName=CLASSES[opts.clazz||opts.class]?opts.clazz||opts.class:'sedan';
 const cls=CLASSES[clsName];
 if(cls.style==='gle'){const gleOpts=Object.assign({},opts);if(!Number.isFinite(gleOpts.paint)&&Number.isFinite(opts.color))gleOpts.paint=opts.color;const gle=Gle.build(T,gleOpts);gle.spec=cls;gle.clazz=clsName;return gle;}
 const seed=Number.isFinite(opts.seed)?opts.seed:7;
 const color=Number.isFinite(opts.color)?opts.color:pickColor(seed).hex;
 const d=cls.dims;
 const lenScale=1+(rnd(seed,1)-0.5)*0.04; // ±2% ETS2-style length variety
 const tint=0.72+rnd(seed,2)*0.16;        // window tint variety
 const alloy=rnd(seed,3)>0.45;
 const parent=opts.root||opts.parent;
 const group=new T.Group();group.name='traffic '+clsName;
 group.userData={partId:opts.partId||'traffic',character:'traffic vehicle'};
 if(parent)parent.add(group);
 const mats={
  paint:new T.MeshPhysicalMaterial({color,metalness:.62,roughness:.38,clearcoat:.7,clearcoatRoughness:.18}),
  glass:new T.MeshPhysicalMaterial({color:0x14202c,metalness:.15,roughness:.15,transparent:true,opacity:tint}),
  dark:new T.MeshStandardMaterial({color:0x15171a,roughness:.65,metalness:.3}),
  rubber:new T.MeshStandardMaterial({color:0x121316,roughness:.9,metalness:.02}),
  silver:new T.MeshStandardMaterial({color:alloy?0x9aa1a8:0xc2c7cc,metalness:.85,roughness:.34}),
  chrome:new T.MeshStandardMaterial({color:0xd6dbdf,metalness:.92,roughness:.28}),
  lampWhite:new T.MeshStandardMaterial({color:0xf2f5fc,emissive:0xdae6ff,emissiveIntensity:.6,roughness:.35}),
  lampRed:new T.MeshStandardMaterial({color:0x8c0f13,emissive:0xe02014,emissiveIntensity:.45,roughness:.4}),
  plate:new T.MeshStandardMaterial({color:0xdedbd0,roughness:.7}),
  cargo:new T.MeshStandardMaterial({color:0xd8dade,roughness:.6,metalness:.25})
 };
 const meshes=[];
 const L=d.L*lenScale,H=d.H,W=d.W,axF=d.WB/2,axR=-d.WB/2;
 function box(name,size,pos,mat,rotY,rotX){
  const m=new T.Mesh(new T.BoxGeometry(size[0],size[1],size[2]),mat);
  m.name=name;m.position.set(pos[0],pos[1],pos[2]);
  if(rotY)m.rotation.y=rotY;if(rotX)m.rotation.x=rotX;
  group.add(m);meshes.push(m);return m;}
 const style=cls.style;
 /* --- body + greenhouse profiles per style --- */
 const s=new T.Shape();
 const belt=H*(style==='van'||style==='minibus'||style==='truck'?0.52:0.62);
 if(style==='sedan'||style==='hatch'){
  s.moveTo(L/2-0.02,0.22);s.lineTo(L/2,0.42);s.lineTo(L/2,H*0.62);
  s.quadraticCurveTo(L/2-0.12,belt+0.02,L/2-0.55,belt);
  s.lineTo(axF+0.28,belt-0.02); // hood/cowl
  const roofFront=axF-0.28,roofRear=style==='hatch'?axR-0.42:axR-0.05;
  s.quadraticCurveTo(roofFront+0.30,belt,roofFront,H*0.955);
  s.lineTo(roofRear,H*(style==='hatch'?0.93:0.915));
  s.quadraticCurveTo(roofRear-0.22,H*0.86,roofRear-0.55,belt+0.02);
  s.lineTo(-L/2+0.30,belt);s.lineTo(-L/2,0.52);s.lineTo(-L/2+0.02,0.22);
 }else if(style==='suv'){
  s.moveTo(L/2-0.02,0.26);s.lineTo(L/2,0.50);s.lineTo(L/2,H*0.66);
  s.quadraticCurveTo(L/2-0.12,belt+0.05,L/2-0.60,belt+0.03);
  s.lineTo(axF+0.30,belt);s.quadraticCurveTo(axF-0.02,belt,axF-0.35,H*0.955);
  s.lineTo(axR-0.32,H*0.965);s.quadraticCurveTo(axR-0.62,H*0.92,axR-0.78,belt+0.04);
  s.lineTo(-L/2+0.22,belt);s.lineTo(-L/2,0.58);s.lineTo(-L/2+0.02,0.26);
 }else if(style==='pickup'){
  s.moveTo(L/2-0.02,0.28);s.lineTo(L/2,0.55);s.lineTo(L/2,H*0.60);
  s.quadraticCurveTo(L/2-0.12,belt+0.06,L/2-0.55,belt+0.04);
  s.lineTo(axF+0.22,belt);s.quadraticCurveTo(axF-0.05,belt,axF-0.32,H*0.95);
  s.lineTo(axR+0.62,H*0.958);s.lineTo(axR+0.62,belt+0.02); // cab rear
  s.lineTo(-L/2+0.10,belt+0.02);s.lineTo(-L/2,0.62);s.lineTo(-L/2+0.02,0.28);
 }else{ /* van, minibus, truck: forward-control box */
  s.moveTo(L/2-0.02,0.30);s.lineTo(L/2,0.55);s.lineTo(L/2,H*0.74);
  s.lineTo(L/2-0.10,H*0.92);s.lineTo(L/2-0.62,H*0.955); // cab face + roof
  s.lineTo(-L/2+0.12,H*0.955);s.lineTo(-L/2,0.62);s.lineTo(-L/2+0.02,0.30);
 }
 s.closePath();
 const body=new T.Mesh(new T.ExtrudeGeometry(s,{depth:W-0.12,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2}),mats.paint);
 body.name=clsName+' body shell';body.position.z=-(W-0.12)/2;group.add(body);meshes.push(body);
 /* glass band */
 const g=new T.Shape();
 if(style==='sedan'||style==='hatch'){
  g.moveTo(axF+0.22,belt+0.02);g.lineTo(axF-0.30,H*0.92);
  const rr=style==='hatch'?axR-0.42:axR-0.05;
  g.lineTo(rr,H*0.87);g.lineTo(style==='hatch'?axR-0.15:axR+0.42,belt+0.04);
 }else if(style==='suv'){
  g.moveTo(axF+0.22,belt+0.05);g.lineTo(axF-0.38,H*0.92);g.lineTo(axR-0.30,H*0.93);g.lineTo(axR-0.52,belt+0.06);
 }else if(style==='pickup'){
  g.moveTo(axF+0.16,belt+0.05);g.lineTo(axF-0.36,H*0.91);g.lineTo(axR+0.62,H*0.915);g.lineTo(axR+0.62,belt+0.05);
 }else{
  g.moveTo(L/2-0.16,H*0.88);g.lineTo(L/2-0.62,H*0.905);g.lineTo(-L/2+0.14,H*0.905);
  g.lineTo(-L/2+0.14,H*0.62);g.lineTo(L/2-0.14,H*0.62);
 }
 g.closePath();
 const glassDepth=W-0.34; // strictly inside the shell: window bands come from flank boxes
 const glass=new T.Mesh(new T.ExtrudeGeometry(g,{depth:glassDepth,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:1}),mats.glass);
 glass.name=clsName+' glass';glass.position.z=-glassDepth/2;group.add(glass);meshes.push(glass);
 /* roof edge, lights, bumpers, plates, mirrors */
 box(clsName+' roof edge',[Math.max(0.6,L*0.42),.04,W-0.06],[style==='sedan'||style==='hatch'?-0.25:-0.4,H*0.975,0],mats.paint);
 for(const side of [-1,1]){
  box(clsName+' headlamp',[.14,.12,.34],[L/2-0.10,H*0.52,side*(W/2-0.34)],mats.lampWhite,side*0.08);
  box(clsName+' tail lamp',[.10,.14,.30],[-L/2+0.08,H*(style==='sedan'||style==='hatch'?0.62:0.68),side*(W/2-0.30)],mats.lampRed);
  box(clsName+' mirror',[.12,.075,.06],[axF+0.30,belt+0.16,side*(W/2+0.06)],mats.paint);
 }
 box(clsName+' front bumper',[.12,.16,W-0.18],[L/2-0.02,0.34,0],mats.dark);
 box(clsName+' rear bumper',[.12,.16,W-0.18],[-L/2+0.02,0.34,0],mats.dark);
 box(clsName+' front plate',[.02,.10,.34],[L/2+0.045,0.46,0],mats.plate);
 box(clsName+' rear plate',[.02,.10,.34],[-L/2-0.045,0.52,0],mats.plate);
 box(clsName+' grille',[.06,.16,W*0.52],[L/2+0.015,H*0.50,0],mats.dark);
 if(style==='pickup'){ // open cargo bed
  box(clsName+' bed floor',[1.55,.05,W-0.30],[axR-0.28,belt+0.02,0],mats.dark);
  for(const side of [-1,1])box(clsName+' bed wall',[1.55,.30,.05],[axR-0.28,belt+0.17,side*(W/2-0.16)],mats.paint);
  box(clsName+' tailgate',[.05,.30,W-0.30],[-L/2+0.12,belt+0.17,0],mats.paint);
 }
 {
  const bandH=(style==='van'||style==='minibus'||style==='truck')?H*0.26:H*0.185;
  const bandY=(style==='van'||style==='minibus'||style==='truck')?H*0.755:H*0.775;
  let bx,bw;
  if(style==='pickup'){bw=1.15;bx=axF-0.52;}
  else if(style==='sedan'||style==='hatch'){bw=(style==='hatch')?L*0.52:L*0.46;bx=-0.18;}
  else if(style==='suv'){bw=L*0.58;bx=-0.35;}
  else {bw=L-1.15;bx=L/2-0.72-bw/2;}
  for(const side of [-1,1])box(clsName+' window band',[bw,bandH,.035],[bx,bandY,side*(W/2+0.005)],mats.glass);
 }
 if(style==='minibus'){for(const side of [-1,1])box(clsName+' livery stripe',[L-1.2,.12,.03],[-0.2,belt*0.62,side*(W/2+0.01)],mats.chrome);}
 if(style==='truck'){ // separate cargo box on the rails
  box(clsName+' cargo box',[3.0,1.35,W-0.22],[-L/2+1.62,belt+0.92,0],mats.cargo);
  box(clsName+' cargo seam',[.03,1.30,W-0.20],[-L/2+1.62,belt+0.92,0],mats.dark);
  box(clsName+' chassis rail',[L-1.6,.10,.12],[-0.9,0.44,0.38],mats.dark);
  box(clsName+' chassis rail',[L-1.6,.10,.12],[-0.9,0.44,-0.38],mats.dark);
 }
 /* wheels */
 const wheels=[];
 for(const [ax,track] of [[axF,d.trackF],[axR,d.trackR]]){
  for(const side of [-1,1]){
   const w=new T.Group();w.name=clsName+' wheel';w.position.set(ax,d.r,side*track/2);
   const tire=new T.Mesh(new T.CylinderGeometry(d.r,d.r,d.W*0.145,18),mats.rubber);
   tire.rotation.x=Math.PI/2;w.add(tire);meshes.push(tire);
   const face=side<0?-1:1;
   const rim=new T.Mesh(new T.CylinderGeometry(d.r*0.72,d.r*0.72,d.W*0.12,16),mats.silver);
   rim.rotation.x=Math.PI/2;rim.position.z=face*0.015;w.add(rim);meshes.push(rim);
   for(let k=0;k<5;k++){
    const sp=new T.Mesh(new T.BoxGeometry(d.r*0.13,d.r*0.62,0.02),mats.silver);
    sp.name=clsName+' wheel spoke';
    sp.position.set(Math.cos(k*1.2566)*d.r*0.36,Math.sin(k*1.2566)*d.r*0.36,face*0.075);
    sp.rotation.z=k*1.2566;w.add(sp);meshes.push(sp);
   }
   group.add(w);wheels.push(w);
  }
 }
 function dispose(){
  for(const m of meshes){if(m.geometry)m.geometry.dispose();}
  for(const k in mats)mats[k].dispose&&mats[k].dispose();
  if(group.parent)group.parent.remove(group);
 }
 VC.decodeVehiclePalette(group);
 // Shadows linked to every fleet vehicle (GLE + class bodies): cast + receive
 // so the sun shadow tracks traffic vehicles too.
 group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return {group,mats,wheels,spec:cls,clazz:clsName,color,meshes,
  setPaint(c){VC.setHexSrgb(mats.paint.color,c,mats.paint);},
  setWheelSpin(rad){for(const w of wheels)w.rotation.z=-rad;},
  dispose};
}
const api={build,CLASSES,COLORS,pickColor,pickClass};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraTrafficFleet=api;
})(typeof globalThis!=='undefined'?globalThis:this);
