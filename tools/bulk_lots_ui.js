/* Browser adapter for the local-only, simulated lot ledger. */
(function(root){
 'use strict';
 function mount({getPlan}){
  const D=root.document,L=root.AuraBulkLots,$=id=>D.getElementById(id);
  let lot=null,blocked=false,repo=null;
  function error(e){$('lotError').textContent=e.message||String(e);}
  function download(value,name,raw=false){
   const url=URL.createObjectURL(new Blob([raw?value:JSON.stringify(value,null,2)],{type:raw?'text/plain':'application/json'}));
   const a=D.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function selected(){return lot?.lines.find(l=>l.partId===$('lotLine').value);}
  function updateActions(){
   const l=selected(),n=Number($('lotUnits').value),valid=Number.isSafeInteger(n)&&n>0,working=lot?.status==='working'&&!blocked;
   const missing=l?l.required-l.stock-l.pending-l.accepted-l.held:0;
   const limits={receive:missing,fabricate:l?.stock||0,accept:l?.pending||0,reject:l?.pending||0,rework:l?.held||0};
   for(const [type,limit] of Object.entries(limits))$('lot'+type).disabled=!working||!valid||n>limit||(type==='receive'&&!$('lotBatch').value.trim());
   $('lotRelease').disabled=blocked||lot?.status!=='draft';
   $('lotClose').disabled=blocked||!lot||!L.summary(lot).canClose;
   $('lotCreate').disabled=blocked||!!lot||!getPlan();
   $('lotExport').disabled=!lot&&typeof repo?.raw()!=='string';
   $('lotExport').textContent=lot?'Export saved lot · JSON':'Export unreadable record · text';
   $('lotLine').disabled=!lot;$('lotUnits').disabled=!working;$('lotBatch').disabled=!working;
  }
  function render(){
   $('lotBody').hidden=!lot;
   if(!lot){$('lotStatus').textContent=blocked?'Saved lot unavailable. No record has been overwritten.':'No saved lot. Create a frozen snapshot of the plan above.';updateActions();return;}
   const s=L.summary(lot);
   $('lotStatus').textContent=lot.id+' · '+lot.status.toUpperCase()+' · '+s.ready+' / '+s.total+' lines accepted · revision '+lot.revision;
   $('lotSnapshot').textContent=lot.plan.model+' · '+lot.plan.quantity+' coaches · '+lot.plan.passengerSeatsPerVehicle+' passenger places / coach. Frozen snapshot; changing the planner does not alter this lot. Last saved '+new Date(lot.updatedAt).toLocaleString()+'.';
   const selection=$('lotLine').value;
   $('lotLine').replaceChildren(...lot.plan.parts.map(p=>new Option(p.label,p.id)));
   if(lot.lines.some(l=>l.partId===selection))$('lotLine').value=selection;
   $('lotBalances').replaceChildren(...lot.lines.map((l,i)=>{
    const row=D.createElement('tr');
    for(const v of [lot.plan.parts[i].label,l.required,l.stock,l.pending,l.accepted,l.held]){const td=D.createElement('td');td.textContent=String(v);row.append(td);}return row;
   }));
   const line=selected();
   $('lotReceipts').textContent=line?.receipts.length?'Selected line supplier-batch labels (user-entered simulation): '+line.receipts.map(r=>r.batch+' × '+r.quantity).join('; '):'No staged receipts for the selected line.';
   const events=lot.history.slice(-12).reverse().map(e=>{
    const li=D.createElement('li'),part=lot.plan.parts.find(p=>p.id===e.partId);
    li.textContent='#'+e.sequence+' '+e.action+(part?' · '+part.label+' × '+e.quantity:'')+(e.batch?' · '+e.batch:'')+' · '+new Date(e.at).toLocaleTimeString();return li;
   });$('lotHistory').replaceChildren(...events);
   $('lotHistoryNote').textContent='Showing the last '+events.length+' actions. Export contains up to 100 recent actions; '+lot.omittedEvents+' older actions omitted. Receipt totals remain on each line. This is not serialized part traceability.';
   updateActions();
  }
  function reload(){
   try{if(!repo)repo=L.repository(root.localStorage);lot=repo.load();blocked=false;$('lotError').textContent='';render();}
   catch(e){lot=null;blocked=true;error(e);render();}
  }
  function record(action){
   try{
    if(blocked)throw new Error('Reload the saved lot before recording more work');
    const next=L.transition(lot,action,new Date().toISOString());
    lot=repo.save(next);$('lotError').textContent='';render();
   }catch(e){error(e);}
  }
  $('lotCreate').onclick=()=>{
   try{
    if(lot||blocked)throw new Error('Reload or delete the existing record before creating a lot');
    const plan=getPlan();if(!plan)throw new Error('Choose a valid bulk plan first');
    lot=repo.save(L.create(plan,'AFL-'+root.crypto.randomUUID(),new Date().toISOString()));
    $('lotError').textContent='';render();
   }catch(e){error(e);}
  };
  $('lotRelease').onclick=()=>record({type:'release'});
  $('lotClose').onclick=()=>record({type:'complete'});
  for(const type of ['receive','fabricate','accept','reject','rework'])$('lot'+type).onclick=()=>record({type,partId:$('lotLine').value,quantity:Number($('lotUnits').value),batch:$('lotBatch').value});
  $('lotLine').onchange=render;
  $('lotUnits').oninput=updateActions;$('lotBatch').oninput=updateActions;
  $('lotReload').onclick=reload;
  $('lotExport').onclick=()=>{if(lot)download(lot,lot.id+'-simulation.json');else if(typeof repo?.raw()==='string')download(repo.raw(),'aurafleet-unreadable-lot-backup.txt',true);};
  $('lotDelete').onclick=()=>{
   if(!root.confirm('Delete the saved local simulation lot? Export a backup first. This cannot be undone.'))return;
   try{if(!repo)throw new Error('Browser storage is unavailable');repo.remove();lot=null;blocked=false;$('lotError').textContent='';render();}
   catch(e){error(e);}
  };
  root.addEventListener('storage',e=>{
   if(e.key!==L.KEY&&e.key!==null)return;
   blocked=true;$('lotError').textContent='Local storage changed in another tab. Reload the saved lot before recording more work.';updateActions();
  });
  reload();
  return {updateCreateState:updateActions};
 }
 root.AuraBulkLotsUI={mount};
})(typeof globalThis!=='undefined'?globalThis:this);
