/* Scania-powered Irizar visual development. Not a Touring body or runtime vehicle. */
(function(root){
'use strict';
const Components=typeof module!=='undefined'&&module.exports?require('./scania_components'):root.AuraScaniaComponents;
const Profile=typeof module!=='undefined'&&module.exports?require('./scania_profile'):root.AuraScaniaProfile;
const stretch=1.1233,bodyX=x=>x>4.5?x+.96:x< -5.5?x-.65:x*stretch+.18;
const specification=Object.freeze({id:'scania_irizar',label:'Scania / Irizar i8-class · Grand Touring',revision:'irizar-study-v4',stage:'manufacturing-study',reference:'03_scania_irizar_6x2_stealth_touring_coach.jpg',length:14.98,width:2.55,height:4.0,wheelRadius:.5375,axles:Object.freeze({front:5.21,drive:-3.58,tag:-5.13}),driver:'left',dimensionsStatus:'15 m i8-class envelope; axle locations and 47-seat packaging remain project assumptions',engineStatus:'DC13 Euro 6 · 500 hp / 368 kW / 2550 Nm; exterior packaging proxy',profile:Profile.selected});
function build(T,P,options={}){
 const s=specification,m=P.makeMaterials(T),group=new T.Group(),body=new T.Group(),chassis=new T.Group(),shell=new T.Group(),cabin=new T.Group(),wheels=[];
 group.name='Scania Irizar development';group.userData={...s};group.add(body,chassis);body.add(shell,cabin);shell.name='exterior shell';cabin.name='Irizar cabin study';
 const paint=new T.MeshStandardMaterial({color:0x515b5d,metalness:.25,roughness:.42}),glass=new T.MeshStandardMaterial({color:0x09171c,metalness:.45,roughness:.15}),trim=new T.MeshStandardMaterial({color:0x101719,roughness:.6}),light=new T.MeshStandardMaterial({color:0xe1f7ff,emissive:0xb7e9ff,emissiveIntensity:1.2}),red=new T.MeshStandardMaterial({color:0xb92d36,emissive:0xa02024,emissiveIntensity:.6});
 function box(parent,name,size,pos,mat){if(parent===shell||parent===cabin){pos=[bodyX(pos[0]),pos[1],pos[2]];if(size[0]>2)size=[size[0]*stretch,size[1],size[2]];}const mesh=new T.Mesh(new T.BoxGeometry(...size),mat);mesh.name=name;mesh.position.set(...pos);parent.add(mesh);return mesh;}
 const frame=P.buildScaniaChassis(T,m,{L:s.length,W:s.width,wheelR:s.wheelRadius,frontX:s.axles.front,driveX:s.axles.drive,tagX:s.axles.tag});frame.group.name='Scania rolling chassis';frame.group.userData.partId='rolling_chassis';chassis.add(frame.group);
 const engine=P.buildDC13(T,m);engine.name='DC13 packaging proxy';engine.position.set(-6.30,.48,0);engine.scale.setScalar(.7);chassis.add(engine);
 box(cabin,'passenger deck',[10.98,.12,2.42],[-1.1,1.48,0],trim);
 // Side skin has real wheel openings, not a rectangular panel hiding tyres.
 function entrySideShape(){const p=new T.Shape();p.moveTo(lo,base);for(const x of Object.values(s.axles).sort((a,b)=>a-b)){const a=Math.asin((base-s.wheelRadius)/r),dx=Math.sqrt(r*r-(base-s.wheelRadius)**2);p.lineTo(x-dx,base);p.absarc(x,s.wheelRadius,r,Math.PI-a,a,true);}p.lineTo(5.90,base);p.lineTo(5.90,2.02);p.lineTo(lo,2.02);p.closePath();return p;}
 const shape=new T.Shape(),lo=-7.37,hi=6.64,base=.25,r=.67;shape.moveTo(lo,base);
 for(const x of Object.values(s.axles).sort((a,b)=>a-b)){const a=Math.asin((base-s.wheelRadius)/r),dx=Math.sqrt(r*r-(base-s.wheelRadius)**2);shape.lineTo(x-dx,base);shape.absarc(x,s.wheelRadius,r,Math.PI-a,a,true);}
 shape.lineTo(hi,base);shape.lineTo(hi,2.02);shape.lineTo(lo,2.02);shape.closePath();
 for(const side of [-1,1]){
  const skin=new T.Mesh(new T.ExtrudeGeometry(side===1?entrySideShape():shape,{depth:.055,bevelEnabled:false}),paint);skin.position.z=side<0?-1.275:1.22;skin.name='arched side skin';shell.add(skin);
  const glazingShape=new T.Shape(),windowEnd=side===1?5.57:6.38;glazingShape.moveTo(-7.12,2.56);glazingShape.lineTo(-5.98,2.13);glazingShape.lineTo(windowEnd,2.13);glazingShape.lineTo(windowEnd-.12,3.25);glazingShape.lineTo(-7.12,3.25);glazingShape.closePath();const sidePane=new T.Mesh(new T.ShapeGeometry(glazingShape),glass);sidePane.material.side=T.DoubleSide;sidePane.name='continuous dark saloon glazing';sidePane.position.z=side*1.25;shell.add(sidePane);
  const shoulderShape=new T.Shape();shoulderShape.moveTo(-7.16,2.0);shoulderShape.lineTo(-5.94,2.0);shoulderShape.lineTo(-5.94,2.13);shoulderShape.lineTo(-7.16,2.58);shoulderShape.closePath();const shoulder=new T.Mesh(new T.ShapeGeometry(shoulderShape),paint);shoulder.material.side=T.DoubleSide;shoulder.name='rising rear shoulder';shoulder.position.z=side*1.253;shell.add(shoulder);
  for(let i=0;i<10;i++)box(shell,'window mullion',[.035,1.13,.055],[-6.1+i*1.22,2.69,side*1.26],trim);
  box(shell,'window belt',[side===1?11.2:11.95,.14,.065],[side===1?-.8:-.45,2.075,side*1.255],paint);
  box(shell,'roof shoulder',[12.35,.26,.18],[-.32,3.43,side*1.17],paint);
  for(const x of [-1.9,-.35,1.2,2.75]){box(shell,'luggage bay seam',[.016,.94,.065],[x,1.05,side*1.26],trim);box(shell,'luggage latch',[.13,.045,.035],[x+.35,1.19,side*1.3],m.chrome);}
  for(const x of [-6,-2,.8,5])box(shell,'amber marker',[.09,.045,.035],[x,.58,side*1.29],m.lampIndicator||light);
  for(const [axle,x] of Object.entries(s.axles))for(let twin=0;twin<(axle==='drive'?2:1);twin++){
   const w=P.buildWheel(T,m,{r:s.wheelRadius}).group,pivot=new T.Group();pivot.name=axle+' wheel pivot';pivot.position.set(x,s.wheelRadius,side*(twin? .72:1.08));for(const mesh of w.children){if(['ventilatedWheelDish','wheelBeadLip'].includes(mesh.userData.type)){const ratio=.28575/(s.wheelRadius*(mesh.userData.type==='wheelBeadLip'?.59:.585));mesh.scale.x=ratio;mesh.scale.y=ratio;}}w.scale.x=1.05;w.userData.tyre=Profile.selected.tyres;w.rotation.y=-side*Math.PI/2;pivot.add(w);chassis.add(pivot);wheels.push({pivot,axle,side});
  }
 }
 box(shell,'roof',[12.65,.18,2.38],[-.3,3.64,0],paint);
 box(shell,'rear engine cover',[.16,2.04,2.42],[-6.72,1.37,0],paint);
 for(let i=0;i<9;i++)box(shell,'rear cooling louvre',[.025,.035,1.55],[-6.81,.76+i*.1,0],trim);
 box(shell,'rear glass',[.045,.78,2.12],[-6.82,2.83,0],glass);
 for(const side of [-1,1])box(shell,'rear lamp',[.045,.68,.14],[-6.82,1.48,side*1.06],red);
 // Tall raked visor and low multi-projector cheeks follow supplied sample 03.
 const visor=Components.buildSplitScreen(T);visor.position.x=.96;shell.add(visor);
 const crown=Components.buildRoofCrown(T);crown.position.x=.5;crown.scale.x=1.08;shell.add(crown);
 box(shell,'front brow',[.24,.18,2.36],[6.01,3.49,0],paint);
 const fascia=Components.buildFascia(T);fascia.group.position.set(7.22,.2,0);shell.add(fascia.group);
 for(const side of [-1,1]){box(shell,'mirror stem',[.48,.07,.075],[5.78,3.14,side*1.43],trim);box(shell,'mirror housing',[.18,.52,.21],[5.94,2.94,side*1.64],trim);}
 // Close the returns between the front fascia/screen and the side entry; no open front-corner voids.
 for(const side of [-1,1]){const start=side===1?6.77:6.62,cheekShape=new T.Shape();cheekShape.moveTo(start,.25);cheekShape.lineTo(7.42,.25);cheekShape.lineTo(7.30,1.36);cheekShape.lineTo(start,1.36);cheekShape.closePath();const cheek=new T.Mesh(new T.ShapeGeometry(cheekShape),paint);cheek.name='front corner return';cheek.position.z=side*1.245;shell.add(cheek);const quarterShape=new T.Shape();quarterShape.moveTo(6.77,1.36);quarterShape.lineTo(7.29,1.36);quarterShape.lineTo(6.92,3.44);quarterShape.lineTo(6.77,3.44);quarterShape.closePath();const quarter=new T.Mesh(new T.ShapeGeometry(quarterShape),glass);quarter.name='front quarter glazing return';quarter.position.z=side*1.24;shell.add(quarter);}
 const rearSignature=new T.Group();rearSignature.name='rear V coach signature';rearSignature.userData.partId='body_shell';for(const side of [-1,1]){const edge=box(rearSignature,'rear V trim',[.025,.035,1.08],[-7.465,2.23,side*.51],m.chrome);edge.rotation.x=side*.22;}shell.add(rearSignature);
 const ancillaries=Components.buildAncillaries(T);for(const id of ['transmission','cooling','exhaust'])ancillaries[id].position.x-=.65;ancillaries.wipers.position.x=.96;for(const id of ['body_cage','climate']){ancillaries[id].scale.x=stretch;ancillaries[id].position.x=.18;}for(const [id,g] of Object.entries(ancillaries))(id==='climate'||id==='body_cage'||id==='wipers'?body:chassis).add(g);
 // Cabin layout is provisional, not a certified seating capacity.
 const upholstery=new T.MeshStandardMaterial({color:0x6e5140,roughness:.78}),insert=new T.MeshStandardMaterial({color:0x253a3b,roughness:.86}),gold=new T.MeshStandardMaterial({color:0xc2a775,metalness:.55,roughness:.4}),warm=new T.MeshStandardMaterial({color:0xf5d9a4,emissive:0xffca80,emissiveIntensity:.7});
 function pad(parent,name,size,pos,mat){const [w,h,d]=size,r=Math.min(.035,w/5,h/5,d/5),shape=new T.Shape();shape.moveTo(-w/2+r,-h/2+r);shape.lineTo(w/2-r,-h/2+r);shape.lineTo(w/2-r,h/2-r);shape.lineTo(-w/2+r,h/2-r);shape.closePath();const geometry=new T.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3,steps:1});geometry.translate(0,0,-d/2+r);const mesh=new T.Mesh(geometry,mat);mesh.name=name;mesh.position.set(...pos);parent.add(mesh);return mesh;}
 const seatTemplate=new T.Group();seatTemplate.name='Irizar passenger seat';
 box(seatTemplate,'pedestal',[.23,.24,.18],[-.04,.12,0],trim);
 pad(seatTemplate,'leather seat cushion',[.47,.13,.43],[0,.30,0],upholstery);
 const back=pad(seatTemplate,'reclined back',[.13,.65,.43],[-.21,.66,0],upholstery);back.rotation.z=.1;
 box(seatTemplate,'back insert',[.025,.42,.32],[-.13,.68,0],insert);
 pad(seatTemplate,'headrest',[.16,.19,.38],[-.24,1.03,0],upholstery);
 for(const side of [-1,1])pad(seatTemplate,'armrest',[.33,.06,.045],[0,.48,side*.245],trim);
 const seatPositions=[],seatModules=[];
 const templates={left:Components.buildSeatModule(T,2,{aisleSide:1}).group,right:Components.buildSeatModule(T,2,{aisleSide:-1}).group,3:Components.buildSeatModule(T,3).group};
 for(let row=0;row<11;row++)for(const side of [-1,1]){const module=templates[side<0?'left':'right'].clone(true);module.position.set(bodyX(3.55-row*.85),1.54,side*.71);module.userData.row=row;module.userData.side=side;cabin.add(module);seatModules.push(module);for(const seat of module.children.filter(o=>o.name.startsWith('upholstered position')))seatPositions.push(new T.Vector3(module.position.x,module.position.y,module.position.z+seat.position.z));}
 const rearBench=templates[3].clone(true);rearBench.position.set(-6.55,1.54,0);rearBench.userData.row=11;cabin.add(rearBench);seatModules.push(rearBench);for(const seat of rearBench.children.filter(o=>o.name.startsWith('upholstered position')))seatPositions.push(new T.Vector3(-6.55,1.54,seat.position.z));
 box(cabin,'aisle carpet',[10.8,.015,.46],[-1.05,1.55,0],insert);
 for(const side of [-1,1]){
  box(cabin,'overhead rack',[10.7,.08,.39],[-1.05,3.05,side*1.01],trim);
  box(cabin,'rack lip',[10.7,.1,.035],[-1.05,3.12,side*.8],upholstery);
  box(cabin,'warm ceiling strip',[10.7,.025,.045],[-1.05,3.28,side*.9],warm);
  box(cabin,'aisle floor strip',[10.7,.015,.02],[-1.05,1.56,side*.26],warm);
  for(let row=0;row<12;row++){
   box(cabin,'curtain fold',[.075,1.02,.06],[3.7-row*.85,2.63,side*1.21],upholstery);
   box(cabin,'reading pod',[.20,.04,.18],[3.55-row*.85,3.0,side*.95],gold);
  }
 }
 const headliner=box(cabin,'closed headliner',[12.0,.06,2.36],[-.3,3.48,0],trim);
 // Lower driver floor, separate from the raised passenger floor and right entry.
 box(cabin,'lower driver floor',[1.94,.1,1.18],[5.22,.99,-.60],insert);
 const driverSeat=seatTemplate.clone(true);driverSeat.name='LHD driver seat';driverSeat.position.set(5.92,1.04,-.72);cabin.add(driverSeat);
 const cockpit=new T.Group();cockpit.name='Irizar driver deck';cockpit.position.x=.96;cabin.add(cockpit);
 box(cockpit,'dashboard',[.55,.23,2.1],[5.79,1.73,-.05],trim);
 box(cockpit,'instrument binnacle',[.21,.25,.62],[5.48,1.91,-.7],upholstery);
 const display=box(cockpit,'instrument display',[.012,.17,.46],[5.36,1.93,-.7],glass);
 if(typeof document!=='undefined'){
  const face=document.createElement('canvas');face.width=512;face.height=256;const ctx=face.getContext('2d');
  if(ctx){ctx.fillStyle='#07161d';ctx.fillRect(0,0,512,256);ctx.fillStyle='#d8f0e9';ctx.font='bold 28px sans-serif';ctx.fillText('SCANIA / IRIZAR',24,40);ctx.font='bold 76px monospace';ctx.fillText('0',40,135);ctx.font='22px sans-serif';ctx.fillText('km/h',112,130);ctx.fillStyle='#e9bb70';ctx.fillText('N  /  PARK',280,120);ctx.fillStyle='#89b5b7';ctx.font='20px sans-serif';ctx.fillText('IGNITION OFF',24,205);ctx.fillText('STUDY',390,235);const texture=new T.CanvasTexture(face);texture.encoding=T.sRGBEncoding;const panel=new T.Mesh(new T.PlaneGeometry(.46,.17),new T.MeshBasicMaterial({map:texture}));panel.name='parked instrument screen';panel.rotation.y=-Math.PI/2;panel.position.set(5.352,1.93,-.7);cockpit.add(panel);}
 }
 const consolePanel=box(cockpit,'Irizar wraparound MMI console',[.32,.52,.59],[5.48,1.62,.29],trim);consolePanel.rotation.y=-.22;
 box(cockpit,'centre screen',[.025,.26,.37],[5.30,1.78,.26],glass);
 const hmiKeys=['CAM','NAV','MEDIA','TEL','CLIMA'];for(let i=0;i<hmiKeys.length;i++){const key=box(cockpit,'MMI '+hmiKeys[i]+' quick key',[.03,.035,.055],[5.28,1.57,-.01+i*.105],gold);key.userData.label=hmiKeys[i];}
 const dial=new T.Mesh(new T.CylinderGeometry(.05,.05,.035,20),gold);dial.name='MMI swivel controller';dial.rotation.z=Math.PI/2;dial.position.set(5.29,1.46,.27);cockpit.add(dial);
 box(cockpit,'dashboard fridge lid',[.29,.06,.40],[5.62,1.48,.77],upholstery);
 box(cockpit,'retarder stalk',[.045,.035,.22],[5.22,1.75,-.45],trim);
 const selector=box(cockpit,'Opticruise D N R selector',[.05,.07,.15],[4.95,1.66,-.29],gold);selector.userData={forwardGears:12,transmission:'automated manual',mode:'parked inspection'};

 if(typeof document!=='undefined'){const face=document.createElement('canvas');face.width=512;face.height=320;const c=face.getContext('2d');if(c){c.fillStyle='#091b2b';c.fillRect(0,0,512,320);c.fillStyle='#b7deff';c.font='bold 33px sans-serif';c.fillText('IRIZAR  /  MMI',24,49);c.font='25px sans-serif';c.fillText('CAM    NAV    MEDIA',24,107);c.fillText('CLIMATE       21 °C',24,168);c.fillText('12-SPEED OPTICRUISE',24,230);c.fillStyle='#edcd92';c.fillText('N   •   RETARDER  0',24,288);const texture=new T.CanvasTexture(face);texture.encoding=T.sRGBEncoding;const panel=new T.Mesh(new T.PlaneGeometry(.37,.26),new T.MeshBasicMaterial({map:texture}));panel.name='Irizar MMI information screen';panel.rotation.y=-Math.PI/2;panel.position.set(5.284,1.78,.26);cockpit.add(panel);}}
 const wheelMount=new T.Group();wheelMount.position.set(5.28,1.83,-.72);wheelMount.rotation.z=-.32;cockpit.add(wheelMount);
 const column=new T.Mesh(new T.CylinderGeometry(.045,.055,.38,12),trim);column.rotation.z=Math.PI/2;column.position.x=.16;wheelMount.add(column);
 const handwheel=new T.Group();handwheel.name='four spoke handwheel';wheelMount.add(handwheel);
 const rim=new T.Mesh(new T.TorusGeometry(.235,.024,10,32),upholstery);rim.rotation.y=Math.PI/2;handwheel.add(rim);
 for(let i=0;i<4;i++){const spoke=box(handwheel,'wheel spoke',[.035,.19,.035],[0,0,0],trim);spoke.rotation.x=i*Math.PI/2;spoke.position.set(0,Math.cos(i*Math.PI/2)*.1,Math.sin(i*Math.PI/2)*.1);}
 box(handwheel,'wheel hub',[.065,.115,.115],[0,0,0],gold);
 const switchTargets=[];
 function control(name,z){const b=box(cockpit,name,[.04,.065,.075],[5.48,1.64,z],gold);b.userData.control=name;switchTargets.push(b);return b;}
 control('entryDoor',-.25);control('cabinLights',-.12);control('headlights',.01);
 box(cockpit,'selector pedestal',[.35,.40,.22],[4.95,1.28,-.29],trim);
 box(cockpit,'selector lever',[.045,.19,.045],[4.95,1.56,-.29],gold);
 for(const z of [-.85,-.63])box(cockpit,'driver pedal',[.13,.045,.10],[5.48,1.11,z],trim);
 // Four steps enter from the right, with an unobstructed opening in the side skin.
 const stairs=[];
 for(let i=0;i<4;i++){
  const y=.45+i*.27,z=1.16-i*.245;
  const step=box(cabin,'entry step '+(i+1),[.80,.09,.25],[5.34,y-.045,z],trim);stairs.push(step);
  box(cabin,'step safety nosing',[.80,.018,.025],[5.34,y+.005,z+.12],gold);
 }
 box(cabin,'entry landing',[.94,.09,.30],[4.84,1.49,.08],trim);
 box(cabin,'stair grab rail',[.045,1.25,.045],[4.87,1.70,.57],gold);
 box(cabin,'stair outer frame',[.055,2.58,.08],[4.87,1.54,1.28],paint);
 box(shell,'entry header',[.88,.66,.075],[5.34,3.10,1.28],paint);
 box(shell,'left front quarter glazing',[.58,1.5,.045],[5.82,2.65,-1.23],glass);
 const door=new T.Group();door.name='right entry door hinge';door.position.set(6.75,.27,1.30);shell.add(door);
 box(door,'entry lower panel',[.86,1.0,.065],[-.43,.50,0],paint);
 box(door,'entry door glass',[.80,1.43,.04],[-.43,1.74,0],glass);
 for(const x of [-.86,0])box(door,'entry frame',[.035,2.5,.075],[x,1.25,0],paint);
 box(door,'entry handle',[.025,.22,.035],[-.73,1.12,.055],gold);
 const cabinLamp=new T.PointLight(0xffd6a0,.5,9,2);cabinLamp.name='saloon illumination';cabinLamp.position.set(-.8,2.98,0);cabin.add(cabinLamp);
 for(const [role,material] of [['paint',paint],['glass',glass],['dark',trim],['leather',upholstery],['insert',insert],['gold',gold]])material.userData.scaniaRole=role;
 let flavour='atlantic';function setFlavour(id){Profile.applyFlavour(group,id);flavour=id;return id;}
 setFlavour(options.flavour||Profile.readFlavour());
 const state={view:'assembled',steering:0,doorOpen:false,doorAngle:0,cabinLights:true,headlights:true};
 function setView(view){if(!['assembled','chassis','exploded','cabin'].includes(view))throw Error('Unknown Irizar view');state.view=view;body.visible=view!=='chassis';shell.visible=view!=='cabin';headliner.visible=view!=='cabin';body.position.y=view==='exploded'?2.6:0;}
 function setSteering(value){const n=Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;state.steering=n;handwheel.rotation.x=-n*Math.PI;for(const w of wheels)w.pivot.rotation.y=w.axle==='front'?n*.5:w.axle==='tag'?-n*.15:0;return n;}
 function setDoor(open){state.doorOpen=Boolean(open);return state.doorOpen;}
 function setLights(which,on){if(!['cabinLights','headlights'].includes(which))throw Error('Unknown light circuit');state[which]=Boolean(on);if(which==='cabinLights'){warm.emissiveIntensity=on?.7:0;cabinLamp.visible=Boolean(on);}else{fascia.headlampMaterial.emissiveIntensity=on?1.2:0;fascia.headlampMaterial.color.setHex(on?0xe1f7ff:0x45515a);}}
 function interact(name){if(name==='entryDoor')return setDoor(!state.doorOpen);if(['cabinLights','headlights'].includes(name)){setLights(name,!state[name]);return state[name];}return false;}
 function update(dt){const t=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0,target=state.doorOpen?1.18:0;state.doorAngle+=Math.max(-t*1.8,Math.min(t*1.8,target-state.doorAngle));door.rotation.y=state.doorAngle;}
 function dispose(){const geometries=new Set(),materials=new Set(),textures=new Set();group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const a of [].concat(o.material))materials.add(a);});geometries.forEach(g=>g.dispose());materials.forEach(m=>{for(const value of Object.values(m))if(value?.isTexture)textures.add(value);m.dispose();});textures.forEach(t=>t.dispose());}
 return {group,body,chassis,shell,cabin,wheels,cockpit,handwheel,driverSeat,seatPositions,seatModules,fascia,ancillaries,stairs,door,switchTargets,setView,setSteering,setDoor,setLights,interact,update,setFlavour,getState:()=>({...state,flavour}),dispose};
}
const api={specification,bodyX,build};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraScaniaIrizar=api;
})(typeof globalThis!=='undefined'?globalThis:this);
