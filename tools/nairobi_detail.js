/* Source-bound Nairobi presentation. No graph edits, remote imagery, guessed
 * landmark coordinates or factory parcel. Geometric ornament is an abstraction.
 */
(function(root){
 'use strict';
 const G=typeof module!=='undefined'&&module.exports?require('./world_geometry.js'):root.AuraWorldGeometry;
 const nightUniform={value:0},wetUniform={value:0};
 function setWeather(wetness=0){wetUniform.value=Number.isFinite(wetness)?Math.max(0,Math.min(1,wetness)):0;return wetUniform.value;}
 function setNight(dark){
  const t=Math.max(0,Math.min(1,((Number.isFinite(dark)?dark:0)-0.12)/0.65));
  nightUniform.value=t*t*(3-2*t);return nightUniform.value;
 }
 function nightShader(shader,mask,position,flavour='amber'){
  // Authored glow swatches are display sRGB; totalEmissiveRadiance is linear
  // (docs/research/city_color_scheme.md). Decode once at compile time so each
  // flavour's effect keeps its authored hue.
  const srgb1=v=>{v=Math.max(0,Math.min(1,v));return v<=0.04045?(v/12.92):Math.pow((v+0.055)/1.055,2.4);};
  const lit=([r,g,b])=>[r,g,b].map(v=>srgb1(v).toFixed(6)).join(',');
  const colors={amber:lit([1.0,0.69,0.37]),ivory:lit([1.0,0.90,0.72]),cool:lit([0.62,0.79,1.0]),teal:lit([0.45,0.91,0.83])};
  const color=colors[flavour]||colors.amber;
  shader.uniforms.uNairobiNight=nightUniform;
  shader.fragmentShader='uniform float uNairobiNight;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   // Stable per-window occupancy; no random flickering or whole-wall emission.
   float occupied=step(0.60,fract(sin(dot(floor(${position}*vec3(0.22,0.27,0.22)),vec3(12.9898,78.233,37.719)))*43758.5453));
   totalEmissiveRadiance+=mix(vec3(${color}),vec3(${lit([1.0,0.85,0.63])}),0.22*fract(${position}.y*0.291))*${mask}*occupied*uNairobiNight*0.5;`);
 }
 // Authored hex/CSS swatches are sRGB. Three r128 numeric colors are otherwise
 // interpreted as linear radiance, washing broad city surfaces towards white.
 function linearMaterial(mat){
  if(mat?.color&&!mat.userData.cityLinearColor){mat.color.convertSRGBToLinear();mat.userData.cityLinearColor=true;}
  return mat;
 }
 function datumMaterial(THREE){
  const mat=linearMaterial(new THREE.MeshStandardMaterial({color:0x545852,roughness:1,metalness:0}));
  mat.userData.appearance='artistic-neutral-urban-datum-not-landcover';mat.extensions={derivatives:true};
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vDatumP;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvDatumP=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vDatumP;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float mineral=sin(vDatumP.x*0.021+sin(vDatumP.z*0.017))*sin(vDatumP.z*0.033);
    float grit=fract(sin(dot(floor(vDatumP.xz*32.0),vec2(12.9898,78.233)))*43758.5453);
    float detailFade=1.0-smoothstep(0.025,0.12,max(fwidth(vDatumP.x),fwidth(vDatumP.z)));
    diffuseColor.rgb*=0.94+0.04*mineral+(grit-0.5)*0.10*detailFade;`);
  };
  mat.customProgramCacheKey=()=> 'aura-neutral-datum-v1';return mat;
 }
 // Artistic fallback swatches, not surveyed facade colours. Stable source-ID
 // hashing avoids striping by iteration order and stays bounded for material reuse.
 const buildingPalette=Object.freeze(['#d4c5a3','#bb9c79','#b27860','#c4aa70','#9eaa8c','#c7b8a5','#ae9990','#d5d0bf','#938778','#b7b99e','#c5aa9b','#a7a69b']);
 function buildingAppearance(source={},metadata={}){
  const tags=source.tags||source.source?.tags||{};
  const tagged=tags['building:colour']||tags['building:color'];
  let seed=2166136261;
  for(const c of String(source.sourceId||''))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
  const special=metadata.style&&metadata.style!=='city';
  const colour=tagged||(metadata.colorStatus==='source-tag-unverified'||special?metadata.color:null);
  const glass=tags['building:material']==='glass'&&!special;
  return {...metadata,style:special?metadata.style:glass?'tower':'city',
   color:colour||(glass?'#5a787b':buildingPalette[seed%buildingPalette.length]),
   colorStatus:tagged?'source-tag-unverified':colour?metadata.colorStatus||'authored-profile':'artistic-palette',
   lightFlavour:metadata.lightFlavour||'amber'};
 }
 function facadeKey(style={}){
  const kind=style.style||'city';
  const pitch=Number.isFinite(style.storeyM)?Math.max(2,Math.min(6,style.storeyM)):kind==='afya'?3.2:kind==='heritage'?4.8:3.4;
  // Geometry/provenance IDs must never turn a shared appearance into one
  // GPU material per building. Match the shader's own precision and defaults.
  return JSON.stringify([kind,style.color||'#b1aaa0',pitch.toFixed(6),style.lightFlavour||'amber']);
 }
 function facadeMaterial(THREE,style={}){
  const kind=style.style||'city',heritage=kind==='heritage',stone=kind==='stone',afya=kind==='afya',glass=['tower','times','coop','anniversary','hospital'].includes(kind),mall=kind==='mall',farmers=kind==='farmers';
  const masonry=kind==='city'||kind==='southern-source';
  const storey=Number.isFinite(style.storeyM)?Math.max(2,Math.min(6,style.storeyM)):afya?3.2:heritage?4.8:3.4;
  const bay=afya?1.45:farmers?2.8:mall?2.3:kind==='coop'?1.25:heritage?3.4:glass?1.7:2.7;
  const mat=new THREE.MeshStandardMaterial({color:style.color||'#b1aaa0',roughness:glass?0.48:0.86,metalness:glass?0.2:0.025});
  linearMaterial(mat);mat.extensions={derivatives:true};
  mat.onBeforeCompile=shader=>{
   shader.uniforms=shader.uniforms||{};shader.uniforms.uNairobiWet=wetUniform;
   shader.fragmentShader='uniform float uNairobiWet;\n'+shader.fragmentShader;
   shader.vertexShader='attribute vec2 facadeUV; varying vec2 vFacadeUV; varying vec3 vCityPosition;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvFacadeUV=facadeUV; vCityPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader='varying vec2 vFacadeUV; varying vec3 vCityPosition;\nvec3 citySRGB(vec3 c){return mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),c));}\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    // Original procedural materials, not a photograph or measured elevation.
    // Edge-distance UVs are in metres, so diagonal source walls do not stretch.
    float course=fract(vFacadeUV.y/${storey.toFixed(6)});
    float bay=fract(vFacadeUV.x/${bay.toFixed(6)});
    float cityWindow=step(${glass?'0.08':mall?'0.24':masonry?'0.28':'0.23'},course)*(1.0-step(${glass?'0.94':heritage?'0.86':masonry?'0.76':'0.82'},course))*step(${afya?'0.19':farmers?'0.20':glass?'0.035':masonry?'0.20':'0.14'},bay)*(1.0-step(${afya?'0.81':farmers?'0.80':glass?'0.965':masonry?'0.80':'0.86'},bay));
    float edgeShade=smoothstep(0.12,0.27,bay)*(1.0-smoothstep(0.74,0.89,bay));
    float grain=fract(sin(dot(floor(vCityPosition*23.0),vec3(12.9898,78.233,37.719)))*43758.5453);
    float facadeGrainFade=1.0-smoothstep(.02,.12,max(length(dFdx(vCityPosition)),length(dFdy(vCityPosition))));
    diffuseColor.rgb*=.995+(grain-.5)*.07*facadeGrainFade;
    ${stone?`float masonry=1.0-smoothstep(0.018,0.048,fract(vFacadeUV.y/0.38));
    float arch=step(pow((bay-0.5)/0.34,2.0),max(0.0,(0.92-course)*3.2));
    cityWindow*=arch; diffuseColor.rgb*=1.0-0.13*masonry;`:''}
    ${kind==='hospital'?`// Reference-informed ACP/glazing swatch, not a hospital elevation survey.
    float acp=max(step(0.80,fract(vFacadeUV.x/9.0)),1.0-step(0.16,course));
    cityWindow*=1.0-acp;diffuseColor.rgb=mix(citySRGB(vec3(0.73,0.70,0.62)),citySRGB(vec3(0.83,0.81,0.74)),acp);`:''}
    ${kind==='core-louver'?`cityWindow=0.0; float louver=step(0.35,fract(vFacadeUV.x/0.22)); diffuseColor.rgb*=0.62+0.38*louver;`:''}
    ${afya?`// Mint piers and pale horizontal floor bands, dark green glazing.
    float band=1.0-smoothstep(0.15,0.19,course);
    diffuseColor.rgb=mix(diffuseColor.rgb,citySRGB(vec3(0.70,0.86,0.71)),band*0.62);`:''}
    ${mall?`// Rounded plan comes from the ring, not an invented cylinder.
    float fascia=1.0-smoothstep(0.12,0.19,course);
    diffuseColor.rgb=mix(diffuseColor.rgb,citySRGB(vec3(0.78,0.80,0.74)),fascia*0.75);`:''}
    vec3 glassColor=vec3(${afya?'0.075,0.22,0.16':kind==='coop'?'0.075,0.16,0.19':kind==='times'?'0.12,0.22,0.24':kind==='hospital'?'0.30,0.43,0.48':masonry?'0.24,0.235,0.22':'0.22,0.30,0.34'});
    float pane=fract(sin(dot(floor(vFacadeUV/vec2(${bay.toFixed(6)},${storey.toFixed(6)})),vec2(37.719,12.9898)))*43758.5453);
    // Neutral/dusty panes on masonry; deliberate glass landmarks retain cool reflections.
    glassColor=mix(glassColor,vec3(${masonry?'0.43,0.42,0.38':'0.29,0.40,0.45'}),${glass?'0.34':'0.14'}*smoothstep(0.0,100.0,vFacadeUV.y));
    glassColor=citySRGB(glassColor*1.35)*(0.82+pane*0.34);
    diffuseColor.rgb=mix(diffuseColor.rgb,glassColor,cityWindow);
    diffuseColor.rgb*=1.0-${farmers?'0.40':heritage?'0.30':'0.15'}*cityWindow*(1.0-edgeShade);
    float sill=step(0.15,course)*(1.0-step(0.23,course));
    diffuseColor.rgb*=1.0-sill*${farmers?'0.30':'0.12'};
    // Modest exposure/damp variation, not a claim of mapped cracks or openings.
    float mineral=sin(vFacadeUV.x*0.72+sin(vFacadeUV.y*0.29));
    float splash=(1.0-smoothstep(0.1,1.7,vFacadeUV.y))*(0.5+0.5*sin(vFacadeUV.x*2.3));
    diffuseColor.rgb*=0.96+0.035*mineral-0.10*splash;
    // Visual mineral-wall dampness only. Glazing/night occupancy stay distinct.
    float wallDamp=uNairobiWet*(1.0-cityWindow)*(.045+.055*splash);
    diffuseColor.rgb*=1.0-wallDamp;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor-uNairobiWet*.08,${glass?'0.27':'0.40'},cityWindow);`);
   nightShader(shader,'cityWindow','vCityPosition',style.lightFlavour);
  };
  mat.customProgramCacheKey=()=> 'nairobi-facade-v7-masonry-'+kind+'-'+storey.toFixed(6)+'-'+(style.lightFlavour||'amber');return mat;
 }
 function center(ring){return ring.reduce((a,p)=>[a[0]+p[0]/ring.length,a[1]+p[1]/ring.length],[0,0]);}
 function polygon(THREE,ring,material,height){
  const shape=new THREE.Shape();ring.forEach((p,i)=>i?shape.lineTo(...p):shape.moveTo(...p));shape.closePath();
  const geometry=new THREE.ShapeGeometry(shape),uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/4,uv.getY(i)/4);
  const mesh=new THREE.Mesh(geometry,material);mesh.rotation.x=-Math.PI/2;mesh.position.y=height;mesh.receiveShadow=true;
  return mesh;
 }
 function pathGeometry(THREE,points,width,height=0.012){
  if(!Number.isFinite(width)||width<0.5||width>12||points.length<2)throw Error('Invalid footway');
  const pts=G.resample(points,4),pos=[],uv=[],indices=[];
  for(let i=0;i<pts.length;i++){
   const f=G.frame(pts,i),p=pts[i];
   for(const side of [1,-1]){pos.push(p[0]+side*f.x*width/2,height,-p[1]-side*f.y*width/2);uv.push(side*width/8,p[2]/4);}
   if(i+1<pts.length){const a=2*i;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();return geo;
 }
 function trimRoadOverlap(THREE,mesh,allow){
  mesh.updateMatrixWorld(true);
  const geo=mesh.geometry,pos=geo.attributes.position,indices=geo.index,keep=[];
  const count=indices?indices.count:pos.count;
  for(let i=0;i<count;i+=3){
   const ids=[0,1,2].map(k=>indices?indices.getX(i+k):i+k);
   const p=ids.map(id=>new THREE.Vector3().fromBufferAttribute(pos,id).applyMatrix4(mesh.matrixWorld));
   const samples=[...p,p[0].clone().add(p[1]).multiplyScalar(0.5),p[1].clone().add(p[2]).multiplyScalar(0.5),p[2].clone().add(p[0]).multiplyScalar(0.5),p[0].clone().add(p[1]).add(p[2]).multiplyScalar(1/3)];
   if(samples.every(v=>allow(v.x,-v.z)))keep.push(...ids);
  }
  geo.setIndex(keep);
 }
 function artisticApron(THREE,{width,depth,x,north,y,yaw,material,allow}){
  if(![width,depth,x,north,y,yaw].every(Number.isFinite)||width<=0||depth<=0||width>200||depth>200||typeof allow!=='function')throw Error('Invalid artistic apron');
  const geometry=new THREE.PlaneGeometry(width,depth,Math.ceil(width),Math.ceil(depth));geometry.rotateX(-Math.PI/2);
  const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,-north);mesh.rotation.y=yaw;
  trimRoadOverlap(THREE,mesh,allow);mesh.receiveShadow=true;
  mesh.userData={type:'artisticApron',geolocated:false,collision:false,appearance:'clipped-away-from-source-roads'};return mesh;
 }
 function pavingMaterial(THREE,map,color,{pattern='slab'}={}){
  const mat=new THREE.MeshStandardMaterial({map:map||null,color,roughness:0.96});
  linearMaterial(mat);mat.userData.pavingPattern=pattern;mat.userData.baseColor=mat.color.clone();
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vPaving;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvPaving=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vPaving;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    // Fine original running-bond joints, strictly appearance-only. No invented kerbs/ramps.
    float row=floor(vPaving.z/${pattern==='blocks'?'0.10':'0.40'});
    vec2 tile=vec2(fract(vPaving.x/${pattern==='blocks'?'0.20':'0.80'}+mod(row,2.0)*0.5),fract(vPaving.z/${pattern==='blocks'?'0.10':'0.40'}));
    vec2 seam=smoothstep(vec2(0.015),vec2(0.045),tile)*(1.0-smoothstep(vec2(0.955),vec2(0.985),tile));
    float joint=${pattern==='neutral'?'1.0':'seam.x*seam.y'};
    float block=fract(sin(dot(${pattern==='neutral'?'floor(vPaving.xz*45.0)':`vec2(floor(vPaving.x/${pattern==='blocks'?'0.20':'0.80'}+mod(row,2.0)*0.5),row)`},vec2(12.9898,78.233)))*43758.5453);
    diffuseColor.rgb*=mix(0.65,0.94+0.10*block,joint);`);
  };
  mat.customProgramCacheKey=()=> 'nairobi-paving-v2-'+pattern;return mat;
 }
 function createGround(THREE,presentation,maps={},allow=()=>true){
  const group=new THREE.Group();group.name='Source CBD public realm';
  const paving=pavingMaterial(THREE,maps.paving,0xb6b0a3,{pattern:'blocks'});
  const unknown=pavingMaterial(THREE,null,0xa6aaa4,{pattern:'neutral'});
  const asphalt=pavingMaterial(THREE,null,0x6f746e,{pattern:'neutral'}),dirt=pavingMaterial(THREE,null,0x9d8970,{pattern:'neutral'});
  group.userData.surfaceMaterials=[paving,unknown,asphalt,dirt];
  const grass=linearMaterial(new THREE.MeshStandardMaterial({map:maps.grass||null,color:0x81976c,roughness:1}));
  for(const p of presentation.greens||[]){const m=polygon(THREE,p.points,grass,-0.035);m.userData={type:'sourceGreen',sourceId:p.sourceId};group.add(m);}
  for(const p of presentation.footways||[]){
   const material=p.surface==='paving_stones'?paving:p.surface==='asphalt'?asphalt:p.surface==='dirt'?dirt:unknown;
   const m=p.area?polygon(THREE,p.points,material,0.012):new THREE.Mesh(pathGeometry(THREE,p.points,p.widthM),material);
   trimRoadOverlap(THREE,m,allow);
   m.receiveShadow=true;m.userData={type:'sourceFootway',sourceId:p.sourceId,widthStatus:p.widthStatus};group.add(m);
  }
  return group;
 }
 function updatePublicRealm(group,wetness=0){
  const w=Number.isFinite(wetness)?Math.max(0,Math.min(1,wetness)):0;
  for(const mat of group?.userData.surfaceMaterials||[]){mat.roughness=0.96-w*0.24;mat.color.copy(mat.userData.baseColor).multiplyScalar(1-w*0.16);}
 }
 function kiccMaterial(THREE,c){
  const mat=linearMaterial(new THREE.MeshStandardMaterial({color:0xb67c59,roughness:0.82,metalness:0.04}));
  // Physical-height window bands, not generic horizontal UVs on an irregular ring.
  // Storey rhythm and mullion spacing are authored visual tuning, not measured elevations.
  mat.extensions={derivatives:true};
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vNairobiPosition;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvNairobiPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vNairobiPosition;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 offset=vNairobiPosition.xz-vec2(${c[0].toFixed(6)},${(-c[1]).toFixed(6)});
    float course=fract(vNairobiPosition.y/3.5);
    float bay=fract((atan(offset.y,offset.x)/6.2831853+0.5)*32.0);
    vec2 bandAA=max(fwidth(vec2(course,bay)),vec2(.001));
    // Continuous shaded ribbon glazing behind broad terracotta floor lips.
    float windowMask=smoothstep(.29-bandAA.x,.29+bandAA.x,course)*(1.0-smoothstep(.78-bandAA.x,.78+bandAA.x,course));
    windowMask*=smoothstep(.04-bandAA.y,.04+bandAA.y,bay)*(1.0-smoothstep(.96-bandAA.y,.96+bandAA.y,bay));
    float terracotta=sin(vNairobiPosition.y*1.7+sin(bay*6.2831853))*.018;
    diffuseColor.rgb*=.97+terracotta;
    float fluteShade=.83+.17*sin(bay*3.14159265);
    diffuseColor.rgb*=fluteShade;
    float underLip=smoothstep(.20,.28,course)*(1.0-smoothstep(.28,.37,course));
    diffuseColor.rgb*=1.0-.32*underLip;
    float lipEdge=1.0-smoothstep(.055,.10,course);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.30,.16),lipEdge*.45);
    vec3 kiccGlass=mix(vec3(.025,.045,.047),vec3(.085,.13,.14),smoothstep(0.0,105.0,vNairobiPosition.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,kiccGlass,windowMask*.96);`);
   nightShader(shader,'windowMask','vNairobiPosition');
  };
  mat.customProgramCacheKey=()=> 'nairobi-kicc-terracotta-lips-v4';return mat;
 }
 // Project onto axes taken from the source's longest edge, never a guessed bearing.
 function timesMaterial(THREE,source){
  const c=center(source.footprint);let u=[1,0],longest=0;
  for(let i=0;i<source.footprint.length;i++){const a=source.footprint[i],b=source.footprint[(i+1)%source.footprint.length],dx=b[0]-a[0],dz=-(b[1]-a[1]),d=Math.hypot(dx,dz);if(d>longest){longest=d;u=[dx/d,dz/d];}}
  const v=[-u[1],u[0]],project=p=>[(p[0]-c[0])*u[0]+(-p[1]+c[1])*u[1],(p[0]-c[0])*v[0]+(-p[1]+c[1])*v[1]],points=source.footprint.map(project),bounds=[0,1].map(i=>[Math.min(...points.map(p=>p[i])),Math.max(...points.map(p=>p[i]))]),m=linearMaterial(new THREE.MeshStandardMaterial({color:0xc9c4b6,roughness:.83,metalness:.02}));
  m.extensions={derivatives:true};m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vTimesP; varying vec2 vTimesN;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vec3 timesWorld=(modelMatrix*vec4(transformed,1.0)).xyz;
    vec2 timesOffset=timesWorld.xz-vec2(${c[0].toFixed(6)},${(-c[1]).toFixed(6)});
    vTimesP=vec3(dot(timesOffset,vec2(${u.map(n=>n.toFixed(9)).join(',')})),timesWorld.y,dot(timesOffset,vec2(${v.map(n=>n.toFixed(9)).join(',')})));
    vec2 timesNormal=(modelMatrix*vec4(normal,0.0)).xz;
    vTimesN=vec2(dot(timesNormal,vec2(${u.map(n=>n.toFixed(9)).join(',')})),dot(timesNormal,vec2(${v.map(n=>n.toFixed(9)).join(',')})));`);
   shader.fragmentShader='varying vec3 vTimesP; varying vec2 vTimesN;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 timesPlan=(vTimesP.xz-vec2(${bounds.map(b=>b[0].toFixed(6)).join(',')}))/vec2(${bounds.map(b=>Math.max(.1,b[1]-b[0]).toFixed(6)).join(',')});
    float timesU=mix(timesPlan.x,timesPlan.y,step(abs(vTimesN.y),abs(vTimesN.x)));
    float timesCourse=fract(vTimesP.y/${(source.heightM/35).toFixed(6)});
    float timesCenter=1.0-smoothstep(.125,.14,abs(timesU-.5));
    float timesSlits=(1.0-smoothstep(.018,.026,abs(timesU-.10)))+(1.0-smoothstep(.018,.026,abs(timesU-.90)));
    float timesWindow=clamp(timesCenter+timesSlits,0.0,1.0)*step(.13,timesCourse)*(1.0-step(.91,timesCourse));
    float timesMullion=1.0-smoothstep(.025,.055,fract(timesU*42.0));
    timesWindow*=1.0-timesMullion*.85;
    float timesCrown=step(${(source.heightM-6).toFixed(6)},vTimesP.y);
    timesWindow*=1.0-timesCrown;
    diffuseColor.rgb*=.96+.025*sin(vTimesP.y*3.0);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.075,.078),timesWindow*.96);
    diffuseColor.rgb*=1.0-.16*timesCrown*(1.0-step(.16,fract(vTimesP.y/1.6)));`);
   nightShader(shader,'timesWindow','vTimesP','ivory');
  };m.customProgramCacheKey=()=> 'times41-source-piers-'+source.sourceId+'-'+source.heightM;return m;
 }
 function partMaterial(THREE,part){
  const course=part.heightM/Math.max(1,part.levels||part.heightM/3.6);
  return facadeMaterial(THREE,{color:part.color,style:'tower',storeyM:course,lightFlavour:'ivory'});
 }
 function roofGeometry(THREE,ring,base,rise){
  const c=center(ring),pos=[];
  for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length];
   pos.push(a[0],base,-a[1],b[0],base,-b[1],c[0],base+rise,-c[1]);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();return geo;
 }
 function createLandmark(THREE,source,entry,prism){
  if(!source||source.sourceId!==entry.sourceId)return null;
  const group=new THREE.Group();group.userData={type:'nairobiLandmark',sourceId:source.sourceId,name:entry.name,status:entry.status};
  const c=center(source.footprint),grey=new THREE.MeshStandardMaterial({color:0x6c6c65,roughness:0.9,side:THREE.DoubleSide});
  if(entry.profile==='kicc-tower'){
   const body={...source,heightM:source.heightM-6};
   group.add(prism(THREE,body,c,grey,kiccMaterial(THREE,c)));
   // A recessed dark neck and layered roof disc, never outside the source ring.
   let radius=Infinity;
   for(let i=0;i<source.footprint.length;i++){
    const a=source.footprint[i],b=source.footprint[(i+1)%source.footprint.length];
    const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
    const u=d?Math.max(0,Math.min(1,((c[0]-a[0])*dx+(c[1]-a[1])*dy)/d)):0;
    radius=Math.min(radius,Math.hypot(c[0]-a[0]-u*dx,c[1]-a[1]-u*dy));
   }
   const neck=linearMaterial(new THREE.MeshStandardMaterial({color:0x344846,roughness:.4,metalness:.15}));
   const rim=linearMaterial(new THREE.MeshStandardMaterial({color:0xc0b69b,roughness:.82}));
   for(const [offset,h,top,bottom,mat]of [[-5.5,3,.84,.84,neck],[-3,2,.99,.84,grey],[-1.3,1.4,.98,.98,grey],[-.3,.6,.99,.99,rim]]){
    const crown=new THREE.Mesh(new THREE.CylinderGeometry(radius*top,radius*bottom,h,64),mat);
    crown.position.set(c[0],source.heightM+offset,-c[1]);crown.userData.type='kiccLayeredCrown';group.add(crown);
   }
   group.userData.envelopeStatus='source-ring-height-retained-authored-inset-crown';
  }else if(entry.profile==='kicc-amphitheatre'){
   group.add(prism(THREE,source,c,grey,new THREE.MeshStandardMaterial({color:0xa79780,roughness:0.9})));
   const roof=new THREE.Mesh(roofGeometry(THREE,source.footprint,source.heightM,entry.roofHeightM),grey);
   roof.userData.type='sourceConicalRoof';group.add(roof);
   const apex=center(source.footprint);
   for(const p of source.footprint){
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([
     new THREE.Vector3(p[0],source.heightM+0.04,-p[1]),
     new THREE.Vector3(apex[0],source.heightM+entry.roofHeightM+0.04,-apex[1])]),new THREE.LineBasicMaterial({color:0xaaa79b}));
    group.add(line);
   }
  }else if(entry.profile==='mcmillan-library'){
   const edge=entry.frontEdge||[],a=source.footprint[edge[0]],b=source.footprint[edge[1]];
   if(!a||!b)return null;
   const dx=b[0]-a[0],dn=b[1]-a[1],length=Math.hypot(dx,dn),ux=dx/length,un=dn/length;
   if(length<12)return null;
   const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
   let nx=-un,nn=ux;
   if((c[0]-mid[0])*nx+(c[1]-mid[1])*nn<0){nx=-nx;nn=-nn;}
   const ring=source.footprint.map(p=>p.slice());
   for(const [j,i] of edge.entries()){const along=j===0?0.4:-0.4;ring[i][0]+=nx*2.5+ux*along;ring[i][1]+=nn*2.5+un*along;}
   const stone=facadeMaterial(THREE,{color:'#c4b8a0',style:'heritage'});
   const trim=new THREE.MeshStandardMaterial({color:0xccc1a9,roughness:0.92});
   const granite=new THREE.MeshStandardMaterial({color:0x8d887f,roughness:0.8});
   group.add(prism(THREE,{...source,footprint:ring,heightM:source.heightM-0.8},center(ring),grey,stone));
   // Flat source-ring cornice: same plan envelope, no invented site extension.
   const cap=prism(THREE,{...source,heightM:0.8},c,trim,trim);cap.position.y=source.heightM-0.8;group.add(cap);
   const put=(geometry,material,along,inset,y,type)=>{
    const m=new THREE.Mesh(geometry,material);m.position.set(a[0]+ux*along+nx*inset,y,-a[1]-un*along-nn*inset);
    m.rotation.y=Math.atan2(un,ux);m.userData.type=type;group.add(m);return m;
   };
   const columnHeight=source.heightM-1.5;
   for(let i=0;i<6;i++){
    const along=1.7+(length-3.4)*i/5;
    put(new THREE.CylinderGeometry(0.36,0.44,columnHeight,16),granite,along,0.85,0.4+columnHeight/2,'libraryColumn');
    for(const y of [0.43,source.heightM-1.02])put(new THREE.BoxGeometry(1,0.3,1),trim,along,0.85,y,'libraryCapital');
   }
   for(let i=0;i<3;i++)put(new THREE.BoxGeometry(length-0.3,0.12,2.4-i*0.55),trim,length/2,1.3+i*0.275,0.06+i*0.12,'libraryStep');
  }else if(['heritage-stone','heritage-gallery','civic-stone'].includes(entry.profile)){
   const gallery=entry.profile==='heritage-gallery',civic=entry.profile==='civic-stone';
   const cap=new THREE.MeshStandardMaterial({color:gallery?0xa18c72:0xb9b8ab,roughness:0.92});
   const wall=facadeMaterial(THREE,{color:gallery?'#c5ac87':civic?'#bcbfb4':'#a5aaa8',style:'stone',lightFlavour:'amber'});
   // Entire original ring/envelope retained. Cornice sits inside the existing height.
   group.add(prism(THREE,{...source,heightM:source.heightM-0.55},c,cap,wall));
   const top=prism(THREE,{...source,heightM:0.55},c,cap,cap);top.position.y=source.heightM-0.55;group.add(top);
   group.userData.envelopeStatus='source-ring-inferred-height-no-guessed-tower';
  }else if(['afya-centre','national-archives','times-tower'].includes(entry.profile)){
   const archives=entry.profile==='national-archives',afya=entry.profile==='afya-centre';
   const roof=new THREE.MeshStandardMaterial({color:archives?0x4c853d:0x858d89,roughness:0.84});
   const wall=entry.profile==='times-tower'?timesMaterial(THREE,source):facadeMaterial(THREE,{color:afya?'#91d6a2':archives?'#dec88c':'#ccc7c4',style:afya?'afya':archives?'heritage':'times',storeyM:source.heightM/source.floors,lightFlavour:afya?'teal':archives?'amber':'ivory'});
   group.add(prism(THREE,source,c,roof,wall));
   // Horizontal recessed-looking bands rendered in shader; original ring/envelope unchanged.
   group.userData.envelopeStatus='exact-source-ring-height-unverified';
  }else if(['source-office','otc-mall','railway-station'].includes(entry.profile)){
   const mall=entry.profile==='otc-mall',station=entry.profile==='railway-station';
   const roof=new THREE.MeshStandardMaterial({color:station?0x736d64:0x888f89,roughness:0.87});
   const wall=facadeMaterial(THREE,{color:entry.artisticColor||'#c2bfb2',style:station?'heritage':mall?'mall':'city',storeyM:source.heightM/source.floors,lightFlavour:mall?'amber':'ivory'});
   group.add(prism(THREE,source,c,roof,wall));
   group.userData.envelopeStatus='exact-source-ring-height-unverified';
   group.userData.identityStatus=entry.identityStatus||'source-named';
  }else if(['hilton-tower','anniversary-tower','modernist-office'].includes(entry.profile)){
   const hilton=entry.profile==='hilton-tower',anniversary=entry.profile==='anniversary-tower';
   const trim=new THREE.MeshStandardMaterial({color:hilton?0xc9b692:0xbfc1bc,roughness:0.84});
   const wall=facadeMaterial(THREE,{color:hilton?'#c4b697':anniversary?'#a6b8c0':entry.artisticColor||'#b6afa1',style:hilton?'hilton':anniversary?'anniversary':'city',storeyM:source.heightM/source.floors,lightFlavour:hilton?'amber':'cool'});
   group.add(prism(THREE,{...source,heightM:source.heightM-0.8},c,trim,wall));
   const cap=prism(THREE,{...source,heightM:0.8},c,trim,trim);cap.position.y=source.heightM-0.8;group.add(cap);
   group.userData.envelopeStatus='exact-source-ring-height-unverified';
  }else if(entry.profile==='source-parts'){
   for(const part of entry.parts){
    const mat=partMaterial(THREE,part);
    const m=prism(THREE,part,center(part.footprint),grey,mat);m.userData.type='sourceLandmarkPart';group.add(m);
   }
  }else return null;
  group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)linearMaterial(m);}});return group;
 }
 // Original small procedural textures; no downloaded imagery or per-tree maps.
 function streetTexture(THREE,kind='bark'){
  const size=64,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=(y*size+x)*4,grain=GHash(x,y),fibre=Math.sin(x*1.7+Math.sin(y*0.09)*0.6);
   if(kind==='leaf'){
    let cover=0,vein=0;
    for(let row=0;row<3;row++)for(const side of [-1,1]){
     const cx=32+side*13,cy=12+row*20,dx=(x-cx)/13,dy=(y-cy-side*(x-cx)*0.35)/7;
     const edge=1-dx*dx-dy*dy;
     if(edge>0){cover=255;vein=Math.max(vein,Math.abs(dy)<0.09?1:0);}
    }
    data[i]=61+grain*25+vein*24;data[i+1]=96+grain*35+vein*14;data[i+2]=36+grain*17;data[i+3]=cover;
   }else{
    const v=0.72+0.17*fibre+0.11*grain;data[i]=112*v;data[i+1]=93*v;data[i+2]=72*v;data[i+3]=255;
   }
  }
  const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);t.wrapS=t.wrapT=kind==='leaf'?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;
  t.encoding=THREE.sRGBEncoding;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
 }
 function GHash(x,y){return ((Math.imul(x+17,374761393)^Math.imul(y+31,668265263))>>>0)/4294967295;}
 function streetMaterial(THREE,kind='concrete'){
  const metal=kind==='metal',mat=new THREE.MeshStandardMaterial({color:metal?0x758082:kind==='hedge'?0x567145:0x9d9b8d,roughness:metal?0.62:0.94,metalness:metal?0.55:0});
  mat.extensions={derivatives:true};mat.userData.appearance='generic-material-not-inspected-condition';
  mat.onBeforeCompile=shader=>{
   shader.uniforms=shader.uniforms||{};shader.uniforms.uStreetWet=wetUniform;
   shader.vertexShader='varying vec3 vStreetP; varying float vStreetVertical;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
vec4 streetWorld=vec4(transformed,1.0);
#ifdef USE_INSTANCING
streetWorld=instanceMatrix*streetWorld;
#endif
vStreetP=(modelMatrix*streetWorld).xyz;vStreetVertical=1.0-abs(normal.y);`);
   shader.fragmentShader='uniform float uStreetWet; varying vec3 vStreetP; varying float vStreetVertical;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float stipple=fract(sin(dot(floor(vStreetP*180.0),vec3(12.9898,78.233,37.719)))*43758.5453);
    float grainFade=1.0-smoothstep(.015,.10,max(length(dFdx(vStreetP)),length(dFdy(vStreetP))));
    float runoff=.5+.5*sin(vStreetP.x*3.7+sin(vStreetP.z*4.3)+sin(vStreetP.y*.12)*.15);
    float verticalFace=vStreetVertical;
    float patina=${metal?'0.035':'0.07'}*runoff*verticalFace;
    diffuseColor.rgb*=.98+(stipple-.5)*${metal?'0.07':'0.12'}*grainFade-patina;
    diffuseColor.rgb*=1.0-uStreetWet*${metal?'0.045':'0.13'}*(.65+.35*runoff);`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-uStreetWet*${metal?'0.14':'0.16'}+(stipple-.5)*.04*grainFade,.32,1.0);`);
  };
  linearMaterial(mat);mat.customProgramCacheKey=()=> 'nairobi-street-grain-v2-damp-'+kind;return mat;
 }
 function crownGeometry(THREE,low=false){
  const pos=[],uv=[],indices=[],colors=[],count=low?32:64;
  for(let i=0;i<count;i++){
   const y=1-2*(i+0.5)/count,r=Math.sqrt(1-y*y),a=i*2.399963;
   const radial=0.22+GHash(i,7)*0.52;
   const centre=new THREE.Vector3(Math.cos(a)*r*radial,y*0.72,Math.sin(a)*r*radial);
   const u=new THREE.Vector3(Math.cos(a*1.7),Math.sin(a)*0.6,Math.sin(a*1.7)).normalize();
   const v=new THREE.Vector3().crossVectors(u,new THREE.Vector3(Math.sin(a),0.9,Math.cos(a))).normalize(),start=pos.length/3;
   const size=0.20+GHash(i,13)*0.10;
   const tint=0.8+GHash(i,4)*0.2;
   for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const p=centre.clone().addScaledVector(u,sx*size).addScaledVector(v,sy*size);
    if(p.length()>0.97)p.setLength(0.97);
    pos.push(p.x,p.y,p.z);uv.push((sx+1)/2,(sy+1)/2);colors.push(tint,tint,tint);
   }indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 function foliageMaterial(THREE,texture,wind){
  const mat=new THREE.MeshStandardMaterial({map:texture,vertexColors:true,alphaTest:0.42,side:THREE.DoubleSide,roughness:0.93});
  mat.onBeforeCompile=shader=>{
   shader.uniforms.uStreetTime=wind.time;shader.uniforms.uStreetWind=wind.strength;shader.uniforms.uFoliageWet=wetUniform;
   shader.fragmentShader='uniform float uFoliageWet;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=1.0-.10*uFoliageWet;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=max(.6,roughnessFactor-.15*uFoliageWet);');
   shader.vertexShader='uniform float uStreetTime,uStreetWind;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float phase=position.z*8.0;
    #ifdef USE_INSTANCING
    phase+=instanceMatrix[3].x*0.17+instanceMatrix[3].z*0.11;
    #endif
    float rootWeight=pow(clamp((position.y+1.0)*0.5,0.0,1.0),2.0);
    transformed.x+=sin(uStreetTime*1.7+phase)*uStreetWind*0.025*rootWeight;
    transformed.z+=sin(uStreetTime*3.9+phase*1.3)*uStreetWind*0.012*rootWeight;`);
  };
  mat.customProgramCacheKey=()=> 'nairobi-source-leaf-flutter-v2-damp';return mat;
 }
 function fenceMaterial(THREE){
  const mat=new THREE.MeshStandardMaterial({color:0x77817d,metalness:0.55,roughness:0.66,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec2 vFenceM;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vFenceM=uv;
    #ifdef USE_INSTANCING
    vFenceM*=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
    #endif`);
   shader.fragmentShader='varying vec2 vFenceM;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 diamond=abs(fract(vec2(vFenceM.x+vFenceM.y,vFenceM.x-vFenceM.y)*6.0)-0.5);
    if(min(diamond.x,diamond.y)>0.055)discard;`);
  };
  mat.customProgramCacheKey=()=> 'nairobi-explicit-chain-link-v1';return mat;
 }
 function updateStreetscape(group,{dt=0,wind=0,moving=true}={}){
  const u=group?.userData.wind;if(!u||!moving)return;
  const step=Number.isFinite(dt)?Math.max(0,Math.min(0.1,dt)):0,target=Number.isFinite(wind)?Math.max(0,Math.min(1,wind)):0;
  u.time.value+=step;u.strength.value+=(target-u.strength.value)*(1-Math.exp(-step*3));
 }
 function createStreetscape(THREE,context,{low=false}={}){
  const group=new THREE.Group();group.name='Source Nairobi street context';
  const wind={time:{value:0},strength:{value:0}};
  group.userData={type:'sourceStreetscape',treeSources:[],boundarySources:[],collision:false,wind,physics:'visual-damped-wind-not-structural-or-contact'};
  const trees=context.trees||[],boundaries=context.boundaries||[];
  if(trees.length>400||boundaries.length>600)throw Error('Street context budget exceeded');
  const pieces={trunk:[],branch:[],crown:[],wall:[],fence:[],hedge:[],mesh:[]};
  const axis=new THREE.Vector3(0,1,0),q=new THREE.Quaternion();
  for(const t of trees){
   const [x,n]=t.position,h=t.heightM;
   if(![x,n,h].every(Number.isFinite)||h<0.4||h>30)throw Error('Invalid source tree');
   const trunk=Math.max(0.4,h*0.55),radius=Math.max(0.35,Math.min(2.2,h*0.25));
   pieces.trunk.push({p:[x,trunk/2,-n],s:[0.15,trunk,0.15],angle:0});
   pieces.crown.push({p:[x,h*0.72,-n],s:[radius,h*0.28,radius],angle:GHash(x,n)*6.28});
   for(let i=0;i<5;i++){
    const a=i*2.399963+GHash(x,n)*6.28,start=new THREE.Vector3(x,h*0.40,-n),end=new THREE.Vector3(x+Math.cos(a)*radius*0.64,h*(0.68+(i%2)*0.07),-n+Math.sin(a)*radius*0.64);
    const d=end.clone().sub(start);q.setFromUnitVectors(axis,d.clone().normalize());
    pieces.branch.push({p:start.add(end).multiplyScalar(0.5).toArray(),s:[0.045,d.length(),0.045],quaternion:q.clone()});
   }
   group.userData.treeSources.push(t.sourceId);
  }
  for(const b of boundaries){
   const [a,c]=b.points,h=b.heightM,length=Math.hypot(c[0]-a[0],c[1]-a[1]);
   if(![...a,...c,h].every(Number.isFinite)||h<=0||h>3||length<0.1||length>500)throw Error('Invalid source boundary');
   const angle=Math.atan2(c[1]-a[1],c[0]-a[0]);
   const put=(kind,u,y,w,height,d)=>pieces[kind].push({p:[a[0]+(c[0]-a[0])*u,y,-a[1]-(c[1]-a[1])*u],s:[w,height,d],angle});
   if(b.kind==='fence'){
    for(const y of [h*0.38,h*0.8])put('fence',0.5,y,length,0.06,0.06);
    const count=Math.ceil(length/4);
    for(let i=0;i<=count;i++)put('fence',i/Math.max(1,count),h/2,0.07,h,0.07);
    // Do not silently turn an unspecified/metal/stone fence into chain-link.
    if(b.fenceType==='chain_link')put('mesh',0.5,h/2,length,h,1);
   }else if(b.kind==='wall')put('wall',0.5,h/2,length,h,0.18);
   else if(b.kind==='hedge'){
    const count=Math.min(96,Math.ceil(length/0.85));
    const radius=length/count*(count===1?0.5:0.65);
    for(let i=0;i<count;i++){
     const centre=count===1?0.5:(radius+(length-2*radius)*i/(count-1))/length;
     put('hedge',centre,h/2,radius,h*(0.47+0.03*GHash(i,length)),0.21);
    }
   }else throw Error('Unsupported source boundary');
   group.userData.boundarySources.push(b.sourceId);
  }
  if(Object.values(pieces).reduce((n,a)=>n+a.length,0)>24000)throw Error('Street instance budget exceeded');
  const barkMap=streetTexture(THREE),leafMap=streetTexture(THREE,'leaf');
  const bark=new THREE.MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:0.025,roughness:0.98});
  const materials={trunk:bark,branch:bark,crown:foliageMaterial(THREE,leafMap,wind),wall:streetMaterial(THREE),fence:streetMaterial(THREE,'metal'),hedge:streetMaterial(THREE,'hedge'),mesh:fenceMaterial(THREE)};
  materials.hedge.map=leafMap;materials.hedge.bumpMap=leafMap;materials.hedge.bumpScale=0.012;
  materials.hedge.color.setHex(0xa0ac83).convertSRGBToLinear();
  const dummy=new THREE.Object3D();
  for(const [kind,items]of Object.entries(pieces)){
   if(!items.length)continue;
   const geometry=kind==='trunk'||kind==='branch'?new THREE.CylinderGeometry(kind==='trunk'?0.8:0.35,1,1,7):kind==='crown'?crownGeometry(THREE,low):kind==='hedge'?new THREE.SphereGeometry(1,8,6):kind==='mesh'?new THREE.PlaneGeometry(1,1):new THREE.BoxGeometry(1,1,1);
   const mesh=new THREE.InstancedMesh(geometry,materials[kind],items.length);
   items.forEach((item,i)=>{dummy.position.set(...item.p);dummy.scale.set(...item.s);if(item.quaternion)dummy.quaternion.copy(item.quaternion);else dummy.rotation.set(0,item.angle,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
   mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;mesh.receiveShadow=kind!=='mesh';mesh.castShadow=kind==='crown'||kind==='trunk'||kind==='branch';
   mesh.userData={type:'sourceContextInstances',kind,appearance:'artistic-not-surveyed'};group.add(mesh);
  }
  let disposed=false;
  group.userData.dispose=()=>{if(disposed)return;disposed=true;group.traverse(o=>o.geometry?.dispose());new Set(Object.values(materials)).forEach(m=>m.dispose());barkMap.dispose();leafMap.dispose();group.removeFromParent();};
  return group;
 }
 function createStreetStudy(THREE,study){
  const group=new THREE.Group();group.userData={type:'sourceStreetStudy',id:study.id,sourceIds:study.sourceIds};
  const pts=study.points;
  if(!pts?.length||pts.length>5000||pts.some(p=>p.length!==2||!p.every(Number.isFinite)))throw Error('Invalid source street study');
  const material=new THREE.LineBasicMaterial({color:0x7ce6e3,depthTest:true});
  const lines=pts.length>1?[pts]:[[[pts[0][0]-2,pts[0][1]],[pts[0][0]+2,pts[0][1]]],[[pts[0][0],pts[0][1]-2],[pts[0][0],pts[0][1]+2]]];
  for(const points of lines)group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(p[0],0.12,-p[1]))),material));
  return group;
 }
 function createNameTag(THREE,source,entry){
  if(typeof document==='undefined'||!source||source.sourceId!==entry.sourceId)return null;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=176;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  ctx.fillStyle='#0c2529';ctx.fillRect(0,0,1024,176);
  ctx.fillStyle=entry.profile==='afya-centre'?'#8ee5b3':'#e9c28a';ctx.fillRect(0,0,12,176);
  ctx.font='600 46px system-ui';ctx.textAlign='center';ctx.fillStyle='#f3eee3';
  ctx.fillText(entry.name,520,76,970);
  ctx.font='26px system-ui';ctx.fillStyle='#a9c2ba';ctx.fillText(entry.identityStatus?.startsWith('candidate')?'LOCATION MATCH  /  IDENTITY UNCONFIRMED':'NAIROBI  /  LANDMARK STUDY',520,128);
  const texture=new THREE.CanvasTexture(canvas);
  const mat=new THREE.SpriteMaterial({map:texture,depthTest:true,depthWrite:false,sizeAttenuation:true});
  mat.toneMapped=false;
  const tag=new THREE.Sprite(mat),c=center(source.footprint);
  tag.position.set(c[0],source.heightM+4,-c[1]);tag.scale.set(30,5.16,1);
  tag.userData={type:'landmarkNameTag',sourceId:source.sourceId,artistic:true};return tag;
 }
 const api={buildingPalette,buildingAppearance,kiccMaterial,timesMaterial,artisticApron,linearMaterial,datumMaterial,updatePublicRealm,streetTexture,streetMaterial,crownGeometry,updateStreetscape,facadeKey,createStreetscape,createStreetStudy,createNameTag,pavingMaterial,center,pathGeometry,roofGeometry,createGround,createLandmark,facadeMaterial,setNight,setWeather};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraNairobiDetail=api;
})(typeof globalThis!=='undefined'?globalThis:this);
