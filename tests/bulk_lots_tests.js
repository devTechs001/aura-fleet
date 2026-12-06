'use strict';
const assert=require('node:assert/strict'),B=require('../tools/bulk_parts.js'),L=require('../tools/bulk_lots.js');
const now='2026-12-06T10:00:00.000Z',clone=x=>JSON.parse(JSON.stringify(x));
const draft=()=>L.create(B.plan('mercedes_tourismo','standard',1),'AFL-test',now);
const act=(lot,type,quantity=1,partId='wheel_end',batch='TRAINING-001')=>L.transition(lot,{type,quantity,partId,batch},now);
let lot=draft();const initial=clone(lot);
assert.equal(lot.status,'draft');assert.equal(L.summary(lot).ready,0);
assert.throws(()=>act(lot,'receive'),/Release/);assert.throws(()=>act(lot,'complete'),/Accept every/);
lot=act(lot,'release');assert.deepEqual(initial,draft(),'transitions do not mutate previous value');
assert.throws(()=>act(lot,'release'),/Only a draft/);
assert.throws(()=>act(lot,'fabricate'),/stock/);
assert.throws(()=>act(lot,'receive',7),/available balance/);
assert.throws(()=>act(lot,'receive',0),/whole number/);
assert.throws(()=>act(lot,'receive',1,'wheel_end','   '),/Invalid/);
lot=act(lot,'receive',6);assert.equal(lot.lines.find(l=>l.partId==='wheel_end').stock,6);
lot=act(lot,'fabricate',6);lot=act(lot,'reject',2);lot=act(lot,'accept',4);
assert.equal(lot.lines.find(l=>l.partId==='wheel_end').held,2);
assert.throws(()=>act(lot,'receive',1),/remaining demand/,'held parts remain part of demand');
assert.throws(()=>act(lot,'accept',1),/pending/,'rejects cannot jump to accepted');
lot=act(lot,'rework',2);lot=act(lot,'accept',2);
assert.equal(L.summary(lot).ready,1);
for(const l of lot.lines.filter(l=>l.partId!=='wheel_end')){
 lot=act(lot,'receive',l.required,l.partId);lot=act(lot,'fabricate',l.required,l.partId);lot=act(lot,'accept',l.required,l.partId);
}
assert.equal(L.summary(lot).canClose,true);lot=act(lot,'complete');assert.equal(lot.status,'complete');
assert.throws(()=>act(lot,'receive'),/read-only/);
assert.deepEqual(L.decode(JSON.stringify(lot)),lot);
// Quantities must reconcile even for the maximum planning study.
let maximum=L.create(B.plan('mercedes_tourismo','maximum',100),'AFL-max',now);
maximum=act(maximum,'release');maximum=act(maximum,'receive',5900,'passenger_seat');
assert.equal(maximum.lines[0].stock,5900);
// Reject corrupt or incompatible local records; no coercion or silent repair.
for(const corrupt of [
 x=>x.schema='bad',x=>x.plan.quantity=2,x=>x.lines.pop(),x=>x.lines[0].required++,
 x=>x.lines[0].stock=1,x=>x.lines[0].accepted=-1,x=>x.lines[0].pending=0.5,
 x=>x.status='complete',x=>x.revision=100,x=>x.updatedAt='bad',x=>x.id='../../bad'
]){const v=draft();corrupt(v);assert.throws(()=>L.validate(v));}
assert.throws(()=>L.decode('{broken'));
assert.throws(()=>L.decode('x'.repeat(200001)),/too large/);
assert.throws(()=>L.transition(act(draft(),'release'),{type:'fabricate',partId:'unknown',quantity:1},now),/Unknown/);
assert.throws(()=>L.transition(draft(),{type:'release'},'2026-12-05T10:00:00.000Z'),/backwards/);
let history=act(draft(),'release');history=act(history,'receive');history=act(history,'fabricate');
for(let i=0;i<60;i++){history=act(history,'reject');history=act(history,'rework');}
assert.equal(history.history.length,100);assert.equal(history.omittedEvents,23);
assert.equal(history.lines.find(l=>l.partId==='wheel_end').receipts[0].quantity,1);
assert.deepEqual(L.decode(JSON.stringify(history)),history);
// Twenty supplier-batch labels per line; duplicate labels accumulate quantities.
let batches=act(draft(),'release');
for(let i=0;i<20;i++)batches=act(batches,'receive',1,'passenger_seat','B'+i);
assert.throws(()=>act(batches,'receive',1,'passenger_seat','B21'),/20 supplier/);
batches=act(batches,'receive',1,'passenger_seat','B0');assert.equal(batches.lines[0].receipts[0].quantity,2);
// Persistence, stale-tab detection, and failure atomicity from the caller's view.
let raw=null,quota=false;
const storage={getItem(){return raw;},setItem(k,v){if(quota)throw new Error('Quota exceeded');raw=v;},removeItem(){raw=null;}};
const a=L.repository(storage),b=L.repository(storage);
assert.equal(a.load(),null);assert.equal(b.load(),null);
a.save(draft());assert.throws(()=>b.save(draft()),/another tab/);
b.load();let saved=raw;quota=true;assert.throws(()=>b.save(act(draft(),'release')),/Quota/);assert.equal(raw,saved);quota=false;
b.save(act(draft(),'release'));assert.throws(()=>a.remove(),/another tab/);
a.load();a.remove();assert.equal(raw,null);
raw='{bad';assert.throws(()=>a.load());assert.equal(raw,'{bad');a.remove();assert.equal(raw,null,'only explicit deletion removes corrupt records');
const denied=L.repository({getItem(){throw new Error('Access denied');}});assert.throws(()=>denied.load(),/Access denied/);
assert.throws(()=>L.repository(storage).save(draft()),/Load/);
console.log('PASS: saved lot lifecycle, frozen plans, supplier receipts, balances, reject/rework gates, closure, corruption, bounded history, storage failures and stale tabs');
