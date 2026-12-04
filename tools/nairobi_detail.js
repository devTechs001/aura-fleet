/* Source-bound Nairobi presentation. No graph edits, remote imagery, guessed
 * landmark coordinates or factory parcel. Geometric ornament is an abstraction.
 */
(function(root){
 'use strict';
 const G=typeof module!=='undefined'&&module.exports?require('./world_geometry.js'):root.AuraWorldGeometry;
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
 function createGround(THREE,presentation,maps={},allow=()=>true){
  const group=new THREE.Group();group.name='Source CBD public realm';
  const paving=new THREE.MeshStandardMaterial({map:maps.paving||null,color:0xb4b2a7,roughness:0.96});
  const unknown=paving.clone();unknown.color.setHex(0x999b95);
  const grass=new THREE.MeshStandardMaterial({map:maps.grass||null,color:0x81976c,roughness:1});
  for(const p of presentation.greens||[]){const m=polygon(THREE,p.points,grass,-0.035);m.userData={type:'sourceGreen',sourceId:p.sourceId};group.add(m);}
  for(const p of presentation.footways||[]){
   const material=p.surface==='unknown'?unknown:paving;
   const m=p.area?polygon(THREE,p.points,material,0.012):new THREE.Mesh(pathGeometry(THREE,p.points,p.widthM),material);
   trimRoadOverlap(THREE,m,allow);
   m.receiveShadow=true;m.userData={type:'sourceFootway',sourceId:p.sourceId,widthStatus:p.widthStatus};group.add(m);
  }
  return group;
 }
 function kiccMaterial(THREE,c){
  const mat=new THREE.MeshStandardMaterial({color:0xb67c59,roughness:0.82,metalness:0.04});
  // Physical-height window bands, not generic horizontal UVs on an irregular ring.
  // Storey rhythm and mullion spacing are authored visual tuning, not measured elevations.
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vNairobiPosition;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvNairobiPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vNairobiPosition;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 offset=vNairobiPosition.xz-vec2(${c[0].toFixed(6)},${(-c[1]).toFixed(6)});
    float course=fract(vNairobiPosition.y/3.5);
    float bay=fract((atan(offset.y,offset.x)/6.2831853+0.5)*32.0);
    float windowMask=step(0.23,course)*(1.0-step(0.79,course))*step(0.12,bay)*(1.0-step(0.88,bay));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.075,0.13,0.145),windowMask*0.94);`);
  };
  mat.customProgramCacheKey=()=> 'nairobi-kicc-window-bands-v1';return mat;
 }
 function partMaterial(THREE,part){
  const mat=new THREE.MeshStandardMaterial({color:part.color,roughness:0.72,metalness:0.08});
  const course=part.heightM/Math.max(1,part.levels||part.heightM/3.6);
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vPartPosition;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvPartPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vPartPosition;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float storey=fract(vPartPosition.y/${course.toFixed(6)});
    float bay=fract((vPartPosition.x+vPartPosition.z)*0.24);
    float glazing=step(0.22,storey)*(1.0-step(0.80,storey))*step(0.12,bay)*(1.0-step(0.88,bay));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.07,0.13,0.15),glazing*0.92);`);
  };
  mat.customProgramCacheKey=()=> 'nairobi-source-part-'+course.toFixed(6);return mat;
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
   const body={...source,heightM:source.heightM-4};
   group.add(prism(THREE,body,c,grey,kiccMaterial(THREE,c)));
   // Keep the authored crown strictly inside the source ring, including its notches.
   let radius=Infinity;
   for(let i=0;i<source.footprint.length;i++){
    const a=source.footprint[i],b=source.footprint[(i+1)%source.footprint.length];
    const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
    const u=d?Math.max(0,Math.min(1,((c[0]-a[0])*dx+(c[1]-a[1])*dy)/d)):0;
    radius=Math.min(radius,Math.hypot(c[0]-a[0]-u*dx,c[1]-a[1]-u*dy));
   }
   for(const [y,h,scale]of [[source.heightM-3,2,0.97],[source.heightM-1,2,1]]){
    const crown=new THREE.Mesh(new THREE.CylinderGeometry(radius*scale,radius*0.9,h,64),grey);
    crown.position.set(c[0],y,-c[1]);group.add(crown);
   }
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
  }else if(entry.profile==='source-parts'){
   for(const part of entry.parts){
    const mat=partMaterial(THREE,part);
    const m=prism(THREE,part,center(part.footprint),grey,mat);m.userData.type='sourceLandmarkPart';group.add(m);
   }
  }else return null;
  group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return group;
 }
 const api={center,pathGeometry,roofGeometry,createGround,createLandmark};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraNairobiDetail=api;
})(typeof globalThis!=='undefined'?globalThis:this);
