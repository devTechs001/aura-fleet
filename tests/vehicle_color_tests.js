'use strict';
/* Vehicle colour pipeline contract (docs/research/vehicle_color_pipeline.md).
 * Authored sRGB hexes must decode to linear exactly once in WebGL/browser
 * contexts (the "mostly whitish vehicles" fix) while node consumers (test hex
 * pins, docs/review software rasteriser) keep the raw sRGB contract. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../tools/web/three.min.js');
const VC=require('../tools/vehicle_color.js');
globalThis.THREE=T;
const root=path.join(__dirname,'..');

// ---- decode math: the three r128 / IEC 61966-2-1 recipe, byte-exact ----
{
 const m=new T.MeshStandardMaterial({color:0x343b43,emissive:0x8f1d22});
 const want=new T.Color(0x343b43).convertSRGBToLinear(),wantE=new T.Color(0x8f1d22).convertSRGBToLinear();
 VC.decodeMaterial(m);
 assert.ok(Math.abs(m.color.r-want.r)<1e-12&&Math.abs(m.color.g-want.g)<1e-12&&Math.abs(m.color.b-want.b)<1e-12,'colour decoded sRGB->linear');
 assert.ok(Math.abs(m.emissive.r-wantE.r)<1e-12,'emissive decoded');
 assert.equal(m.userData.colorEncoding,VC.DECODED,'colour flag set');
 assert.equal(m.userData.emissiveEncoding,VC.DECODED,'emissive flag set');
 // washed display would have been ~(125,132,140); the authored slate survives
 const shown=m.color.clone().convertLinearToSRGB();
 assert.ok(Math.round(shown.r*255)===52&&Math.round(shown.g*255)===59&&Math.round(shown.b*255)===67,'decoded paint round-trips to the authored hex');
 const r0=m.color.r,e0=m.emissive.r;
 VC.decodeMaterial(m);
 assert.equal(m.color.r,r0,'colour decode idempotent');
 assert.equal(m.emissive.r,e0,'emissive decode idempotent');
}

// ---- city surface passes must never double-decode our materials ----
{
 for(const flag of ['cityLinearColor','scene38Decoded']){
  const m=new T.MeshStandardMaterial({color:0x8f1d22});m.userData[flag]=true;
  VC.decodeMaterial(m);
  assert.equal(m.color.getHex(),0x8f1d22,flag+' pre-flag respected');
  assert.notEqual(m.userData.colorEncoding,VC.DECODED,'not claimed by the vehicle pass');
 }
}

// ---- tree decode: unique materials, arrays, nesting ----
{
 const g=new T.Group(),mA=new T.MeshStandardMaterial({color:0x111318});
 const child=new T.Mesh(new T.BoxGeometry(1,1,1),mA);g.add(child);
 const arr=new T.Mesh(new T.BoxGeometry(1,1,1),[new T.MeshStandardMaterial({color:0x1d3f76}),new T.MeshStandardMaterial({color:0x1d3f76})]);
 g.add(arr);
 const n=VC.decodeTree(g);
 assert.equal(n,3,'unique materials decoded once each');
 assert.equal(mA.userData.colorEncoding,VC.DECODED);
 assert.ok(Math.abs(mA.color.r-new T.Color(0x111318).convertSRGBToLinear().r)<1e-12);
 assert.equal(arr.material[0].color.r,arr.material[1].color.r,'array entries decoded');
}

// ---- node gate: no document -> raw sRGB contract preserved ----
{
 assert.equal(VC.isWebGL(),false,'node is not WebGL');
 const g=new T.Group(),m=new T.MeshStandardMaterial({color:0x343b43});g.add(new T.Mesh(new T.BoxGeometry(1,1,1),m));
 assert.equal(VC.decodeVehiclePalette(g),0,'node decode is a no-op');
 assert.equal(m.color.getHex(),0x343b43,'node keeps raw sRGB hex');
}

// ---- runtime hex writes: raw in node, decoded when the target is decoded ----
{
 const m=new T.MeshStandardMaterial({color:0x000000});
 VC.setHexSrgb(m.color,0x796649,m);
 assert.equal(m.color.getHex(),0x796649,'unflagged target keeps raw hex');
 m.userData.colorEncoding=VC.DECODED;
 VC.setHexSrgb(m.color,0x796649,m);
 assert.equal(m.color.getHex(),new T.Color(0x796649).convertSRGBToLinear().getHex(),'flagged target re-decodes the write');
}

// ---- browser mode (document stub): builders decode their built trees ----
{
 // Minimal DOM stub: canvas 2D is a no-op Proxy (builders can draw freely),
 // TextureLoader gets an inert img element. Mirrors a browser just enough for
 // the browser-only code paths to run headless.
 const fakeCtx=()=>new Proxy({canvas:{width:0,height:0}},{
  get(t,k){if(k==='createImageData'||k==='getImageData')return (a,b,c2,d)=>({data:{set(){}},width:c2||a,height:d||b});if(k==='measureText')return ()=>({width:0});if(typeof k==='symbol')return undefined;return t[k]!==undefined?t[k]:()=>fakeCtx();},
  set(t,k,v){t[k]=v;return true;}
 });
 const fakeImg=()=>({style:{},width:0,height:0,src:'',addEventListener(){},removeEventListener(){},setAttribute(){},getAttribute(){return null;}});
 globalThis.document={createElement(){return {getContext(){return fakeCtx();},width:0,height:0,style:{}};},createElementNS(){return fakeImg();}};
 try{
  assert.equal(VC.isWebGL(),true,'document stub selects the WebGL path');
  const Fleet=require('../tools/traffic_fleet.js');
  const car=Fleet.build(T,{class:'sedan',seed:3,color:0x8f1d22});
  assert.equal(car.mats.paint.color.getHex(),new T.Color(0x8f1d22).convertSRGBToLinear().getHex(),'traffic paint decoded at build');
  assert.equal(car.mats.paint.userData.colorEncoding,VC.DECODED,'traffic paint flagged');
  car.setPaint(0x1d3f76);
  assert.equal(car.mats.paint.color.getHex(),new T.Color(0x1d3f76).convertSRGBToLinear().getHex(),'setPaint stays decoded in browser mode');
  const Gle=require('../tools/gle_benz.js');
  const gle=Gle.build(T,{paint:0x111318});
  assert.equal(gle.mats.paint.color.getHex(),new T.Color(0x111318).convertSRGBToLinear().getHex(),'GLE paint decoded at build');
  const P=require('../tools/vehicle_parts.js');
  const e=P.buildCoachExperience(T);
  let flagged=0;e.group.traverse(o=>{for(const mm of(Array.isArray(o.material)?o.material:[o.material]))if(mm&&mm.userData&&mm.userData.colorEncoding===VC.DECODED)flagged++;});
  assert.ok(flagged>20,'garage coach tree decoded at build ('+flagged+' materials)');
  e.update(0); // runtime writes (cluster/control keys) must not throw in browser mode
  const Man=require('../tools/man_coach.js');
  const man=Man.build(T,new T.Group(),P);
  assert.equal(man.group.children.length>0,true,'MAN study builds');
  assert.ok([...(function(){const s=new Set();man.group.traverse(o=>{for(const mm of(Array.isArray(o.material)?o.material:[o.material]))if(mm&&mm.userData.colorEncoding===VC.DECODED)s.add(mm);});return s;})()].length>20,'MAN tree decoded at build');
 }finally{delete globalThis.document;}
}

// ---- node builder contract after all of the above: unchanged raw hex ----
{
 const Fleet=require('../tools/traffic_fleet.js');
 const car=Fleet.build(T,{class:'sedan',seed:3,color:0x8f1d22});
 assert.equal(car.mats.paint.color.getHex(),0x8f1d22,'node traffic paint raw (review rasteriser contract)');
}

// ---- shared vehicle-view renderer preset: the pinned city standard ----
{
 const renderer={};
 VC.applyStandardRenderer(T,renderer);
 assert.equal(renderer.outputEncoding,T.sRGBEncoding,'sRGB output');
 assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping,'ACES filmic');
 assert.equal(renderer.toneMappingExposure,1.04,'the pinned city exposure');
}

// ---- wiring pins: every vehicle view loads the module and unifies tone ----
{
 const html=n=>fs.readFileSync(path.join(root,'tools',n),'utf8');
 const page=html('web_preview3d.html');
 assert.ok(page.indexOf('/vehicle-color.js')>=0&&page.indexOf('/vehicle-color.js')<page.indexOf('/vehicle-parts.js'),'city loads vehicle-color before vehicle-parts');
 for(const [n,pat] of [['man_coach.html','renderer.toneMappingExposure=1.04;'],['scania_irizar.html','renderer.toneMappingExposure=1.04;'],
   ['scania_manufacturing.html','renderer.toneMappingExposure=1.04;'],['engineer_yard.html','renderer.toneMappingExposure=1.04;']]){
  const t=html(n);
  assert.ok(t.includes('/vehicle-color.js'),n+' loads the pipeline module');
  assert.ok(t.includes(pat),n+' uses the shared tone preset');
 }
 assert.ok(html('man_manufacturing.html').includes('/vehicle-color.js'),'factory page loads the pipeline module');
 assert.ok(html('man_factory_ui.js').includes('renderer.toneMappingExposure=1.04;'),'factory UI uses the shared tone preset');
 const cpp=fs.readFileSync(path.join(root,'tools','web_preview.cpp'),'utf8');
 assert.ok(cpp.includes('route == "/vehicle-color.js"'),'preview server serves the module');
 for(const f of ['vehicle_parts.js','man_coach.js','scania_irizar.js','traffic_fleet.js','gle_benz.js']){
  assert.ok(html(f).includes('decodeVehiclePalette'),f+' decodes its built tree');
 }
}
assert.ok(fs.existsSync(path.join(root,'docs','review','vehicle_color_pipeline.png')),'review chart on disk (node tools/vehicle_color_review.js)');
console.log('PASS: vehicle colour pipeline — sRGB paints decode once for WebGL (no whitish wash), node keeps raw hex, tone preset unified at 1.04, all views wired');
