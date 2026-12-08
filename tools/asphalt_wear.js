/* Research-informed illustrative asphalt distress. Not mapped condition, burns,
 * pothole depth, terrain displacement, grip, water flow or collision geometry.
 * Opt-in only: preserves the shared road colour/normal projection and wetness.
 */
(function(root){
 'use strict';
 const clamp=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
 function seed(sourceId){let h=2166136261;for(const c of String(sourceId))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return (h%65521)/65521;}
 function setWear(material,value){if(material?.userData.asphaltWear)material.userData.asphaltWear.value=clamp(value);}
 function decorate(T,material,strength=.72){
  if(!['asphalt','unknown','fresh'].includes(material?.userData.roadProfile))return material;
  if(material.userData.asphaltWear){setWear(material,strength);return material;}
  const before=material.onBeforeCompile.bind(material),key=material.customProgramCacheKey(),wear={value:clamp(strength)};
  material.userData.asphaltWear=wear;material.userData.conditionStatus='artistic-distress-not-a-current-road-survey';material.extensions={...material.extensions,derivatives:true};
  material.defaultAttributeValues={...material.defaultAttributeValues,roadWear:[0,0,-1]};
  material.onBeforeCompile=s=>{
   before(s);s.uniforms.uAsphaltWear=wear;
   s.vertexShader='attribute vec3 roadWear; varying vec3 vAsphaltMetric;\n'+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAsphaltMetric=roadWear;');
   s.fragmentShader=`uniform float uAsphaltWear; varying vec3 vAsphaltMetric;
    float asphaltBox(vec2 p,vec2 halfSize){vec2 q=abs(p)-halfSize;return length(max(q,0.0))+min(max(q.x,q.y),0.0);}
    // Irregular nearest-site boundaries, not a rectangular texture grid.
    float asphaltCells(vec2 p){vec2 cell=floor(p),local=fract(p);float first=10.0,second=10.0;
     for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
      vec2 offset=vec2(float(x),float(y));vec2 jitter=vec2(roadHash(cell+offset),roadHash(cell+offset+vec2(17.2,43.7)));
      float d=length(offset+.18+.64*jitter-local);
      if(d<first){second=first;first=d;}else if(d<second)second=d;
     }return second-first;
    }
   `+s.fragmentShader;
   // roadHash is provided by the existing base road shader. The functions above
   // need its forward declaration before their definitions on strict WebGL1.
   s.fragmentShader='float roadHash(vec2 p);\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float wearSeed=max(0.0,vAsphaltMetric.z),wearEnabled=step(0.0,vAsphaltMetric.z);
    vec2 asphaltM=vAsphaltMetric.xy;
    float pavementFootprint=max(length(dFdx(asphaltM)),length(dFdy(asphaltM)));
    float pavementNear=1.0-smoothstep(.035,.19,pavementFootprint);
    float crackAA=max(.0015,min(.10,pavementFootprint*.65));
    float sourceWear=(.35+.65*roadHash(vec2(wearSeed*317.0,9.4)))*wearEnabled*uAsphaltWear;
    float band=floor((asphaltM.y+wearSeed*29.0)/18.0);
    float event=roadHash(vec2(band,wearSeed*79.0));
    float along=mod(asphaltM.y+wearSeed*29.0,18.0);
    float interior=mix(-1.0,1.0,step(.5,wearSeed));
    float meander=.10*(roadNoise(vec2(asphaltM.y*1.5,wearSeed*83.0))-.5)+.06*(roadNoise(vec2(asphaltM.y*4.3,wearSeed*51.0))-.5);
    float longD=abs(asphaltM.x-interior-meander);
    float longitudinal=(1.0-smoothstep(.010,.010+crackAA,longD))*smoothstep(.20,.37,event)*(1.0-smoothstep(.86,.98,event));
    longitudinal*=smoothstep(.4,1.2,along)*(1.0-smoothstep(14.0,17.5,along));
    float crossD=abs(along-(3.0+10.0*event)+.12*sin(asphaltM.x*4.7+wearSeed*81.0));
    float transverse=(1.0-smoothstep(.012,.012+crackAA,crossD))*step(.68,event)*(1.0-smoothstep(.65,.94,abs(vRoadEdge)));
    float fatigueZone=step(.80,event)*(1.0-smoothstep(1.5,2.6,abs(along-9.0)))*(1.0-smoothstep(.36,.85,longD));
    float fatigue=0.0;
    if(fatigueZone>.001){float cellEdge=asphaltCells((asphaltM+vec2(wearSeed*71.0,0.0))/.27);fatigue=(1.0-smoothstep(.025,.025+crackAA/.27,cellEdge))*fatigueZone;}
    // Sparse, offset patchMask rectangles with non-mechanical edges and a reseal lip.
    float patchBand=floor((asphaltM.y+wearSeed*43.0)/31.0),patchEvent=roadHash(vec2(patchBand,wearSeed*167.0));
    vec2 patchP=vec2(asphaltM.x-mix(-.8,.8,patchEvent),mod(asphaltM.y+wearSeed*43.0,31.0)-(7.0+16.0*patchEvent));
    float patchD=asphaltBox(patchP,vec2(.65+.4*patchEvent,.9+1.1*patchEvent))+.04*(roadNoise(asphaltM*5.1)-.5);
    float patchMask=(1.0-smoothstep(-.025,.025+crackAA,patchD))*step(.68,patchEvent);
    float seal=(1.0-smoothstep(.025,.065+crackAA,abs(patchD)))*step(.68,patchEvent);
    float edgeWear=smoothstep(.75,.98,abs(vRoadEdge))*smoothstep(.46,.72,roadNoise(vRoadPosition.xz*2.1+wearSeed*11.0));
    float ravelling=roadHash(floor(vRoadPosition.xz*83.0));
    float gritPit=step(.91,ravelling)*edgeWear;
    float asphaltCrack=max(max(longitudinal,transverse),fatigue)*pavementNear*(1.0-patchMask*.75)*sourceWear;
    float asphaltPatch=patchMask*sourceWear;
    // Charcoal/binder tint is a material variation, NOT a mapped burn site.
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.48,.49,.47),asphaltPatch*.75);
    diffuseColor.rgb*=1.0-seal*sourceWear*.35*pavementNear;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.16,edgeWear*sourceWear*.42);
    diffuseColor.rgb*=1.0-asphaltCrack*.83-gritPit*pavementNear*sourceWear*.27;
    float asphaltRelief=(-.0015*asphaltCrack-.0008*gritPit*sourceWear*pavementNear);
   `);
   s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+sourceWear*(edgeWear*.075-asphaltPatch*.035)+asphaltCrack*.06,.22,1.0);`);
   s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`// Sub-millimetre visual bump; never displace the source mesh or tyre contact.
    vec3 wearDx=dFdx(-vViewPosition),wearDy=dFdy(-vViewPosition);
    vec3 wearR1=cross(wearDy,normal),wearR2=cross(normal,wearDx);
    float wearDet=dot(wearDx,wearR1);
    vec3 wearGradient=sign(wearDet)*(dFdx(asphaltRelief)*wearR1+dFdy(asphaltRelief)*wearR2);
    normal=normalize(max(abs(wearDet),1.e-8)*normal-wearGradient);
    #include <emissivemap_fragment>`);
  };
  material.customProgramCacheKey=()=>key+'-illustrative-asphalt-wear-v1';return material;
 }
 const api={seed,decorate,setWear};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraAsphaltWear=api;
})(typeof globalThis!=='undefined'?globalThis:this);
