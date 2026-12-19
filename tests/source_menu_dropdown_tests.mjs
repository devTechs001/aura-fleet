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

// Curated navigation only exposes destinations actually available in this pack.
const landmarkContext={Option:class{constructor(text,value){this.text=text;this.value=value;}},document:{createElement(){return {children:[],append(o){this.children.push(o);}};}}};
vm.createContext(landmarkContext);
vm.runInContext(source.slice(source.indexOf('function populateLandmarkMenu('),source.indexOf('function buildingFocusRecord(')),landmarkContext);
const target={children:[],replaceChildren(o){this.children=[o];},append(o){this.children.push(o);}};
const options=['way/123414928','way/123414930','way/1579741701','relation/3224460','way/1548466192','way/895826899','way/663146547','way/456321428','way/150473477','way/1228202050','reference:otc-area'].map(value=>({value}));
const snapshot=JSON.stringify(options);
landmarkContext.populateLandmarkMenu({options},target);
assert.deepEqual(target.children.slice(1).map(g=>g.label),['KICC & neighbours','Mombasa Road corridor','Area references · camera only']);
const destinations=target.children.slice(1).flatMap(g=>g.children);
assert.equal(destinations.length,options.length);
assert(destinations.some(o=>o.text.startsWith('KICC ·')));
assert(destinations.some(o=>o.text==='Airtel Centre · Parkside Towers'));
assert(destinations.some(o=>o.text==='Nextgen Shopping Mall'));
assert(destinations.some(o=>o.text.includes('camera reference only')));
assert.equal(new Set(destinations.map(o=>o.value)).size,destinations.length);
assert.equal(JSON.stringify(options),snapshot);
landmarkContext.populateLandmarkMenu({options:[]},target);assert.equal(target.children.length,1);
assert(html.indexOf('id="landmarkMenu"')<html.indexOf('id="buildingSearchForm"'));
assert(source.includes('landmarkMenu.value=landmarkViews.value'));
assert(source.includes('landmarkViews.value=landmarkMenu.value'));
console.log('PASS main landmark menu: grouped KICC/neighbours/corridor/references, readable names, no unavailable destinations/duplicates, immutable source options and synchronized Sky shortcut.');
const thikaIds=['way/1212822215','way/321619732','way/1075984950','relation/2353087','node/473447881'];
landmarkContext.populateLandmarkMenu({options:thikaIds.map(value=>({value}))},target);
assert.equal(target.children[1].label,'Thika Road · A2 corridor');
assert.equal(target.children[1].children.length,5);
assert(target.children[1].children.find(o=>o.value==='way/1212822215').text.includes('camera reference only'));
assert(target.children[1].children.find(o=>o.value==='node/473447881').text.includes('camera reference only'));
console.log('PASS Thika menu: five source destinations, separate stadium/mall identities, explicit Garden City/Safari Park camera-only labels.');
