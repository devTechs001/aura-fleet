/* Scania-powered Irizar visual development. Not a Touring body or runtime vehicle. */
(function(root){
'use strict';
const Components=typeof module!=='undefined'&&module.exports?require('./scania_components'):root.AuraScaniaComponents;
const Cockpit=typeof module!=='undefined'&&module.exports?require('./scania_cockpit'):root.AuraScaniaCockpit;
const Profile=typeof module!=='undefined'&&module.exports?require('./scania_profile'):root.AuraScaniaProfile;
const stretch=1.1233,bodyX=x=>x>4.5?x+.96:x< -5.5?x-.65:x*stretch+.18;
const specification=Object.freeze({id:'scania_irizar',label:'Scania / Irizar i8-class · Grand Touring',revision:'irizar-study-v6',stage:'manufacturing-study',reference:'03_scania_irizar_6x2_stealth_touring_coach.jpg',length:14.98,width:2.55,height:4.0,wheelRadius:.5375,axles:Object.freeze({front:5.21,drive:-3.58,tag:-5.13}),driver:'left',dimensionsStatus:'15 m i8-class envelope; axle locations and 47-seat packaging remain project assumptions',engineStatus:'DC13 Euro 6 · 500 hp / 368 kW / 2550 Nm; exterior packaging proxy',profile:Profile.selected});
function build(T,P,options={}){
 const s=specification,m=P.makeMaterials(T),group=new T.Group(),body=new T.Group(),chassis=new T.Group(),shell=new T.Group(),cabin=new T.Group(),wheels=[];
 group.name='Scania Irizar development';group.userData={...s};group.add(body,chassis);body.add(shell,cabin);shell.name='exterior shell';cabin.name='Irizar cabin study';
 const paint=new T.MeshStandardMaterial({color:0x515b5d,metalness:.25,roughness:.42}),glass=new T.MeshStandardMaterial({color:0x09171c,metalness:.45,roughness:.15}),trim=new T.MeshStandardMaterial({color:0x101719,roughness:.6}),light=new T.MeshStandardMaterial({color:0xe1f7ff,emissive:0xb7e9ff,emissiveIntensity:1.2}),red=new T.MeshStandardMaterial({color:0xb92d36,emissive:0xa02024,emissiveIntensity:.6});
 function box(parent,name,size,pos,mat){if(parent===shell||parent===cabin){pos=[bodyX(pos[0]),pos[1],pos[2]];if(size[0]>2)size=[size[0]*stretch,size[1],size[2]];}const mesh=new T.Mesh(new T.BoxGeometry(...size),mat);mesh.name=name;mesh.position.set(...pos);parent.add(mesh);return mesh;}
 const frame=P.buildScaniaChassis(T,m,{L:s.length,W:s.width,wheelR:s.wheelRadius,frontX:s.axles.front,driveX:s.axles.drive,tagX:s.axles.tag});frame.group.name='Scania rolling chassis';frame.group.userData.partId='rolling_chassis';chassis.add(frame.group);
 const engine=P.buildDC13(T,m);engine.name='DC13 packaging proxy';engine.position.set(-6.30,.48,0);engine.scale.setScalar(.7);chassis.add(engine);
 const deck=Cockpit.buildDeck(T);cabin.add(deck);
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
 const rearBody=Components.buildRearBody(T),rearLighting=Components.buildRearLighting(T);shell.add(rearBody,rearLighting.group);
 box(shell,'rear glass',[.045,.78,2.12],[-6.82,2.83,0],glass);
 // Tall raked visor and low multi-projector cheeks follow supplied sample 03.
 const visor=Components.buildSplitScreen(T);visor.position.x=.96;shell.add(visor);
 const crown=Components.buildRoofCrown(T);crown.position.x=.5;crown.scale.x=1.08;shell.add(crown);
 box(shell,'front brow',[.24,.18,2.36],[6.01,3.49,0],paint);
 const fascia=Components.buildFascia(T);fascia.group.position.set(7.22,.2,0);shell.add(fascia.group);
 const mirrors=Components.buildCurvedMirrors(T);shell.add(mirrors);
 // Close the returns between the front fascia/screen and the side entry; no open front-corner voids.
 for(const side of [-1,1]){const start=side===1?6.77:6.62,cheekShape=new T.Shape();cheekShape.moveTo(start,.25);cheekShape.lineTo(7.42,.25);cheekShape.lineTo(7.30,1.36);cheekShape.lineTo(start,1.36);cheekShape.closePath();const cheek=new T.Mesh(new T.ShapeGeometry(cheekShape),paint);cheek.name='front corner return';cheek.position.z=side*1.245;shell.add(cheek);const quarterShape=new T.Shape();quarterShape.moveTo(6.77,1.36);quarterShape.lineTo(7.29,1.36);quarterShape.lineTo(6.92,3.44);quarterShape.lineTo(6.77,3.44);quarterShape.closePath();const quarter=new T.Mesh(new T.ShapeGeometry(quarterShape),glass);quarter.name='front quarter glazing return';quarter.position.z=side*1.24;shell.add(quarter);}
 const ancillaries=Components.buildAncillaries(T);for(const id of ['transmission','cooling','exhaust'])ancillaries[id].position.x-=.65;ancillaries.wipers.position.x=.96;for(const id of ['body_cage','climate']){ancillaries[id].scale.x=stretch;ancillaries[id].position.x=.18;}for(const [id,g] of Object.entries(ancillaries))(id==='climate'||id==='body_cage'||id==='wipers'?body:chassis).add(g);
 // Cabin layout is provisional, not a certified seating capacity.
 const upholstery=Components.leatherMaterial(T),insert=new T.MeshStandardMaterial({color:0x253a3b,roughness:.86}),gold=new T.MeshStandardMaterial({color:0xc2a775,metalness:.55,roughness:.4}),warm=new T.MeshStandardMaterial({color:0xf5d9a4,emissive:0xffca80,emissiveIntensity:.7});
 const seatPositions=[],seatModules=[];
 const templates={left:Components.buildSeatModule(T,2,{aisleSide:1}).group,right:Components.buildSeatModule(T,2,{aisleSide:-1}).group,3:Components.buildSeatModule(T,3).group};
 for(let row=0;row<11;row++)for(const side of [-1,1]){const module=templates[side<0?'left':'right'].clone(true);module.position.set(bodyX(3.55-row*.85),1.54,side*.71);module.userData.row=row;module.userData.side=side;cabin.add(module);seatModules.push(module);for(const seat of module.children.filter(o=>o.name.startsWith('upholstered position')))seatPositions.push(new T.Vector3(module.position.x,module.position.y,module.position.z+seat.position.z));}
 const rearBench=templates[3].clone(true);rearBench.position.set(-6.55,1.54,0);rearBench.userData.row=11;cabin.add(rearBench);seatModules.push(rearBench);for(const seat of rearBench.children.filter(o=>o.name.startsWith('upholstered position')))seatPositions.push(new T.Vector3(-6.55,1.54,seat.position.z));
 const finish=Components.buildCabinFinish(T,bodyX);cabin.add(finish.trim,finish.lights);
 const headliner=box(cabin,'closed headliner',[12.0,.06,2.36],[-.3,3.48,0],trim);
 const cockpitAssembly=Cockpit.buildCockpit(T),cockpit=cockpitAssembly.group,{driverSeat,handwheel,switchTargets,hmiTargets}=cockpitAssembly;cabin.add(cockpit);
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
 let comfort={recline:0,headrest:0};function setComfort(recline,headrest){const value=Components.setModuleComfort(seatModules[0],recline,headrest);comfort={recline:value.recline,headrest:value.headrest};for(const module of seatModules.slice(1))Components.setModuleComfort(module,comfort.recline,comfort.headrest);return {...comfort};}
 const state={view:'assembled',steering:0,doorOpen:false,doorAngle:0,cabinLights:true,headlights:true,rearMode:'running'};let lampTime=0;
 function setView(view){if(!['assembled','chassis','exploded','cabin'].includes(view))throw Error('Unknown Irizar view');state.view=view;body.visible=view!=='chassis';shell.visible=view!=='cabin';headliner.visible=view!=='cabin';body.position.y=view==='exploded'?2.6:0;}
 function setSteering(value){const n=Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;state.steering=n;handwheel.rotation.x=-n*Math.PI;for(const w of wheels)w.pivot.rotation.y=w.axle==='front'?n*.5:w.axle==='tag'?-n*.15:0;return n;}
 function setDoor(open){state.doorOpen=Boolean(open);return state.doorOpen;}
 function setLights(which,on){if(!['cabinLights','headlights'].includes(which))throw Error('Unknown light circuit');state[which]=Boolean(on);if(which==='cabinLights'){finish.materials.forEach(mat=>mat.emissiveIntensity=on?.7:0);cabinLamp.visible=Boolean(on);}else{fascia.headlampMaterial.emissiveIntensity=on?1.2:0;fascia.headlampMaterial.color.setHex(on?0xe1f7ff:0x45515a);}}
 function setRearMode(mode){state.rearMode=rearLighting.setMode(mode);return state.rearMode;}
 function interact(name){if(name?.startsWith('hmi:'))return cockpitAssembly.setHmiPage(name.slice(4));if(name==='entryDoor')return setDoor(!state.doorOpen);if(['cabinLights','headlights'].includes(name)){setLights(name,!state[name]);return state[name];}return false;}
 function update(dt){const t=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0,target=state.doorOpen?1.18:0;state.doorAngle+=Math.max(-t*1.8,Math.min(t*1.8,target-state.doorAngle));door.rotation.y=state.doorAngle;lampTime+=t;rearLighting.tick(lampTime);}
 function dispose(){const geometries=new Set(),materials=new Set(),textures=new Set();group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const a of [].concat(o.material))materials.add(a);});geometries.forEach(g=>g.dispose());materials.forEach(m=>{for(const value of Object.values(m))if(value?.isTexture)textures.add(value);m.dispose();});textures.forEach(t=>t.dispose());}
 return {group,body,chassis,shell,cabin,wheels,cockpit,handwheel,driverSeat,seatPositions,seatModules,deck,cockpitAssembly,hmiTargets,setComfort,setDashboardMode:cockpitAssembly.setDashboardMode,setHmiPage:cockpitAssembly.setHmiPage,fascia,ancillaries,rearBody,rearLighting,mirrors,finish,stairs,door,switchTargets,setRearMode,setView,setSteering,setDoor,setLights,interact,update,setFlavour,getState:()=>({...state,flavour,comfort:{...comfort},...cockpitAssembly.getState()}),dispose};
}
const api={specification,bodyX,build};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraScaniaIrizar=api;
})(typeof globalThis!=='undefined'?globalThis:this);
