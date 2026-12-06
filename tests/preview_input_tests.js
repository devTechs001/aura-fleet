/* Regression: execute the actual inline controller before state/vehicle creation,
 * and after catalogue replacement (server entries need not have pedal metadata).
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('tools/web_preview3d.html','utf8');
const code=html.slice(html.indexOf('let manualInputActive = false;'),html.indexOf("addEventListener('keydown', (e) => {",html.indexOf('function flushInputImmediate')));
const sent=[],ctx={camMode:'cockpit',mouseDrive:{th:0,br:0,st:0},AuraCoachSystems:require('../tools/coach_systems'),state:null,vehParts:null,catalogue:[],keys:{},post:(url,body)=>sent.push({url,body:JSON.parse(body)}),act:()=>{}};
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
ctx.catalogue=[];ctx.state.vehicle='mercedes_tourismo';vm.runInContext('flushInputImmediate(0.03)',ctx);assert.equal(ctx.vehParts.pedals.thUp,8,'server catalogue without pedal metadata keeps vehicle-specific rates');
console.log('PASS: actual preview input before state/rig creation, empty/server catalogue fallback, car/coach rates, model override, throttle/release without undefined stateNow or null rig errors.');

assert.ok(!html.includes('function makeCabFrontTexture'));
assert.ok(!html.includes('function drawDashCluster'));
assert.ok(!html.includes('dsp-worklet.js'));
assert.ok(html.includes('AuraCoachDrive.create'));
console.log('PASS: legacy truck skins, dashboard renderer and separate worklet sound path retired from the city client.');

ctx.camMode='cabin';ctx.keys.KeyW=true;ctx.keys.KeyA=true;for(let i=0;i<90;i++)vm.runInContext('flushInputImmediate(0.03)',ctx);assert.equal(sent.at(-1).body.th,0);assert.equal(sent.at(-1).body.st,0,'walking keys never drive');ctx.camMode='cockpit';ctx.keys={};ctx.mouseDrive.st=.6;for(let i=0;i<90;i++)vm.runInContext('flushInputImmediate(0.03)',ctx);assert.ok(sent.at(-1).body.st>.59,'mouse steering reaches actual input path');ctx.mouseDrive.st=0;ctx.mouseDrive.br=1;for(let i=0;i<30;i++)vm.runInContext('flushInputImmediate(0.03)',ctx);assert.ok(sent.at(-1).body.br>.9,'mouse brake reaches actual input path');
console.log('PASS: walking keys isolated from driving, mouse steering and service brake feed the shared analog controller');
