'use strict';
// Phase B (first cut): the AuraUI primitives — store, panel toggler, kit
// list — tested against a minimal DOM stub (no browser required).
const assert=require('assert');
const AuraUI=require('../tools/ui.js');

function fakeDoc(){
  const els={};
  function el(id){
    return els[id]||(els[id]={id,hidden:true,attrs:{},setAttribute(k,v){this.attrs[k]=v;},
      textContent:'',onclick:null,style:{},children:[],appendChild(b){this.children.push(b);}});
  }
  return {getElementById:el,
    createElement(){return {attrs:{},setAttribute(k,v){this.attrs[k]=v;},textContent:'',onclick:null,style:{}};},
    _els:els};
}

// Store: patch semantics, subscriber notification, immutability, unsubscribe.
const s=AuraUI.createStore({a:1});
assert.equal(s.get().a,1);
const seen=[];
const unsub=s.subscribe(st=>seen.push(st.a));
s.set({a:2});
assert.equal(s.get().a,2);
assert.deepEqual(seen,[2]);
const before=s.get();
s.set({b:3});
assert.notEqual(s.get(),before,'next state is a new object');
assert.equal(before.b,undefined,'previous state is not mutated');
assert.equal(seen.length,2,'subscriber notified for every set()');
seen.length=0;
unsub();
s.set({a:9});
assert.deepEqual(seen,[],'unsubscribed listeners stop receiving updates');
assert.equal(AuraUI.createStore().get().a,undefined,'empty initial state is allowed');

// Panel toggler: exactly one open, aria-expanded synced, buttons wired.
const doc=fakeDoc();
const panels=AuraUI.createPanelToggler(doc,[['trainingPanel','showTraining'],['productionPanel','showProduction']]);
panels.show('trainingPanel');
assert.equal(doc._els.trainingPanel.hidden,false);
assert.equal(doc._els.productionPanel.hidden,true);
assert.equal(doc._els.showTraining.attrs['aria-expanded'],'true');
assert.equal(doc._els.showProduction.attrs['aria-expanded'],'false');
doc._els.showProduction.onclick();
assert.equal(doc._els.productionPanel.hidden,false,'button click opens its panel');
assert.equal(doc._els.trainingPanel.hidden,true,'and closes the other one');
panels.show(null);
assert.equal(doc._els.productionPanel.hidden,true,'show(null) hides all');
assert.equal(doc._els.showProduction.attrs['aria-expanded'],'false');

// Kit list: one button per item, onPick receives the item.
const doc2=fakeDoc();
const cont=doc2.getElementById('items');
const picks=[];
const btns=AuraUI.renderKitList(doc2,cont,[{id:'a',label:'Part A'},{id:'b',label:'Part B'}],it=>picks.push(it.id));
assert.equal(cont.children.length,2,'a button per kit item');
assert.equal(btns.get('a').textContent,'Part A');
assert.equal(btns.get('a').attrs['data-kit-id'],'a');
btns.get('b').onclick();
assert.deepEqual(picks,['b'],'onPick receives the item');
assert.equal(AuraUI.renderKitList(doc2,null,null,()=>{}).size,0,'null items list is safe');

console.log('PASS: AuraUI store + panel toggler + kit list (phase B first cut)');
