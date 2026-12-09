// Source-owned locations; optional forms are explicitly illustrative, never collision geometry.
export function validateLandscape(data,manifest,digest){
 if(data?.schemaVersion!==1||data.kind!==(manifest.city?.id==='nakuru'?'nakuru-source-landscape-index':'source-city-landscape-index')||!['nairobi','nakuru','eldoret','kisumu','kakamega','mombasa'].includes(manifest.city?.id)||data.manifestSha256!==digest||data.navigationReady!==false||data.constructionReady!==false||!Array.isArray(data.records))throw Error('Landscape manifest identity mismatch');
 for(const k of ['id','commit','compressedSha256','xmlSha256'])if(!manifest.sourceReceipt?.[k]||data.sourceReceipt?.[k]!==manifest.sourceReceipt[k])throw Error('Landscape source identity mismatch');
 const keys=new Set(),counts={cover:0,tree:0,lamp:0,calming:0,forest:0,raisedCalming:0,referenceCalming:0},tiles=new Set(manifest.tiles.map(t=>t.id));
 for(const r of data.records){
  if(!Object.hasOwn(counts,r.kind)||!['cover','tree','lamp','calming'].includes(r.kind)||!/^((node)|(way))\/\d+$/.test(r.sourceId)||r.key!==r.kind+':'+r.sourceId||keys.has(r.key)||typeof r.name!=='string'||typeof r.type!=='string'||!r.tags||!Object.values(r.tags).every(v=>typeof v==='string')||r.name!==(r.tags.name||'')||!Array.isArray(r.nodeIds)||!r.nodeIds.length||!r.nodeIds.every(n=>Number.isSafeInteger(n)&&n>0)||!r.nodeIds.includes(r.anchorNodeId)||!Array.isArray(r.latLon)||r.latLon.length!==2||!r.latLon.every(Number.isFinite)||Math.abs(r.latLon[0])>85||Math.abs(r.latLon[1])>180||r.tileId!==null&&!tiles.has(r.tileId))throw Error('Invalid landscape record');
  if(r.kind==='cover'&&(!Number.isFinite(r.cameraSpanM)||r.cameraSpanM<=0||!Array.isArray(r.cameraLatLon)||r.cameraLatLon.length!==2||!r.cameraLatLon.every(Number.isFinite)||Math.abs(r.cameraLatLon[0])>85||Math.abs(r.cameraLatLon[1])>180))throw Error('Invalid cover camera bounds');
  if(r.kind==='cover'&&(!Array.isArray(r.cameraBoundsLatLon)||r.cameraBoundsLatLon.length!==2||!r.cameraBoundsLatLon.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=85&&Math.abs(p[1])<=180)))throw Error('Invalid cover streaming bounds');
  keys.add(r.key);counts[r.kind]++;
  if(r.kind==='cover'&&r.type==='forest')counts.forest++;
  const f=r.form;
  if(r.kind==='calming'){
   if(r.type!==r.tags.traffic_calming)throw Error('Calming type mismatch');
   if(f){
    if(!r.sourceId.startsWith('node/')||!['bump','hump','table'].includes(r.type)||!r.tileId||r.renderStatus!=='source-aligned-visual-estimate'||f.dimensionStatus!=='illustrative-not-surveyed'||f.collision!==false||!/^way\/\d+$/.test(f.parentSourceId)||!Array.isArray(f.parentNodeIds)||!f.parentNodeIds.includes(r.anchorNodeId)||!Array.isArray(f.alignmentNodeIds)||f.alignmentNodeIds.length!==2||!f.alignmentNodeIds.every(n=>f.parentNodeIds.includes(n))||!Number.isFinite(f.headingRad)||![f.widthM,f.lengthM,f.heightM,f.parentWidthM].every(n=>Number.isFinite(n)&&n>0)||f.widthM>20||f.widthM>f.parentWidthM||f.lengthM>3||f.heightM>.1)throw Error('Invalid illustrative calming form');
    counts.raisedCalming++;
   }else{if(r.renderStatus!=='camera-reference-only')throw Error('Invalid calming deferral');counts.referenceCalming++;}
  }else if(f!==null||r.renderStatus!=='existing-source-detail')throw Error('Unexpected landscape geometry');
 }
 for(const [key,value]of Object.entries(counts))if((data.counts?.[key]||0)!==value)throw Error('Landscape counts mismatch');
 return data;
}
export function landscapeMatches(records,kind='',query='',limit=100){const q=query.trim().toLocaleLowerCase(),matches=[];let total=0;for(const r of records)if((!kind||r.kind===kind||kind==='forest'&&r.kind==='cover'&&r.type==='forest')&&(!q||[r.name,r.sourceId,r.type,JSON.stringify(r.tags)].join(' ').toLocaleLowerCase().includes(q))){total++;if(matches.length<limit)matches.push(r);}return {matches,total};}

export function makeCalming(T,records,tile,project){
 const group=new T.Group(),markers=[],forms=[];
 for(const r of records){if(r.kind!=='calming'||r.tileId!==tile.id)continue;const [x,y]=project(...r.latLon),f=r.form;
  // A source-index form is shown only against its retained loaded road, never a guessed connection.
  const parent=f&&tile.roads.find(road=>road.sourceId===f.parentSourceId&&road.nodeIds.includes(r.anchorNodeId)&&road.widthM===f.parentWidthM);
  if(parent)forms.push({record:r,x,y});else markers.push(x,.35,-y);
 }
 for(const type of ['bump','hump','table']){
  const rows=forms.filter(f=>f.record.type===type);if(!rows.length)continue;
  const vertices=[];const profile=type==='table'?[[0,0],[.2,1],[.8,1],[1,0]]:Array.from({length:13},(_,i)=>[i/12,Math.sin(i/12*Math.PI)]);
  for(let i=1;i<profile.length;i++){const [a,ha]=profile[i-1],[b,hb]=profile[i];const corners=[[a-.5,ha,-.5],[a-.5,ha,.5],[b-.5,hb,-.5],[b-.5,hb,.5]];for(const n of [0,1,2,1,3,2])vertices.push(...corners[n]);}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:0x68665d,roughness:1,side:T.DoubleSide}),rows.length),dummy=new T.Object3D();
  rows.forEach(({record:r,x,y},i)=>{dummy.position.set(x,.045,-y);dummy.rotation.y=r.form.headingRad;dummy.scale.set(r.form.lengthM,r.form.heightM,r.form.widthM);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.userData={visualEstimate:true,collision:false,sourceIds:rows.map(r=>r.record.sourceId)};mesh.computeBoundingSphere();group.add(mesh);
 }
 if(markers.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(markers,3));const points=new T.Points(g,new T.PointsMaterial({color:0xe6b66d,size:5,sizeAttenuation:false,depthTest:true}));points.userData.referenceMarkers=true;group.add(points);}
 group.userData={raised:forms.length,references:markers.length/3,collision:false};return group;
}

// Whole polygon owner tiles can be far from the camera; never clip/reconstruct their rings.
// Bound additional residency independently of the ordinary neighbouring-tile window.
export function coverOwnerTiles(records,project,x,y,radius,limit=8){const owners=new Set();for(const r of records){if(r.kind!=='cover'||!r.tileId)continue;const [a,b]=r.cameraBoundsLatLon.map(p=>project(...p));if(Math.max(a[0],b[0])<x-radius||Math.min(a[0],b[0])>x+radius||Math.max(a[1],b[1])<y-radius||Math.min(a[1],b[1])>y+radius)continue;owners.add(r.tileId);if(owners.size>=limit)break;}return owners;}
