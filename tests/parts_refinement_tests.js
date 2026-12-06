'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),P=require('../tools/vehicle_parts.js');
const m=P.makeMaterials(T,{}),seat=P.buildSeat(T,m),dash=P.buildCockpit(T,m,{W:2.55}),lamp=P.buildHeadlampModule(T,m);
function types(g){const out={};g.traverse(o=>{if(o.userData.type)(out[o.userData.type]??=[]).push(o);});return out;}
function check(g,max){let n=0;g.traverse(o=>{if(o.geometry){n++;for(const a of ['position','normal'])for(const v of o.geometry.attributes[a]?.array||[])assert.ok(Number.isFinite(v));}});assert.ok(n<max,'bounded geometry '+n);}
const st=types(seat),dt=types(dash.group),lt=types(lamp);
assert.equal(seat.userData.visualOnly,true);assert.equal(seat.userData.layoutUnchanged,true);
for(const type of ['leatherCushion','leatherBackrest','leatherHeadrest','seatPanelStitching','seatShoulderBeltStudy','seatLapBeltStudy','seatBuckle','seatFootrest','seatBackTray'])assert.ok(st[type],type);
assert.equal(st.leatherHeadrest[0].material.color.getHex(),0x206571);
assert.equal(st.leatherHeadrest[0].material.roughness,m.leather.roughness);
assert.equal(st.leatherHeadrest[0].material.bumpMap,m.leather.bumpMap);
assert.equal(st.leatherHeadrest[0].geometry.userData.roundedStudy,true);
assert.equal(st.seatHeadrestWing.length,2);assert.equal(st.leatherArmrest.length,2);
const bounds=new T.Box3().setFromObject(seat);assert.ok(bounds.min.y>=-1e-6);assert.ok(bounds.max.z-bounds.min.z<=0.55);assert.ok(bounds.max.y<=1.13);
assert.equal(m.leather.metalness,0);assert.ok(m.leather.roughness>=0.5);assert.notEqual(m.leather,m.seatFabric);
assert.equal(m.leather.userData.envTuned,true);assert.equal(m.lensClear.depthWrite,false);
for(const type of ['dashboardSoftTouchCrown','instrumentAntiGlareBrow','instrumentSurround','staticInstrumentDisplay','genericCentreDisplay','dashboardHazardKey','dashboardStorageFront'])assert.ok(dt[type],type);
assert.equal(dt.dashboardVentVane.length,8);assert.equal(dt.dashboardClimateKnob.length,3);assert.equal(dt.dashboardUsbRecess.length,2);
assert.equal(dash.group.userData.visualOnly,true);
const facing=new T.Vector3(0,0,1).applyEuler(dash.wheel.rotation);assert.ok(facing.x>0.9,'wheel faces driver instead of lateral side');
dash.wheel.rotation.x=0.5;assert.equal(dash.wheel.rotation.x,0.5,'existing steering handle remains exposed');
assert.equal(lamp.userData.opticsValidated,false);
assert.equal(lt.headlampConvexLens.length,2);assert.equal(lt.lampReflectorBowl.length,2);assert.equal(lt.headlampHeatSinkFin.length,7);
assert.equal(lt.headlampConnectorPin.length,2);assert.equal(lt.headlampDrlSegment.length,6);
assert.equal(lt.headlampAmberIndicator[0].material,m.amber,'indicator is amber, not the old red brake material');
const nose=P.buildFrontNose(T,m,{L:13.115,W:2.55,H:3.68});assert.equal(types(nose.group).fasciaProjectorLens.length,2);
check(seat,40);check(dash.group,80);check(lamp,45);
assert.equal(P.showroomKit(T).length,12,'existing showroom, no replacement workflow');
assert.equal(P.showroomKit(T).find(p=>p.id==='headlamp_module').image,P.SHOWROOM_IMAGES.frontFascia,'front reference replaces misleading rear photo');
// Node has no canvas; leather bump maps are generated only in the browser.
assert.equal(m.leather.bumpMap,null);
const hadDoc=global.document,oldThree=global.THREE;
try{
 const samples=[];
 function generate(){let calls=[];global.document={createElement:()=>{const rects=[];calls.push(rects);return {getContext:()=>({fillStyle:'',fillRect(...args){rects.push([this.fillStyle,...args]);}})};}};const mat=P.makeMaterials(T,{});assert.ok(mat.leather.bumpMap);assert.equal(mat.leather.bumpMap,mat.leatherTrim.bumpMap);assert.deepEqual(mat.leather.bumpMap.repeat.toArray(),[5,5]);return calls[4];}
 assert.deepEqual(generate(),generate(),'new micrograin coordinates are deterministic');
 global.document={createElement:()=>({getContext:()=>null})};assert.doesNotThrow(()=>P.buildCockpit(T,P.makeMaterials(T,{}),{W:2.55}),'unavailable canvas degrades safely');
}finally{if(hadDoc===undefined)delete global.document;else global.document=hadDoc;if(oldThree===undefined)delete global.THREE;else global.THREE=oldThree;}
console.log('PASS: leather seat, refined dashboard and modular headlamp construction, softened geometry, deterministic micrograin, safe canvas fallback, finite bounded detail and existing interfaces');
