/* Visual street infrastructure, separate from graph/collision and utility inventory.
 * Source-node and artistic fixture statuses are retained in each mesh group.
 * Four local, non-shadow-casting lights are reused around the current camera.
 */
(function(root){
 'use strict';
 function nightLevel(dark){const t=Math.max(0,Math.min(1,((Number.isFinite(dark)?dark:0)-0.12)/0.65));return t*t*(3-2*t);}
 function create(THREE,fixtures=[]){
  if(!Array.isArray(fixtures)||fixtures.length>2000)throw Error('Street fixture budget exceeded');
  const group=new THREE.Group();group.name='Nairobi street lighting study';
  const N=typeof module!=='undefined'&&module.exports?require('./nairobi_detail.js'):root.AuraNairobiDetail;
  // Fixture swatches are display sRGB; r128 material/light colours are linear
  // (docs/research/city_color_scheme.md). Decode once, keep each fixture's
  // authored colour and glow. The additive pool literal stays display-space:
  // bare ShaderMaterial output is written without an encoding pass.
  const decode=m=>{if(!m)return m;const ud=m.userData||(m.userData={});
   if(m.color&&!ud.cityLinearColor&&!ud.scene38Decoded&&ud.colorEncoding!=='srgb-decoded'){m.color.convertSRGBToLinear();ud.colorEncoding='srgb-decoded';}
   if(m.emissive&&ud.emissiveEncoding!=='srgb-decoded'){m.emissive.convertSRGBToLinear();ud.emissiveEncoding='srgb-decoded';}
   return m;};
  const metal=N?.streetMaterial?N.streetMaterial(THREE,'metal'):decode(new THREE.MeshStandardMaterial({color:0x626c70,metalness:0.55,roughness:0.55}));
  const concrete=N?.streetMaterial?N.streetMaterial(THREE,'concrete'):decode(new THREE.MeshStandardMaterial({color:0x979789,roughness:0.95}));
  const lens=decode(new THREE.MeshStandardMaterial({color:0xe3e5d5,emissive:0xffe6bd,emissiveIntensity:0,roughness:0.4}));
  const pool=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
   uniforms:{night:{value:0}},vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:'varying vec2 vUv; uniform float night; void main(){float r=length(vUv-0.5)*2.0; float a=pow(max(0.0,1.0-r*r),3.0); gl_FragColor=vec4(vec3(1.0,0.76,0.46),a*night*0.17);}' });
  const records=[];
  const poleGeo=new THREE.CylinderGeometry(0.065,0.12,1,8),baseGeo=new THREE.CylinderGeometry(0.18,0.23,0.42,8);
  const armGeo=new THREE.BoxGeometry(1.35,0.12,0.12),headGeo=new THREE.BoxGeometry(0.85,0.16,0.32),lensGeo=new THREE.PlaneGeometry(0.7,0.27),poolGeo=new THREE.CircleGeometry(8.5,32);
  for(const f of fixtures){
   if(![...f.position,...f.aim,f.heightM].every(Number.isFinite)||f.position.length!==2||f.aim.length!==2||f.heightM<3||f.heightM>16)throw Error('Invalid fixture');
   const [x,n]=f.position,dx=f.aim[0]-x,dn=f.aim[1]-n,len=Math.hypot(dx,dn)||1,ux=dx/len,un=dn/len,h=f.heightM;
   const g=new THREE.Group();g.userData={type:'streetFixture',...f};
   const add=(geo,mat,px,y,pn,angle=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(px,y,-pn);m.rotation.y=angle;g.add(m);return m;};
   add(baseGeo,concrete,x,0.21,n);
   const shaft=add(poleGeo,metal,x,h/2,n);shaft.scale.y=h;
   add(armGeo,metal,x+ux*0.63,h,n+un*0.63,Math.atan2(un,ux));
   const hx=x+ux*1.15,hn=n+un*1.15;
   add(headGeo,metal,hx,h-0.05,hn,Math.atan2(un,ux));
   const face=add(lensGeo,lens,hx,h-0.139,hn);face.rotation.set(Math.PI/2,0,Math.atan2(un,ux));
   const lightPool=add(poolGeo,pool,hx,0.019,hn);lightPool.rotation.x=-Math.PI/2;
   group.add(g);records.push({position:new THREE.Vector3(hx,h-0.35,-hn),fixture:g});
  }
  const lights=Array.from({length:4},()=>{const l=new THREE.PointLight(0xffe5bb,0,26,2);l.color.convertSRGBToLinear();l.userData.type='pooledStreetLight';l.userData.colorEncoding='srgb-decoded';group.add(l);return l;});
  function update(camera,dark){
   const level=nightLevel(dark);lens.emissiveIntensity=level*1.8;pool.uniforms.night.value=level;
   const nearest=records.map((r,i)=>({i,d:r.position.distanceToSquared(camera)})).sort((a,b)=>a.d-b.d||a.i-b.i).slice(0,4);
   for(let i=0;i<lights.length;i++){
    const choice=nearest[i];
    if(choice){lights[i].position.copy(records[choice.i].position);lights[i].intensity=2.2*level*Math.max(0,Math.min(1,(100-Math.sqrt(choice.d))/25));}
    else lights[i].intensity=0;
   }
   group.userData.nightLevel=level;group.userData.activeLights=lights.filter(l=>l.intensity>0).length;
  }
  function dispose(){group.traverse(o=>{if(o.geometry)o.geometry.dispose();});for(const m of [metal,concrete,lens,pool])m.dispose();group.removeFromParent();}
  return {group,update,dispose,records,lights,lens,pool};
 }
 const api={nightLevel,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCityLighting=api;
})(typeof globalThis!=='undefined'?globalThis:this);
