/* Independent Scania/Irizar visual production order. No Mercedes career/lot writes. */
(function(root){'use strict';
const STORAGE_KEY='aura.scania.irizar.factory.v1';
const campus=Object.freeze({scania:Object.freeze({origin:[64,0,-106],size:[88,66],status:'active-study'}),mercedes:Object.freeze({origin:[64,0,-6],size:[112,110],status:'existing-coach-site'}),mercedesExpansion:Object.freeze({origin:[-13,0,-106],size:[48,66],status:'reserved-cars-and-trucks'}),other:Object.freeze({origin:[150,0,-106],size:[64,66],status:'reserved-other-brands'})});
for(const plot of Object.values(campus)){Object.freeze(plot.origin);Object.freeze(plot.size);}
const definitions=[
 ['rolling_chassis','Rolling chassis & suspension','Chassis jig',1,[], 'Scania rail, front/drive/tag axle and air-suspension packaging'],
 ['wheel','Wheel / tyre','Tyre shop',8,['rolling_chassis'],'315/80 R22.5 reference: 1.075 m diameter; eight tyres, drive dual spacing 360 mm'],
 ['engine','DC13 engine package','Powertrain cell',1,['rolling_chassis'],'Existing DC13 external packaging; selected 500 hp / 368 kW / 2550 Nm; external mesh remains a proxy'],
 ['transmission','Transmission & output','Powertrain cell',1,['engine'],'12-speed Opticruise automated manual + retarder; external casing, not internal gears'],
 ['cooling','Radiator & fan pack','Powertrain cell',1,['engine'],'Core, cooling fins, fan casing and hose'],
 ['exhaust','SCR / exhaust assembly','Powertrain cell',1,['engine'],'Canister and formed rear discharge pipe'],
 ['air_electrical','Air & multiplex harness','Systems bench',1,['rolling_chassis'],'Reservoirs, protected trunk routes and junction boxes'],
 ['body_cage','Irizar body cage','Body welding jig',1,['rolling_chassis'],'Original posts, roof bows and longitudinal rails'],
 ['deck','Raised floor / lower driver deck','Body welding jig',1,['body_cage'],'Separate cabin floor and lower LHD floor'],
 ['luggage','Luggage compartments','Body shop',1,['deck'],'Underfloor dividers, bay floors and closures'],
 ['cockpit','LHD cockpit & driver seat','Cockpit cell',1,['deck','air_electrical'],'Four-spoke column, cluster, display, selector and controls'],
 ['seat_double','Double-seat module','Upholstery line',22,['deck'],'Shared beam / two pedestals, two cushions/backs, belts, tables, USB and one aisle rest; no centre rest'],
 ['seat_triple','Triple-seat rear bench','Upholstery line',1,['deck'],'Shared three-place frame for rear row; not a 3+2 aisle layout'],
 ['climate','Roof HVAC & air ducts','Systems bench',1,['body_cage','air_electrical'],'Front-half raised roof crown / HVAC, condenser slots and paired ducts'],
 ['lighting','Cabin trim & lighting','Trim line',1,['air_electrical','deck'],'Racks, curtains, reading pods and ceiling / aisle strips'],
 ['roof','Roof / headliner','Body shop',1,['body_cage','climate'],'Outer roof and internal ceiling closure'],
 ['body_shell','Body skins & rear closure','Body shop / paint booth',1,['body_cage','luggage'],'Arched skirts, rear panels and louvres; protective coating / three Scania-only exterior/interior palettes'],
 ['glazing','Split screen & saloon glazing','Glazing jig',1,['body_shell'],'Custom vertical split front screen (not verified OEM), dark side/rear panes and front quarter glass'],
 ['fascia','Sculpted Irizar V fascia','Fascia cell',1,['body_shell'],'Crowned skin, V sweep, eight projectors, DRL tubes, intake and tow covers'],
 ['mirrors','Mirror pair','Fascia cell',1,['body_shell'],'High-mounted arms and mirror housings'],
 ['wipers','Pantograph wiper pair','Glazing jig',1,['glazing'],'Two formed arm/blade studies'],
 ['entry','Entry door, stairs & landing','Entry cell',1,['deck','body_shell'],'Four steps, rail, landing and outward opening front door']
];
const parts=Object.freeze(definitions.map(([id,label,station,quantity,dependencies,note])=>Object.freeze({id,label,station,quantity,dependencies:Object.freeze(dependencies),note}))),byId=new Map(parts.map(p=>[p.id,p]));
function classify(node,inCabin=false){if(byId.has(node.userData?.partId))return node.userData.partId;const n=node.name||'';if(/wheel pivot/.test(n))return 'wheel';if(n==='DC13 packaging proxy')return 'engine';if(/Irizar driver deck|LHD driver seat/.test(n))return 'cockpit';if(/right entry door hinge|entry |stair |step safety/.test(n))return 'entry';if(/mirror /.test(n))return 'mirrors';if(/panoramic visor|saloon glazing|rear glass|quarter glazing/.test(n))return 'glazing';if(/roof$|roof shoulder|headliner|front brow/.test(n))return 'roof';if(/passenger deck|lower driver floor|aisle carpet/.test(n))return 'deck';if(node.isMesh||node.isLight)return inCabin?'lighting':'body_shell';return null;}
function partition(model){const result=[];function visit(node,inCabin){if(node===model.cabin)inCabin=true;const id=classify(node,inCabin);if(id){result.push({id,object:node});return;}for(const child of node.children)visit(child,inCabin);}visit(model.group,false);return result;}
function createArtifacts(T,P,S){const donor=S.build(T,P),groups=Object.fromEntries(parts.map(p=>[p.id,new T.Group()])),chosen=new Set();donor.group.updateMatrixWorld(true);for(const {id,object} of partition(donor)){if(object.isLight)continue;if(['seat_double','seat_triple','wheel'].includes(id)&&chosen.has(id))continue;chosen.add(id);const clone=object.clone(true);clone.position.set(0,0,0);clone.quaternion.identity();clone.scale.set(1,1,1);clone.applyMatrix4(object.matrixWorld);groups[id].add(clone);}
 const artifacts={};for(const p of parts){const group=groups[p.id];group.name=p.label;group.userData.partId=p.id;const bounds=new T.Box3().setFromObject(group),size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());group.position.sub(centre);let meshes=0,finite=true;group.traverse(o=>{if(o.isMesh){meshes++;for(const value of o.geometry.attributes.position.array)if(!Number.isFinite(value))finite=false;}});artifacts[p.id]={group,size,report:Object.freeze({id:p.id,meshes,finite:finite&&Number.isFinite(size.length())&&size.length()>0,samplePlaces:p.id==='seat_double'?2:p.id==='seat_triple'?3:0})};}
 return {artifacts,donor,dispose:()=>donor.dispose()};}
function createOrder(saved){let records=Object.fromEntries(parts.map(p=>[p.id,{made:0,checked:false,installed:false}])),lastError='';
 const snapshot=()=>({schema:1,vehicle:'scania_irizar',revision:'irizar-factory-v2',records:JSON.parse(JSON.stringify(records))});
 function restore(value){if(!value||value.schema!==1||value.vehicle!=='scania_irizar'||value.revision!=='irizar-factory-v2'||!value.records||Object.keys(value.records).length!==parts.length)return false;for(const p of parts){const r=value.records[p.id];if(!r||!Number.isInteger(r.made)||r.made<0||r.made>p.quantity||typeof r.checked!=='boolean'||typeof r.installed!=='boolean'||(r.checked&&r.made!==p.quantity)||(r.installed&&!r.checked))return false;}for(const p of parts)if(value.records[p.id].installed&&p.dependencies.some(id=>!value.records[id].installed))return false;records=JSON.parse(JSON.stringify(value.records));return true;}
 if(saved&&!restore(saved))lastError='Saved Scania order rejected: identity, quantities or dependencies do not match. A new local order was opened.';
 function reject(text){lastError=text;return false;}
 const api={snapshot,restore,error:()=>lastError,
  manufacture(id){const p=byId.get(id);if(!p)return reject('Unknown Scania part');const r=records[id];if(r.made===p.quantity)return reject('Required batch already manufactured');r.made=p.quantity;lastError='';return true;},
  inspect(id,report){const p=byId.get(id),r=records[id];if(!p||r.made!==p.quantity)return reject('Manufacture the required batch before checking it');if(!report||report.id!==id||report.finite!==true||!Number.isInteger(report.meshes)||report.meshes<1)return reject('Geometry check failed or mismatched part');r.checked=true;lastError='';return true;},
  install(id){const p=byId.get(id),r=records[id];if(!p||!r.checked)return reject('Batch has not passed the visual geometry check');if(r.installed)return reject('Part already installed');const missing=p.dependencies.filter(d=>!records[d].installed);if(missing.length)return reject('Install prerequisites: '+missing.map(d=>byId.get(d).label).join(', '));r.installed=true;lastError='';return true;},
  reset(){records=Object.fromEntries(parts.map(p=>[p.id,{made:0,checked:false,installed:false}]));lastError='';},
  totals(){return {batches:parts.filter(p=>records[p.id].made===p.quantity).length,checked:parts.filter(p=>records[p.id].checked).length,installed:parts.filter(p=>records[p.id].installed).length,parts:parts.length,passengerPlaces:records.seat_double.installed*44+records.seat_triple.installed*3,complete:parts.every(p=>records[p.id].installed)};}
 };return api;}
function applyOrder(model,order){const records=order.snapshot().records;for(const {id,object} of partition(model))object.visible=records[id].installed;}
function buildSite(T,P,S){const group=new T.Group();group.name='Scania / Irizar manufacturing site';group.position.set(...campus.scania.origin);group.userData={site:'scania_irizar',separateOrder:true};const kit=createArtifacts(T,P,S),benches=[],pickTargets=[];
 const floor=new T.MeshStandardMaterial({color:0x35484d,roughness:.94}),steel=new T.MeshStandardMaterial({color:0x345779,metalness:.4,roughness:.5}),yellow=new T.MeshStandardMaterial({color:0xe9b75f,roughness:.7}),dark=new T.MeshStandardMaterial({color:0x182a37,roughness:.8});
 function box(name,size,pos,mat){const o=new T.Mesh(new T.BoxGeometry(...size),mat);o.name=name;o.position.set(...pos);group.add(o);return o;}
 function label(text,pos,width=8){if(typeof document==='undefined')return;const c=document.createElement('canvas');c.width=768;c.height=112;const ctx=c.getContext('2d');if(!ctx)return;ctx.fillStyle='#0d2337';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#ead7b2';ctx.font='bold 35px sans-serif';ctx.textAlign='center';ctx.fillText(text,384,66,740);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;const tag=new T.Sprite(new T.SpriteMaterial({map:tex}));tag.position.set(...pos);tag.scale.set(width,width*112/768,1);group.add(tag);return tag;}
 box('Scania site apron',[88,.24,66],[0,-.12,0],floor);
 // A physically separate plot, with open-front production cells and a small rear canopy.
 for(const x of [-43,43])box('site boundary',[.12,.25,66],[x,.15,0],steel);
 for(const x of [-42,-21,0,21,42]){box('building column',[.3,7,.3],[x,3.5,-30],steel);box('roof truss',[20,.22,.3],[x+9.8,6.8,-29],steel);}
 box('rear production canopy',[86,.18,5],[0,7,-28],steel);label('SCANIA / IRIZAR · BODY & CHASSIS WORKS',[0,8,-29],26);
 box('body marriage pad',[19,.10,6],[0,.05,0],dark);for(const side of [-1,1])box('assembly lane boundary',[20,.018,.1],[0,.12,side*3.2],yellow);
 for(const side of [-1,1]){box('assembly gantry leg',[.32,6,.32],[side*10,3,-4],steel);}box('assembly gantry beam',[20.4,.38,.38],[0,6,-4],yellow);box('gantry hoist',[.6,.65,.6],[0,5.65,-4],steel);box('hanging hook cable',[.03,1.7,.03],[0,4.5,-4],dark);
 // Distinct process facilities, not only a row of display plinths.
 for(const z of [-10,-7])box('body welding jig rail',[17,.16,.14],[-21,.62,z],steel);
 for(const x of [-28,-21,-14])for(const z of [-10,-7]){box('adjustable jig stand',[.3,.7,.3],[x,.28,z],yellow);box('body jig clamp',[.14,.35,.25],[x,.85,z],dark);}
 for(const x of [-28,-21,-14]){box('body cage fixture upright',[.09,3.2,.09],[x,2.1,-10],steel);box('fixture roof gauge',[.09,.09,3],[x,3.7,-8.5],steel);}
 label('BODY CAGE / WELD + PROTECT',[-21,4.8,-9],14);
 box('paint booth floor',[16,.08,7],[24,.08,-10],dark);for(const side of [-1,1])box('paint booth side',[16,4.5,.10],[24,2.3,-10+side*3.5],steel);box('paint booth filter wall',[.14,4.5,7],[16,2.3,-10],steel);box('paint booth rear canopy',[3,.12,7],[17.5,4.6,-10],steel);for(let i=0;i<5;i++)box('paint booth filter',[.06,.62,5.4],[16.1,.6+i*.8,-10],floor);label('COATING / PAINT',[24,5.3,-10],12);
 const slots=[];for(const z of [-23,23])for(const x of [-29,-17,-5,7,19,31])slots.push([x,z]);for(const x of [-37,37])for(const z of [-15,-7,1,9,17])slots.push([x,z]);
 parts.forEach((part,i)=>{const [x,z]=slots[i],base=box('bench / '+part.label,[5.4,.62,4.5],[x,.31,z],dark);base.material=dark.clone();base.userData.partId=part.id;pickTargets.push(base);const display=new T.Group(),artifact=kit.artifacts[part.id],fit=4/Math.max(artifact.size.x,artifact.size.y,artifact.size.z);display.position.set(x,.7+artifact.size.y*fit/2,z);display.scale.setScalar(fit);display.add(artifact.group);display.userData.partId=part.id;group.add(display);const tag=label(part.label,[x,3.2,z],6);benches.push({id:part.id,base,display,position:[x,0,z],scale:fit,label:tag});});
 // Walkway reaches the south edge of the existing Mercedes plot (z=-61).
 box('inter-site service road',[6,.06,16],[0,.015,41],dark);for(let i=0;i<5;i++)box('pedestrian crossing',[4.5,.015,.5],[0,.06,35+i*1.4],yellow);label('MERCEDES COACH WORKS → / SHARED CAMPUS',[0,2,46],17);
 const assembly=S.build(T,P);assembly.group.position.set(0,.13,0);group.add(assembly.group);
 return {group,kit,benches,pickTargets,assembly,origin:campus.scania.origin,dispose(){const gs=new Set(),ms=new Set(),ts=new Set();for(const tree of [group,kit.donor.group])tree.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of [].concat(o.material||[]))ms.add(m);});gs.forEach(g=>g.dispose());ms.forEach(m=>{for(const v of Object.values(m))if(v?.isTexture)ts.add(v);m.dispose();});ts.forEach(t=>t.dispose());}};
}
function buildReservedPlots(T){const group=new T.Group();group.name='Reserved brand manufacturing plots';for(const [key,text] of [['mercedesExpansion','MERCEDES / CARS + TRUCKS'],['other','OTHER BRANDS / EXPANSION']]){const plot=campus[key],mat=new T.MeshStandardMaterial({color:0x344951,roughness:.9}),pad=new T.Mesh(new T.BoxGeometry(plot.size[0],.16,plot.size[1]),mat);pad.position.set(plot.origin[0],-.12,plot.origin[2]);pad.userData={site:key,status:plot.status};group.add(pad);if(typeof document!=='undefined'){const canvas=document.createElement('canvas');canvas.width=768;canvas.height=144;const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle='#182d38';ctx.fillRect(0,0,768,144);ctx.fillStyle='#edd1a2';ctx.textAlign='center';ctx.font='bold 30px sans-serif';ctx.fillText(text,384,60,740);ctx.font='22px sans-serif';ctx.fillText('RESERVED / NO VEHICLES BUILT',384,110,740);const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;const label=new T.Sprite(new T.SpriteMaterial({map:texture}));label.position.set(plot.origin[0],8,plot.origin[2]);label.scale.set(plot.size[0]*.8,plot.size[0]*.15,1);group.add(label);}}}return group;}
const api={STORAGE_KEY,campus,parts,classify,partition,createArtifacts,createOrder,applyOrder,buildSite,buildReservedPlots};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraScaniaManufacturing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
