import assert from 'node:assert/strict';
import {validateLandscape,landscapeMatches,makeCalming,coverOwnerTiles} from '../tools/source_landscape.mjs';
import {pointForm,setDetailPresentation} from '../tools/source_map_details.mjs';
const receipt={id:'nakuru-bbbike-xml',commit:'fixture',compressedSha256:'gzip',xmlSha256:'xml'},manifest={city:{id:'nakuru'},sourceReceipt:receipt,tiles:[{id:'x0_y0'}]};
const base={key:'calming:node/2',sourceId:'node/2',kind:'calming',type:'bump',name:'',tags:{traffic_calming:'bump'},nodeIds:[2],anchorNodeId:2,latLon:[0,36],tileId:'x0_y0',renderStatus:'source-aligned-visual-estimate',form:{parentSourceId:'way/10',parentNodeIds:[1,2,3],alignmentNodeIds:[1,3],headingRad:Math.PI/4,parentWidthM:6,parentWidthStatus:'inferred-visual-width',widthM:5.1,lengthM:.8,heightM:.1,dimensionStatus:'illustrative-not-surveyed',collision:false}};
const data={schemaVersion:1,kind:'nakuru-source-landscape-index',manifestSha256:'digest',sourceReceipt:receipt,navigationReady:false,constructionReady:false,counts:{calming:1,raisedCalming:1,referenceCalming:0},records:[base]},before=JSON.stringify(data);
assert.equal(validateLandscape(data,manifest,'digest'),data);assert.equal(JSON.stringify(data),before);
for(const mutate of [d=>d.manifestSha256='other',d=>d.sourceReceipt.id='wrong',d=>d.navigationReady=true,d=>d.records.push(d.records[0]),d=>d.records[0].latLon[0]=Infinity,d=>d.records[0].tileId='bad',d=>d.records[0].form.widthM=30,d=>d.records[0].form.heightM=1,d=>d.records[0].form.collision=true,d=>d.records[0].form.dimensionStatus='surveyed',d=>d.records[0].type='yes',d=>d.counts.calming=0,d=>d.records[0].form.alignmentNodeIds=[999,3]]){const d=structuredClone(data);mutate(d);assert.throws(()=>validateLandscape(d,manifest,'digest'));}
const forest={...base,key:'cover:way/20',sourceId:'way/20',kind:'cover',cameraSpanM:500,cameraLatLon:[0,36],cameraBoundsLatLon:[[-.01,35.99],[.01,36.01]],type:'forest',name:'Source wood',tags:{name:'Source wood',natural:'wood'},nodeIds:[1,2,3,1],anchorNodeId:1,renderStatus:'existing-source-detail',form:null},lamp={...base,key:'lamp:node/30',sourceId:'node/30',kind:'lamp',type:'lamp',name:'',tags:{highway:'street_lamp'},nodeIds:[30],anchorNodeId:30,renderStatus:'existing-source-detail',form:null},records=[base,forest,lamp];
assert.equal(landscapeMatches(records,'forest').total,1);assert.equal(landscapeMatches(records,'','NODE/2').matches[0],base);assert.equal(landscapeMatches(records,'lamp','forest').total,0);assert.equal(landscapeMatches(records,'','',1).matches.length,1);assert.equal(landscapeMatches(records,'','',1).total,3);assert.equal(landscapeMatches(records,'cover','wood').total,1);assert.equal(landscapeMatches([]).total,0);
assert.equal(pointForm({kind:'lamp',sourceId:'node/1',points:[[0,0]],tags:{height:'1 m'}}).heightM,1);assert.equal(pointForm({kind:'lamp',points:[[0,0]],tags:{height:'.1'}}).heightStatus,'illustrative-dimension');
const f={userData:{detailKind:'green',sourceDetail:{tags:{natural:'wood'}}}},grass={userData:{detailKind:'green',sourceDetail:{tags:{landuse:'grass'}}}};
setDetailPresentation({children:[f,grass]},{forest:false});assert.equal(f.visible,false);assert.equal(grass.visible,true);setDetailPresentation({children:[f,grass]},{cover:false});assert.equal(grass.visible,false);setDetailPresentation({children:[f,grass]});assert.equal(f.visible,true);
// Rendering contract without requiring a WebGL/npm dependency in CI.
class Group{constructor(){this.children=[];this.userData={};}add(o){this.children.push(o);}}
class Geometry{setAttribute(k,v){this[k]=v;}computeVertexNormals(){}}
class Material{constructor(options){Object.assign(this,options);}}
class Instances{constructor(g,m,n){this.geometry=g;this.material=m;this.count=n;this.matrices=[];}setMatrixAt(i,m){this.matrices[i]=m;}computeBoundingSphere(){}}
class Dummy{constructor(){this.position={set:(...v)=>this.p=v};this.scale={set:(...v)=>this.s=v};this.rotation={y:0};}updateMatrix(){this.matrix={position:this.p,scale:this.s,rotation:this.rotation.y};}}
class Points{constructor(g,m){this.geometry=g;this.material=m;this.userData={};}}
const T={Group,BufferGeometry:Geometry,Float32BufferAttribute:class{constructor(values,size){this.array=values;this.itemSize=size;}},InstancedMesh:Instances,MeshStandardMaterial:Material,Object3D:Dummy,Points,PointsMaterial:Material,DoubleSide:2};
const tile={id:'x0_y0',roads:[{sourceId:'way/10',nodeIds:[1,2,3],widthM:6}]};const rendered=makeCalming(T,records,tile,()=>[12,34]);assert.equal(rendered.userData.raised,1);assert.equal(rendered.userData.references,0);assert.equal(rendered.userData.collision,false);assert.deepEqual(rendered.children[0].matrices[0],{position:[12,.045,-34],scale:[.8,.1,5.1],rotation:Math.PI/4});
const deferred=makeCalming(T,[{...base,form:null,renderStatus:'camera-reference-only'}],tile,()=>[12,34]);assert.equal(deferred.userData.raised,0);assert.equal(deferred.userData.references,1);assert.deepEqual(deferred.children[0].geometry.position.array,[12,.35,-34]);
assert.equal(makeCalming(T,[base],{...tile,roads:[]},()=>[0,0]).userData.raised,0);assert.equal(makeCalming(T,[base],{...tile,id:'other'},()=>[0,0]).children.length,0);assert.equal(JSON.stringify(data),before);
console.log('PASS landscape binding, validation/rejection, bounded whole-source search, short source lamps, cover/forest toggles, conservative source-aligned forms, reference markers, missing-parent fallback and immutable inputs.');

assert.deepEqual([...coverOwnerTiles([forest],(a,b)=>[b,a],36,0,.001)],['x0_y0']);
assert.equal(coverOwnerTiles([forest],(a,b)=>[b,a],40,0,.001).size,0);
assert.equal(coverOwnerTiles(Array.from({length:20},(_,i)=>({...forest,tileId:'tile'+i})),(a,b)=>[b,a],36,0,.001).size,8);

for(const type of ['hump','table']){const r=structuredClone(base);r.type=type;r.tags.traffic_calming=type;const g=makeCalming(T,[r],tile,()=>[0,0]);assert.equal(g.userData.raised,1);assert.ok(g.children[0].geometry.position.array.every(Number.isFinite));}
const all={...data,records,counts:{calming:1,raisedCalming:1,cover:1,forest:1,lamp:1}};validateLandscape(all,manifest,'digest');
const kisumuReceipt={...receipt,id:'kisumu-bbbike-xml'};
validateLandscape({...all,kind:'source-city-landscape-index',sourceReceipt:kisumuReceipt},{city:{id:'kisumu'},sourceReceipt:kisumuReceipt,tiles:[{id:'x0_y0'}]},'digest');
const kakamegaReceipt={...receipt,id:'kakamega-bbbike-xml'};
validateLandscape({...all,kind:'source-city-landscape-index',sourceReceipt:kakamegaReceipt},{city:{id:'kakamega'},sourceReceipt:kakamegaReceipt,tiles:[{id:'x0_y0'}]},'digest');
const nairobiReceipt={...receipt,id:'nairobi-upload-xml'};
validateLandscape({...all,kind:'source-city-landscape-index',sourceReceipt:nairobiReceipt},{city:{id:'nairobi'},sourceReceipt:nairobiReceipt,tiles:[{id:'x0_y0'}]},'digest');
assert.throws(()=>validateLandscape({...all,kind:'nakuru-source-landscape-index',sourceReceipt:nairobiReceipt},{city:{id:'nairobi'},sourceReceipt:nairobiReceipt,tiles:[{id:'x0_y0'}]},'digest'));
assert.throws(()=>validateLandscape({...all,kind:'source-city-landscape-index',sourceReceipt:kakamegaReceipt},{city:{id:'nairobi'},sourceReceipt:nairobiReceipt,tiles:[{id:'x0_y0'}]},'digest'));
for(const field of ['cameraSpanM','cameraLatLon','cameraBoundsLatLon']){const broken=structuredClone(all);delete broken.records[1][field];assert.throws(()=>validateLandscape(broken,manifest,'digest'));}
