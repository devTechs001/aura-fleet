'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),S=require('../tools/south_corridor'),O=require('../tools/ordered_roads');
assert.deepEqual(O.centre([[0,0],[10,0],[10,10],[0,10]]),[5,5]);assert.equal(O.segmentDistance([5,5],[0,0],[10,0]),5);assert.throws(()=>O.centre([[0,0],[1,1],[2,2]]));
if(fs.existsSync('data/generated/nairobi-ordered-roads.json')){
 const read=n=>JSON.parse(fs.readFileSync('data/generated/'+n+'.json')),data=read('nairobi-south-corridor'),cbd=read('nairobi-cbd-stages'),expansion=read('nairobi-landscape-expansion'),thika=read('nairobi-thika-side'),ordered=read('nairobi-ordered-roads'),before=JSON.stringify({data,cbd,expansion,thika,ordered});
 const m=S.create(T,data,{cbd,expansion,thika,ordered}),old=S.create(T,data,{cbd,expansion,thika}),a=m.group.userData.ordered;
 assert.deepEqual(a.phases.map(p=>p.constructed),[40,17,115]);assert.equal(a.constructedRoads,172);assert.equal(a.withheldRoads,0);assert.equal(a.audit.length,172);assert.equal(new Set(a.audit.map(r=>r.id)).size,172);
 for(const r of a.audit){assert.equal(r.displayShiftM,0);assert.equal(r.status,'constructed-retained-alignment');}
 assert.equal(a.decorationAudit[0].status,'constructed-artistic-inset');assert.ok(Math.abs(a.decorationAudit[0].radiusM-6.95390612108838)<1e-7);assert.equal(a.decorationAudit[1].status,'withheld-display-conflict');assert.equal(a.decorationAudit[1].conflictId,'way/1053752439');assert.equal(m.layers.orderedDecor.children.length,1);
 for(const key of ['sameerFrontage','neighborhoods','expansion','thika'])assert.equal(JSON.stringify(m.group.userData[key]),JSON.stringify(old.group.userData[key]),key+' must not change');
 assert.equal(old.group.userData.ordered,undefined);
 for(const p of ordered.phases){assert.ok(m.targets[p.id]);for(const r of p.roads)assert.equal(m.targets['ordered-road:'+r.sourceId].phase,p.id);}
 for(const r of [...ordered.roundabouts,...ordered.reviewRoundabouts,...ordered.places])assert.ok(m.targets[r.id]);
 for(const key of ['orderedSouth','orderedRoundaboutRoads','orderedHighway','orderedDecor','orderedLabels']){if(key!=='orderedLabels')assert.ok(m.layers[key].children.length);m.layers[key].visible=false;assert.equal(m.layers.references.visible,true);assert.equal(m.layers.thikaBuildings.visible,true);m.layers[key].traverse(o=>{if(o.geometry)assert.ok(Array.from(o.geometry.attributes.position.array).every(Number.isFinite));});}
 assert.equal(JSON.stringify({data,cbd,expansion,thika,ordered}),before);
 // Withholding test uses an exact known road ribbon; nothing is shifted to fit.
 const roads=ordered.phases.flatMap(p=>p.roads),r=roads[0],noOp=()=>{},layers=Object.fromEntries(['orderedSouth','orderedRoundaboutRoads','orderedHighway','orderedDecor','orderedLabels'].map(k=>[k,new T.Group()]));
 const ribbon=ps=>ps.flatMap(([x,y])=>[[x-10,y-10],[x+10,y+10]]),ctx={frame:data.frame,layers,roads:[],keepOut:[{id:'synthetic-blocker',polygon:[[-1e6,-1e6],[1e6,-1e6],[1e6,1e6],[-1e6,1e6]]}],buildRoads:noOp,roadProfile:()=>({widthM:10}),ribbon,cube:noOp,tag:noOp,mat:()=>new T.MeshBasicMaterial()};
 const blocked=O.create(T,ordered,ctx);assert.equal(blocked.constructedRoads,0);assert.equal(blocked.withheldRoads,172);assert.equal(blocked.decorationAudit.filter(a=>a.status==='constructed-artistic-inset').length,0);assert.ok(blocked.audit.every(r=>r.conflictId==='synthetic-blocker'&&r.displayShiftM===0));
 assert.throws(()=>O.create(T,{...ordered,collision:true},ctx));assert.throws(()=>O.create(T,{...ordered,phases:ordered.phases.slice().reverse()},ctx));
 let count=0;const gs=new Set();m.group.traverse(o=>{if(o.geometry)gs.add(o.geometry);});gs.forEach(g=>g.addEventListener('dispose',()=>count++));m.group.userData.dispose();m.group.userData.dispose();old.group.userData.dispose();assert.equal(count,gs.size);
 console.log('PASS ordered roads: 40/17/115, conservative decoration/road withholding, exact phase targets, old assets and sources unchanged, independent layers, disposal.');
}else console.log('SKIP prepared ordered renderer checks: restore with tools/run_preview.sh.');
