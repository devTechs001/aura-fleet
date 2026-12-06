/* Original research-informed cabin/lighting package. Visual controls, not an electrical approval. */
(function(root){'use strict';
const B=typeof module!=='undefined'&&module.exports?require('./scania_body_finish'):root.AuraScaniaBodyFinish;
const C=typeof module!=='undefined'&&module.exports?require('./scania_components'):root.AuraScaniaComponents;
const scenes=Object.freeze({warm:{colour:0xffc17a,level:.8},lounge:{colour:0xb095ff,level:.65},night:{colour:0xffa250,level:.18},boarding:{colour:0xffe3bc,level:1}});
const tourStops=Object.freeze([
 {name:'Welcome aboard · passenger entry',position:[5.9,2.4,.05],target:[6.04,.9,.95]},
 {name:'Front deck · illuminated controls',position:[4.83,2.35,.05],target:[6.30,1.68,-.55]},
 {name:'Leather ceiling · indirect coves',position:[3.55,2.55,0],target:[-.3,3.35,0]},
 {name:'Saloon · ambient and reading lights',position:[1.5,2.48,0],target:[-4,2.4,0]},
 {name:'Curtains and wall USB / AC outlets',position:[-.4,2.38,0],target:[-1.35,2.14,1.22]},
 {name:'Rear lounge · continuous triple bench',position:[-5.1,2.4,0],target:[-6.7,2.3,0]}
].map(s=>Object.freeze({...s,position:Object.freeze(s.position),target:Object.freeze(s.target)})));
function clamp(v,fallback=0){return Number.isFinite(v)?Math.max(0,Math.min(1,v)):fallback;}
function build(T,model){
 const groups={},m=B.materials(T),targets=[],curtains=[],zones={},pointLights=[];m.paint.side=T.DoubleSide;
 function group(key,id,parent){const g=new T.Group();g.name='Grand Touring '+key;g.userData.partId=id;parent.add(g);groups[key]=g;return g;}
 const lighting=group('layered lighting','lighting',model.cabin),trim=group('leather ceiling and curtains','interior_trim',model.cabin),entry=group('finished stairs','entry',model.cabin),partition=group('cockpit deck partition','glazing',model.cabin),controls=group('front deck controls','cockpit',model.cockpit),outside=group('perimeter lighting','lighting',model.shell),front=group('front corner closure','body_shell',model.shell),lenses=group('headlamp outer casings','fascia',model.shell);
 const box=(g,n,s,p,mat,r=.012)=>B.roundedBox(T,g,n,s,p,mat,r),tube=(g,n,p,r,mat)=>B.tube(T,g,n,p,r,mat);
 const leather=C.leatherMaterial(T,0x30272a),thread=new T.MeshStandardMaterial({color:0xb6a081,roughness:.7}),rubber=new T.MeshStandardMaterial({color:0x172027,roughness:.94}),fabric=new T.MeshStandardMaterial({color:0x344254,roughness:.96,side:T.DoubleSide});fabric.userData.scaniaRole='insert';
 function zone(id,colour){const material=new T.MeshStandardMaterial({color:colour,emissive:colour,emissiveIntensity:1.6,roughness:.36});zones[id]=material;return material;}
 const ambient=zone('ambient',0xffc17a),reading=zone('reading',0xffe4bb),steps=zone('steps',0xffd6a3),exterior=zone('exterior',0xe0eeff),dash=zone('dashboard',0x79d1e6),power=zone('power',0x78d8a4);
 // Extensive diffused coves, valance lines, skirting, ceiling ribs and backlit wall accents.
 for(const side of [-1,1]){
  for(const [y,z,w] of [[3.35,.75,.028],[3.18,1.12,.018],[1.70,1.125,.014],[1.565,.27,.012]])box(lighting,'continuous indirect ambient diffuser',[12.1,w,.025],[-1.02,y,side*z],ambient);
  tube(trim,'leather wrapped cant rail',[[-7.05,3.35,side*.91],[-1,3.35,side*.91],[5.02,3.35,side*.91]],.065,leather);
  tube(trim,'cant rail double seam',[[-7.04,3.31,side*.86],[-1,3.31,side*.86],[5.01,3.31,side*.86]],.0025,thread);
  for(let i=0;i<6;i++){
   const x=-6.1+i*2.0;
   if(side===1){C.softPad(T,trim,'quilted leather ceiling panel',[1.80,.065,.64],[x,3.375,0],leather);
   for(const z of [-.22,0,.22])tube(trim,'ceiling diamond stitching',[[x-.75,3.337,z],[x-.37,3.334,z+.09],[x,3.334,z],[x+.37,3.334,z-.09],[x+.75,3.337,z]],.0018,thread);}
   if(side===1)box(lighting,'ceiling cross rib light',[.026,.012,1.48],[x+.91,3.355,0],ambient);
  }
  for(let row=0;row<11;row++)box(lighting,'reading light diffuser',[.07,.012,.06],[4.16-row*.954805,2.925,side*.97],reading);
  // Concealed rails, two traversing pleated leaves per window bay.
  for(let bay=0;bay<9;bay++){
   const x=4.65-bay*1.36;
   box(trim,'concealed curtain rail',[1.30,.035,.045],[x,3.16,side*1.208],m.dark);
   for(const half of [-1,1]){
    const geo=new T.PlaneGeometry(1,1.0,24,8),p=geo.attributes.position;
    for(let j=0;j<p.count;j++)p.setZ(j,Math.sin((p.getX(j)+.5)*Math.PI*16)*.009);
    geo.computeVertexNormals();const leaf=new T.Mesh(geo,fabric);leaf.name='traversing pleated curtain';leaf.position.set(x+half*.59,2.64,side*1.222);leaf.userData={bay,side,half,centre:x};trim.add(leaf);curtains.push(leaf);
   }
   box(trim,'curtain tieback',[.035,.035,.035],[x+.60,2.57,side*1.205],thread);
  }
  // Outlets are modelled visual accessories: no implied mains wiring or safety certification.
  for(let i=0;i<6;i++){
   const x=3.7-i*1.9,panel=box(trim,'wall USB and AC socket panel',[.17,.105,.026],[x,2.06,side*1.125],m.dark);
   panel.userData={accessory:'USB and covered AC outlet',electricalSimulation:false};
   for(const dx of [-.045,-.015])box(trim,'USB socket recess',[.018,.008,.006],[x+dx,2.075,side*1.107],rubber);
   box(trim,'covered AC outlet',[.055,.065,.010],[x+.042,2.06,side*1.106],m.alloy);
   box(lighting,'socket power indicator',[.009,.009,.006],[x-.052,2.035,side*1.105],power);
  }
  box(outside,'luggage loading light diffuser',[9.2,.025,.025],[-.4,.43,side*1.286],exterior);
  for(const x of [-5.8,-2.0,2.0,5.65])box(outside,'roof edge courtesy lamp',[.16,.032,.034],[x,3.22,side*1.277],exterior);
 }
 // Fill staircase risers and connect the last landing to the actual raised deck end at x=5.112.
 const oldLanding=model.cabin.getObjectByName('entry landing');if(oldLanding)oldLanding.parent.remove(oldLanding);
 box(entry,'entry landing',[1.62,.09,.44],[5.59,1.49,.06],rubber);const oldRail=model.cabin.getObjectByName('stair grab rail');if(oldRail)oldRail.parent.remove(oldRail);
 box(entry,'threshold weather seal',[.84,.04,.095],[6.33,.29,1.267],rubber);
 for(let i=0;i<4;i++){
  const top=.45+i*.27,bottom=.27,z=1.285-i*.245,x=i<2?6.33:6.17-(i-2)*.26;
  box(entry,'closed anti slip stair riser',[.80,top-.09-bottom,.25],[x,(top-.09+bottom)/2,z-.125],rubber);
  box(lighting,'recessed stair nosing light',[.68,.012,.018],[x,top-.025,z+.018],steps);
 }
 box(entry,'landing transition riser',[1.62,.185,.045],[5.59,1.3525,.26],rubber);box(entry,'landing safety nosing',[1.62,.012,.035],[5.59,1.541,.29],m.alloy);
 for(const side of [-1,1]){const topX=5.52+side*.425,midX=6.17+side*.425,bottomX=6.33+side*.425,jambX=side<0?5.88:6.78;tube(entry,'continuous stair handrail',[[topX,1.555,.24],[topX,2.39,.24],[topX+.06,2.44,.30],[midX,side>0?2.03:1.90,.67],...(side>0?[[6.64,1.98,1.13],[6.70,1.64,1.20]]:[]),[bottomX,1.35,1.24],[jambX,1.35,1.251]],.022,m.alloy);box(entry,'handrail landing mounting foot',[.10,.025,.10],[topX,1.548,.24],m.alloy);box(entry,'handrail door jamb mounting foot',[.065,.085,.035],[jambX,1.35,1.251],m.alloy);}
 // Glazed side screens behind the driver and beside the passenger deck. Central passage remains clear.
 const partitionGlass=new T.MeshPhysicalMaterial({color:0x8cafbd,transparent:true,opacity:.19,roughness:.09,metalness:.08,side:T.DoubleSide,depthWrite:false,clearcoat:.8});
 for(const side of [-1,1]){
  box(partition,'cockpit deck safety glass',[.018,1.50,.84],[4.58,2.36,side*.78],partitionGlass,.012);
  for(const z of [side*.34,side*1.22])box(partition,'partition frame post',[.04,1.68,.035],[4.58,2.37,z],m.dark);
  for(const y of [1.54,3.20])box(partition,'partition frame crossmember',[.04,.035,.91],[4.58,y,side*.78],m.dark);
 }
 partition.userData.centralPassageWidthM=.64;
 // Outer clear headlamp lenses and continuous mounting beads, not uncovered projector dots.
 const lensMat=new T.MeshPhysicalMaterial({color:0xc3e1eb,transparent:true,opacity:.20,roughness:.06,metalness:.05,clearcoat:1,depthWrite:false,side:T.DoubleSide});
 for(const side of [-1,1]){
  const shape=new T.Shape();shape.moveTo(-.34,-.12);shape.quadraticCurveTo(-.38,.04,-.26,.15);shape.quadraticCurveTo(.04,.20,.34,.10);shape.quadraticCurveTo(.37,-.01,.29,-.13);shape.quadraticCurveTo(0,-.18,-.34,-.12);
  const geo=new T.ExtrudeGeometry(shape,{depth:.009,bevelEnabled:true,bevelThickness:.002,bevelSize:.004,bevelSegments:3,curveSegments:18});geo.rotateY(Math.PI/2);
  const lens=new T.Mesh(geo,lensMat);lens.name='sealed headlamp outer glass casing';lens.position.set(7.475,.99,side*.85);lenses.add(lens);
  const points=shape.getPoints(48).map(p=>[7.474,.99+p.y,side*.85-p.x]);tube(lenses,'headlamp perimeter gasket',points,.008,m.dark);
  // Bridge the fascia edge to the side return, including the front-right skirt/door junction.
  front.add(B.grid(T,'front side edge closing surface',(u,v)=>{const y=.25+u*1.11,z=side*(1.215+.030*v),fasciaX=7.22+.16*(1-(1.215/1.23)**2)+.07*Math.sin((y-.2)*Math.PI),sideX=7.22+.07*Math.sin((y-.2)*Math.PI);return [fasciaX+(sideX-fasciaX)*v,y,z];},24,6,m.paint));
 }
 for(const x of [-.831,-.029])box(model.door,'painted door leaf stile',[.036,2.43,.043],[x,1.25,.010],m.paint);
 function point(id,pos,colour,intensity,distance,parent=lighting){const light=new T.PointLight(colour,intensity,distance,2);light.name=id+' spill light';light.position.set(...pos);light.userData.zone=id;parent.add(light);pointLights.push({light,id,base:intensity});return light;}
 point('ambient',[-3.8,3.05,0],0xffc17a,.55,7);point('ambient',[2.2,3.05,0],0xffc17a,.55,7);
 point('steps',[6.33,1.65,.92],0xffd6a3,.55,3);point('dashboard',[5.1+model.cockpit.position.x,2.0,-.7],0x79d1e6,.18,1.8);
 point('exterior',[6.33,.75,1.66],0xe0eeff,1.0,5,outside);for(const side of [-1,1])point('exterior',[-.5,.65,side*1.65],0xe0eeff,.6,8,outside);
 const headBeams=[];for(const side of [-1,1]){const beam=new T.SpotLight(0xd8edff,1.7,24,.42,.6,1.5);beam.name='headlamp ground beam';beam.position.set(7.45,.91,side*.85);beam.target.position.set(18,.05,side*1.25);outside.add(beam,beam.target);headBeams.push(beam);}
 // Backlit deck switch bank with actual ray-pick targets and backlit faces.
 C.softPad(T,controls,'front deck key bank housing',[.13,.13,.68],[5.24,1.55,.8125],m.dark);
 const keys=[['ambient','AMB'],['reading','READ'],['exterior','LOAD'],['curtains','DRAPE'],['sockets','USB'],['scene','SCENE']];
 for(const [i,[id,label]] of keys.entries()){
  const key=box(controls,'front deck '+id+' button',[.042,.052,.075],[5.175,1.55,.55+i*.105],m.dark);key.userData.control='deck:'+id;targets.push(key);
  const lamp=box(controls,'button backlight '+id,[.009,.041,.063],[5.151,1.55,.55+i*.105],dash);key.userData.indicator=lamp;
  if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas');canvas.width=128;canvas.height=64;const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle='#0b1c27';ctx.fillRect(0,0,128,64);ctx.fillStyle='#d2f1ff';ctx.font='bold 25px sans-serif';ctx.textAlign='center';ctx.fillText(label,64,42);const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;const face=new T.Mesh(new T.PlaneGeometry(.065,.033),new T.MeshBasicMaterial({map:tex}));face.rotation.y=-Math.PI/2;face.position.set(5.145,1.55,.55+i*.105);face.userData.control='deck:'+id;controls.add(face);targets.push(face);}
  }
 }
 const ribbon=tube(lighting,'dashboard indirect ribbon',[[5.30,1.81,-1.03],[5.27,1.81,-.64],[5.31,1.68,-.21],[5.28,1.49,.52]],.006,dash);ribbon.position.x=model.cockpit.position.x;
 const state={ambient:true,reading:true,exterior:false,sockets:true,scene:'warm',brightness:.8,curtains:0,curtainTarget:0,cabinMaster:true,dashboardMode:'day',doorOpen:false,spill:true,headlights:true};
 function repaint(){const preset=scenes[state.scene],a=state.cabinMaster&&state.ambient?state.brightness*preset.level:0;ambient.color.setHex(preset.colour);ambient.emissive.setHex(preset.colour);ambient.emissiveIntensity=a*2;reading.emissiveIntensity=state.cabinMaster&&state.reading?1.4:0;steps.emissiveIntensity=state.doorOpen||state.cabinMaster?1.1:0;exterior.emissiveIntensity=state.exterior||state.doorOpen?1.8:0;power.emissiveIntensity=state.sockets?.9:0;dash.emissiveIntensity=state.dashboardMode==='night'?.45:1.0;
  if(model.finish){model.finish.materials[0].emissiveIntensity=a*.7;model.finish.materials[1].emissiveIntensity=state.cabinMaster&&state.reading?.6:0;}for(const beam of headBeams)beam.visible=state.headlights&&state.spill;
  for(const {light,id,base} of pointLights){light.visible=state.spill;const factor=id==='ambient'?a:id==='steps'?(state.doorOpen||state.cabinMaster?1:0):id==='exterior'?(state.exterior||state.doorOpen?1:0):state.dashboardMode==='night'?.4:1;light.intensity=base*factor;if(id==='ambient')light.color.setHex(preset.colour);}
 }
 function setScene(id){if(!Object.hasOwn(scenes,id))throw Error('Unknown lighting scene');state.scene=id;repaint();return id;}
 function setBrightness(value){state.brightness=clamp(value,.8);repaint();return state.brightness;}
 function setCurtains(value){state.curtainTarget=clamp(value);return state.curtainTarget;}
 function interact(control){const id=control?.startsWith('deck:')?control.slice(5):'';if(['ambient','reading','exterior','sockets'].includes(id)){state[id]=!state[id];repaint();return true;}if(id==='curtains'){setCurtains(state.curtainTarget>.5?0:1);return true;}if(id==='scene'){const ids=Object.keys(scenes);setScene(ids[(ids.indexOf(state.scene)+1)%ids.length]);return true;}return false;}
 function sync(values){for(const key of ['cabinMaster','doorOpen','dashboardMode','headlights'])if(values[key]!==undefined)state[key]=values[key];repaint();}
 function update(dt){const t=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;state.curtains+=Math.max(-t*.65,Math.min(t*.65,state.curtainTarget-state.curtains));for(const leaf of curtains){const width=.12+.53*state.curtains;leaf.scale.x=width;leaf.position.x=leaf.userData.centre+leaf.userData.half*(.65-width/2);}}
 repaint();update(0);return {groups,zones,pointLights,targets,curtains,headBeams,setSpill(value){state.spill=Boolean(value);repaint();return state.spill;},setScene,setBrightness,setCurtains,interact,sync,update,getState:()=>({...state})};
}
function createTour(){let active=false,playing=false,index=0,elapsed=0;const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);return {start(reduced=false){active=true;playing=!reduced;index=0;elapsed=0;},stop(){active=false;playing=false;elapsed=0;},pause(){playing=false;},play(){if(active)playing=true;},seek(i){index=Math.max(0,Math.min(tourStops.length-1,Number.isFinite(i)?Math.floor(i):0));elapsed=0;},tick(dt){if(active&&playing){elapsed+=Number.isFinite(dt)?Math.max(0,Math.min(.2,dt)):0;if(elapsed>=7){elapsed-=7;if(index===tourStops.length-1){playing=false;elapsed=0;}else index++;}}const next=Math.min(index+1,tourStops.length-1),raw=Math.max(0,Math.min(1,(elapsed-4)/3)),t=raw*raw*(3-2*raw);return {active,playing,index,elapsed,name:tourStops[index].name,position:lerp(tourStops[index].position,tourStops[next].position,t),target:lerp(tourStops[index].target,tourStops[next].target,t)};},getState(){return this.tick(0);}};}
const api={build,scenes,tourStops,createTour};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraScaniaExperience=api;
})(typeof globalThis!=='undefined'?globalThis:this);
