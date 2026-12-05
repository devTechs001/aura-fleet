/* Source geometry + explicitly authored structural sample. Never a drive graph import. */
(function(root){
 'use strict';
 const N=typeof module!=='undefined'&&module.exports?require('./nairobi_detail.js'):root.AuraNairobiDetail;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh.js'):root.AuraSourceBuildingMesh;
 function create(THREE,key,data){
  if(!data||data.mapPlacement!==false||data.navigationReady!==false)throw Error('Expected isolated source study');
  const group=new THREE.Group();group.userData={type:'isolatedConstruction',mapPlacement:false,collision:false,key};
  const mineral=N.streetMaterial(THREE),steel=N.streetMaterial(THREE,'metal');
  function box(w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;group.add(m);return m;}
  function line(points,color=0xb7aa70,closed=false){const m=new (closed?THREE.LineLoop:THREE.Line)(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color}));m.userData.dimension=true;group.add(m);return m;}
  if(key==='tower'){
   const b=data.buildings[0];if(!b||b.identityStatus!=='hospital-area-candidate-not-confirmed')throw Error('Missing candidate footprint');
   const roof=N.linearMaterial(new THREE.MeshStandardMaterial({color:0x5d625a,roughness:.94}));
   const model=P.createPrism(THREE,b,N.center(b.footprint),roof,N.facadeMaterial(THREE,{style:'hospital',color:'#aca18a',storeyM:3.2,lightFlavour:'cool'}));
   group.add(model);group.userData.sourceId=b.sourceId;group.userData.heightStatus=b.heightStatus;
   line(b.footprint.map(p=>new THREE.Vector3(p[0],.04,-p[1])),0xbab184,true);
   // Each tick is a source edge endpoint; no geometry simplification or new entrance.
   for(const p of b.footprint)line([new THREE.Vector3(p[0],0,-p[1]),new THREE.Vector3(p[0],.5,-p[1])]);
  }else if(key==='alignments'){
   for(const a of data.alignments){
    if(a.verticalProfile!==null||a.deckWidthM!==null)throw Error('This view accepts horizontal-only alignments');
    const m=line(a.points.map(p=>new THREE.Vector3(p[0],.08,-p[1])),0x63bbb3);m.userData.sourceId=a.sourceId;m.userData.dimension=false;
    // Source vertices remain source vertices, not interpolated supports.
    const dots=new THREE.Points(m.geometry,new THREE.PointsMaterial({color:0xc6b67a,size:3,sizeAttenuation:false}));group.add(dots);
   }
   const b=data.buildings[0];line(b.footprint.map(p=>new THREE.Vector3(p[0],.09,-p[1])),0xe2b270,true);
   group.userData.geometryStatus='horizontal-only; zero is display datum, not elevation';
  }else if(key==='steel'){
   group.userData.geometryStatus='authored-construction-sample-not-as-built';
   group.userData.dimensions={totalLengthM:410,elevatedLengthM:260,combinedRampsM:150,platformWidthM:8,deckLevelM:7,pierPitchM:26};
   group.userData.dimensionStatus={lengths:'contractor-reported-not-surveyed',widthHeightPiers:'artistic-not-measured',rampSplit:'artistic-equal-split-not-sourced'};
   const asphalt=N.linearMaterial(new THREE.MeshStandardMaterial({color:0x55574f,roughness:.95}));
   const girder=N.linearMaterial(new THREE.MeshStandardMaterial({color:0x687a72,roughness:.76,metalness:.35}));
   function segment(x0,y0,x1,y1,z,width,thickness,mat){const dx=x1-x0,dy=y1-y0,m=box(Math.hypot(dx,dy),thickness,width,(x0+x1)/2,(y0+y1)/2,z,mat);m.rotation.z=Math.atan2(dy,dx);return m;}
   for(const z of [-4.5,4.5]){
    for(const [a,ya,b,yb] of [[-205,0,-130,7],[-130,7,130,7],[130,7,205,0]]){
     segment(a,ya-.14,b,yb-.14,z,8,.28,mineral);segment(a,ya+.035,b,yb+.035,z,7.6,.07,asphalt);
     for(const edge of [-3.85,3.85])segment(a,ya+.45,b,yb+.45,z+edge,.2,.9,mineral);
    }
    // Original fabricated I-girder section, not contractor fabrication drawings.
    for(const edge of [-2.7,2.7]){
     box(260,.75,.12,0,6.35,z+edge,girder);
     for(const y of [5.96,6.74])box(260,.08,.65,0,y,z+edge,girder);
    }
    for(let x=-117;x<130;x+=26)box(.18,.5,6,x,6.35,z,steel);
   }
   for(let x=-104;x<=104;x+=26){
    for(const z of [-4.5,4.5]){box(1.4,5.4,1.6,x,2.7,z,mineral);box(2.3,.45,7.3,x,5.65,z,mineral);}
   }
   line([new THREE.Vector3(-205,.08,12),new THREE.Vector3(205,.08,12)]);
   for(const x of [-205,-130,130,205])line([new THREE.Vector3(x,.08,10.5),new THREE.Vector3(x,.08,13.5)]);
  }else throw Error('Unknown construction view');
  // Dispose resources allocated for optional branches but not used in this view too.
  let disposed=false;group.userData.dispose=()=>{if(disposed)return;disposed=true;const mats=new Set([mineral,steel]),geos=new Set();group.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)mats.add(m);});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());group.removeFromParent();};
  return group;
 }
 const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraSouthConstruction=api;
})(typeof globalThis!=='undefined'?globalThis:this);
