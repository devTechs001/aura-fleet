/* Batch39: original illustrative material design, not surveyed architecture.
 * No position/normal/index edits, texture downloads, topology or collision work.
 */
(function(root){
 'use strict';
 const palettes={
  mombasa:{walls:[0xe0d3b9,0xd3c4a6,0xd7b5a0,0xd9d4c2,0xb4c8bc,0xe3d9c5,0xc5bba8,0xc6d0c8],roofs:[0x938b7a,0xb39c82,0x978b79,0xa29283]},
  nairobi:{walls:[0xd4c5a3,0xbb9c79,0xb27860,0xc4aa70,0x9eaa8c,0xc7b8a5,0xae9990,0xd5d0bf,0x938778,0xb7b99e,0xc5aa9b,0xa7a69b],roofs:[0x82867f,0x998d7e,0x797e7c,0xa19786]}
 };
 // Shared inland visual direction; city identity and all source heights stay separate.
 for(const id of ['nakuru','kisumu','eldoret','kakamega'])palettes[id]=palettes.nairobi;
 const natural={sky:0xc8dcdf,hemisphere:0xe4edf0,earthLight:0x8a7e6c,ambientIntensity:.8,sun:0xfff0d7,sunIntensity:2,exposure:1,ground:0x514b3d};
 function hash(id){let h=2166136261;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;}
 function style(city,building){
  if(!palettes[city]||typeof building?.sourceId!=='string'||!Number.isFinite(building.heightM)||building.heightM<.5||building.heightM>1000)throw Error('Invalid city appearance input');
  const n=hash(building.sourceId),height=building.heightM,tags=building.tags||building.source?.tags||{},inland=city!=='mombasa',tagged=inland?(tags['building:colour']||tags['building:color']):null,roofTag=inland?(tags['roof:colour']||tags['roof:color']):null,material=inland?tags['building:material']:null,glass=material==='glass';
  // Source material selects an illustrative finish, never an invented building use.
  const sourceFamily=glass?3:['brick','stone','sandstone'].includes(material)?1:['concrete','plaster'].includes(material)?0:['metal','steel'].includes(material)?2:null;
  const baseFamily=sourceFamily!==null?sourceFamily:height>=45?(inland?[1,2,3][(n>>>5)%3]:4):(n>>>5)%3,family=city==='mombasa'&&height<=16&&baseFamily===0?5:baseFamily,bay=[2.7,3.3,1.8,1.55,3.3,2.7][family]+((n>>>10)%4)*.12,taggedLevels=Number(tags['building:levels']),levelCount=Number.isInteger(taggedLevels)&&taggedLevels>0&&taggedLevels<=300?taggedLevels:building.heightStatus==='inferred-3.2m-per-source-level'&&Number.isInteger(building.floors)&&building.floors>0&&building.floors<=300?building.floors:null,sourceLevels=levelCount!==null,storeys=sourceLevels?levelCount:Math.max(1,Math.round(height/(family===1?3.8:3.3)));
  return {family,bayM:bay,storeyM:height/storeys,seed:(n%997)/997,wall:tagged||(inland?glass?0x799395:palettes[city].walls[n%palettes[city].walls.length]:height>=45?0xdacdb5:palettes[city].walls[n%8]),roof:roofTag||palettes[city].roofs[(n>>>12)%4],sourceLevelsUsed:sourceLevels,colorStatus:tagged?'source-tag-unverified':'artistic-palette',roofColorStatus:roofTag?'source-tag-unverified':'artistic-palette',materialStatus:sourceFamily!==null?'source-tag-illustrative-finish':'artistic-facade-family',status:'generic-illustrative-not-surveyed'};
 }
 // Normal-derived metre coordinates keep diagonal facade bays from stretching.
 function wallUV(x,y,z,nx,nz){return [x*nz-z*nx,y];}

 function color(T,value){return new T.Color(value).convertSRGBToLinear();}
 const noise=`
 float auraHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float auraNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(auraHash(i),auraHash(i+vec2(1,0)),f.x),mix(auraHash(i+vec2(0,1)),auraHash(i+vec2(1,1)),f.x),f.y);}
 float auraBox(vec2 p,vec2 lo,vec2 hi,vec2 aa){vec2 v=smoothstep(lo-aa,lo+aa,p)*(1.0-smoothstep(hi-aa,hi+aa,p));return v.x*v.y;}
 `;
 function facadeMaterial(T,{city}={}){
  const capital=city!=='mombasa';
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,metalness:0});m.extensions={derivatives:true};
  m.userData={appearance:'illustrative-architecture-39',geometryModified:false,observedFacades:false};
  m.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec2 facadeUV; attribute float sourceHeight; attribute vec4 facadeStyle; varying vec2 vFacade; varying float vWall; varying float vSourceHeight; varying vec4 vStyle;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFacade=facadeUV; vSourceHeight=sourceHeight; vStyle=facadeStyle; vWall=1.0-step(0.5,abs(normal.y));');
   shader.fragmentShader='varying vec2 vFacade; varying float vWall; varying float vSourceHeight; varying vec4 vStyle;\n'+noise+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 metric=max(vStyle.xy,vec2(0.5));
    vec2 cell=fract(vFacade/metric), aa=max(fwidth(vFacade/metric)*0.8,vec2(0.001));
    float shuttered=step(4.5,vStyle.z);
    float commercial=step(1.5,vStyle.z)*(1.0-shuttered), masonry=step(0.5,vStyle.z)*(1.0-commercial)*(1.0-shuttered);
    vec2 lo=mix(vec2(0.23,0.26),vec2(0.075,0.22),commercial), hi=mix(vec2(0.77,0.79),vec2(0.925,0.83),commercial);
    // Keep both family patterns and edge effects away from roof caps/ground.
    float facadeMask=vWall*smoothstep(0.65,0.85,vFacade.y)*(1.0-smoothstep(vSourceHeight-0.6,vSourceHeight-0.35,vFacade.y));
    float opening=auraBox(cell,lo,hi,aa)*facadeMask;
    float pane=auraBox(cell,lo+vec2(0.038,0.025),hi-vec2(0.038,0.025),aa)*facadeMask;
    float reveal=max(0.0,opening-pane),frame=auraBox(cell,lo-vec2(0.02),hi+vec2(0.02),aa)*facadeMask-opening;
    vec2 windowId=floor(vFacade/metric);float variation=auraHash(windowId+floor(vStyle.w*997.0+0.5));
    float fineFade=1.0-smoothstep(0.015,0.12,max(fwidth(vFacade.x),fwidth(vFacade.y)));
    float plaster=auraNoise(vFacade*2.1+vStyle.w*20.0),grit=auraHash(floor(vFacade*64.0));
    diffuseColor.rgb*=0.97+0.045*plaster+(grit-0.5)*0.07*fineFade;
    float courses=(1.0-smoothstep(0.025,0.045,fract(vFacade.y/.42)))*masonry*vWall;
    diffuseColor.rgb*=1.0-0.065*courses;
    float coastal=step(3.5,vStyle.z)*(1.0-shuttered), tallFins=step(2.5,vStyle.z)*(1.0-coastal)*(1.0-shuttered);
    float floorBand=(1.0-smoothstep(0.025,0.065,cell.y))*vWall;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.15,floorBand*.45);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.62,0.59,0.52),max(0.0,frame)*.66);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.035,.032),reveal*.86);
    // Generic Nairobi panes vary charcoal/bronze/olive, not a city-wide blue wash.
    // Other cities and named landmarks retain their separate appearance paths.
    vec3 glass=mix(vec3(${capital?'.050,.046,.037':'.028,.053,.061'}),vec3(${capital?'.18,.16,.12':'.12,.20,.22'}),variation*.75);
    glass+=vec3(${capital?'.052,.050,.042':'.045,.060,.064'})*smoothstep(.2,.8,cell.y);
    ${capital?`glass=mix(glass,vec3(.060,.085,.080),step(.66,vStyle.w)*.50);
    float curtain=step(2.5,vStyle.z)*(1.0-step(3.5,vStyle.z));
    glass=mix(glass,mix(vec3(.028,.053,.061),vec3(.12,.20,.22),variation*.75)+vec3(.045,.060,.064)*smoothstep(.2,.8,cell.y),curtain);`:''}
    glass=mix(glass,vec3(.27,.265,.22),step(.88,variation)*.55);
    float mullion=(1.0-smoothstep(.008,.022,abs(cell.x-.5)))*commercial;
    glass=mix(glass,vec3(.20,.22,.21),mullion*.8);
    diffuseColor.rgb=mix(diffuseColor.rgb,glass,pane);
    // Batch42: split timber panels / louvered upper shutters. Generic aesthetic
    // only: no historic-building classification, relief or source ring edits.
    float louverAA=max(fwidth(cell.y*14.0),.015);
    float louver=1.0-smoothstep(.18-louverAA,.18+louverAA,fract(cell.y*14.0));
    float upperShutter=smoothstep(.48,.52,cell.y);
    vec3 timber=mix(vec3(.115,.073,.040),vec3(.065,.14,.12),step(.5,vStyle.w));
    timber*=.86+.18*upperShutter+.20*louver*upperShutter*fineFade;
    float meeting=1.0-smoothstep(.009,.022,abs(cell.x-.5));
    timber*=1.0-.46*meeting;
    diffuseColor.rgb=mix(diffuseColor.rgb,timber,pane*shuttered);
    float shutterHead=auraBox(cell,vec2(lo.x-.045,hi.y),vec2(hi.x+.045,hi.y+.045),aa)*facadeMask*shuttered;
    diffuseColor.rgb*=1.0-.20*shutterHead;
    float sill=auraBox(cell,vec2(lo.x-.04,lo.y-.05),vec2(hi.x+.04,lo.y-.012),aa)*facadeMask;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.41,.35),sill*.48);
    float coastalBand=(1.0-smoothstep(.07,.13,cell.y))*coastal*vWall;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.53,.43),coastalBand*.7);
    float verticalFin=(1.0-smoothstep(.025,.065,cell.x))*tallFins*vWall;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.47,.45),verticalFin*.85);
    float roofBand=smoothstep(vSourceHeight-.3,vSourceHeight-.18,vFacade.y)*vWall;
    diffuseColor.rgb*=1.0-roofBand*.13;
    float base=(1.0-smoothstep(.15,.7,vFacade.y))*vWall;
    float weather=(1.0-smoothstep(.3,2.0,vFacade.y))*auraNoise(vec2(vFacade.x*.55,vStyle.w*55.0))*vWall;
    diffuseColor.rgb*=1.0-base*.19-weather*.07;
    float roofJoint=(1.0-smoothstep(.008,.018,min(fract(vFacade.x/2.4),fract(vFacade.y/2.4))))*(1.0-vWall);
    diffuseColor.rgb*=1.0-roofJoint*.045;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor+0.04*(plaster-.5),.65,1.0),.30,pane*(1.0-shuttered));');
  };
  m.customProgramCacheKey=()=> 'aura-city-architecture43-varied-'+(city||'default');return m;
 }
 // Composable hook for the already accepted Mombasa road meshes only. Nairobi
 // uses the shared road_surface.js finish (including its reversible wetness).
 const roadKinds=new Set(['estimated-arterial-cross-section','estimated-local-cross-section','estimated-tertiary-cross-section','batched-estimated-source-residential','welded-source-closed-strip','batched-source-link-strips','batched-partial-original-node-road-work']);
 function decodeRoots(roots){const seen=new Set();for(const root of roots)root?.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.color&&!seen.has(m)){seen.add(m);if(!m.userData.scene38Decoded&&!m.userData.cityLinearColor&&m.userData.colorEncoding!=='srgb-decoded'){m.color.convertSRGBToLinear();m.userData.scene38Decoded=true;}}});}
 function finishRoads(T,roots){
  const seen=new Set();let meshes=0;
  for(const root of roots)root?.traverse(o=>{if(!o.isMesh||!roadKinds.has(o.userData.kind))return;const g=o.geometry,count=g?.attributes.position?.count;if(!count||count%2)return;o.receiveShadow=true;
   if(!g.attributes.auraRoadEdge){const edges=new Float32Array(count);for(let i=0;i<count;i++)edges[i]=i%2?1:-1;g.setAttribute('auraRoadEdge',new T.Float32BufferAttribute(edges,1));}meshes++;
   for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.isMeshStandardMaterial&&!seen.has(m)){
    seen.add(m);if(m.userData.architecture39Road)continue;m.userData.architecture39Road=true;m.userData.appearance='generic-road-aggregate-not-surveyed';m.extensions={...m.extensions,derivatives:true};
    const previous=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey.bind(m),previousKey=key();
    m.onBeforeCompile=shader=>{previous(shader);
     shader.vertexShader='attribute float auraRoadEdge; varying float vAuraEdge; varying vec3 vAuraRoad;\n'+shader.vertexShader;
     shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvAuraRoad=(modelMatrix*vec4(transformed,1.0)).xyz;vAuraEdge=auraRoadEdge;');
     shader.fragmentShader='varying float vAuraEdge; varying vec3 vAuraRoad;\n'+noise+shader.fragmentShader;
     shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float broad=auraNoise(vAuraRoad.xz*.17), aggregate=auraHash(floor(vAuraRoad.xz*72.0));
      float fade=1.0-smoothstep(.02,.12,max(fwidth(vAuraRoad.x),fwidth(vAuraRoad.z)));
      float dust=smoothstep(.70,1.0,abs(vAuraEdge));
      diffuseColor.rgb*=.91+.12*broad+(aggregate-.5)*.24*fade;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,1.06,.94),dust*.48);`);
     shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.045*(broad-.5)+.04*dust,.65,1.0);');};
    m.customProgramCacheKey=()=>previousKey+'-city-road39';m.needsUpdate=true;
   }
  });return {meshes,materials:seen.size,geometryModified:false};
 }
 const api={natural,wallUV,style,color,facadeMaterial,decodeRoots,finishRoads};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCityAppearance=api;
})(typeof globalThis!=='undefined'?globalThis:this);
