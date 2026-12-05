'use strict';
const assert=require('node:assert/strict'),T=require('../tools/web/three.min.js'),W=require('../tools/natural_weather.js');
const camera=new T.PerspectiveCamera();camera.position.set(100,15,100);
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const a=W.create(T,{random:rng(123)}),b=W.create(T,{low:true,random:rng(123)}),state={rain:1,wind:1};
assert.equal(a.stats.capacity,2000);assert.equal(b.stats.capacity,700);
const frozen=JSON.stringify(state);
for(const rain of [0,.12,.4,.9,1]){
 for(let i=0;i<10;i++)a.update({dt:.05,camera,rain,wind:1});
 assert.ok(a.stats.activeDrops>=0&&a.stats.activeDrops<=2000);assert.equal(a.rain.geometry.drawRange.count,a.stats.activeDrops*2);
 assert.ok(Array.from(a.rain.geometry.attributes.position.array).every(Number.isFinite));
 if(rain===0)assert.equal(a.stats.activeDrops,0);else assert.ok(a.stats.activeDrops>0);
}
assert.equal(JSON.stringify(state),frozen);assert.equal(a.stats.strikes,0,'lightning is off by default');
for(let i=0;i<500;i++)b.update({dt:.1,camera,rain:1,lightning:true,reducedMotion:true});assert.equal(b.stats.strikes,0,'reduced motion always suppresses strikes');
const callbacks=[],storm=W.create(T,{low:true,random:()=>.000001,onThunder:e=>callbacks.push(e),groundHeight:()=>12});
storm.update({dt:.05,camera,rain:1,lightning:true});assert.equal(storm.stats.strikes,1);assert.equal(storm.bolt.visible,true);assert.ok(storm.bolt.geometry.drawRange.count<=256);assert.equal(storm.stats.pendingThunder,1);assert.equal(callbacks.length,0);
for(let i=0;i<4;i++)storm.update({dt:.1,camera,rain:1,lightning:true});assert.equal(callbacks.length,0,'thunder does not arrive instantly');
for(let i=0;i<3;i++)storm.update({dt:.1,camera,rain:1,lightning:true});assert.equal(callbacks.length,1);assert.ok(callbacks[0].distance>=180);assert.ok(callbacks[0].due>=180/343);assert.equal(storm.stats.thunder,1);
let lastStrikes=storm.stats.strikes,lastStrikeTime=0;
for(let i=0;i<300;i++){storm.update({dt:.1,camera,rain:1,lightning:true});assert.ok(storm.stats.pendingThunder<=4);if(storm.stats.strikes!==lastStrikes){assert.ok(storm.stats.time-lastStrikeTime>=4);lastStrikeTime=storm.stats.time;lastStrikes=storm.stats.strikes;}}
const time=a.stats.time,positions=Array.from(a.rain.geometry.attributes.position.array);a.update({dt:100,camera,rain:1,paused:true});assert.equal(a.stats.time,time);assert.deepEqual(Array.from(a.rain.geometry.attributes.position.array),positions);assert.equal(a.stats.pendingThunder,0);assert.equal(a.flash.intensity,0);
a.update({dt:Infinity,camera,rain:1});assert.equal(a.stats.time,time);a.update({dt:100,camera,rain:1});assert.ok(Math.abs(a.stats.time-time-.1)<1e-8);
for(const opts of [{paused:true},{enabled:false},{rain:0},{lightning:false},{reducedMotion:true}]){
 const s=W.create(T,{low:true,random:()=>.000001});s.update({dt:.05,camera,rain:1,lightning:true});assert.equal(s.stats.pendingThunder,1);s.update({dt:.05,camera,rain:1,lightning:true,...opts});assert.equal(s.stats.pendingThunder,0);assert.equal(s.bolt.visible,false);assert.equal(s.flash.intensity,0);s.dispose();
}
const nonScripted=[31,67].map(seed=>{const s=W.create(T,{low:true,random:rng(seed)}),events=[];let strikes=0;for(let i=0;i<4000;i++){s.update({dt:.1,camera,rain:1,lightning:true});if(s.stats.strikes>strikes){events.push(i);strikes=s.stats.strikes;}}s.dispose();return events;});assert.ok(nonScripted.every(e=>e.length>2));assert.notDeepEqual(...nonScripted,'different random streams do not produce one scripted strike schedule');
let disposals=0;for(const resource of [a.rain.geometry,a.rain.material,a.bolt.geometry,a.bolt.material])resource.addEventListener('dispose',()=>disposals++);a.dispose();a.dispose();a.update({dt:.1,camera,rain:1});assert.equal(disposals,4);assert.equal(a.stats.activeDrops,0);assert.equal(a.stats.pendingThunder,0);
b.dispose();storm.dispose();console.log('PASS: bounded variable rain, injected stochastic schedules, lightning opt-in/reduced-motion/cooldown, distance-delayed bounded thunder, pause/cancel/no catch-up, finite buffers, no simulation mutation, idempotent disposal.');
