/* Source-bound Nairobi presentation. No graph edits, remote imagery, guessed
 * landmark coordinates or factory parcel. Geometric ornament is an abstraction.
 */
(function(root){
 'use strict';
 const G=typeof module!=='undefined'&&module.exports?require('./world_geometry.js'):root.AuraWorldGeometry;
 const nightUniform={value:0};
 function setNight(dark){
  const t=Math.max(0,Math.min(1,((Number.isFinite(dark)?dark:0)-0.12)/0.65));
  nightUniform.value=t*t*(3-2*t);return nightUniform.value;
 }
 function nightShader(shader,mask,position,flavour='amber'){
  const colors={amber:'1.0,0.69,0.37',ivory:'1.0,0.90,0.72',cool:'0.62,0.79,1.0',teal:'0.45,0.91,0.83'};
  const color=colors[flavour]||colors.amber;
  shader.uniforms.uNairobiNight=nightUniform;
  shader.fragmentShader='uniform float uNairobiNight;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   // Stable per-window occupancy; no random flickering or whole-wall emission.
   float occupied=step(0.60,fract(sin(dot(floor(${position}*vec3(0.22,0.27,0.22)),vec3(12.9898,78.233,37.719)))*43758.5453));
   totalEmissiveRadiance+=mix(vec3(${color}),vec3(1.0,0.85,0.63),0.22*fract(${position}.y*0.291))*${mask}*occupied*uNairobiNight*0.5;`);
 }
 function facadeMaterial(THREE,style={}){
  const heritage=style.style==='heritage',stone=style.style==='stone',afya=style.style==='afya',tower=style.style==='tower';
  const mat=new THREE.MeshStandardMaterial({color:style.color||'#b1aaa0',roughness:heritage?0.9:0.8,metalness:0.03});
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vCityPosition; varying vec3 vCityNormal;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvCityPosition=(modelMatrix*vec4(transformed,1.0)).xyz; vCityNormal=normalize(mat3(modelMatrix)*normal);');
   shader.fragmentShader='varying vec3 vCityPosition; varying vec3 vCityNormal;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float along=mix(vCityPosition.x,vCityPosition.z,step(abs(vCityNormal.z),abs(vCityNormal.x)));
    float course=fract(vCityPosition.y/${afya?'3.2':heritage?'4.8':tower?'3.6':'3.4'});
    float bay=fract(along/${afya?'1.5':heritage?'3.4':tower?'1.7':'3.0'});
    float cityWindow=step(0.20,course)*(1.0-step(${heritage?'0.86':'0.79'},course))*step(0.18,bay)*(1.0-step(0.82,bay));
    ${stone?`// Original stone-joint and arched-window abstraction; not a measured elevation.
    float masonry=1.0-smoothstep(0.018,0.048,fract(vCityPosition.y/0.38));
    float arch=step(pow((bay-0.5)/0.34,2.0),max(0.0,(0.92-course)*3.2));
    cityWindow*=arch;
    diffuseColor.rgb*=1.0-0.13*masonry;`:''}
    float sill=step(0.14,course)*(1.0-step(0.20,course));
    diffuseColor.rgb*=1.0-sill*0.15;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${afya?'0.12,0.32,0.24':'0.065,0.115,0.14'}),cityWindow*0.93);`);
   nightShader(shader,'cityWindow','vCityPosition',style.lightFlavour);
  };
  mat.customProgramCacheKey=()=> 'nairobi-city-facade-v3-'+(style.style||'city')+'-'+(style.lightFlavour||'amber');return mat;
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
 function pavingMaterial(THREE,map,color){
  const mat=new THREE.MeshStandardMaterial({map:map||null,color,roughness:0.96});
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vPaving;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvPaving=(modelMatrix*vec4(transformed,1.0)).xyz;');
   shader.fragmentShader='varying vec3 vPaving;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    // Fine original running-bond joints, strictly appearance-only. No invented kerbs/ramps.
    float row=floor(vPaving.z/0.40);
    vec2 tile=vec2(fract(vPaving.x/0.8+mod(row,2.0)*0.5),fract(vPaving.z/0.40));
    vec2 seam=smoothstep(vec2(0.015),vec2(0.045),tile)*(1.0-smoothstep(vec2(0.955),vec2(0.985),tile));
    float joint=seam.x*seam.y;
    float block=fract(sin(dot(vec2(floor(vPaving.x/0.8+mod(row,2.0)*0.5),row),vec2(12.9898,78.233)))*43758.5453);
    diffuseColor.rgb*=mix(0.65,0.94+0.10*block,joint);`);
  };
  mat.customProgramCacheKey=()=> 'nairobi-paving-running-bond-v1';return mat;
 }
 function createGround(THREE,presentation,maps={},allow=()=>true){
  const group=new THREE.Group();group.name='Source CBD public realm';
  const paving=pavingMaterial(THREE,maps.paving,0xc4beb0);
  const unknown=pavingMaterial(THREE,maps.paving,0xa6aaa4);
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
   nightShader(shader,'windowMask','vNairobiPosition');
  };
  mat.customProgramCacheKey=()=> 'nairobi-kicc-window-bands-v2';return mat;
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
   nightShader(shader,'glazing','vPartPosition');
  };
  mat.customProgramCacheKey=()=> 'nairobi-source-part-v2-'+course.toFixed(6);return mat;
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
   const wall=facadeMaterial(THREE,{color:afya?'#91d6a2':archives?'#dec88c':'#ccc7c4',style:afya?'afya':archives?'heritage':'tower',lightFlavour:afya?'teal':archives?'amber':'ivory'});
   group.add(prism(THREE,source,c,roof,wall));
   // Horizontal recessed-looking bands rendered in shader; original ring/envelope unchanged.
   group.userData.envelopeStatus='exact-source-ring-height-unverified';
  }else if(['source-office','otc-mall','railway-station'].includes(entry.profile)){
   const mall=entry.profile==='otc-mall',station=entry.profile==='railway-station';
   const roof=new THREE.MeshStandardMaterial({color:station?0x736d64:0x888f89,roughness:0.87});
   const wall=facadeMaterial(THREE,{color:entry.artisticColor||'#c2bfb2',style:station?'heritage':'tower',lightFlavour:mall?'amber':'ivory'});
   group.add(prism(THREE,source,c,roof,wall));
   group.userData.envelopeStatus='exact-source-ring-height-unverified';
   group.userData.identityStatus=entry.identityStatus||'source-named';
  }else if(entry.profile==='source-parts'){
   for(const part of entry.parts){
    const mat=partMaterial(THREE,part);
    const m=prism(THREE,part,center(part.footprint),grey,mat);m.userData.type='sourceLandmarkPart';group.add(m);
   }
  }else return null;
  group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return group;
 }
 function createStreetscape(THREE,context){
  const group=new THREE.Group();group.name='Source Nairobi street context';
  group.userData={type:'sourceStreetscape',treeSources:[],boundarySources:[],collision:false};
  const trees=context.trees||[],boundaries=context.boundaries||[];
  if(trees.length>400||boundaries.length>600)throw Error('Street context budget exceeded');
  const pieces={trunk:[],crown:[],wall:[],fence:[],hedge:[]};
  for(const t of trees){
   const [x,n]=t.position,h=t.heightM;
   if(![x,n,h].every(Number.isFinite)||h<0.4||h>30)throw Error('Invalid source tree');
   const trunk=Math.max(0.4,h*0.55),radius=Math.max(0.35,Math.min(2.2,h*0.25));
   pieces.trunk.push({p:[x,trunk/2,-n],s:[0.15,trunk,0.15],angle:0});
   pieces.crown.push({p:[x,h*0.72,-n],s:[radius,h*0.28,radius],angle:0});
   group.userData.treeSources.push(t.sourceId);
  }
  for(const b of boundaries){
   const [a,c]=b.points,h=b.heightM,length=Math.hypot(c[0]-a[0],c[1]-a[1]);
   if(![...a,...c,h].every(Number.isFinite)||h<=0||h>3||length>500)throw Error('Invalid source boundary');
   const angle=Math.atan2(c[1]-a[1],c[0]-a[0]);
   const put=(u,y,w,height,d)=>pieces[b.kind].push({p:[a[0]+(c[0]-a[0])*u,y,-a[1]-(c[1]-a[1])*u],s:[w,height,d],angle});
   if(b.kind==='fence'){
    for(const y of [h*0.38,h*0.8])put(0.5,y,length,0.06,0.06);
    const count=Math.ceil(length/4);
    for(let i=0;i<=count;i++)put(i/Math.max(1,count),h/2,0.07,h,0.07);
   }else if(b.kind==='wall'||b.kind==='hedge')put(0.5,h/2,length,h,b.kind==='hedge'?0.42:0.18);
   else throw Error('Unsupported source boundary');
   group.userData.boundarySources.push(b.sourceId);
  }
  const colors={trunk:0x615246,crown:0x638267,wall:0x898d85,fence:0x5d7278,hedge:0x52745c};
  const dummy=new THREE.Object3D();
  for(const [kind,items] of Object.entries(pieces)){
   if(!items.length)continue;
   const geometry=kind==='trunk'?new THREE.CylinderGeometry(1,1,1,7):kind==='crown'?new THREE.IcosahedronGeometry(1,1):new THREE.BoxGeometry(1,1,1);
   const material=new THREE.MeshStandardMaterial({color:colors[kind],roughness:kind==='fence'?0.72:0.95});
   const mesh=new THREE.InstancedMesh(geometry,material,items.length);
   items.forEach((item,i)=>{dummy.position.set(...item.p);dummy.scale.set(...item.s);dummy.rotation.set(0,item.angle,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
   mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=kind==='crown'||kind==='trunk';
   mesh.userData={type:'sourceContextInstances',kind,appearance:'artistic-not-surveyed'};group.add(mesh);
  }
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
 const api={createStreetscape,createStreetStudy,createNameTag,pavingMaterial,center,pathGeometry,roofGeometry,createGround,createLandmark,facadeMaterial,setNight};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraNairobiDetail=api;
})(typeof globalThis!=='undefined'?globalThis:this);
