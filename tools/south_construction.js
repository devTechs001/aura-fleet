/* Isolated source geometry + authored structural sample. Never a drive graph import. */
(function(root){
 'use strict';
 const N=typeof module!=='undefined'&&module.exports?require('./nairobi_detail.js'):root.AuraNairobiDetail;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh.js'):root.AuraSourceBuildingMesh;
 const phases=Object.freeze(['Supports','Steelwork & bearings','Deck slabs & ramps','Surfacing, joints & drainage']);
 function configure(group,{stage=4,exploded=0,cutaway=false,dimensions=true}={}){
  if(group?.userData.type!=='isolatedConstruction')throw Error('Expected isolated construction group');
  const step=Number.isFinite(stage)?Math.max(1,Math.min(4,Math.round(stage))):4;
  const lift=Number.isFinite(exploded)?Math.max(0,Math.min(1,exploded)):0;
  let visibleParts=0;
  group.traverse(o=>{
   if(o.userData.dimension)o.visible=!!dimensions;
   if(o.userData.layer==='envelope')o.visible=!cutaway;
   if(o.userData.layer==='floorPlates')o.visible=!!cutaway;
   if(o.userData.phase){o.visible=o.userData.phase<=step;o.position.y=(o.userData.phase-1)*lift*1.8;if(o.visible)visibleParts+=o.count||1;}
  });
  const view={stage:step,exploded:lift,cutaway:!!cutaway,visibleParts};group.userData.view=view;return view;
 }
 // r128 Box3 ignores instance matrices. Keep unit geometry bounds intact for
 // raycasting, and aggregate explicitly for construction-camera framing instead.
 function bounds(THREE,group){
  const box=new THREE.Box3(),instance=new THREE.Matrix4(),matrix=new THREE.Matrix4();group.updateMatrixWorld(true);
  group.traverse(o=>{if(!o.geometry)return;const geometry=o.geometry;if(!geometry.boundingBox)geometry.computeBoundingBox();
   if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,instance);matrix.multiplyMatrices(o.matrixWorld,instance);box.union(geometry.boundingBox.clone().applyMatrix4(matrix));}}
   else box.union(geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  });return box;
 }
 function stationAt(record,metres){
  const points=record?.points,stations=record?.stationsM;
  if(!Array.isArray(points)||points.length<2||points.length>512||!Array.isArray(stations)||stations.length!==points.length||stations[0]!==0)throw Error('Invalid source station series');
  for(let i=0;i<points.length;i++){
   if(!Array.isArray(points[i])||points[i].length!==2||!points[i].every(Number.isFinite)||!Number.isFinite(stations[i]))throw Error('Invalid station coordinates');
   if(i&&(stations[i]<=stations[i-1]||Math.abs(Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])-(stations[i]-stations[i-1]))>0.001))throw Error('Inconsistent source station series');
  }
  const value=Number.isFinite(metres)?Math.max(0,Math.min(stations[stations.length-1],metres)):0;
  let i=1;while(i<stations.length-1&&stations[i]<value)i++;
  const length=stations[i]-stations[i-1],t=(value-stations[i-1])/length,a=points[i-1],b=points[i];
  return {x:a[0]+(b[0]-a[0])*t,north:a[1]+(b[1]-a[1])*t,stationM:value,segment:i-1,tangent:[(b[0]-a[0])/length,(b[1]-a[1])/length]};
 }
 function placeStation(group,record,metres){
  const cursor=group.getObjectByName('approachStationCursor');if(group.userData.key!=='approaches'||!cursor)throw Error('Expected approach inspection');
  const point=stationAt(record,metres);cursor.position.set(point.x,.3,-point.north);cursor.visible=true;return point;
 }
 function evidenceLayers(group,{simplified=true,detailed=true,buildings=true}={}){
  group.traverse(o=>{const layer=o.userData.evidenceLayer;if(layer)o.visible=layer==='simplified'?!!simplified:layer==='detailed'?!!detailed:!!buildings;});
 }
 function create(THREE,key,data,{approaches=null}={}){
  if(!data||data.mapPlacement!==false||data.navigationReady!==false)throw Error('Expected isolated source study');
  const group=new THREE.Group();group.userData={type:'isolatedConstruction',mapPlacement:false,collision:false,key,inventory:[]};
  const materials=new Set();
  const remember=m=>{materials.add(m);return m;};
  const mineral=remember(N.streetMaterial(THREE)),steel=remember(N.streetMaterial(THREE,'metal'));
  const pieces=[];
  function box(w,h,d,x,y,z,mat,phase,part){const item={w,h,d,x,y,z,mat,phase,part,angle:0};pieces.push(item);return item;}
  function line(points,color=0xb7aa70,closed=false){const m=new (closed?THREE.LineLoop:THREE.Line)(new THREE.BufferGeometry().setFromPoints(points),remember(new THREE.LineBasicMaterial({color})));m.userData.dimension=true;group.add(m);return m;}
  function outline(b,color=0xbab184){return line(b.footprint.map(p=>new THREE.Vector3(p[0],.04,-p[1])),color,true);}
  function sourcePrism(b,style,color,parent=group){
   const roof=remember(N.linearMaterial(new THREE.MeshStandardMaterial({color:0x5d625a,roughness:.94})));
   const wall=remember(N.facadeMaterial(THREE,{style,color,storeyM:b.heightM/Math.max(1,b.floors||Math.round(b.heightM/3.2)),lightFlavour:'cool'}));
   const mesh=P.createPrism(THREE,b,N.center(b.footprint),roof,wall);parent.add(mesh);return mesh;
  }
  if(key==='tower'){
   const b=data.buildings[0];if(!b||b.identityStatus!=='hospital-area-candidate-not-confirmed')throw Error('Missing candidate footprint');
   const model=sourcePrism(b,'hospital','#aca18a');model.userData.layer='envelope';
   group.userData.sourceId=b.sourceId;group.userData.heightStatus=b.heightStatus;
   outline(b);
   for(const p of b.footprint)line([new THREE.Vector3(p[0],0,-p[1]),new THREE.Vector3(p[0],.5,-p[1])]);
   // Inspection plates share the source ring; no inferred column grid or rooms.
   const plates=new THREE.Group();plates.userData={layer:'floorPlates',geometryStatus:'artistic-floor-plate-inspection-not-real-structure'};group.add(plates);
   const floors=b.floors||Math.max(1,Math.round(b.heightM/3.2)),pitch=b.heightM/floors;
   const c=N.center(b.footprint),shape=new THREE.Shape();b.footprint.forEach((p,i)=>i?shape.lineTo(p[0]-c[0],p[1]-c[1]):shape.moveTo(p[0]-c[0],p[1]-c[1]));shape.closePath();
   const plate=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:false,steps:1,curveSegments:1}),mineral);plate.rotation.x=-Math.PI/2;plate.position.set(c[0],0,-c[1]);
   for(let i=0;i<=floors;i++){const m=i===0?plate:plate.clone();m.position.y=i===floors?b.heightM-.16:i*pitch;m.userData.displayRole='artistic-floor-plate';plates.add(m);}
   group.userData.floorPlateCount=floors+1;
  }else if(key==='context'){
   const candidates=data.buildings||[],context=data.contextBuildings||[];
   if(!context.length||context.length>24||candidates.length!==1)throw Error('Missing or excessive context buildings');
   const sourceIds=[];
   for(const [i,b]of [...candidates,...context].entries()){
    sourcePrism(b,i===0?'hospital':'city',i===0?'#aca18a':['#928c78','#888e82','#a39177'][i%3]);
    outline(b,i===0?0xe2b270:0x7f9d85);sourceIds.push(b.sourceId);
   }
   if(new Set(sourceIds).size!==sourceIds.length)throw Error('Duplicate source context');
   group.userData.sourceIds=sourceIds;group.userData.geometryStatus='partial-source-building-context-not-site-or-road-survey';
  }else if(key==='approaches'){
   if(!approaches||JSON.stringify(approaches.frame)!==JSON.stringify(data.frame)||approaches.collision!==false||approaches.mapPlacement!==false||approaches.navigationReady!==false||!approaches.approaches?.length||approaches.approaches.length>48)throw Error('Missing isolated approach evidence');
   for(const b of [...data.buildings,...(data.contextBuildings||[])]){
    const m=sourcePrism(b,b.identityStatus==='hospital-area-candidate-not-confirmed'?'hospital':'city','#92917f');m.userData.evidenceLayer='buildings';
   }
   for(const a of approaches.approaches){
    stationAt(a,0); // Reject incomplete or inconsistent annotation inputs.
    const mat=remember(new THREE.LineDashedMaterial({color:0xd5ac69,dashSize:8,gapSize:5,depthTest:false,depthWrite:false,toneMapped:false}));
    const geometry=new THREE.BufferGeometry().setFromPoints(a.points.map(p=>new THREE.Vector3(p[0],.12,-p[1])));
    const m=new THREE.Line(geometry,mat);m.renderOrder=4;m.computeLineDistances();m.userData={sourceId:a.sourceId,evidenceLayer:'simplified'};group.add(m);
   }
   for(const a of data.alignments){const m=line(a.points.map(p=>new THREE.Vector3(p[0],.16,-p[1])),0x63bbb3);m.renderOrder=4;m.material.depthTest=false;m.material.depthWrite=false;m.material.toneMapped=false;m.userData={sourceId:a.sourceId,evidenceLayer:'detailed'};}
   const cursor=new THREE.Mesh(new THREE.RingGeometry(4,5,24),remember(new THREE.MeshBasicMaterial({color:0xf1cd73,side:THREE.DoubleSide,depthTest:false})));cursor.rotation.x=-Math.PI/2;cursor.name='approachStationCursor';cursor.visible=false;cursor.renderOrder=5;group.add(cursor);
   group.userData.geometryStatus='mixed-sources-displayed-separately-no-snapping-no-road-widths-or-elevations';group.userData.approachCount=approaches.approaches.length;
  }else if(key==='alignments'){
   for(const a of data.alignments){
    if(a.verticalProfile!==null||a.deckWidthM!==null)throw Error('This view accepts horizontal-only alignments');
    const m=line(a.points.map(p=>new THREE.Vector3(p[0],.08,-p[1])),0x63bbb3);m.userData.sourceId=a.sourceId;m.userData.dimension=false;
    const dots=new THREE.Points(m.geometry,remember(new THREE.PointsMaterial({color:0xc6b67a,size:3,sizeAttenuation:false})));group.add(dots);
   }
   outline(data.buildings[0],0xe2b270);
   group.userData.geometryStatus='horizontal-only; zero is display datum, not elevation';
  }else if(key==='steel'){
   group.userData.geometryStatus='authored-construction-sample-not-as-built';
   group.userData.dimensions={totalLengthM:410,elevatedLengthM:260,combinedRampsM:150,platformWidthM:8,deckLevelM:7,pierPitchM:26};
   group.userData.dimensionStatus={lengths:'contractor-reported-not-surveyed',widthHeightPiers:'artistic-not-measured',rampSplit:'artistic-equal-split-not-sourced',details:'bearings-joints-drains-abutments-artistic-not-engineered'};
   const asphalt=remember(N.linearMaterial(new THREE.MeshStandardMaterial({color:0x55574f,roughness:.95})));
   const girder=remember(N.linearMaterial(new THREE.MeshStandardMaterial({color:0x687a72,roughness:.76,metalness:.35})));
   const rubber=remember(N.linearMaterial(new THREE.MeshStandardMaterial({color:0x32392f,roughness:.88})));
   function segment(x0,y0,x1,y1,z,width,thickness,mat,phase,part){const dx=x1-x0,dy=y1-y0,item=box(Math.hypot(dx,dy),thickness,width,(x0+x1)/2,(y0+y1)/2,z,mat,phase,part);item.angle=Math.atan2(dy,dx);return item;}
   const supports=Array.from({length:9},(_,i)=>-104+i*26);
   for(const z of [-4.5,4.5]){
    for(const [a,ya,b,yb]of [[-205,0,-130,7],[-130,7,130,7],[130,7,205,0]]){
     segment(a,ya-.14,b,yb-.14,z,8,.28,mineral,3,'Deck / ramp slab');
     segment(a,ya+.035,b,yb+.035,z,7.6,.07,asphalt,4,'Wearing course');
     for(const edge of [-3.85,3.85])segment(a,ya+.45,b,yb+.45,z+edge,.2,.9,mineral,4,'Illustrative edge barrier');
    }
    for(const edge of [-2.7,2.7]){
     box(260,.65,.12,0,6.315,z+edge,girder,2,'Girder web');
     for(const y of [5.96,6.68])box(260,.08,.65,0,y,z+edge,girder,2,'Girder flange');
     // Bearing seats align with the shared illustrative pier/abutment stations.
     for(const x of [-130,...supports,130]){
      box(.8,.12,.8,x,5.81,z+edge,rubber,2,'Bearing pad');
      box(.9,.05,.9,x,5.895,z+edge,steel,2,'Bearing top plate');
     }
    }
    for(let x=-117;x<130;x+=26)box(.18,.5,6,x,6.35,z,steel,2,'Cross diaphragm');
    for(const x of supports){
     box(1.4,5.3,1.6,x,2.65,z,mineral,1,'Pier column');
     box(2.3,.45,7.3,x,5.525,z,mineral,1,'Pier cap');
    }
    for(const x of [-130,130]){
     box(1.8,5.3,8.2,x,2.65,z,mineral,1,'Illustrative abutment');
     box(2.3,.45,8.2,x,5.525,z,mineral,1,'Abutment seat');
     box(.16,.025,7.6,x,7.0825,z,rubber,4,'Expansion joint strip');
    }
    for(const x of [-104,-52,0,52,104])for(const edge of [-3.5,3.5]){
     box(.32,.025,.42,x,7.0825,z+edge,rubber,4,'Scupper grate');
     box(.10,1.57,.10,x,6.285,z+Math.sign(edge)*3.64,steel,4,'Illustrative drain outlet');
    }
   }
   line([new THREE.Vector3(-205,.08,12),new THREE.Vector3(205,.08,12)]);
   for(const x of [-205,-130,130,205])line([new THREE.Vector3(x,.08,10.5),new THREE.Vector3(x,.08,13.5)]);
  }else throw Error('Unknown construction view');
  // Stage/part/material batches retain an inspectable inventory without one draw per part.
  const batches=new Map();
  for(const p of pieces){const id=p.phase+'|'+p.part+'|'+p.mat.uuid;if(!batches.has(id))batches.set(id,[]);batches.get(id).push(p);}
  const dummy=new THREE.Object3D();
  for(const items of batches.values()){
   const p=items[0],geometry=new THREE.BoxGeometry(1,1,1),mesh=new THREE.InstancedMesh(geometry,p.mat,items.length);
   items.forEach((i,n)=>{dummy.position.set(i.x,i.y,i.z);dummy.scale.set(i.w,i.h,i.d);dummy.rotation.set(0,0,i.angle);dummy.updateMatrix();mesh.setMatrixAt(n,dummy.matrix);});
   mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
   mesh.userData={phase:p.phase,part:p.part,appearance:'artistic-not-as-built'};group.add(mesh);
   group.userData.inventory.push({phase:p.phase,part:p.part,count:items.length});
  }
  configure(group);
  let disposed=false;
  group.userData.dispose=()=>{if(disposed)return;disposed=true;const geos=new Set();group.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)materials.add(m);});geos.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.removeFromParent();};
  return group;
 }
 const api={create,configure,phases,bounds,stationAt,placeStation,evidenceLayers};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraSouthConstruction=api;
})(typeof globalThis!=='undefined'?globalThis:this);
