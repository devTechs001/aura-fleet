import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {loadedRoadMatches} from '../tools/source_road_construction.mjs';

const roads=[{sourceId:'way/3',name:'Zulu Road',startNodeIndex:0},{sourceId:'way/2',name:'',startNodeIndex:2},{sourceId:'way/1',name:'Alpha Road',startNodeIndex:4}];
const entries=[{summary:{id:'tile'},data:{roads}}],before=JSON.stringify(entries);
assert.deepEqual(loadedRoadMatches(entries).matches.map(r=>r.road.sourceId),['way/1','way/3','way/2']);
assert.equal(loadedRoadMatches(entries,'a',1).total,3); // IDs contain “way”.
assert.equal(loadedRoadMatches(entries,'',1).matches.length,1);
assert.equal(loadedRoadMatches(entries,'ALPHA').matches[0].road.name,'Alpha Road');
assert.equal(loadedRoadMatches(entries,'way/2').total,1);
assert.equal(loadedRoadMatches(entries,'absent').matches.length,0);
assert.equal(loadedRoadMatches([]).total,0);
assert.equal(JSON.stringify(entries),before);

const source=fs.readFileSync('tools/nakuru_models.js','utf8');
const html=fs.readFileSync('tools/nakuru_models.html','utf8');
const names=['Explore','Roads','Water','Sky','Evidence'];
const elements=new Map();
function element(id){if(!elements.has(id))elements.set(id,{hidden:false,value:'Explore',dataset:{},attributes:{},setAttribute(k,v){this.attributes[k]=v;},focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;}});return elements.get(id);}
const tabs=names.map(name=>{const e=element('tab'+name);e.dataset.panel=name;return e;});
for(const name of names){element('panel'+name).hidden=name!=='Explore';assert.ok(html.includes('value="'+name+'"'));}
const document={querySelector:q=>element(q.slice(1)),querySelectorAll:()=>tabs};
vm.runInNewContext(source.slice(source.indexOf('function showPanel('),source.indexOf('function clearWaterFocus(')),{document});
for(const name of names){element('menuSection').onchange({target:{value:name}});for(const tab of tabs){const active=tab.dataset.panel===name;assert.equal(tab.attributes['aria-selected'],String(active));assert.equal(tab.tabIndex,active?0:-1);assert.equal(element('panel'+tab.dataset.panel).hidden,!active);}assert.equal(element('menuSection').value,name);assert.equal(element('panel'+name).scrolled,true);}
tabs[1].onclick();assert.equal(element('menuSection').value,'Roads');
tabs[1].onkeydown({key:'ArrowRight',preventDefault(){}});assert.equal(element('menuSection').value,'Water');assert.equal(tabs[2].focused,true);
element('menuToggle').onclick();assert.equal(element('menuBody').hidden,true);element('menuToggle').onclick();assert.equal(element('menuBody').hidden,false);
console.log('PASS road dropdown browse/filter/sort/cap/empty/nonmutation and menu selector/tab/keyboard synchronization, collapse.');
