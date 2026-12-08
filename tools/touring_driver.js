/* Shared touring-coach driver character: MakeHuman CC0 anatomical head/eyes
 * (assets/characters/driver/CREDITS.md) with photographic albedo, original
 * posed uniform body, real skin shading (pore normal detail + sheen), detailed
 * gripping hands, and driver_life motion (breath, blink morph, gaze, cues).
 * Not OEM ergonomics, not a driving-physics or driver-monitoring system. */
(function(root){'use strict';
// Shared modules resolve at CALL time: pages such as /workshop evaluate this
// file before /driver-life.js and /scania-human-head.js execute, so load-time
// snapshots left Life/Human undefined and crashed the whole yard (the MAN
// workspace failed to load). Missing modules degrade to a neutral pose and a
// placeholder head — never a crash.
const lifeApi=()=>typeof module!=='undefined'&&module.exports?require('./driver_life'):(root.AuraDriverLife||null);
const humanApi=()=>typeof module!=='undefined'&&module.exports?require('../assets/characters/driver/makehuman_head'):(root.AuraScaniaHumanHead||null);
const NO_LIFE=Object.freeze({create:()=>{const s=Object.freeze({breath:0,yaw:0,pitch:0,blink:0,action:'forward'});return Object.freeze({update:()=>s,react:()=>false,setPersonality:id=>id,setEnabled:()=>false,setReducedMotion:()=>false,setSuspended:()=>{},getState:()=>({...s,clock:0,blinkCount:0,enabled:false,reducedMotion:false,suspended:false,personality:'professional'}),dispose(){}});}});
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):0;
const TONES=Object.freeze({deep:0x674b3e,warm:0xb78e79,light:0xc99f89});
const SKIN_ROUGHNESS=.58,SHEEN=0xd99a72,REACH_MAX=.56;
function build(T,opts={}){
 const cockpit=opts.parent,handwheel=opts.handwheel;
 const wheelMount=typeof opts.wheelMount==='function'?{get matrixWorld(){return opts.wheelMount().matrixWorld;},get rotation(){return opts.wheelMount().rotation;}}:opts.wheelMount;
 const hip=new T.Vector3(...(opts.hip||[4.94,1.52,-.72]));
 const partId=opts.partId||'cockpit';
 const group=new T.Group();group.name='posed touring coach driver';group.userData={partId,design:'MakeHuman CC0 anatomical head/photographic albedo; original posed uniform body, real skin shading and assisted hand regrip; not a sensor system.',characters:'shared touring driver'};
 cockpit.add(group);
 const mat=(color,roughness=.78)=>new T.MeshStandardMaterial({color,roughness});
 const skin=new T.MeshPhysicalMaterial({color:TONES.warm,roughness:SKIN_ROUGHNESS,sheen:.42,sheenRoughness:.68,sheenColor:{r:.85,g:.60,b:.45}});
 const shirt=mat(0x294957),trousers=mat(0x1a2531),shoe=mat(0x171c21,.43),white=mat(0xe4d7c0),belt=mat(0x20262b),metal=mat(0x9aa2a8,.38),nail=mat(0xc9a28a,.5);
 const ellipsoid=(parent,name,at,scale,material)=>{const mesh=new T.Mesh(new T.SphereGeometry(1,24,16),material);mesh.name=name;mesh.position.set(...at);mesh.scale.set(...scale);parent.add(mesh);return mesh;};
 const link=(parent,name,a,b,r1,r2,material)=>{const mesh=new T.Mesh(new T.CylinderGeometry(r2,r1,1,16),material);mesh.name=name;parent.add(mesh);place(mesh,a,b);return mesh;};
 const place=(mesh,a,b)=>{const d=new T.Vector3().subVectors(b,a);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.scale.y=Math.max(1e-4,d.length());mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());};
 const v=(x,y,z)=>new T.Vector3(hip.x+x,hip.y+y,hip.z+z);
 // Ring-lofted shirt: shaped hem, waist, chest, shoulders and open neck, with millimetre cloth folds.
 const rings=[[0,.115,.175],[.06,.119,.181],[.15,.133,.198],[.25,.135,.207],[.35,.125,.214],[.415,.104,.211],[.455,.077,.130],[.48,.056,.064]],positions=[],uvs=[],indices=[],segments=40;
 for(let j=0;j<rings.length;j++){const [ry,depth,width]=rings[j];for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2,fold=(j===0||j===rings.length-1)?0:Math.sin(a*7+j*1.9)*.0018;positions.push(hip.x-.08+Math.cos(a)*(depth+fold),hip.y+ry,hip.z+Math.sin(a)*(width+fold));uvs.push(i/segments,j/(rings.length-1));}}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+1,c=a+segments+1,d=c+1;indices.push(a,c,b,b,c,d);}
 const torsoGeometry=new T.BufferGeometry();torsoGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));torsoGeometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));torsoGeometry.setIndex(indices);torsoGeometry.computeVertexNormals();
 const torso=new T.Mesh(torsoGeometry,shirt);torso.name='tailored woven uniform shirt';group.add(torso);
 function clothPatch(name,points,material){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));geometry.computeVertexNormals();const mesh=new T.Mesh(geometry,material);mesh.name=name;group.add(mesh);return mesh;}
 for(const side of [-1,1])clothPatch('folded shirt collar',[v(-.091,.466,side*.028).toArray(),v(-.074,.443,side*.082).toArray(),v(-.053,.402,side*.040).toArray()],shirt);
 for(let i=0;i<5;i++)ellipsoid(group,'shirt button',[hip.x+.062,hip.y+.15+i*.047,hip.z],[.007,.007,.007],white);
 clothPatch('uniform chest pocket',[v(.063,.33,.085).toArray(),v(.063,.33,.155).toArray(),v(.063,.273,.155).toArray(),v(.063,.33,.085).toArray(),v(.063,.273,.155).toArray(),v(.063,.273,.085).toArray()],shirt);
 const head=new T.Group();head.name='driver head and facial features';head.position.copy(v(-.08,.63,0));group.add(head);
 function geometry(data){const g=new T.BufferGeometry();for(const [name,key,size]of[['position','position',3],['normal','normal',3],['uv','uv',2]])g.setAttribute(name,new T.Float32BufferAttribute(data[key],size));g.setIndex(data.index);return g;}
 const faceSkin=skin.clone(),eyeMaterial=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.26,clearcoat:.6,clearcoatRoughness:.12});
 const collar=new T.Mesh(new T.CylinderGeometry(.105,.120,.070,32,1,true),shirt);collar.name='fitted fabric neck collar';collar.position.copy(v(-.125,.478,0));collar.scale.z=.82;group.add(collar);
 let face=null,eyes=null;const Human=humanApi();
 if(Human&&Human.head){face=new T.Mesh(geometry(Human.head),faceSkin);face.name='MakeHuman anatomical head and neck';head.add(face);
 eyes=new T.Mesh(geometry(Human.eyes),eyeMaterial);eyes.name='fitted anatomical eye pair';head.add(eyes);}
 else{const ph=new T.Mesh(new T.SphereGeometry(1,16,12),faceSkin);ph.name='head placeholder';ph.position.copy(v(.02,.02,0));ph.scale.set(.104,.118,.102);head.add(ph);} // missing makehuman_head.js degrades, never crashes
 // Styled hair: crown cap, nape and sideburns plus eyebrows — dark brown with
 // a low sheen so the head reads human at cockpit distance.
 const hairMat=new T.MeshStandardMaterial({color:0x241a12,roughness:.58});
 const hair=new T.Mesh(new T.SphereGeometry(1,24,16,0,Math.PI*2,0,Math.PI*.62),hairMat);hair.name='styled hair crown';hair.position.set(-.030,.025,0);hair.scale.set(.108,.115,.105);head.add(hair);
 ellipsoid(head,'hair nape',[-.102,-.032,0],[.026,.058,.078],hairMat);
 for(const side of[-1,1]){
  ellipsoid(head,'hair sideburn',[.046,.002,side*.093],[.028,.038,.008],hairMat);
  const brow=new T.Mesh(new T.TorusGeometry(.021,.0045,6,12,1.15),hairMat);brow.name='eyebrow';brow.position.set(.080,.027,side*.033);
  brow.rotation.set(Math.PI/2,0,side>0?-.55:.55);head.add(brow);
 }
 const resources=new Set(),maps={},assetState={loaded:0,total:4,errors:[]};let disposed=false,tone=opts.skinTone&&Object.hasOwn(TONES,opts.skinTone)?opts.skinTone:'warm';
 function selectSkin(id){tone=id;skin.color.setHex(TONES[id]);faceSkin.map=maps[id]&&!assetState.errors.includes(id)?maps[id]:null;faceSkin.color.setHex(faceSkin.map?0xffffff:TONES[id]);faceSkin.roughness=.64;faceSkin.needsUpdate=true;}
 if(typeof document!=='undefined'){
  const loader=new T.TextureLoader();function load(id,url){const t=loader.load(url,()=>{if(disposed){t.dispose();return;}assetState.loaded++;if(id===tone)selectSkin(tone);},undefined,()=>{if(disposed)return;assetState.errors.push(id);if(id===tone)selectSkin(tone);if(id==='eyes'){eyeMaterial.map=null;eyeMaterial.color.setHex(0x534637);eyeMaterial.needsUpdate=true;}});t.encoding=T.sRGBEncoding;t.anisotropy=2;resources.add(t);return t;}
  for(const id of['deep','warm','light'])maps[id]=load(id,'/driver-assets/head-'+id+'.jpg');eyeMaterial.map=load('eyes','/driver-assets/eyes-brown.jpg');
  // Original subtle twill normal/roughness detail; no baked lighting on the cloth.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');if(c){const image=c.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,vv=180+((x+y)%6<2?14:0)+(x%2?4:-4);image.data.set([vv,vv,vv,255],i);}c.putImageData(image,0,0);const fabric=new T.CanvasTexture(canvas);fabric.wrapS=fabric.wrapT=T.RepeatWrapping;fabric.repeat.set(8,6);shirt.bumpMap=fabric;shirt.bumpScale=.00035;shirt.roughnessMap=fabric;trousers.bumpMap=fabric;trousers.bumpScale=.0002;resources.add(fabric);
   // Skin pores: fine neutral noise as a subtle bump so cheek and hands catch light.
   const poreCanvas=document.createElement('canvas');poreCanvas.width=poreCanvas.height=128;const pc=poreCanvas.getContext('2d');if(pc){const img=pc.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,n=126+((x*7+y*13+(x^y)*5)%11);img.data.set([n,n,n,255],i);}pc.putImageData(img,0,0);const pores=new T.CanvasTexture(poreCanvas);pores.wrapS=pores.wrapT=T.RepeatWrapping;pores.repeat.set(6,6);for(const m of[skin,faceSkin]){m.bumpMap=pores;m.bumpScale=.00022;}resources.add(pores);}
  }
 }
 selectSkin(tone);
 const arms=[],hands=[];for(const side of[-1,1]){const z=side*.155,knee=v(.36,-.13,z),ankle=v(.48,-.36,z);
  link(group,'uniform thigh',v(0,0,side*.105),knee,.090,.075,trousers);ellipsoid(group,'trouser knee',knee.toArray(),[.085,.075,.078],trousers);link(group,'uniform lower leg',knee,ankle,.074,.046,trousers);ellipsoid(group,'driver shoe',[hip.x+.53,hip.y-.415,hip.z+z],[.123,.048,.060],shoe);
  const shoulder=v(-.06,.415,side*.195),elbow=v(.07,.19,side*.27),wrist=v(.26,.31,side*.19);
  const upper=link(group,'uniform upper sleeve',shoulder,elbow,.069,.055,shirt),lower=link(group,'driver forearm',elbow,wrist,.047,.033,skin),joint=ellipsoid(group,'elbow',elbow.toArray(),[.052,.052,.052],skin),hand=new T.Group();hand.name='rim gripping hand';group.add(hand);
  ellipsoid(hand,'palm',[0,0,0],[.027,.041,.039],skin);
  ellipsoid(hand,'thenar thumb muscle pad',[-.012,-.016,-side*.022],[.020,.024,.016],skin);
  ellipsoid(hand,'wrist joint',[.008,-.036,0],[.024,.020,.028],skin);
  for(let f=0;f<4;f++){const points=[];for(let j=0;j<=8;j++){const t=j/8*Math.PI*1.45;points.push(v(.008+Math.sin(t)*.022,-.025+f*.016,Math.cos(t)*.026).sub(hip));}
   const finger=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),12,.007,6,false),skin);finger.name='curled grip finger';hand.add(finger);
   for(const t of[.18,.72,1.24]){const knuckle=ellipsoid(hand,'finger knuckle',[.008+Math.sin(t)*.022,-.025+f*.016,Math.cos(t)*.026],[.0085,.0085,.0085],skin);knuckle.scale.setScalar(.009);}
   ellipsoid(hand,'fingernail',[.008+Math.sin(Math.PI*1.45)*.022,-.025+f*.016,Math.cos(Math.PI*1.45)*.026+.003],[.0062,.0088,.0026],nail);
  }
  ellipsoid(hand,'opposed thumb',[-.016,-.025,-side*.028],[.018,.027,.013],skin);ellipsoid(hand,'thumbnail',[-.020,-.041,-side*.034],[.0058,.0082,.0022],nail);
  arms.push({side,shoulder,upper,lower,joint,hand});hands.push(hand);
 }
 // Belt is an illustrative visible restraint, not a crash-tested routing.
 const beltPath=[v(-.05,.46,-.205),v(.065,.29,-.05),v(.11,.03,.165)].map(p=>p);const sash=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(beltPath),24,.018,6,false),belt);sash.name='diagonal driver restraint';group.add(sash);ellipsoid(group,'seat belt buckle',[hip.x+.11,hip.y+.02,hip.z+.17],[.018,.035,.027],metal);
 let visible=true,firstPerson=false;
 const originalFace=face?new Float32Array(face.geometry.attributes.position.array):new Float32Array(0),lidVertices=[];
 for(let i=0;i<originalFace.length;i+=3){const x=originalFace[i],y=originalFace[i+1],z=originalFace[i+2],dz=Math.abs(z)-.03065,dy=y+.0016;if(x>.057&&Math.abs(dz)<.024&&Math.abs(dy)<.022){const weight=(1-Math.pow(Math.abs(dz)/.024,4))*Math.min(1,(.022-Math.abs(dy))/.010);lidVertices.push({i,y,weight});}}
 let lastBlink=-1,steerGaze=0;
 const resolveHW=()=>typeof opts.handwheel==='function'?opts.handwheel():opts.handwheel;
 const life=(lifeApi()||NO_LIFE).create(s=>{torso.scale.x=1+s.breath*.022;torso.position.x=(hip.x-.08)*(1-torso.scale.x);head.position.y=hip.y+.63+s.breath*.0018;
  const hw=resolveHW();steerGaze=clamp((hw&&hw.rotation?hw.rotation.x:0)*.16,-.26,.26);
  head.rotation.set(0,s.yaw+steerGaze,s.pitch);collar.position.y=hip.y+.478+s.breath*.0008;
  if(face&&s.blink!==lastBlink){const positions=face.geometry.attributes.position;for(const vv of lidVertices)positions.array[vv.i+1]=vv.y+(-.0016-vv.y)*vv.weight*s.blink;positions.needsUpdate=true;eyes.visible=s.blink<.78;lastBlink=s.blink;}
 });
 const motionPreference=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null,motionChanged=e=>life.setReducedMotion(e.matches);if(motionPreference){life.setReducedMotion(motionPreference.matches);motionPreference.addEventListener('change',motionChanged);}
 function pose(){const mount=typeof opts.wheelMount==='function'?opts.wheelMount():opts.wheelMount,handwheel=resolveHW();if(!mount||!handwheel)return;cockpit.updateMatrixWorld(true);
  for(const a of arms){const theta=a.side*1.32+Math.sin(handwheel.rotation.x)*.20;
   const target=new T.Vector3(-.026,.225*Math.cos(theta),.225*Math.sin(theta));target.applyMatrix4(mount.matrixWorld);cockpit.worldToLocal(target);
   // Reach clamp: physical bound keeps the two-bone solve well posed.
   const toTarget=new T.Vector3().subVectors(target,a.shoulder),reach=toTarget.length();if(reach>REACH_MAX)target.copy(a.shoulder).addScaledVector(toTarget.normalize(),REACH_MAX);
   // Equal two-bone arm IK with an outward/downward elbow pole.
   const d=new T.Vector3().subVectors(target,a.shoulder),distance=d.length(),direction=d.clone().normalize(),mid=a.shoulder.clone().addScaledVector(direction,distance*.5),pole=v(-.05,-1,a.side*.8).sub(hip);pole.addScaledVector(direction,-pole.dot(direction)).normalize();const h=Math.sqrt(Math.max(0,.275*.275-distance*distance/4)),elbow=mid.addScaledVector(pole,h);
   place(a.upper,a.shoulder,elbow);place(a.lower,elbow,target);a.joint.position.copy(elbow);a.hand.position.copy(target);a.hand.quaternion.copy(mount.quaternion).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),theta));
  }group.visible=visible;head.visible=!firstPerson;
 }
 pose();
 return {group,head,arms,hands,pose,life,update:dt=>life.update(dt),react:life.react,getState:life.getState,
  setVisible(on){visible=Boolean(on);pose();return visible;},
  setFirstPerson(on){firstPerson=Boolean(on);pose();return firstPerson;},
  setSkinTone(id){if(!Object.hasOwn(TONES,id))throw Error('Unknown skin tone');selectSkin(id);return id;},
  getSkinTone:()=>tone,
  dispose(){if(disposed)return;disposed=true;if(motionPreference)motionPreference.removeEventListener('change',motionChanged);life.dispose();for(const r of resources)if(r&&r.dispose)r.dispose();for(const m of[skin,faceSkin,shirt,trousers,shoe,white,belt,metal,nail,eyeMaterial])m.dispose();group.traverse(o=>{if(o.geometry)o.geometry.dispose();});if(group.parent)group.parent.remove(group);}
 };
}
const api={build,TONES,REACH_MAX};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraTouringDriver=api;
})(typeof globalThis!=='undefined'?globalThis:this);
