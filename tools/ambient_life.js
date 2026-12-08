/* Original, synthetic airborne ambience. No wildlife observations or map geometry.
 * Coordinates here are Three.js world east/up/south metres; flock paths are fixed
 * in the world (never attached to the camera). One instanced draw, no textures.
 */
(function(root){
 'use strict';
 const clamp=(v,a=0,b=1)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
 function random(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
 function flightPose(b,time,out={}){
  const t=Number.isFinite(time)?time:0,a=b.phase+t*b.speed;
  const wave=a*2+b.phase;
  out.x=b.x+Math.cos(a)*b.rx;out.z=b.z+Math.sin(a)*b.rz;
  out.y=b.y+Math.sin(wave)*2.4;
  out.yaw=Math.atan2(Math.sin(a)*b.rx,-Math.cos(a)*b.rz);
  out.bank=-0.18+Math.sin(a+b.phase)*0.08;
  return out;
 }
 function clearance(world,x,z,rx,rz){
  let ceiling=0;
  // Conservative ellipse bounding box plus wing/formation margin. These are
  // avoidance envelopes only; they are not new roofs or altered source data.
  for(const b of world.sourceBuildings||[]){
   if(!Array.isArray(b.footprint)||!Number.isFinite(b.heightM))continue;
   let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
   for(const p of b.footprint){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minZ=Math.min(minZ,-p[1]);maxZ=Math.max(maxZ,-p[1]);}
   if(maxX>=x-rx-25&&minX<=x+rx+25&&maxZ>=z-rz-25&&minZ<=z+rz+25)
    ceiling=Math.max(ceiling,(b.baseElevationM||0)+b.heightM);
  }
  // Synthetic world buildings are [east,north,width,depth,floors,...].
  const sourceIndices=new Set((world.sourceBuildings||[]).map(b=>b.index));
  for(const [i,b] of (world.buildings||[]).entries()){
   if(sourceIndices.has(i))continue;
   if(!Array.isArray(b)||!b.slice(0,5).every(Number.isFinite))continue;
   if(Math.abs(b[0]-x)<=rx+b[2]/2+25&&Math.abs(-b[1]-z)<=rz+b[3]/2+25)
    ceiling=Math.max(ceiling,Math.max(1,b[4])*3.2);
  }
  const terrain=world.terrain;
  if(terrain?.h)for(const h of terrain.h)if(Number.isFinite(h))ceiling=Math.max(ceiling,h);
  return ceiling;
 }
 function plan(world={},origin=[0,0,0],{count=24,seed=8713}={}){
  if(!Number.isInteger(count)||count<0||count>48)throw Error('Ambient bird instance budget exceeded');
  if(origin.length!==3||!origin.every(Number.isFinite))throw Error('Invalid ambient origin');
  const rand=random(seed),flocks=[];
  for(let f=0;f<3;f++){
   const angle=f*2.094+0.3,x=origin[0]+Math.cos(angle)*100,z=origin[2]+Math.sin(angle)*100;
   const rx=52+f*18,rz=32+f*12;
   const y=Math.max(origin[1]+30+f*9,clearance(world,x,z,rx,rz)+20+f*6);
   flocks.push({x,y,z,rx,rz,speed:0.095+f*0.019,phase:rand()*Math.PI*2});
  }
  return Array.from({length:count},(_,i)=>{
   const f=flocks[i%3];return {...f,x:f.x+(rand()-0.5)*9,z:f.z+(rand()-0.5)*9,y:f.y+rand()*5,
    phase:f.phase+Math.floor(i/3)*0.055,scale:1.05+rand()*0.35,flap:rand()*Math.PI*2};
  });
 }
 function activity({dark=0,rain=0,enabled=true}={}){
  return enabled?(1-clamp((clamp(dark)-0.32)/0.44))*(1-clamp((clamp(rain)-0.45)/0.37)):0;
 }
 function create(THREE,world={},origin=[0,0,0],options={}){
  const birds=plan(world,origin,options),geometry=new THREE.BufferGeometry(),positions=[],weights=[];
  const tri=(a,b,c,wa=0,wb=0,wc=0)=>{positions.push(...a,...b,...c);weights.push(wa,wb,wc);};
  // Faceted body, tapered tail, and two broad, swept wings. No billboard sprites.
  const nose=[0,0,-0.31],left=[-0.095,0,0.12],right=[0.095,0,0.12],top=[0,0.09,0.02],bottom=[0,-0.06,0.02];
  tri(nose,left,top);tri(nose,top,right);tri(nose,bottom,left);tri(nose,right,bottom);tri(left,right,top);tri(left,bottom,right);
  tri([0,0,0.1],[-0.16,0,0.43],[0.16,0,0.43]);
  for(const side of [-1,1]){
   tri([side*0.07,0,-0.12],[side*0.48,0.03,-0.16],[side*0.9,-0.02,0.19],0,0.5,1);
   tri([side*0.07,0,-0.12],[side*0.9,-0.02,0.19],[side*0.16,0,0.18],0,1,0.1);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('wingWeight',new THREE.Float32BufferAttribute(weights,1));
  geometry.setAttribute('flightPhase',new THREE.InstancedBufferAttribute(new Float32Array(birds.map(b=>b.flap)),1));
  // Flock silhouette swatch is display sRGB (docs/research/city_color_scheme.md).
  const uniforms={time:{value:0}},material=new THREE.MeshBasicMaterial({color:0x303b46,side:THREE.DoubleSide,transparent:true,opacity:1,depthWrite:false,fog:false});
  material.color.convertSRGBToLinear();material.userData.colorEncoding='srgb-decoded';
  material.onBeforeCompile=shader=>{
   shader.uniforms.birdTime=uniforms.time;
   shader.vertexShader='uniform float birdTime;attribute float wingWeight;attribute float flightPhase;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float glide=smoothstep(-0.25,0.35,sin(birdTime*0.48+flightPhase));
    float flap=sin(birdTime*8.5+flightPhase)*(0.15+0.85*glide);
    transformed.y+=wingWeight*(flap*0.46+0.08);
   `);
  };
  material.customProgramCacheKey=()=> 'aura-ambient-birds-v1';
  const mesh=new THREE.InstancedMesh(geometry,material,birds.length),dummy=new THREE.Object3D(),pose={};
  mesh.userData={type:'syntheticBirdFlocks',synthetic:true,mapPlacement:false};
  mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const stats={instances:birds.length,visible:birds.length,time:0,synthetic:true,drawCalls:birds.length?1:0,paused:false};
  let disposed=false;
  function place(){
   for(let i=0;i<birds.length;i++){
    const b=birds[i];flightPose(b,stats.time,pose);dummy.position.set(pose.x,pose.y,pose.z);
    dummy.rotation.set(0,pose.yaw,pose.bank,'YXZ');dummy.scale.setScalar(b.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   }
   mesh.instanceMatrix.needsUpdate=true;
  }
  place();
  return {mesh,birds,stats,uniforms,update({dt=0,dark=0,rain=0,enabled=true,moving=true}={}){
   if(disposed)return;
   stats.paused=!moving;
   const step=moving?clamp(dt,0,0.1):0;
   stats.time+=step;uniforms.time.value=stats.time;
   const level=activity({dark,rain,enabled});mesh.visible=birds.length>0&&level>0.005;
   material.opacity=level;stats.visible=mesh.visible?birds.length:0;stats.drawCalls=mesh.visible?1:0;
   if(mesh.visible&&step>0)place();
  },dispose(){if(disposed)return;disposed=true;mesh.visible=false;mesh.removeFromParent();geometry.dispose();material.dispose();stats.visible=0;stats.drawCalls=0;}};
 }
 const api={flightPose,clearance,plan,activity,create};root.AuraAmbientLife=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
