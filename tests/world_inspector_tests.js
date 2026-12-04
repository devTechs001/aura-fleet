'use strict';
// Execute the real inline inspector script with DOM/canvas stubs. Not GPU QA.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const elements = new Map();
function element() {
  return {textContent:'', value:'all', children:[], style:{}, dataset:{},
    classList:{add(){},remove(){}}, addEventListener(){},
    append(...items){this.children.push(...items)},
    replaceChildren(...items){this.children=items},
    getContext(){return new Proxy({}, {get:()=>()=>{}})}};
}
const document = {
  getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},
  createElement:element, createTextNode:text=>({textContent:text}), querySelectorAll:()=>[]
};
const context = vm.createContext({document, devicePixelRatio:1,
  ResizeObserver:class {observe(){}},
  fetch:()=>new Promise(()=>{})}); // Disable startup HTTP; explicitly load fixtures below.
const html = fs.readFileSync('tools/world_inspector.html','utf8');
const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)][0][1];
vm.runInContext(script,context);
context.fixture = JSON.parse(fs.readFileSync('tests/fixtures/osm_local.json','utf8'));
vm.runInContext('load(fixture)',context);
assert.match(elements.get('auditStatus').textContent,/No attached audit/);
context.fixture.geo.audit = {schemaVersion:1,inputFingerprint:'synthetic-unverified',issues:[
  {code:'unconnected-source-crossing',severity:'review',message:'<script>not HTML</script>',
   laneIndices:[0],position:[0,0]},
  {code:'dangling-next',severity:'error',message:'Bad index',laneIndices:[0],position:null}
]};
vm.runInContext('load(fixture)',context);
assert.match(elements.get('auditStatus').textContent,/not verified in browser/);
assert.equal(elements.get('auditIssues').children.length,2);
elements.get('auditIssues').children[0].children[0].onclick();
assert.match(elements.get('selection').children[0].textContent,/unconnected-source-crossing/);
elements.get('auditFilter').value='error';
elements.get('auditFilter').onchange();
assert.equal(elements.get('auditIssues').children.length,1);
assert.equal(elements.get('auditIssues').children[0].children[0].textContent,'error: dangling-next');
// Bound the list and reset state on reload.
context.fixture.geo.audit.issues = Array.from({length:250},()=>({severity:'review',code:'synthetic',message:'test'}));
elements.get('auditFilter').value='all';
vm.runInContext('load(fixture)',context);
assert.equal(elements.get('auditIssues').children.length,200);
assert.match(elements.get('auditCount').textContent,/200 of 250/);
console.log('Inspector audit load, safe text, selection, severity filter and list bound passed (stubbed canvas)');
