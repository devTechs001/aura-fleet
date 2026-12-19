// Camera/display helpers only: source footprints/roads remain immutable.
// OrbitControls' polar limit is relative to its target, not the city datum.
// Keep eye and target above the flat display ground after pan/zoom/damping.
// Translate both equally so heading, pitch, distance and full 360 yaw survive.
export function keepOrbitAboveGround(camera, controls, groundY = 0, clearance = 1.5) {
 const lift = Math.max(0, groundY - controls.target.y, groundY + clearance - camera.position.y);
 if (lift > 0) { camera.position.y += lift; controls.target.y += lift; }
 return lift;
}
export const PATH_CLASSES=new Set(['footway','path','steps','cycleway','pedestrian']);
export function isPath(road){return PATH_CLASSES.has(road.highway);}
export function streetPose(road,target=[0,0]){
 let best=null;
 for(let i=1;i<(road?.points?.length||0);i++){
  const a=road.points[i-1],b=road.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<4)continue;
  const at=[a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],look=[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75],distance=Math.hypot(at[0]-target[0],at[1]-target[1]);
  if(!best||distance<best.distance)best={sourceId:road.sourceId,nodeIds:road.nodeIds.slice(i-1,i+1),position:[at[0],1.7,-at[1]],target:[look[0],1.7,-look[1]],distance,heightStatus:'illustrative-eye-height',collision:false};
 }
 return best;
}
export function validateFurnishings(data,manifest,digest){
 if(data?.schemaVersion!==1||data.kind!=='source-city-furnishings'||data.manifestSha256!==digest||data.navigationReady!==false||data.constructionReady!==false||!Array.isArray(data.records))throw Error('Invalid furnishings manifest binding');
 for(const k of ['id','commit','compressedSha256','xmlSha256'])if(!manifest.sourceReceipt?.[k]||data.sourceReceipt?.[k]!==manifest.sourceReceipt[k])throw Error('Furnishings source mismatch');
 const tiles=new Set(manifest.tiles.map(t=>t.id)),ids=new Set(),counts={};
 for(const r of data.records){const expected=r.tags?.amenity&&['bench','waste_basket','drinking_water'].includes(r.tags.amenity)?r.tags.amenity:r.tags?.highway;
  if(!['bench','waste_basket','drinking_water','bus_stop','crossing'].includes(r.kind)||expected!==r.kind||!/^node\/\d+$/.test(r.sourceId)||ids.has(r.sourceId)||r.sourceId!=='node/'+r.anchorNodeId||!Number.isSafeInteger(r.anchorNodeId)||r.anchorNodeId<=0||typeof r.name!=='string'||r.name!==(r.tags.name||'')||!Object.values(r.tags).every(v=>typeof v==='string')||!Array.isArray(r.latLon)||r.latLon.length!==2||!r.latLon.every(Number.isFinite)||Math.abs(r.latLon[0])>85||Math.abs(r.latLon[1])>180||r.tileId!==null&&!tiles.has(r.tileId)||r.collision!==false||r.dimensionsStatus!=='illustrative-not-surveyed'||r.orientationStatus!=='illustrative-not-source-bearing'||!['reference-symbol','illustrative-form'].includes(r.renderStatus))throw Error('Invalid source furnishing');
  const graded=r.tags.bridge&&r.tags.bridge!=='no'||r.tags.tunnel&&r.tags.tunnel!=='no'||!['0',''].includes(r.tags.layer??'0');
  if(r.renderStatus==='illustrative-form'&&(!['bench','waste_basket'].includes(r.kind)||graded))throw Error('Unsupported furnishing form');
  ids.add(r.sourceId);counts[r.kind]=(counts[r.kind]||0)+1;
 }
 if(JSON.stringify(Object.entries(counts).sort())!==JSON.stringify(Object.entries(data.counts||{}).sort()))throw Error('Furnishing counts mismatch');return data;
}
export function makeFurnishings(T,tile,records,project){
 const group=new T.Group(),parts=[],markers=[],boundaryLines=[];let forms=0,references=0,boundaries=0;
 for(const r of records||[]){if(r.tileId!==tile.id)continue;const [x,y]=project(...r.latLon);
  if(r.renderStatus==='illustrative-form'){
   forms++;
   if(r.kind==='bench'){
    parts.push({x,y,z:.45,s:[1.6,.10,.48],color:0x77614b},{x,y:y-.21,z:.76,s:[1.6,.48,.09],color:0x77614b});
    for(const dx of [-.58,.58])parts.push({x:x+dx,y,z:.22,s:[.09,.44,.36],color:0x5a6059});
   }else{parts.push({x,y,z:.42,s:[.40,.82,.40],color:0x475a4e},{x,y,z:.86,s:[.46,.08,.46],color:0x343e39});}
  }else{references++;markers.push(x,.6,-y);}
 }
 for(const f of tile.details||[]){if(f.kind!=='boundary'||!['wall','fence'].includes(f.tags?.barrier))continue;boundaries++;
  // Only existing source vertices/edges: no inserted gate openings or roadside fences.
  const h=1.4;
  for(let i=1;i<f.points.length;i++){const a=f.points[i-1],b=f.points[i];for(const height of [.55,h])boundaryLines.push(a[0],height,-a[1],b[0],height,-b[1]);}
  for(const p of f.points)boundaryLines.push(p[0],0,-p[1],p[0],h,-p[1]);
 }
 for(const color of new Set(parts.map(p=>p.color))){const rows=parts.filter(p=>p.color===color),mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color,roughness:.95}),rows.length),dummy=new T.Object3D();rows.forEach((r,i)=>{dummy.position.set(r.x,r.z,-r.y);dummy.scale.set(...r.s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.computeBoundingSphere();group.add(mesh);}
 if(markers.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(markers,3));const points=new T.Points(g,new T.PointsMaterial({color:0x95b9bd,size:4,sizeAttenuation:false}));points.userData.referenceSymbols=true;group.add(points);}
 if(boundaryLines.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(boundaryLines,3));group.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x92937f,transparent:true,opacity:.72})));}
 group.userData={forms,references,boundaries,visualEstimate:true,collision:false};return group;
}
