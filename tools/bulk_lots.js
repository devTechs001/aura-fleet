/* Local simulation workflow only; deliberately separate from C++ certification. */
(function(root){
 'use strict';
 const B=typeof module!=='undefined'&&module.exports?require('./bulk_parts.js'):root.AuraBulkParts;
 const KEY='aurafleet.bulk_lot.v1',SCHEMA='aurafleet.bulk_lot/1',HISTORY_LIMIT=100;
 const warning='Local manufacturing simulation only. No real stock, supplier order, physical inspection, vehicle assembly or certification is created.';
 function fail(message){throw new Error(message);}
 function whole(n,min=0,max=100000){if(!Number.isSafeInteger(n)||n<min||n>max)fail('Quantity must be a whole number within the available balance');return n;}
 function text(s,max){if(typeof s!=='string'||!s.trim()||s.length>max||/[\u0000-\u001f]/.test(s))fail('Invalid batch reference or record text');return s.trim();}
 function stamp(s){if(typeof s!=='string'||s.length>30||!Number.isFinite(Date.parse(s))||new Date(s).toISOString()!==s)fail('Invalid record timestamp');return s;}
 const copy=x=>JSON.parse(JSON.stringify(x));
 function create(plan,id,now){
  const expected=B.plan(plan.vehicleId,plan.layoutId,plan.quantity);
  if(JSON.stringify(plan)!==JSON.stringify(expected))fail('Plan no longer matches the current research profile');
  if(typeof id!=='string'||!/^AFL-[A-Za-z0-9-]{1,64}$/.test(id))fail('Invalid lot ID');stamp(now);
  return {schema:SCHEMA,id,revision:0,createdAt:now,updatedAt:now,status:'draft',plan:copy(plan),lines:plan.parts.map(p=>({partId:p.id,required:p.total,stock:0,pending:0,accepted:0,held:0,receipts:[]})),history:[],omittedEvents:0,warning};
 }
 function validate(value){
  if(!value||value.schema!==SCHEMA)fail('Unsupported or damaged saved lot; export or delete it explicitly');
  const canonical=create(value.plan,value.id,value.createdAt);
  whole(value.revision,0,1000000);stamp(value.updatedAt);
  if(value.updatedAt<value.createdAt)fail('Invalid saved lot dates');
  if(!['draft','working','complete'].includes(value.status))fail('Invalid saved lot status');
  if(!Array.isArray(value.lines)||value.lines.length!==canonical.lines.length)fail('Invalid saved lot lines');
  let allAccepted=true,anyWork=false;
  for(let i=0;i<value.lines.length;i++){
   const l=value.lines[i],c=canonical.lines[i];
   if(!l||l.partId!==c.partId||l.required!==c.required)fail('Saved lot requirements do not match its frozen plan');
   const sum=['stock','pending','accepted','held'].reduce((n,k)=>n+whole(l[k],0,l.required),0);
   if(sum>l.required)fail('Saved lot balances exceed demand');
   if(!Array.isArray(l.receipts)||l.receipts.length>20)fail('Invalid supplier-batch records');
   let received=0;const refs=new Set();
   for(const r of l.receipts){text(r.batch,64);if(refs.has(r.batch))fail('Duplicate supplier batch');refs.add(r.batch);received+=whole(r.quantity,1,l.required);}
   if(received!==sum)fail('Receipt and component balances do not reconcile');
   allAccepted=allAccepted&&l.accepted===l.required;anyWork=anyWork||sum>0;
  }
  if(value.status==='draft'&&anyWork)fail('Draft lot cannot contain production work');
  if(value.status==='complete'&&!allAccepted)fail('Incomplete lot cannot be closed');
  if(!Array.isArray(value.history)||value.history.length>HISTORY_LIMIT)fail('Invalid saved lot history');
  whole(value.omittedEvents,0,1000000);
  if(value.history.length+value.omittedEvents!==value.revision)fail('Invalid event count');
  value.history.forEach((e,i)=>{
   if(e.sequence!==value.omittedEvents+i+1)fail('Invalid event sequence');stamp(e.at);
   if(e.at<value.createdAt||e.at>value.updatedAt)fail('Invalid event timestamp');
   if(!['release','receive','fabricate','accept','reject','rework','complete'].includes(e.action))fail('Invalid saved action');
   if(e.action==='release'||e.action==='complete'){if(e.partId!==null||e.quantity!==0)fail('Invalid lifecycle event');}
   else {if(!value.lines.some(l=>l.partId===e.partId))fail('Invalid event part');whole(e.quantity,1);}
   if(e.action==='receive')text(e.batch,64);
  });
  return copy(value);
 }
 function transition(value,action,now){
  const next=validate(value);stamp(now);
  if(now<next.updatedAt)fail('System clock moved backwards; correct it before recording more work');
  if(next.status==='complete')fail('Closed lots are read-only');
  const type=action.type;let event={sequence:next.revision+1,at:now,action:type,partId:null,quantity:0};
  if(type==='release'){
   if(next.status!=='draft')fail('Only a draft lot can be released');next.status='working';
  }else if(type==='complete'){
   if(next.status!=='working'||!next.lines.every(l=>l.accepted===l.required))fail('Accept every required assembly before closing the lot');
   next.status='complete';
  }else{
   if(next.status!=='working')fail('Release the draft lot before recording work');
   const l=next.lines.find(l=>l.partId===action.partId);if(!l)fail('Unknown lot line');
   const n=whole(action.quantity,1,l.required);event.partId=l.partId;event.quantity=n;
   function move(from,to){if(l[from]<n)fail('Quantity exceeds the available '+from+' balance');l[from]-=n;l[to]+=n;}
   if(type==='receive'){
    const missing=l.required-l.stock-l.pending-l.accepted-l.held;
    if(n>missing)fail('Receipt would exceed this lot’s remaining demand');
    const batch=text(action.batch,64),r=l.receipts.find(r=>r.batch===batch);
    if(!r&&l.receipts.length>=20)fail('At most 20 supplier batches per line in this prototype');
    if(r)r.quantity+=n;else l.receipts.push({batch,quantity:n});l.stock+=n;event.batch=batch;
   }else if(type==='fabricate')move('stock','pending');
   else if(type==='accept')move('pending','accepted');
   else if(type==='reject')move('pending','held');
   else if(type==='rework')move('held','pending');
   else fail('Unknown lot action');
  }
  next.revision++;next.updatedAt=now;next.history.push(event);
  if(next.history.length>HISTORY_LIMIT){next.history.shift();next.omittedEvents++;}
  return validate(next);
 }
 function summary(value){
  const ready=value.lines.filter(l=>l.accepted===l.required).length;
  return {ready,total:value.lines.length,canClose:value.status==='working'&&ready===value.lines.length};
 }
 function decode(raw){
  if(raw===null)return null;
  if(typeof raw!=='string'||raw.length>200000)fail('Saved lot is too large or unreadable');
  try{return validate(JSON.parse(raw));}catch(e){fail('Saved lot is unreadable or incompatible: '+e.message);}
 }
 // Compare the exact loaded value before writing. This detects stale tabs; it
 // is not a cross-process database lock. Only one active browser writer is supported.
 function repository(storage){
  let loadedRaw;
  function load(){const raw=storage.getItem(KEY);loadedRaw=raw;return decode(raw);}
  function check(){if(loadedRaw===undefined)fail('Load the saved lot before changing it');if(storage.getItem(KEY)!==loadedRaw)fail('Saved lot changed in another tab. Reload the saved lot before continuing');}
  function save(lot){const valid=validate(lot);check();const raw=JSON.stringify(valid);storage.setItem(KEY,raw);loadedRaw=raw;return valid;}
  function remove(){check();storage.removeItem(KEY);loadedRaw=null;}
  return {load,save,remove,raw:()=>loadedRaw};
 }
 const api={KEY,SCHEMA,HISTORY_LIMIT,warning,create,validate,transition,summary,decode,repository};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraBulkLots=api;
})(typeof globalThis!=='undefined'?globalThis:this);
