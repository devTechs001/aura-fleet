'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../tools/web/three.min'),B=require('../tools/scania_body_finish'),S=require('../tools/scania_irizar'),P=require('../tools/vehicle_parts'),F=require('../tools/scania_manufacturing');
const a=S.build(T,P),b=S.build(T,P);
// Shared roof/screen datums remove the previous disjoint brow and flat panes.
const screen=a.shell.getObjectByName('custom split panoramic screen');
for(const side of [-1,1]){
 const pane=screen.getObjectByName(side<0?'left split windscreen':'right split windscreen');
 assert.equal(pane.geometry.attributes.position.count,25*29);
 const pos=pane.geometry.attributes.position;for(let i=0;i<pos.count;i++){const y=pos.getY(i),z=pos.getZ(i);assert.ok(Math.abs(pos.getX(i)-B.screenPoint(y,z)[0])<1e-6);}
 for(let i=0;i<=24;i++){const z=side*i/24*B.datums.halfWidth;assert.ok(Math.abs(B.screenPoint(3.48,z)[0]-B.roofFront(z))<.004,'top glass and curved roof brow coincide');}
}
assert.ok(B.screenPoint(2.3,0)[0]-B.screenPoint(2.3,1.245)[0]>.15,'actual compound curvature, not a flat tilted box');
assert.ok(a.roof.getObjectByName('roof').userData.continuousFillet);
const brow=a.roof.getObjectByName('joined curved front roof brow'),header=a.roof.getObjectByName('joined rear roof header');assert.ok(brow&&header,'thin roof end returns alone must not leave an open header above the glass');const browBounds=new T.Box3().setFromObject(brow);assert.ok(Math.abs(browBounds.min.y-3.48)<1e-6);assert.ok(browBounds.max.y>3.74);const bp=brow.geometry.attributes.position;for(let i=0;i<=48;i++){const z=bp.getZ(i);assert.ok(Math.abs(bp.getX(i)-B.screenPoint(3.48,z)[0])<.005);}
for(const name of ['swept rear roof accent','rear aero tail lip','roof side drip reveal'])assert.ok(a.roof.getObjectByName(name));
for(const name of ['entry to saloon glazing infill','driver quarter glazing infill','quarter to saloon glazing joint'])assert.ok(a.frontReturns.getObjectByName(name),'no open gap at '+name);
assert.equal(a.shell.getObjectByName('arched side skin').geometry.parameters.options.bevelEnabled,true);
// Door dimensions, seals and articulated mounting links remain connected in all poses.
const e=a.entry;
for(const name of ['fixed aperture rubber gasket','entry header','entry jamb'])assert.ok(e.fixed.getObjectByName(name));
for(const name of ['entry lower panel','entry door glass','door leaf perimeter seal','door glazing bonded surround'])assert.ok(e.door.getObjectByName(name));
for(const angle of [-1,0,.1,.5,1.18,9,NaN,Infinity]){
 const applied=e.setAngle(angle);assert.ok(applied>=0&&applied<=1.18);assert.equal(e.door.rotation.y,applied);
 assert.ok(e.door.position.z>=B.datums.doorZ&&e.door.position.z<=B.datums.doorZ+.055);
 for(const {mesh} of e.linkages){const [p,q]=mesh.userData.endpoints.map(v=>new T.Vector3(...v));assert.ok(Math.abs(mesh.scale.y-p.distanceTo(q))<1e-9);const axis=new T.Vector3(0,1,0).applyQuaternion(mesh.quaternion).multiplyScalar(mesh.scale.y/2);assert.ok(mesh.position.clone().add(axis).distanceTo(q)<1e-8);assert.ok(mesh.position.clone().sub(axis).distanceTo(p)<1e-8);}
}
e.setAngle(0);a.group.updateMatrixWorld(true);const closed=new T.Box3().setFromObject(e.door);e.setAngle(1.18);a.group.updateMatrixWorld(true);const opened=new T.Box3().setFromObject(e.door);assert.ok(opened.max.z>closed.max.z+.65,'door actually swings outside the body');assert.equal(b.door.rotation.y,0);
// Mirror foot touches the body; neck endpoints meet the foot and housing collar.
assert.match(a.mirrors.userData.glass,/not a live/);let arms=0;
a.mirrors.traverse(o=>{if(o.name==='swept swan neck mirror arm'){arms++;const curve=o.geometry.parameters.path,p=curve.getPoint(0),q=curve.getPoint(1);assert.equal(Math.abs(p.z),1.22);assert.ok(Math.abs(Math.abs(q.z)-2)<1e-9);assert.ok(Math.abs(q.y-3.19)<.03);}});assert.equal(arms,2);
assert.ok(a.cameras.group.getObjectByName('cabin camera ceiling stalk'));assert.ok(a.cameras.group.getObjectByName('cabin camera ceiling foot'));assert.equal(a.cameras.group.children.length,7);/* deliberate pin bump 4→7 (2026-12-08): user asked for more camera views; kerb/cockpit/blindspot pods added behind the same contract */assert.equal(a.cameras.group.userData.recording,false);
for(const id of ['front','rear','entry','cabin','kerb','cockpit','blindspot']){const view=a.cameras.views[id],pod=a.cameras.group.getObjectByName(id+' camera unit');assert.deepEqual(pod.position.toArray(),view.mount);assert.ok(pod.getObjectByName('camera lens'));const direction=new T.Vector3(0,0,1).applyQuaternion(pod.quaternion),target=new T.Vector3(...view.target).sub(pod.position).normalize();assert.ok(direction.dot(target)>.999);assert.ok(view.fov>=70&&view.fov<110);assert.ok(new T.Vector3(...view.position).distanceTo(pod.position)<.3);}
const parts=F.partition(a);assert.equal(parts.filter(p=>p.id==='cameras').length,1);const order=F.createOrder();F.applyOrder(a,order);assert.equal(a.cameras.group.visible,false);assert.equal(order.install('cameras'),false);
const carpet=a.deck.getObjectByName('aisle carpet');assert.ok(carpet.material.bumpMap.isDataTexture);assert.equal(carpet.material.roughness,.97);assert.match(carpet.material.userData.finish,/woven/);assert.ok(a.deck.getObjectByName('under-seat carpet'));assert.ok(a.deck.getObjectByName('carpet bound edge'));assert.ok(a.deck.getObjectByName('flush deck service cover'));assert.ok(a.deck.getObjectByName('wood-effect deck runner').material.clearcoat>0);
// Page/scripts and server route must ship the shared geometry to all three consumers.
for(const file of ['scania_irizar','scania_manufacturing','engineer_yard']){const html=fs.readFileSync('tools/'+file+'.html','utf8');assert.ok(html.indexOf('/scania-body-finish.js')<html.indexOf('/scania-components.js'));}
const server=fs.readFileSync('tools/web_preview.cpp','utf8');assert.ok(server.includes('route == "/scania-body-finish.js"'));assert.ok(server.includes('std::string(startView) == "scania-coach"'));
assert.ok(fs.readFileSync('tools/scania_irizar.html','utf8').includes('id="cameraFeed"'));
a.dispose();b.dispose();console.log('PASS: curved screen/roof shared seams, sealed articulated door joints, mounted curved mirrors, seven camera kits and viewpoints, bound woven carpets, polished wood and rounded body edges');
