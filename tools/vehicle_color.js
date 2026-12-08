/* Vehicle colour pipeline (three r128 + sRGB output encoding).
 *
 * Authored hex/CSS swatches are sRGB (IEC 61966-2-1). r128 material .color and
 * .emissive are LINEAR radiance; with renderer.outputEncoding=sRGBEncoding an
 * un-decoded hex is re-encoded on output and every paint washes toward white
 * (the "mostly whitish vehicles" defect — see
 * docs/research/vehicle_color_pipeline.md). The city surface passes decode
 * their own materials but deliberately preserve vehicle/paint/light materials,
 * so vehicles decode HERE, once, at build time.
 *
 * Contracts:
 *  - Node consumers (unit-test hex pins, docs/review software rasteriser) treat
 *    material.color as raw sRGB; the decode is browser/WebGL-only and every
 *    hook degrades to a no-op in node.
 *  - Decoded materials are flagged (userData.colorEncoding/emissiveEncoding =
 *    'srgb-decoded') so city surface passes never double-decode them; materials
 *    already flagged cityLinearColor/scene38Decoded are left alone.
 *  - The shared vehicle-view renderer preset is the test-pinned city standard:
 *    sRGB output, ACES filmic, toneMappingExposure = 1.04.
 */
(function(root){'use strict';
const DECODED='srgb-decoded';
/* sRGB -> linear for one material's authored colours. Idempotent. Flag-less
 * owners (e.g. THREE.Fog) get their own userData bag. */
function decodeMaterial(m){
  if(!m)return null;
  const ud=m.userData||(m.userData={});
  if(m.color&&!ud.cityLinearColor&&!ud.scene38Decoded&&ud.colorEncoding!==DECODED){
    m.color.convertSRGBToLinear();
    ud.colorEncoding=DECODED;
  }
  if(m.emissive&&ud.emissiveEncoding!==DECODED){
    m.emissive.convertSRGBToLinear();
    ud.emissiveEncoding=DECODED;
  }
  return m;
}
/* Decode a light's authored colour (and hemisphere ground colour). */
function decodeLight(l){
  if(!l)return null;
  const ud=l.userData||(l.userData={});
  if(l.color&&ud.colorEncoding!==DECODED){
    l.color.convertSRGBToLinear();
    ud.colorEncoding=DECODED;
  }
  if(l.groundColor&&ud.groundColorEncoding!==DECODED){
    l.groundColor.convertSRGBToLinear();
    ud.groundColorEncoding=DECODED;
  }
  return l;
}
/* Decode every unique material under a scene graph, plus light colours.
 * Returns the material count (lights are decoded alongside, not counted). */
function decodeTree(rootObj){
  const seen=new Set();
  if(rootObj&&rootObj.traverse)rootObj.traverse(o=>{
    if(o.isLight&&o.color)decodeLight(o);
    const mats=Array.isArray(o.material)?o.material:(o.material?[o.material]:[]);
    for(const m of mats)if(m&&!seen.has(m)){seen.add(m);decodeMaterial(m);}
  });
  return seen.size;
}
function isWebGL(){return typeof document!=='undefined';}
/* Browser-only tree decode: the node review rasteriser and test pins keep the
 * raw sRGB hex they were written against. Returns decoded material count (0 in
 * node). */
function decodeVehiclePalette(rootObj){return isWebGL()?decodeTree(rootObj):0;}
/* Runtime hex write that stays colour-correct in both pipelines: raw sRGB hex
 * in node (test/review contract), decoded when the target material is already
 * flagged decoded (browser). decodedRef is the material owning the flag. */
function setHexSrgb(colorObj,hex,decodedRef){
  if(!colorObj)return colorObj;
  colorObj.setHex(hex);
  if(decodedRef&&decodedRef.userData&&decodedRef.userData.colorEncoding===DECODED)colorObj.convertSRGBToLinear();
  return colorObj;
}
/* Display-space runtime RGB write (floats authored as sRGB), same contract. */
function setRgbSrgb(colorObj,r,g,b,decodedRef){
  if(!colorObj)return colorObj;
  colorObj.setRGB(r,g,b);
  if(decodedRef&&decodedRef.userData&&decodedRef.userData.colorEncoding===DECODED)colorObj.convertSRGBToLinear();
  return colorObj;
}
/* Colour-data canvas/texture maps must sample as sRGB (linear for data maps). */
function markColorTexture(tex){
  if(tex&&tex.encoding!==undefined&&typeof self!=='undefined'&&self.THREE&&self.THREE.sRGBEncoding!==undefined)tex.encoding=self.THREE.sRGBEncoding;
  return tex;
}
/* Shared vehicle-view renderer preset (the city standard, test-pinned):
 * sRGB output + ACES filmic + exposure 1.04. */
function applyStandardRenderer(THREE,renderer){
  if(!THREE||!renderer)return renderer;
  if(THREE.sRGBEncoding!==undefined)renderer.outputEncoding=THREE.sRGBEncoding;
  else if(THREE.SRGBColorSpace!==undefined)renderer.outputColorSpace=THREE.SRGBColorSpace;
  if(THREE.ACESFilmicToneMapping!==undefined){
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
  }
  return renderer;
}
const api={DECODED,decodeMaterial,decodeLight,decodeTree,isWebGL,decodeVehiclePalette,setHexSrgb,setRgbSrgb,markColorTexture,applyStandardRenderer};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraVehicleColor=api;
})(typeof self!=='undefined'?self:this);
