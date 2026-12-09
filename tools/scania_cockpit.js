/* Reference-informed deck/cockpit study. Original geometry; no live driving registration. */
(function(root){'use strict';
const BodyFinish=typeof module!=='undefined'&&module.exports?require('./scania_body_finish'):root.AuraScaniaBodyFinish;
const Driver=typeof module!=='undefined'&&module.exports?require('./scania_driver'):root.AuraScaniaDriver;
const C=typeof module!=='undefined'&&module.exports?require('./scania_components'):root.AuraScaniaComponents;
function box(T,g,name,size,pos,mat){return BodyFinish.roundedBox(T,g,name,size,pos,mat,.012);}
function tube(T,g,name,points,r,mat){const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),32,r,8,false),mat);mesh.name=name;g.add(mesh);return mesh;}
function materials(T){const dark=new T.MeshStandardMaterial({color:0x182633,roughness:.57}),alloy=new T.MeshStandardMaterial({color:0x8c9da6,metalness:.65,roughness:.35}),leather=C.leatherMaterial(T),insert=new T.MeshStandardMaterial({color:0x253440,roughness:.75}),wood=new T.MeshPhysicalMaterial({color:0x39291f,roughness:.25,clearcoat:.5,clearcoatRoughness:.20}),rubber=new T.MeshStandardMaterial({color:0x13191c,roughness:.93});for(const [role,m] of Object.entries({dark,alloy,leather,insert}))m.userData.scaniaRole=role;return {dark,alloy,leather,insert,wood,rubber};}
function buildDeck(T){const m=materials(T),carpet=BodyFinish.carpetMaterial(T),group=new T.Group();group.name='raised passenger and recessed driver deck';group.userData={partId:'deck',driver:'left',driverFloorY:1.04,passengerFloorY:1.54,design:'custom packaging; not verified OEM stair dimensions'};
 box(T,group,'passenger deck',[12.334,.12,2.42],[-1.055,1.48,0],m.dark);
 box(T,group,'lower driver floor',[1.94,.10,1.18],[6.18,.99,-.60],m.rubber);
 box(T,group,'driver anti-slip mat',[1.23,.012,.90],[6.1,1.046,-.65],m.rubber);
 for(let i=0;i<14;i++)box(T,group,'driver mat rib',[.017,.006,.84],[5.58+i*.077,1.054,-.65],m.dark);
 box(T,group,'raised deck transition riser',[.06,.43,1.12],[5.11,1.285,-.63],m.dark);
 box(T,group,'transition safety edge',[.045,.015,1.12],[5.11,1.545,-.63],m.alloy);
 for(const side of [-1,1]){box(T,group,'seat mounting channel',[11.55,.014,.055],[-1.11,1.55,side*.73],m.alloy);box(T,group,'wood-effect deck runner',[12.18,.012,.39],[-1.06,1.546,side*.48],m.wood);}
 box(T,group,'aisle carpet',[12.18,.012,.46],[-1.06,1.552,0],carpet);for(const side of [-1,1])tube(T,group,'carpet bound edge',[[-7.14,1.559,side*.225],[-1,1.559,side*.225],[5.03,1.559,side*.225]],.004,m.dark);for(const side of [-1,1])box(T,group,'under-seat carpet',[12.05,.008,.40],[-1.0,1.547,side*.98],carpet);
 for(const x of [-4.9,-1.1,2.7]){box(T,group,'flush deck service cover',[.68,.012,.40],[x,1.552,0],carpet);for(const side of [-1,1])box(T,group,'flush service lift ring',[.08,.006,.014],[x,1.558,side*.13],m.alloy);}
 // Sealed front wheelhouses keep the tyres outside the cockpit/entry compartment.
 for(const side of [-1,1]){
  const arch=new T.Shape();arch.moveTo(5.21-.615,.5375);arch.absarc(5.21,.5375,.615,Math.PI,0,true);arch.lineTo(5.21+.590,.5375);arch.absarc(5.21,.5375,.590,0,Math.PI,false);arch.closePath();
  const well=new T.Mesh(new T.ExtrudeGeometry(arch,{depth:.405,bevelEnabled:false,curveSegments:32}),m.dark);well.name='sealed front wheelhouse arch';well.position.z=side>0?.85:-1.255;group.add(well);
  const cap=new T.Shape();cap.moveTo(5.21-.615,.25);cap.lineTo(5.21-.615,.5375);cap.absarc(5.21,.5375,.615,Math.PI,0,true);cap.lineTo(5.21+.615,.25);cap.closePath();const liner=new T.Mesh(new T.ShapeGeometry(cap,32),m.dark.clone());liner.material.side=T.DoubleSide;liner.name='front wheelhouse inner closure';liner.position.z=side*.85;group.add(liner);
 }
 // Closed insulated floor sandwich: these actual lower surfaces are visible from underneath.
 box(T,group,'insulated passenger floor underside',[12.334,.035,2.42],[-1.055,1.399,0],m.dark);
 box(T,group,'closed cockpit belly pan',[2.08,.045,1.24],[6.15,.915,-.60],m.dark);
 box(T,group,'front footwell bulkhead',[.055,.44,1.24],[7.16,1.135,-.60],m.dark);
 box(T,group,'driver side footwell liner',[2.08,.30,.035],[6.15,1.12,-1.217],m.dark);
 box(T,group,'centre footwell liner',[1.10,.30,.035],[6.64,1.12,.012],m.dark);
 for(const x of [5.22,5.75,6.33,6.96])box(T,group,'cockpit floor support rib',[.045,.075,1.16],[x,.949,-.60],m.alloy);
 // Stepped planform closes the front-side voids without spanning the four entry treads.
 for(const [z0,z1,x0] of [[0,.30,6.17],[.30,.55,5.915],[.55,.795,6.175],[.795,1.04,6.435],[1.04,1.235,6.695]]){
  box(T,group,'fitted forward footwell floor',[7.17-x0,.10,z1-z0+.008],[(x0+7.17)/2,.99,(z0+z1)/2],m.rubber);
  box(T,group,'forward footwell underside',[7.17-x0,.035,z1-z0+.008],[(x0+7.17)/2,.925,(z0+z1)/2],m.dark);
 }
 box(T,group,'forward passenger footwell bulkhead',[.055,.43,1.23],[7.16,1.12,.62],m.dark);
 for(const z of [-1.16,1.16])box(T,group,'deck sealed edge extrusion',[12.30,.075,.045],[-1.055,1.385,z],m.alloy);
 return group;
}
// Lofted cross-sections create a continuous curved fascia rather than stacked boxes.
function dashboardShell(T,material){
 const positions=[],indices=[],steps=48,sectionSize=8;
 for(let i=0;i<=steps;i++){
  const t=i/steps,z=-1.12+2.20*t,hood=.13*Math.exp(-(((z+.70)/.42)**2)),wrap=.17*Math.sin(t*Math.PI),front=5.42-wrap,top=1.80+hood-.055*Math.exp(-(((z-.15)/.35)**2));
  // Rounded upper lip, angled instrument face and returned lower knee edge, lofted across the full cockpit.
  for(const [x,y] of [[front+.06,1.53],[6.00,1.56],[6.04,1.67],[6.00,top-.015],[front+.085,top+.025],[front,top-.018],[front-.025,1.66+hood*.35],[front+.005,1.56]])positions.push(x,y,z);
 }
 for(let i=0;i<steps;i++)for(let k=0;k<sectionSize;k++){const a=i*sectionSize+k,b=i*sectionSize+(k+1)%sectionSize;indices.push(a,b,b+sectionSize,a,b+sectionSize,a+sectionSize);}
 for(const end of [0,steps])for(let k=1;k<sectionSize-1;k++)indices.push(end*sectionSize,end*sectionSize+k,end*sectionSize+k+1);
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();material.side=T.DoubleSide;
 const mesh=new T.Mesh(geometry,material);mesh.name='continuous wraparound dashboard shell';mesh.userData={design:'driver-oriented dual-level sculpted fascia',closedReturns:true};return mesh;
}
function buildCockpit(T){const m=materials(T),group=new T.Group();group.name='Irizar driver deck';group.position.x=.96;group.userData={partId:'cockpit',reference:'Irizar i8 HMI / dashboard layout; custom Scania-chassis study'};group.add(dashboardShell(T,m.dark));
 tube(T,group,'dashboard satin reveal',[[5.42,1.77,-1.11],[5.36,1.90,-.75],[5.30,1.83,-.25],[5.31,1.77,.36],[5.47,1.72,1.04]],.014,m.alloy);
 const seatMaterials={...m,gold:m.alloy},driverSeat=C.buildComfortSeat(T,seatMaterials);driverSeat.name='LHD driver seat';driverSeat.position.set(4.96,1.04,-.72);group.add(driverSeat);box(T,driverSeat,'air suspension seat pedestal',[.34,.26,.34],[-.08,.13,0],m.rubber);for(let i=0;i<4;i++)box(T,driverSeat,'seat suspension bellows',[.37,.035,.35],[-.08,.07+i*.05,0],m.dark);box(T,driverSeat,'driver seat adjustment bank',[.24,.055,.07],[.03,.27,-.25],m.dark);
 const binnacle=C.softPad(T,group,'instrument binnacle',[.28,.33,.75],[5.49,1.94,-.70],m.dark);
 box(T,group,'left multiplex switch pod',[.39,.14,.22],[5.06,1.53,-1.03],m.dark);
 const controlMaterial=new T.MeshStandardMaterial({color:0x688797,emissive:0x234251,emissiveIntensity:.3}),screens=[];
 function screen(name,w,h,pos,painter){let texture=null,ctx=null;let material=new T.MeshBasicMaterial({color:0x0a1420});if(typeof document!=='undefined'){const canvas=document.createElement('canvas');const pixels=name.endsWith(' label')?192:768;canvas.width=pixels;canvas.height=Math.round(pixels*h/w);ctx=canvas.getContext('2d');if(ctx){texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;material.map=texture;material.color.setHex(0xffffff);}}const panel=new T.Mesh(new T.PlaneGeometry(w,h),material);panel.name=name;panel.rotation.y=-Math.PI/2;panel.position.set(...pos);group.add(panel);screens.push({name,ctx,texture,painter});return panel;}
 const state={dashboardMode:'day',hmiPage:'overview',wheelTilt:20,wheelReach:0,dashAwake:false,engineRunning:false};
 function background(c){const w=c.canvas.width,h=c.canvas.height;c.fillStyle=state.dashboardMode==='night'?'#050d15':'#122633';c.fillRect(0,0,w,h);c.fillStyle=state.dashboardMode==='night'?'#8aaeb9':'#d8eaf0';}
 screen('parked instrument screen',.64,.235,[5.343,1.955,-.70],c=>{const w=c.canvas.width,h=c.canvas.height;const night=state.dashboardMode==='night';background(c);c.font='bold '+Math.round(h*.13)+'px sans-serif';c.fillText('SCANIA',w*.022,h*.19);c.font=Math.round(h*.095)+'px sans-serif';c.textAlign='right';c.fillText('IRIZAR · inspection',w*.978,h*.19);c.textAlign='left';for(const [cx,label,max] of [[w*.27,'km/h',120],[w*.73,'rpm ×100',25]]){const cy=h*.55,r=h*.35;c.strokeStyle='#7094a5';c.lineWidth=Math.max(3,h*.034);c.beginPath();c.arc(cx,cy,r,Math.PI*.82,Math.PI*2.18);c.stroke();c.font=Math.round(h*.09)+'px sans-serif';c.fillText('0',cx-r*.86,cy+r*.62);c.fillText(String(max),cx+r*.58,cy+r*.62);c.textAlign='center';c.fillText(label,cx,cy+r*1.04);c.textAlign='left';c.strokeStyle='#dcb273';c.lineWidth=Math.max(3,h*.026);c.beginPath();c.moveTo(cx,cy);c.lineTo(cx-r*.62,cy+r*.42);c.stroke();}c.fillStyle=night?'#0a1a24':'#143447';c.fillRect(w*.425,h*.26,w*.15,h*.52);c.fillStyle=night?'#8aaeb9':'#d8eaf0';c.font='bold '+Math.round(h*.28)+'px sans-serif';c.textAlign='center';c.fillText('N',w*.50,h*.60);c.font=Math.round(h*.085)+'px sans-serif';c.fillText('0 km/h',w*.50,h*.76);c.fillStyle='#dcb273';c.fillText('PARK',w*.50,h*.92);c.textAlign='left';c.font=Math.round(h*.072)+'px sans-serif';c.fillText('IGNITION OFF  •  INSPECTION',w*.022,h*.97);});
 box(T,group,'instrument cluster bezel',[.035,.285,.700],[5.358,1.955,-.70],m.dark);
 const console=C.softPad(T,group,'Irizar wraparound MMI console',[.32,.60,.53],[5.41,1.54,.18],m.dark);console.rotation.y=-.12;
 screen('Irizar MMI information screen',.46,.285,[5.239,1.69,.18],c=>{background(c);c.font='bold 29px sans-serif';c.fillText('IRIZAR  /  '+state.hmiPage.toUpperCase(),24,43);c.font='25px sans-serif';const lines={overview:['BODY CONTROLS','Door / saloon / exterior lights','12-speed Opticruise · N','PARKED INSPECTION'],climate:['CLIMATE INTERFACE','Driver / saloon zones','21 °C illustrative setpoint','No physical HVAC simulation'],media:['MEDIA INTERFACE','Radio / USB / telephone','No playback source selected','Inspection demonstration'],diagnostics:['VEHICLE STATUS','Ignition off / vehicle stationary','Reference display — no live bus','No faults read or diagnosed']}[state.hmiPage];lines.forEach((text,i)=>c.fillText(text,24,113+i*66));});
 function labelledKey(name,label,pos,control){const key=box(T,group,name,[.038,.056,.072],pos,controlMaterial);if(control)key.userData.control=control;screen(name+' label',.062,.037,[pos[0]-.020,pos[1],pos[2]],c=>{const w=c.canvas.width,h=c.canvas.height;c.fillStyle='#182c37';c.fillRect(0,0,w,h);c.fillStyle='#dcebf1';c.font='bold '+Math.round(h*.52)+'px sans-serif';c.textAlign='center';c.fillText(label,w/2,h*.70);c.textAlign='left';});return key;}
 const switchTargets=[];for(const [i,name,label] of [[0,'entryDoor','DOOR'],[1,'cabinLights','CAB'],[2,'headlights','LAMP']])switchTargets.push(labelledKey(name,label,[5.20,1.52,-.22+i*.105],name));
 const startBezel=new T.Mesh(new T.CylinderGeometry(.042,.042,.014,24),m.dark);startBezel.name='engine start button bezel';startBezel.rotation.z=Math.PI/2;startBezel.position.set(5.225,1.60,-.52);group.add(startBezel);
 const startButton=new T.Mesh(new T.CylinderGeometry(.030,.030,.016,24),controlMaterial);startButton.name='engine start button';startButton.rotation.z=Math.PI/2;startButton.position.set(5.222,1.60,-.52);startButton.userData.control='engine:start';group.add(startButton);switchTargets.push(startButton);
 box(T,group,'engine start button label plate',[.028,.044,.062],[5.208,1.556,-.52],m.dark);
 const hmiTargets=[];for(const [i,page,label] of [[0,'overview','HOME'],[1,'climate','CLIMA'],[2,'media','MEDIA'],[3,'diagnostics','INFO']]){const key=labelledKey('MMI '+page+' quick key',label,[5.20,1.22,-.11+i*.105],'hmi:'+page);hmiTargets.push(key);}
 const auxiliaryTargets=[];for(let i=0;i<4;i++)auxiliaryTargets.push(labelledKey('left multiplex key '+i,['AMB','READ','LOAD','DRAPE'][i],[4.86,1.55,-1.10+i*.067],['deck:ambient','deck:reading','deck:exterior','deck:curtains'][i]));
 const dial=new T.Mesh(new T.CylinderGeometry(.048,.048,.03,24),m.alloy);dial.name='MMI swivel controller';dial.rotation.z=Math.PI/2;dial.position.set(5.205,1.12,.17);group.add(dial);
 for(const [x,y,z] of [[5.40,1.95,-1.075],[5.38,1.88,-.24],[5.45,1.78,.70]]){const vent=new T.Mesh(new T.TorusGeometry(.056,.013,8,24),m.alloy);vent.name='dashboard adjustable air vent';vent.rotation.y=Math.PI/2;vent.position.set(x,y,z);group.add(vent);for(let k=0;k<3;k++)box(T,group,'vent louvre',[.012,.008,.074],[x-.007,y-.025+k*.025,z],m.dark);}
 C.softPad(T,group,'dashboard fridge lid',[.34,.07,.36],[5.64,1.49,.80],m.dark);box(T,group,'fridge recessed latch',[.055,.025,.09],[5.46,1.48,.80],m.alloy);box(T,group,'centre utility shelf',[.33,.055,.29],[5.23,1.04,.62],m.rubber);
 // A leather multifunction touring wheel; steering rotates about the column's X axis.
 const wheelMount=new T.Group();wheelMount.name='adjustable steering column';wheelMount.position.set(5.25,1.82,-.72);wheelMount.rotation.z=-20*Math.PI/180;group.add(wheelMount);
 const column=new T.Mesh(new T.CylinderGeometry(.045,.06,.37,20),m.dark);column.rotation.z=Math.PI/2;column.position.x=.16;wheelMount.add(column);
 C.softPad(T,wheelMount,'steering column bellows shroud',[.20,.105,.11],[.15,-.025,0],m.dark);
 const handwheel=new T.Group();handwheel.name='multifunction touring handwheel';handwheel.userData={spokes:3,diameterM:.456,inspection:true};wheelMount.add(handwheel);
 const rimPoints=Array.from({length:65},(_,i)=>{const t=i/64*Math.PI*2;return [0,Math.max(-.19,Math.cos(t)*.225),Math.sin(t)*.225];});
 tube(T,handwheel,'leather flat-bottom wheel rim',rimPoints,.024,m.leather);
 tube(T,handwheel,'handwheel stitched seam',rimPoints.map(p=>[-.021,p[1]*.994,p[2]*.994]),.0015,m.alloy);
 for(const side of [-1,1]){tube(T,handwheel,'swept multifunction wheel spoke',[[0,.005,side*.035],[.002,.025,side*.105],[0,.065,side*.19]],.021,m.dark);C.softPad(T,handwheel,'wheel thumb grip',[.057,.072,.055],[0,.066,side*.204],m.leather);box(T,handwheel,'wheel satin control surround',[.025,.085,.073],[-.012,.038,side*.113],m.alloy);}
 tube(T,handwheel,'lower wheel spoke',[[0,-.03,0],[.006,-.09,0],[0,-.176,0]],.018,m.alloy);
 C.softPad(T,handwheel,'padded multifunction wheel hub',[.085,.115,.135],[-.01,0,0],m.dark);
 // Raised leather grip pads, rim stitching, horn roundel, stalks and column hardware.
 for(const side of [-1,1]){tube(T,handwheel,'contoured ten-and-two grip',[[0,.13,side*.181],[-.006,.165,side*.15],[0,.19,side*.12]],.027,m.leather);if(side===1)for(let i=0;i<24;i++){const angle=(i/24)*Math.PI*2,yy=Math.max(-.19,Math.cos(angle)*.225),zz=Math.sin(angle)*.225;tube(T,handwheel,'cross stitched rim seam',[[-.023,yy-.003,zz-.004],[-.025,yy+.003,zz+.004]],.0007,m.alloy);}}
 const horn=new T.Mesh(new T.CylinderGeometry(.032,.032,.008,32),m.alloy);horn.name='satin horn centre roundel';horn.rotation.z=Math.PI/2;horn.position.set(-.056,0,0);handwheel.add(horn);
 const badge=new T.Mesh(new T.CylinderGeometry(.026,.026,.008,24),m.dark);badge.name='steering wheel Scania badge';badge.rotation.z=Math.PI/2;badge.position.set(-.062,0,0);handwheel.add(badge);
 box(T,handwheel,'steering badge crowned bird study',[.006,.012,.013],[-.0675,.005,0],m.alloy);
 box(T,handwheel,'steering badge wing study',[.005,.005,.011],[-.0675,-.005,-.011],m.alloy);
 box(T,handwheel,'steering badge wing study',[.005,.005,.011],[-.0675,-.005,.011],m.alloy);
 for(const side of [-1,1]){tube(T,wheelMount,side<0?'indicator and headlamp stalk':'retarder control stalk',[[.11,-.025,side*.06],[.06,-.04,side*.16],[.02,-.025,side*.21]],.010,m.dark);box(T,wheelMount,'textured steering stalk tip',[.06,.030,.045],[.02,-.025,side*.21],m.rubber);}
 for(let i=0;i<6;i++)box(T,wheelMount,'telescopic column collar',[.012,.109,.115],[.09+i*.019,-.025,0],i%2?m.dark:m.rubber);
 const driver=Driver.build(T,group,wheelMount,handwheel);
 const wheelTargets=[];for(const [id,y,z] of [['hmi:overview',.055,-.113],['deck:reading',.015,-.113],['deck:ambient',.055,.113],['dashboard:toggle',.015,.113]]){const key=box(T,handwheel,'steering '+id+' key',[.014,.029,.046],[-.034,y,z],controlMaterial);key.userData.control=id;wheelTargets.push(key);for(const dy of [-.005,.005])box(T,handwheel,'steering key illuminated glyph',[.003,.002,.018],[-.042,y+dy,z],m.alloy);}
 // Padded stitched dashboard hood, full-width demist slots and a closed lower console.
 tube(T,group,'stitched instrument hood perimeter',[[5.37,1.96,-1.05],[5.42,2.10,-.96],[5.50,2.125,-.70],[5.42,2.10,-.44],[5.37,1.96,-.35]],.009,m.leather);
 for(let i=0;i<18;i++)box(T,group,'windscreen demister slot',[.13,.012,.055],[5.87,1.89,-1.06+i*.12],m.rubber);
 C.softPad(T,group,'driver knee bolster',[.20,.18,.72],[5.46,1.47,-.71],m.dark);
 box(T,group,'console lower closure',[.24,.37,.45],[5.46,1.10,.18],m.dark);
 box(T,group,'retarder stalk',[.045,.035,.22],[5.22,1.75,-.45],m.dark);const selector=labelledKey('Opticruise D N R selector','D N R',[5.12,1.70,-.26]);selector.userData={forwardGears:12,transmission:'automated manual',mode:'parked inspection'};
 for(const [z,length] of [[-.85,.17],[-.63,.23]]){const pedal=box(T,group,'driver pedal',[length,.035,.09],[5.48,1.11,z],m.rubber);pedal.rotation.z=.15;for(let i=0;i<4;i++)box(T,group,'pedal anti-slip rib',[.012,.009,.08],[5.42+i*.032,1.135,z],m.dark);}box(T,group,'driver heel rest',[.22,.04,.17],[5.14,1.075,-.73],m.rubber);
 function repaint(){for(const s of screens)if(s.ctx){if(!state.dashAwake){const w=s.ctx.canvas.width,h=s.ctx.canvas.height;s.ctx.fillStyle='#060c12';s.ctx.fillRect(0,0,w,h);s.ctx.fillStyle='#22343f';s.ctx.font=Math.round(h*.34)+'px sans-serif';s.ctx.textAlign='center';s.ctx.fillText(s.name.endsWith(' label')?'':'PRESS START',w/2,h*.64);s.ctx.textAlign='left';}else s.painter(s.ctx);s.texture.needsUpdate=true;}controlMaterial.emissiveIntensity=!state.dashAwake?.04:state.dashboardMode==='night'?.10:.3;}
 function setDashboardMode(mode){if(!['day','night'].includes(mode))throw Error('Unknown dashboard mode');state.dashAwake=true;state.dashboardMode=mode;repaint();return mode;}
 function setEngine(on){state.engineRunning=Boolean(on);state.dashAwake=true;repaint();return state.engineRunning;}
 function setHmiPage(page){if(!['overview','climate','media','diagnostics'].includes(page))throw Error('Unknown HMI page');state.hmiPage=page;repaint();return page;}
 function setWheelTilt(degrees){state.wheelTilt=Number.isFinite(degrees)?Math.max(15,Math.min(40,degrees)):20;wheelMount.rotation.z=-state.wheelTilt*Math.PI/180;driver.pose();return state.wheelTilt;}
 function setWheelReach(mm){state.wheelReach=Number.isFinite(mm)?Math.max(0,Math.min(80,mm)):0;wheelMount.position.x=5.25-state.wheelReach/1000;driver.pose();return state.wheelReach;}
 repaint();return {driver,setWheelReach,group,driverSeat,handwheel,wheelMount,wheelTargets,setWheelTilt,switchTargets,hmiTargets,auxiliaryTargets,setDashboardMode,setEngine,setHmiPage,getState:()=>({...state})};
}
const api={buildDeck,buildCockpit};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraScaniaCockpit=api;
})(typeof globalThis!=='undefined'?globalThis:this);
