'use strict';
// Phase C slice 1: the production-line FSM — per-step phase derivation
// (WHY a step is gated), shared marker/class mapping, and the step-spec
// data completeness for all 22 line steps.
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.join(__dirname,'..');
const FSM=require('../tools/line_fsm.js');

// 22 steps, none done, garage ready, evidence loaded, nothing rejected:
// exactly one ready step (the first), the rest locked.
let phases=FSM.derivePhases({count:22,garageReady:true,evidenceOk:true,nextIndex:0,isDone:()=>false,rejectedIndex:-1});
assert.equal(phases.length,22);
assert.equal(phases[0],'ready');
assert.ok(phases.slice(1).every(p=>p==='locked'),'later steps locked behind the sequence');

// Not done + garage NOT commissioned: next step shows the garage gate.
phases=FSM.derivePhases({count:3,garageReady:false,evidenceOk:true,nextIndex:0,isDone:()=>false,rejectedIndex:-1});
assert.equal(phases[0],'awaiting_garage');
assert.equal(FSM.PHASE_LABEL.awaiting_garage,'Locked — commission the garage first');

// Evidence still loading: the next step waits for the plant data.
phases=FSM.derivePhases({count:3,garageReady:true,evidenceOk:null,nextIndex:1,isDone:i=>i===0,rejectedIndex:-1});
assert.equal(phases[0],'passed');
assert.equal(phases[1],'awaiting_evidence');
assert.equal(phases[2],'locked');

// Plant rejected the next step: × phase, and the marker/class mapping.
phases=FSM.derivePhases({count:3,garageReady:true,evidenceOk:false,nextIndex:1,isDone:i=>i===0,rejectedIndex:-1});
assert.equal(phases[1],'rejected');
assert.equal(FSM.marker('rejected'),'×');
assert.equal(FSM.marker('passed'),'✓');
assert.equal(FSM.marker('ready'),'▶');
assert.equal(FSM.rowClass('rejected'),'step rejected');
assert.equal(FSM.rowClass('passed'),'step done');

// done beats rejection (an earlier step that passed stays passed even if
// the rejected index points at it).
phases=FSM.derivePhases({count:2,garageReady:true,evidenceOk:true,nextIndex:1,isDone:i=>i===0,rejectedIndex:0});
assert.equal(phases[0],'passed');

// Empty/zero-count context is safe.
assert.deepEqual(FSM.derivePhases({count:0,garageReady:true,evidenceOk:true,nextIndex:-1,isDone:()=>false,rejectedIndex:-1}),[]);

// Spec sheets cover all 22 production steps with the right shape.
const specs=JSON.parse(fs.readFileSync(path.join(root,'data','manufacturing','step_specs.json'),'utf8'));
const yardSrc=fs.readFileSync(path.join(root,'tools','engineer_yard.js'),'utf8');
const ids=[...yardSrc.matchAll(/id:'([a-z_]+)',facility:/g)].map(m=>m[1]);
assert.equal(ids.length,22,'22 production steps found in the yard source');
for(const id of ids){
 const s=specs.steps[id];
 assert.ok(s,'spec sheet for '+id);
 assert.ok(Array.isArray(s.qc)&&s.qc.length>=2,'QC gates for '+id);
 assert.ok(Array.isArray(s.tools)&&s.tools.length>=1,'tools for '+id);
 assert.ok(Array.isArray(s.torques),'torque rows for '+id);
}
assert.ok(specs.disclaimer.includes('not OEM'),'illustrative-values disclaimer present');
const assembly=specs.steps.a_engine;
assert.ok(assembly.torques.length>=2,'marriage steps carry torque rows');

console.log('PASS: line FSM phases + markers + 22-step spec sheets (phase C slice 1)');
