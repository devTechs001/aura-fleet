/* Deterministic game trees: tapered connected branch skeletons + alpha-cut foliage.
 * Broadleaf silhouettes inspired by spreading/umbrella crowns, not surveyed species.
 * Shared geometry variants and distance LOD; no downloaded models/textures.
 */
(function(root){
 'use strict';
 function random(seed){let s=seed>>>0;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
 function skeleton(seed,conifer=false){
  const rnd=random(seed),segments=[],tips=[];
  function limb(a,b,r0,r1){segments.push({a,b,r0,r1});}
  const bend=(rnd()-0.5)*0.09,split=conifer?0.84:0.43;
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;limb([Math.cos(a)*0.018,0.035,Math.sin(a)*0.018],[Math.cos(a)*0.085,-0.04,Math.sin(a)*0.085],0.014,0.002);
  }
  const trunk=[[0,0,0],[bend*0.3,0.18,0.01],[bend,split,0.02]];
  limb(trunk[0],trunk[1],0.04,0.032);limb(trunk[1],trunk[2],0.032,conifer?0.012:0.022);
  if(conifer)limb(trunk[2],[bend*1.2,1,0.02],0.012,0.001);
  const count=conifer?24:9,umbrella=!conifer&&seed%2===0;
  for(let i=0;i<count;i++){
   const angle=i*2.399963+rnd()*0.5;
   const y=conifer?0.20+(i/count)*0.7:split+(rnd()-0.5)*0.06;
   const base=conifer?[bend*y,y,0.02]:trunk[2];
   const reach=conifer?(1-y)*0.47:0.24+rnd()*0.24;
   const end=[base[0]+Math.cos(angle)*reach,conifer?y+0.035:(umbrella?0.72:0.63)+rnd()*0.2,base[2]+Math.sin(angle)*reach];
   const elbow=[(base[0]+end[0])*0.5,(base[1]+end[1])*0.5-0.025,(base[2]+end[2])*0.5];
   const rad=conifer?0.007:0.012+rnd()*0.003;
   limb(base,elbow,rad,rad*0.65);limb(elbow,end,rad*0.65,0.0025);
   for(let j=0;j<3;j++){
    const a=angle+(j-1)*0.6,reach2=conifer?0.05:0.09+rnd()*0.10;
    const tip=[end[0]+Math.cos(a)*reach2,end[1]+0.035+rnd()*(umbrella?0.06:0.13),end[2]+Math.sin(a)*reach2];
    limb(end,tip,0.003,0.0007);tips.push(tip);
   }
  }
  return {segments,tips};
 }
 function branchGeometry(THREE,segments){
  const pos=[],uv=[],idx=[],sides=7;
  for(const s of segments){
   const a=new THREE.Vector3(...s.a),b=new THREE.Vector3(...s.b),axis=b.clone().sub(a).normalize();
   const normal=new THREE.Vector3(0,0,1);if(Math.abs(axis.z)>0.9)normal.set(1,0,0);
   const u=new THREE.Vector3().crossVectors(axis,normal).normalize(),v=new THREE.Vector3().crossVectors(axis,u).normalize(),start=pos.length/3;
   for(let end=0;end<2;end++)for(let k=0;k<=sides;k++){
    const angle=k/sides*Math.PI*2,r=end?s.r1:s.r0,p=(end?b:a).clone().addScaledVector(u,Math.cos(angle)*r).addScaledVector(v,Math.sin(angle)*r);
    pos.push(p.x,p.y,p.z);uv.push(k/sides,end*3);
    if(end&&k<sides){const n=start+k;idx.push(n,n+1,n+sides+1,n+1,n+sides+2,n+sides+1);}
   }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 function foliageGeometry(THREE,tips,seed,density){
  const rnd=random(seed),pos=[],uv=[],idx=[],colors=[];
  for(let i=0;i<tips.length;i++)for(let j=0;j<density;j++){
   const p=tips[i],angle=rnd()*Math.PI*2,tilt=(rnd()-0.5)*1.2,width=0.07+rnd()*0.055,height=width*(0.65+rnd()*0.6);
   const x=p[0]+(rnd()-0.5)*0.075,y=p[1]+(rnd()-0.5)*0.055,z=p[2]+(rnd()-0.5)*0.075;
   const start=pos.length/3,tint=0.64+rnd()*0.36;
   for(const [a,b]of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    pos.push(x+Math.cos(angle)*a*width-Math.sin(angle)*b*height*Math.sin(tilt),y+b*height*Math.cos(tilt),z+Math.sin(angle)*a*width+Math.cos(angle)*b*height*Math.sin(tilt));
    uv.push((a+1)/2,(b+1)/2);colors.push(tint*(0.79+rnd()*0.12),tint,tint*0.65);
   }
   idx.push(start,start+1,start+2,start,start+2,start+3);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 function leafTexture(THREE){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d'),rnd=random(78);
  // Branchlets and paired leaflets: transparent negative space, not a green disk.
  for(let j=0;j<11;j++){
   const x=12+rnd()*104,y=12+rnd()*104,angle=rnd()*Math.PI*2;
   c.save();c.translate(x,y);c.rotate(angle);c.strokeStyle='#687344';c.lineWidth=1.3;
   c.beginPath();c.moveTo(-13,0);c.lineTo(13,0);c.stroke();
   for(let k=-10;k<=10;k+=4)for(const side of [-1,1]){
    c.fillStyle=['#79934a','#9aab62','#5c7e3b'][Math.floor(rnd()*3)];
    c.beginPath();c.ellipse(k,side*4,4.4,2.3,side*0.65,0,Math.PI*2);c.fill();
   }c.restore();
  }
  const t=new THREE.CanvasTexture(canvas);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t;
 }
 function library(THREE,bark){
  const texture=leafTexture(THREE),leaves=new THREE.MeshStandardMaterial({map:texture,vertexColors:true,side:THREE.DoubleSide,alphaTest:0.45,roughness:0.94});
  const wind={time:{value:0},strength:{value:0},wet:{value:0}};let lastTime=null,disposed=false;
  leaves.onBeforeCompile=shader=>{
   shader.uniforms.uTreeTime=wind.time;shader.uniforms.uTreeWind=wind.strength;shader.uniforms.uTreeWet=wind.wet;
   shader.fragmentShader='uniform float uTreeWet;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=1.0-.10*uTreeWet;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=max(.6,roughnessFactor-.15*uTreeWet);');
   shader.vertexShader='uniform float uTreeTime; uniform float uTreeWind;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 treeOrigin=(modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
    float treePhase=dot(treeOrigin.xz,vec2(.17,.11));
    float rootWeight=smoothstep(.32,.95,position.y);
    transformed.x+=.006*uTreeWind*rootWeight*(sin(uTreeTime*1.3+treePhase)+.25*sin(uTreeTime*3.7+position.z*13.0));
    transformed.z+=.003*uTreeWind*rootWeight*sin(uTreeTime*1.7+treePhase*1.3+position.x*11.0);`);
  };
  leaves.customProgramCacheKey=()=> 'aura-tree43-damped-wet-v1';
  const variants=[];
  for(let kind=0;kind<2;kind++)for(let i=0;i<6;i++){
   const seed=51+i,tree=skeleton(seed,kind===1);
   variants.push({wood:branchGeometry(THREE,tree.segments),near:foliageGeometry(THREE,tree.tips,seed,5),far:foliageGeometry(THREE,tree.tips,seed,2)});
  }
  function create(index,kind,radius){
   const variant=variants[(kind===1?6:0)+(index%6)],group=new THREE.Group(),lod=new THREE.LOD();
   const height=(kind===1?10:7)+(index%7)*0.55;
   group.scale.set(radius/0.04,height,radius/0.04);
   // Identical branch skeleton at both LODs; only leaf-card density changes.
   for(const [geometry,distance]of [[variant.near,0],[variant.far,90]]){
    const level=new THREE.Group();level.add(new THREE.Mesh(variant.wood,bark));level.add(new THREE.Mesh(geometry,leaves));lod.addLevel(level,distance);
   }
   group.add(lod);group.rotation.y=random(index+4)()*Math.PI*2;group.userData.type='groundedTree';group.userData.kind=kind;
   group.userData.height=height;group.userData.trunkRadius=radius;return group;
  }
  function dispose(){if(disposed)return;disposed=true;texture.dispose();leaves.dispose();for(const v of variants)for(const g of Object.values(v))g.dispose();}
  function update(time,strength,wetness=0,{moving=true}={}){
   if(disposed)return;
   const finite=Number.isFinite(time),step=lastTime===null?0:Math.max(0,Math.min(.1,finite?time-lastTime:0));
   if(finite)lastTime=time;
   wind.wet.value=Number.isFinite(wetness)?Math.max(0,Math.min(1,wetness)):0;
   if(!moving)return;
   const target=Number.isFinite(strength)?Math.max(0,Math.min(1,strength)):0;
   wind.time.value+=step;wind.strength.value+=(target-wind.strength.value)*(1-Math.exp(-step*2.5));
  }
  return {create,dispose,update,wind};
 }
 const api={skeleton,branchGeometry,foliageGeometry,library};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;root.AuraTreeMesh=api;
})(typeof globalThis!=='undefined'?globalThis:this);
