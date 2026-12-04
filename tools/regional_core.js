/* Source geometry only. No terrain noise, gap filling or routing. */
(function(root){
'use strict';
const R=6371008.8,rad=Math.PI/180;
function project(p,origin){return [(p[0]-origin[1])*rad*R*Math.cos(origin[0]*rad),(p[1]-origin[0])*rad*R];}
function parts(g){
 const c=g.coordinates||[];
 if(g.type==='LineString')return [c];
 if(g.type==='MultiLineString'||g.type==='Polygon')return c;
 if(g.type==='MultiPolygon')return c.flat();
 return [];
}
function polygons(g){return g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];}
function finiteCoordinates(g){
 let count=0;
 function walk(c){if(!Array.isArray(c))throw Error('Invalid coordinates');if(c.length&&typeof c[0]==='number'){if(c.length<2||!c.every(Number.isFinite)||Math.abs(c[0])>180||Math.abs(c[1])>90)throw Error('Invalid coordinate');count++;}else c.forEach(walk);}
 walk(g.coordinates);return count;
}
function validate(doc){
 if(doc.type!=='source-county-context'||doc.schemaVersion!==1||doc.navigationReady!==false||doc.terrainStatus!=='awaiting-dem')throw Error('Unsupported regional cell');
 if(!Array.isArray(doc.originLatLon)||doc.originLatLon.length!==2||!doc.originLatLon.every(Number.isFinite))throw Error('Invalid source origin');
 let count=finiteCoordinates(doc.geometry);
 for(const key of ['roads','railways','water','protected','dams','airports','buildings','streets']){
  const list=doc.layers[key];if(!Array.isArray(list)||list.length>20000)throw Error('Feature budget exceeded');
  for(const f of list){if(!f.sourceId||!f.sourceFile)throw Error('Missing source identity');count+=finiteCoordinates(f.geometry);
   if(key==='buildings'&&(!Number.isFinite(f.heightM)||f.heightM<.5||f.heightM>1000||typeof f.heightStatus!=='string'))throw Error('Invalid source building height');}
 }
 if(count>1500000)throw Error('Point budget exceeded');return count;
}
function lineData(features,origin){
 const positions=[],owners=[];
 features.forEach((f,id)=>parts(f.geometry).forEach(p=>{for(let i=1;i<p.length;i++){for(const pt of [p[i-1],p[i]]){const q=project(pt,origin);positions.push(q[0],0,-q[1]);}owners.push(id);}}));
 return {positions,owners};
}
function polygonData(THREE,features,origin){
 const positions=[],owners=[];
 features.forEach((f,id)=>polygons(f.geometry).forEach(poly=>{
  const rings=poly.map(r=>{let p=r.map(pt=>{const q=project(pt,origin);return new THREE.Vector2(q[0],q[1]);});if(p.length>1&&p[0].equals(p.at(-1)))p.pop();return p;}).filter(r=>r.length>=3);
  if(!rings.length)return;
  const points=rings.flat(),triangles=THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
  for(const face of triangles){for(const i of face){const p=points[i];positions.push(p.x,0,-p.y);}owners.push(id);}
 }));return {positions,owners};
}
function search(index,text){const q=text.trim().toLocaleLowerCase();const results=[];
 for(const c of index.counties){if(!q||c.name.toLocaleLowerCase().includes(q))results.push({county:c,name:c.name,kind:'County',lonLat:null});
  if(q)for(const p of c.settlements)if(p.name.toLocaleLowerCase().includes(q))results.push({county:c,name:p.name,kind:'Settlement',lonLat:p.lonLat});}
 return results.sort((a,b)=>Number(b.name.toLocaleLowerCase()===q)-Number(a.name.toLocaleLowerCase()===q)||(a.kind==='County'?0:1)-(b.kind==='County'?0:1));
}
function validFile(s){return /^[a-z0-9-]+-[a-f0-9]{20}\.json$/.test(s);}
const api={project,parts,polygons,validate,lineData,polygonData,search,validFile};root.AuraRegions=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
