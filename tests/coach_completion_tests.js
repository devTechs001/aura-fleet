'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js'),Y=require('../tools/engineer_yard.js');
const m=P.makeMaterials(T,{}),d={L:13.115,W:2.55,H:3.68};
function types(g){const r={};g.traverse(o=>{if(o.userData.type)(r[o.userData.type]??=[]).push(o);});return r;}
function finite(g,max){let n=0;g.updateMatrixWorld(true);g.traverse(o=>{for(const x of o.matrixWorld.elements)assert.ok(Number.isFinite(x));if(o.geometry){n++;for(const key of ['position','normal','uv'])for(const x of o.geometry.attributes[key]?.array||[])assert.ok(Number.isFinite(x));}});assert.ok(n>0&&n<max,'mesh budget '+n+'/'+max);}
function ray(mesh,origin,dir){mesh.updateMatrixWorld(true);return new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...dir)).intersectObject(mesh,true).length;}
for(const r of [0.52175,0.53775]){
 const wheel=P.buildWheel(T,m,{r}),wt=types(wheel.group),dish=wt.ventilatedWheelDish[0],tyre=wt.hollowTyreCasing[0];finite(wheel.group,45)/*deliberate budget bump 2026-12-08: defined heavy treads (20) + rim flange; 45 = 24 base + 21 dressing*/;
 assert.equal(dish.geometry.type,'ExtrudeGeometry');assert.equal(dish.geometry.parameters.shapes.holes.length,9,'central bore + eight strong lightening holes');
 assert.equal(ray(dish,[0.8,0,-r*0.43],[-1,0,0]),0,'ventilation aperture is empty geometry');
 assert.ok(ray(dish,[0.8,r*0.33,0],[-1,0,0])>0,'metal remains between bore and apertures');
 assert.equal(ray(tyre,[0.8,0,0],[-1,0,0]),0,'tyre casing is hollow through bead');
 const bb=new T.Box3().setFromObject(wheel.group);assert.ok(bb.max.y<=r+1e-6&&bb.min.y>=-r-1e-6,'nominal radius not increased by tread detail');
 assert.equal(wt.wheelNut.length,10);assert.equal(wt.tyreTreadGroove.length,4);assert.ok(wheel.hub);
}
const wipe=P.buildWiperSystem(T,m,{}),wp=types(wipe.group);assert.equal(wipe.wipers.length,2);assert.equal(wp.wiperArm.length,2);assert.equal(wp.wiperRubberEdge.length,2);assert.equal(wipe.group.userData.sweepValidated,false);wipe.wipers.forEach(w=>{w.rotation.x=0.48;});finite(wipe.group,20);
const nose=P.buildFrontNose(T,m,d),nt=types(nose.group);assert.equal(nt.fasciaFogLens.length,2);assert.equal(nt.fasciaTowCover.length,2);assert.equal(nt.wiperPivot.length,2);assert.ok(nose.windscreens.every(p=>p.geometry.attributes.uv));finite(nose.group,80);
const glass=P.buildMercedesWindscreen(T,m,d).group;assert.equal(glass.userData.detailCounts.windscreenFritBand,24);finite(glass,40);
const engine=P.buildEngineOM470(T,m),et=types(engine);for(const [k,n] of [['engineInjectorLine',6],['engineAccessoryPulley',3],['engineBeltSpan',4],['engineFilterCanister',2],['engineIsolatedFoot',4]])assert.equal(et[k].length,n,k);finite(engine,60);
const rear=P.buildRearModule(T,m,d,'mercedes').group,rt=types(rear);for(const key of ['rearHatchSeam','rearHatchLatch','rearVentShadow','rearHighBrakeStrip','rearRoofCap','rearPlateLamp'])assert.ok(rt[key],key);finite(rear,55);
const bay=P.buildLuggageBay(T,m,{}),bt=types(bay.group);assert.equal(bay.hatches.length,2);assert.equal(bt.luggageTieRing.length,6);assert.equal(bt.luggageCompartmentLamp.length,2);assert.equal(bay.group.userData.capacityValidated,false);
for(const hatch of bay.hatches){assert.equal(hatch.rotation.x,hatch.userData.openAngle);hatch.rotation.x=0;}finite(bay.group,35);
const coach=P.buildBrandDisplayCoach(T,m,'mercedes_tourismo',d).group,ct=types(coach);assert.equal(ct.displayLowerSideShell.length,2);assert.equal(ct.lowerLuggageStudy.length,1);
const lb=new T.Box3().setFromObject(ct.lowerLuggageStudy[0]);assert.ok(lb.max.y<1.37,'luggage is below aisle datum');
for(const shell of ct.displayLowerSideShell){
 assert.equal(ray(shell,[0.6,0.9,3],[0,0,-1]),0,'real luggage aperture, not a painted rectangle');
 assert.ok(ray(shell,[0.6,1.7,3],[0,0,-1])>0,'body skin remains above lower bay');
 const ax=P.tourismoAxlePositions(d.L);for(const x of Object.values(ax))assert.equal(ray(shell,[x,0.52,3],[0,0,-1]),0,'wheel-arch cutout at axle datum');
}
finite(coach,600);
const floor=P.buildTourismoFloorStudy(T,m);assert.equal(floor.aisleY,1.37);assert.equal(floor.platformRise,0.15);assert.equal(floor.aisle.material,m.floorFinish);assert.equal(floor.group.userData.detailCounts.floorPlankJoint,27);finite(floor.group,15);
const trim=P.buildCabinFinish(T,m,{}).group,tt=types(trim);assert.equal(tt.cabinCurtainFold.length,20);assert.equal(tt.cabinLeatherSidePanel.length,2);assert.equal(tt.cabinAmbientStrip.length,2);finite(trim,40);
const trans=P.buildTransmissionStudy(T,m).group;assert.equal(trans.userData.internalsModelled,false);assert.equal(types(trans).gearboxBellBolt.length,8);finite(trans,30);
const harness=P.buildHarnessStudy(T,m).group,ht=types(harness);assert.equal(harness.userData.circuitValidated,false);assert.equal(ht.harnessConnector.length,4);assert.equal(ht.pneumaticSampleTube.length,2);finite(harness,40);
const door=P.buildDoorAssembly(T,m,{}).group;assert.equal(types(door).doorHingeCover.length,2);assert.equal(types(door).doorThresholdBrush.length,1);finite(door,50);
const monitors=P.buildPassengerScreens(T,m,{}).group;assert.equal(types(monitors).monitorStatusLed.length,3);assert.ok(types(monitors).monitorFace.every(o=>o.userData.staticContent));finite(monitors,25);
const dash=P.buildCockpit(T,m,{W:2.55}),dt=types(dash.group);assert.equal(dt.steeringThumbGrip.length,2);assert.equal(dt.driverPedalPad.length,1);finite(dash.group,96);
assert.equal(P.showroomKit(T).length,19);assert.equal(Y.productionParts.length,24);
for(const id of ['rear','luggage','wipers','side_lights','cabin','gearbox','harness']){const p=Y.productionParts.find(p=>p.id===id);assert.ok(p.plinthId&&!p.proxy);assert.ok(p.sampleSources.length);}
// DOM with no context must not prevent static monitor/part creation.
const old=global.document;try{global.document={createElement:()=>({getContext:()=>null})};assert.doesNotThrow(()=>P.buildPassengerScreens(T,P.makeMaterials(T,{}),{}));}finally{if(old===undefined)delete global.document;else global.document=old;}
const html=fs.readFileSync('tools/engineer_yard.html','utf8');assert.ok(html.includes('id="inspectionPose"'));assert.ok(html.includes('h.userData.openAngle'));assert.ok(html.includes('display poses')||html.includes('Display poses'));
console.log('PASS: commercial wheel apertures and nominal radius; fascia/frit/wipers; rear/engine; lower luggage placement and shell cutouts; floor/trim/controls; transmission/harness external studies; 24 entries, finite bounded meshes and safe canvas fallback');
