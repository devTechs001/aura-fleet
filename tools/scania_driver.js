/* Original procedural seated driver and low-speed steering geometry; not OEM ergonomics or a driving physics solver. */
(function(root){'use strict';
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):0;
function solveSteering(value,axles,track=2.16){const input=clamp(value,-1,1),front=input*32*Math.PI/180,L=axles.front-axles.drive,curvature=Math.tan(front)/L;const angle=(x,z)=>!curvature||x===axles.drive?0:Math.atan((x-axles.drive)*curvature/(1+z*curvature));return {input,handwheel:-input*3*Math.PI,front,tag:angle(axles.tag,0),curvature,radius:curvature?1/Math.abs(curvature):null,wheels:['front','drive','tag'].flatMap(axle=>[-1,1].map(side=>({axle,side,angle:angle(axles[axle],side*track/2)})))};}
function build(T,cockpit,wheelMount,handwheel){
 const group=new T.Group();group.name='posed touring coach driver';group.userData={partId:'cockpit',design:'original procedural adult, assisted hand regrip; not an ergonomic certification'};cockpit.add(group);
 const mat=(color,roughness=.78)=>new T.MeshStandardMaterial({color,roughness});const skin=mat(0x875338),shirt=mat(0x294957),trousers=mat(0x1a2531),shoe=mat(0x171c21,.43),hair=mat(0x151719),white=mat(0xe4d7c0),pupil=mat(0x151b1d),belt=mat(0x20262b),metal=mat(0x77838a,.35);
 function ellipsoid(parent,name,at,scale,material){const mesh=new T.Mesh(new T.SphereGeometry(1,24,16),material);mesh.name=name;mesh.position.set(...at);mesh.scale.set(...scale);parent.add(mesh);return mesh;}
 function link(parent,name,a,b,r1,r2,material){const mesh=new T.Mesh(new T.CylinderGeometry(r2,r1,1,16),material);mesh.name=name;parent.add(mesh);place(mesh,a,b);return mesh;}
 function place(mesh,a,b){const d=new T.Vector3().subVectors(b,a);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.scale.y=d.length();mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
 const v=(x,y,z)=>new T.Vector3(x,y,z),hip=v(4.96,1.53,-.72);
 ellipsoid(group,'uniform seated pelvis',hip.toArray(),[.16,.12,.205],trousers);
 ellipsoid(group,'tailored uniform torso',[4.88,1.77,-.72],[.135,.26,.215],shirt);
 // Structured collar, placket and shirt buttons make the clothing read at cockpit scale.
 function clothPatch(name,points,material){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));geometry.computeVertexNormals();const mesh=new T.Mesh(geometry,material);mesh.material.side=T.DoubleSide;mesh.name=name;group.add(mesh);return mesh;}
 for(const side of [-1,1])clothPatch('folded shirt collar',[[4.969,1.996,-.72+side*.028],[4.986,1.973,-.72+side*.082],[5.007,1.932,-.72+side*.040]],shirt);

 for(let i=0;i<5;i++)ellipsoid(group,'shirt button',[5.008,1.68+i*.047,-.72],[.007,.007,.007],white);
 clothPatch('uniform chest pocket',[[5.011,1.86,-.635],[5.011,1.86,-.565],[5.011,1.803,-.565],[5.011,1.86,-.635],[5.011,1.803,-.565],[5.011,1.803,-.635]],shirt);
 ellipsoid(group,'neck',[4.88,2.028,-.72],[.059,.085,.060],skin);
 const head=new T.Group();head.name='driver head and facial features';head.position.set(4.91,2.16,-.72);group.add(head);
 ellipsoid(head,'sculpted head',[0,0,0],[.088,.119,.085],skin);ellipsoid(head,'jaw',[.025,-.062,0],[.065,.049,.067],skin);
 ellipsoid(head,'short hair cap',[-.013,.066,0],[.084,.063,.085],hair);
 for(const s of [-1,1]){ellipsoid(head,'ear',[-.006,-.002,s*.084],[.014,.027,.010],skin);ellipsoid(head,'eye',[.080,.018,s*.034],[.004,.006,.014],white);ellipsoid(head,'iris',[.084,.018,s*.034],[.002,.0045,.006],pupil);ellipsoid(head,'eyebrow',[.080,.040,s*.034],[.004,.003,.019],hair);}
 ellipsoid(head,'nose',[.085,-.009,0],[.018,.026,.014],skin);ellipsoid(head,'lower lip',[.084,-.052,0],[.004,.003,.022],skin);
 const arms=[];for(const side of [-1,1]){const z=-.72+side*.155,knee=v(5.32,1.40,z),ankle=v(5.44,1.17,z);link(group,'uniform thigh',hip.clone().add(v(0,0,side*.105)),knee,.090,.075,trousers);ellipsoid(group,'trouser knee',knee.toArray(),[.085,.075,.078],trousers);link(group,'uniform lower leg',knee,ankle,.074,.046,trousers);ellipsoid(group,'driver shoe',[5.49,1.115,z],[.123,.048,.060],shoe);
  const shoulder=v(4.90,1.945,-.72+side*.195),elbow=v(5.03,1.72,-.72+side*.27),wrist=v(5.22,1.84,-.72+side*.19);
  const upper=link(group,'uniform upper sleeve',shoulder,elbow,.069,.055,shirt),lower=link(group,'driver forearm',elbow,wrist,.047,.033,skin),joint=ellipsoid(group,'elbow',elbow.toArray(),[.052,.052,.052],skin),hand=new T.Group();hand.name='rim gripping hand';group.add(hand);
  ellipsoid(hand,'palm',[0,0,0],[.027,.041,.039],skin);
  for(let f=0;f<4;f++){const points=[];for(let j=0;j<=8;j++){const t=j/8*Math.PI*1.45;points.push(v(.008+Math.sin(t)*.022,-.025+f*.016,Math.cos(t)*.026));}const finger=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),12,.007,6,false),skin);finger.name='curled grip finger';hand.add(finger);}
  ellipsoid(hand,'opposed thumb',[-.016,-.025,-side*.028],[.018,.027,.013],skin);arms.push({side,shoulder,upper,lower,joint,hand});
 }
 // Belt is an illustrative visible restraint, not a crash-tested routing.
 const beltPath=[[4.91,1.99,-.925],[5.025,1.82,-.77],[5.07,1.56,-.555]].map(p=>new T.Vector3(...p));const sash=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(beltPath),24,.018,6,false),belt);sash.name='diagonal driver restraint';group.add(sash);ellipsoid(group,'seat belt buckle',[5.07,1.55,-.55],[.018,.035,.027],metal);
 let visible=true,firstPerson=false,appearance='navy';
 function pose(){cockpit.updateMatrixWorld(true);for(const a of arms){const theta=a.side*1.32+Math.sin(handwheel.rotation.x)*.20;
   const target=new T.Vector3(-.026,.225*Math.cos(theta),.225*Math.sin(theta));target.applyMatrix4(wheelMount.matrixWorld);cockpit.worldToLocal(target);
   // Equal two-bone arm IK with an outward/downward elbow pole.
   const d=new T.Vector3().subVectors(target,a.shoulder),distance=d.length(),direction=d.clone().normalize(),mid=a.shoulder.clone().addScaledVector(direction,distance*.5),pole=v(-.05,-1,a.side*.8);pole.addScaledVector(direction,-pole.dot(direction)).normalize();const h=Math.sqrt(Math.max(0,.275*.275-distance*distance/4)),elbow=mid.addScaledVector(pole,h);
   place(a.upper,a.shoulder,elbow);place(a.lower,elbow,target);a.joint.position.copy(elbow);a.hand.position.copy(target);a.hand.quaternion.copy(wheelMount.quaternion).multiply(new T.Quaternion().setFromAxisAngle(v(1,0,0),-theta));a.hand.userData.gripTarget=target.toArray();
  }group.visible=visible;head.visible=!firstPerson;}
 pose();return {group,head,arms,pose,setVisible(on){visible=Boolean(on);pose();return visible;},setFirstPerson(on){firstPerson=Boolean(on);head.visible=!firstPerson;},setAppearance(id){if(!['navy','stone'].includes(id))throw Error('Unknown driver uniform');appearance=id;shirt.color.setHex(id==='navy'?0x294957:0xaaa38b);return id;},setSkin(tone){const tones={deep:0x613b29,warm:0x875338,light:0xc18e70};if(!Object.hasOwn(tones,tone))throw Error('Unknown skin tone');skin.color.setHex(tones[tone]);return tone;},getState:()=>({driverVisible:visible,driverFirstPerson:firstPerson,driverUniform:appearance})};
}
const api={solveSteering,build};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraScaniaDriver=api;
})(typeof globalThis!=='undefined'?globalThis:this);
