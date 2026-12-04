'use strict';
const assert=require('node:assert/strict');
const THREE=require('../tools/web/three.min.js');
const c=require('../tools/regional_core.js');
const feature=g=>({sourceId:'way/1',sourceFile:'synthetic.geojson',geometry:g});
const g={type:'MultiLineString',coordinates:[[[36,0],[36.01,0]],[[36.02,0],[36.03,0]]]};
const lines=c.lineData([feature(g)],[0,36]);assert.equal(lines.positions.length,12);assert.equal(lines.owners.length,2);
assert.equal(lines.positions[0],0);assert.ok(lines.positions[6]>2000); // no invented segment across the gap
assert.deepEqual(c.project([36,0],[0,36]),[0,0]);assert.ok(c.project([36,1],[0,36])[1]>111000);
// Real Three.js triangulation must retain a hole, regardless of winding.
const outer=[[36,0],[36.01,0],[36.01,.01],[36,.01],[36,0]],hole=[[36.002,.002],[36.008,.002],[36.008,.008],[36.002,.008],[36.002,.002]];
for(const rings of [[outer,hole],[outer.toReversed(),hole.toReversed()]]){
 const geo={type:'Polygon',coordinates:rings},original=JSON.stringify(geo),out=c.polygonData(THREE,[feature(geo)],[0,36]);let area=0;
 for(let i=0;i<out.positions.length;i+=9){const a=out.positions.slice(i,i+3),b=out.positions.slice(i+3,i+6),d=out.positions.slice(i+6,i+9);area+=Math.abs((b[0]-a[0])*(d[2]-a[2])-(b[2]-a[2])*(d[0]-a[0]))/2;}
 const p=c.project([36.01,.01],[0,36]);assert.ok(Math.abs(area/(p[0]*p[1])-.64)<1e-8);assert.equal(JSON.stringify(geo),original);assert.ok(out.owners.every(i=>i===0));
}
const county={id:'test',name:'Test County',settlements:[{name:'A <script>',lonLat:[36,0],sourceId:'node/9'}]};
assert.equal(c.search({counties:[county]},'test')[0].kind,'County');assert.equal(c.search({counties:[county]},'<script>')[0].kind,'Settlement');
assert.equal(c.search({counties:[county]},'missing').length,0);
const other={id:'other',name:'Other',settlements:[{name:'Test County',lonLat:[36,0]}]};
assert.equal(c.search({counties:[other,county]},'Test County')[0].kind,'County');
assert.ok(c.validFile('test-0123456789abcdef0123.json'));assert.ok(!c.validFile('../test.json'));assert.ok(!c.validFile('x%2f-test.json'));
const doc={type:'source-county-context',schemaVersion:1,navigationReady:false,terrainStatus:'awaiting-dem',originLatLon:[0,36],geometry:{type:'Polygon',coordinates:[outer]},layers:{}};
for(const layer of ['roads','streets','railways','water','protected','dams','airports','buildings'])doc.layers[layer]=[];
assert.equal(c.validate(doc),5);doc.layers.roads=[feature(g)];assert.equal(c.validate(doc),9);
doc.layers.roads[0].geometry.coordinates[0][0][0]=NaN;assert.throws(()=>c.validate(doc),/coordinate/);
console.log('Regional projection, source parts, holes, ownership, search, validation and file safety passed.');
