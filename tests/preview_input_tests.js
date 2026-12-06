/* Regression: execute the actual inline controller before state/vehicle creation,
 * and after catalogue replacement (server entries need not have pedal metadata).
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('tools/web_preview3d.html','utf8');
const code=html.slice(html.indexOf('let manualInputActive = false;'),html.indexOf("addEventListener('keydown', (e) => {",html.indexOf('function flushInputImmediate')));
const sent=[],ctx={state:null,vehParts:null,catalogue:[],keys:{},post:(url,body)=>sent.push({url,body:JSON.parse(body)}),act:()=>{}};
vm.createContext(ctx);vm.runInContext(code,ctx);
vm.runInContext('flushInputImmediate(0.03)',ctx);assert.equal(sent.length,0);
ctx.state={vehicle:'unknown',class:'coach',player:{u:0},auto:false};
vm.runInContext('flushInputImmediate(0.03)',ctx);assert.equal(sent.length,0);
ctx.vehParts={};ctx.keys.KeyW=true;vm.runInContext('flushInputImmediate(0.03)',ctx);
assert.equal(ctx.vehParts.pedals.thUp,4.8);assert.ok(sent.at(-1).body.th>0);
ctx.keys.KeyW=false;for(let i=0;i<60;i++)vm.runInContext('flushInputImmediate(0.03)',ctx);
assert.equal(sent.at(-1).body.th,0);
ctx.state.class='car';vm.runInContext('flushInputImmediate(0.03)',ctx);assert.equal(ctx.vehParts.pedals.thUp,9.5);
ctx.catalogue=[{slug:'unknown',pedals:{thUp:5.8,thDown:9.6,brUp:9,brDown:13.5}}];vm.runInContext('flushInputImmediate(0.03)',ctx);assert.equal(ctx.vehParts.pedals.thUp,5.8);
console.log('PASS: actual preview input before state/rig creation, empty/server catalogue fallback, car/coach rates, model override, throttle/release without undefined stateNow or null rig errors.');

const THREE=require('../tools/web/three.min.js'),Parts=require('../tools/vehicle_parts.js');
const materialCode=html.slice(html.indexOf('  const lampMatH = new THREE.MeshStandardMaterial'),html.indexOf('  const parts = (rig.parts'));
for(const isTourismoM3 of [false,true]) {
 const materials={THREE,AuraVehicleParts:Parts,bodyCol:new THREE.Color(0x335566),isTourismoM3};
 vm.createContext(materials);vm.runInContext(materialCode,materials);
 assert.equal(vm.runInContext('partMats.lampB===lampMatB && partMats.lampH===lampMatH',materials),true);
 assert.equal(vm.runInContext('partMats.paint.isMeshPhysicalMaterial===true',materials),isTourismoM3);
}
console.log('PASS: actual inline vehicle material wiring reuses defined head/brake materials; no undefined lampB reference.');
