'use strict';
/* City colouring scheme — respects individual colours & effects.
 * docs/research/city_color_scheme.md. Covers: the light-aware decode sweep,
 * flag-less owners (Fog), display-space runtime writes, night-glow effect
 * hues, fixture/terrain/flock swatches, and the web_preview3d wiring.
 */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('../tools/web/three.min.js');
const VC=require('../tools/vehicle_color.js');
const N=require('../tools/nairobi_detail.js');
const C=require('../tools/city_lighting.js');
const TN=require('../tools/terrain_nature.js');
const AL=require('../tools/ambient_life.js');

// ---- decode helpers: lights + flag-less owners + rgb writes -----------------
const d=v=>v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);
{
  const light=new THREE.PointLight(0xffe5bb,1,10,2);
  const hemi=new THREE.HemisphereLight(0xbfd8ff,0x3a4a33,1);
  const mat=new THREE.MeshStandardMaterial({color:0x8f1d22,emissive:0x332211});
  const fog={color:new THREE.Color(0x9fc6ff)}; // THREE.Fog-shaped, no userData
  const grp=new THREE.Group();grp.add(light,hemi,new THREE.Mesh(new THREE.BoxGeometry(1,1,1),mat));
  const count=VC.decodeTree(grp);
  assert.equal(count,1,'tree counts materials');
  const want=(hex)=>new THREE.Color(hex).convertSRGBToLinear();
  assert.ok(light.color.equals(want(0xffe5bb)),'point-light colour decoded');
  assert.ok(hemi.color.equals(want(0xbfd8ff)),'hemi sky colour decoded');
  assert.ok(hemi.groundColor.equals(want(0x3a4a33)),'hemi ground colour decoded');
  assert.equal(light.userData.colorEncoding,VC.DECODED);
  assert.equal(hemi.userData.groundColorEncoding,VC.DECODED);
  assert.ok(mat.color.equals(want(0x8f1d22))&&mat.emissive.equals(want(0x332211)));
  VC.decodeTree(grp); // idempotent
  assert.ok(light.color.equals(want(0xffe5bb))&&mat.color.equals(want(0x8f1d22)));
  VC.decodeMaterial(fog);
  assert.ok(fog.color.equals(want(0x9fc6ff)),'flag-less owner (Fog) decoded');
  assert.equal(fog.userData.colorEncoding,VC.DECODED);
  VC.decodeMaterial(fog);
  assert.ok(fog.color.equals(want(0x9fc6ff)),'fog decode idempotent');
  // setRgbSrgb: raw in node/unflagged, re-decoded on flagged targets
  const raw=new THREE.Color();
  VC.setRgbSrgb(raw,0.5,0.72,0.95,{userData:{}});
  assert.equal(raw.r,0.5,'unflagged owner keeps raw display floats');
  const flagged={userData:{colorEncoding:VC.DECODED},color:new THREE.Color()};
  VC.setRgbSrgb(flagged.color,0.5,0.72,0.95,flagged);
  assert.ok(Math.abs(flagged.color.g-d(0.72))<1e-9,'flagged owner re-decodes');
}

// ---- night-glow effect hues (window flavours) ------------------------------
{
  const seen=[];
  for(const [flavour,rgb] of [['amber',[1.0,0.69,0.37]],['ivory',[1.0,0.90,0.72]],['cool',[0.62,0.79,1.0]],['teal',[0.45,0.91,0.83]]]){
    const mat=N.facadeMaterial(THREE,{lightFlavour:flavour});
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    mat.onBeforeCompile(shader);
    const lit=rgb.map(v=>d(v).toFixed(6)).join(',');
    assert.ok(shader.fragmentShader.includes(`vec3(${lit})`),flavour+' glow keeps its decoded authored hue');
    assert.ok(shader.fragmentShader.includes('cityWindow*occupied*uNairobiNight'),'pinned night mask marker intact');
    seen.push(shader.fragmentShader);
  }
  assert.equal(new Set(seen).size,4,'four distinct lighting flavours');
  const mat=N.facadeMaterial(THREE,{lightFlavour:'amber'});
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  mat.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.includes('vec3('+[1.0,0.85,0.63].map(v=>d(v).toFixed(6)).join(',')+')'),'warm highlight mix decoded');
  assert.ok(!shader.fragmentShader.includes('vec3(1.0,0.69,0.37)'),'raw glow literals are gone');
}

// ---- street-lighting fixtures ----------------------------------------------
{
  const fixtures=[{sourceId:'node/synthetic',position:[0,0],aim:[0,6],heightM:7,positionStatus:'artistic-on-source-footway'}];
  const lighting=C.create(THREE,fixtures);
  const want=hex=>new THREE.Color(hex).convertSRGBToLinear();
  assert.ok(lighting.lens.color.equals(want(0xe3e5d5)),'lens swatch decoded');
  assert.ok(lighting.lens.emissive.equals(want(0xffe6bd)),'lens glow decoded');
  assert.equal(lighting.lens.userData.colorEncoding,VC.DECODED);
  assert.equal(lighting.lens.userData.emissiveEncoding,VC.DECODED);
  assert.ok(lighting.lights[0].color.equals(want(0xffe5bb)),'pooled lamp light colour decoded');
  assert.equal(lighting.lights[0].userData.colorEncoding,VC.DECODED);
  lighting.update(new THREE.Vector3(0,2,0),1);
  assert.ok(lighting.lights[0].intensity>2,'lighting effects still work');
  lighting.dispose();
  // pool literal stays display-space (bare ShaderMaterial output)
  const src=fs.readFileSync(path.join(__dirname,'..','tools','city_lighting.js'),'utf8');
  assert.ok(src.includes('vec3(1.0,0.76,0.46)'),'additive pool hue stays display-space');
  assert.ok(src.includes("l.color.convertSRGBToLinear()"));
}

// ---- terrain + flock swatches ----------------------------------------------
{
  const g=TN.createGrass(THREE,[[0,0,0]],{maxChunks:8});
  let grassMat=null;g.group.traverse(o=>{if(o.material&&!grassMat)grassMat=o.material;});
  assert.ok(grassMat&&grassMat.color.equals(new THREE.Color(0x8b9c52).convertSRGBToLinear()),'grass swatch decoded');
  assert.equal(grassMat.userData.colorEncoding,VC.DECODED);
  g.dispose();
  const land=TN.createLandMaterial(THREE,null);
  assert.ok(land.color.equals(new THREE.Color(0xa5ae85).convertSRGBToLinear()),'land swatch decoded');
  const world={sourceBuildings:[{index:0,heightM:90,footprint:[[-400,-400],[400,-400],[400,400],[-400,400]]}],buildings:[[0,0,800,800,28]]};
  const birds=AL.create(THREE,world,[0,0,0],{count:4});
  assert.ok(birds.mesh.material.color.equals(new THREE.Color(0x303b46).convertSRGBToLinear()),'flock silhouette decoded');
  assert.equal(birds.mesh.material.userData.colorEncoding,VC.DECODED);
  birds.mesh.material.dispose();
}

// ---- web_preview3d.html wiring ---------------------------------------------
{
  const page=fs.readFileSync(path.join(__dirname,'..','tools','web_preview3d.html'),'utf8');
  const facade=page.slice(page.indexOf('function makeFacadeTextures'),page.indexOf('PREVIEW_GRAPHICS_BEGIN'));
  assert.ok(facade.includes('map.encoding = THREE.sRGBEncoding')&&facade.includes('emissiveMap.encoding = THREE.sRGBEncoding'),'facade canvas palettes + window glow sample as sRGB');
  assert.ok(page.includes('window.AuraVehicleColor.decodeTree(scene);'),'end-of-buildWorld decode sweep respects every assembled individual');
  assert.ok(page.includes('window.AuraVehicleColor.decodeMaterial(fog);'),'scene fog decoded');
  assert.ok(page.includes('fog.color.copy(skyC).convertSRGBToLinear();'),'fog sink decodes the display sky tint');
  assert.ok(page.includes('hemi.color.copy(skyC).convertSRGBToLinear();'),'hemisphere sink decodes the display sky tint');
  assert.ok(page.includes('renderer.setClearColor(skyC); // gl.clear is display-space'),'clear colour stays display-space');
  assert.ok(page.includes('sunLight.color.setHex(0x93c5fd).convertSRGBToLinear();'),'night light hue decodes');
  assert.ok(page.includes('_lampMat.emissive.setHex((tod.dark || 0) > 0.28 ? 0xffdf8a : 0x000000).convertSRGBToLinear();'),'lamp glow runtime write decodes');
  assert.ok(page.includes('sunOrb.userData.coreMat.color.setRGB(1.0, 0.96 - lowSun * 0.22, 0.84 - lowSun * 0.42).convertSRGBToLinear();'),'sun disc runtime write decodes');
  assert.ok(page.includes('flow.material.color.setHex(rFlood > 0.5 ? 0x77745b : 0x527b77).convertSRGBToLinear();'),'river states decodes');
  assert.ok(!page.includes("patchM.color"),'retired synthetic terrain patch is not shipped in the city client');
  assert.ok(page.includes("AuraNairobiDetail.datumMaterial(THREE)"),'source-city datum uses its decoded material helper');
  assert.ok(/sunLight\.color\.setRGB\(tod\.sun\[0\], tod\.sun\[1\], tod\.sun\[2\]\)\.convertSRGBToLinear\(\);/.test(page),'sun tod hue decodes');
}

// ---- review chart -----------------------------------------------------------
{
  const png=fs.readFileSync(path.join(__dirname,'..','docs','review','city_color_scheme.png'));
  assert.equal(png.readUInt32BE(16),1180,'chart width pinned');
  assert.equal(png.readUInt32BE(20),962,'chart height pinned (18 sink rows)');
  const gen=fs.readFileSync(path.join(__dirname,'..','tools','vehicle_color_review.js'),'utf8');
  assert.ok(gen.includes('CITY COLOURING SCHEME - INDIVIDUALS RESPECTED'));
  assert.ok(gen.includes("'DISPLAY AS IS',1")&&gen.includes("'UNCHANGED'"),'display-space sink kept raw in the chart');
}

console.log('PASS: city colouring scheme decodes every individual swatch and effect hue at its linear sink, keeps display-space sinks raw, respects prior flags, and the web preview wires textures, sweeps and runtime writes.');
