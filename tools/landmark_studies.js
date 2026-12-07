/* Original proportional reference models. LOCAL coordinates only: never map parcels.
 * No photographs, commercial meshes, map polygons, bank logos or upstream code.
 */
(function(root){
 'use strict';
 const N=typeof module!=='undefined'&&module.exports?require('./nairobi_detail.js'):root.AuraNairobiDetail;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh.js'):root.AuraSourceBuildingMesh;
 const I=typeof module!=='undefined'&&module.exports?require('./iconic_landmarks'):root.AuraIconicLandmarks;
 const C=typeof module!=='undefined'&&module.exports?require('./coastal_landmarks'):root.AuraCoastalLandmarks;
 const models={
  cooperative:{name:'Co-operative House',subtitle:'Bell-bottom profile · Haile Selassie Avenue',height:83,notice:'Authored proportional study: flared lower glass face, pale stone end walls and narrow glazing mullions. 83 m is a reported, unverified height. Width, depth, flare and floor rhythm are artistic. No city placement or collision parcel is claimed.',references:[['Architectural survey / Nation','https://nation.africa/kenya/news/named-kenya-s-top-15-buildings--827344'],['Historical account / Standard','https://www.standardmedia.co.ke/business/news/article/2001314497/meet-man-under-whose-watch-cooperative-bank-building-was-built']]},
  farmers:{name:'Farmers Building',subtitle:'Corrected name · area behind Afya identified by you',height:43,notice:'Authored reference study, not a confirmed footprint: deep concrete sunbreakers, recessed dark windows and a taller service core. Local dimensions, wing arrangement and 43 m model height are illustrative, not measured. References disagree about addresses and floors; your area correction is retained without guessing a parcel.',references:[['Tenant: Tom Mboya Street / KIPS','https://www.kips.ac.ke/our-campuses/'],['Letting-agent visual reference / Tysons','https://www.tysons.co.ke/property/ktda-farmers-building-moi-avenue/']]}
 };
 if(I)Object.assign(models,I.models);
 if(C)Object.assign(models,C.models);
 function createStudy(THREE,key){
  if(C&&Object.hasOwn(C.models,key))return C.createStudy(THREE,key);
  if(I&&Object.hasOwn(I.models,key))return I.createStudy(THREE,key);
  if(!Object.hasOwn(models,key))throw Error('Unknown architecture study');
  const group=new THREE.Group();group.name=models[key].name;
  group.userData={type:'authoredArchitectureStudy',mapPlacement:false,geometryStatus:'proportional-reference-not-surveyed',key};
  const stone=new THREE.MeshStandardMaterial({color:key==='cooperative'?0xbeb09a:0x9f9682,roughness:0.88});
  function box(w,h,d,x,y,z,mat=stone){
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  function block(ring,height,mat){
   const source={sourceId:'authored-study:'+key,footprint:ring,heightM:height};
   const mesh=P.createPrism(THREE,source,N.center(ring),stone,mat);group.add(mesh);return mesh;
  }
  if(key==='cooperative'){
   // A front-facing glass plane flares out over the lower third. End walls
   // follow the same loft, unlike the old generic vertical box silhouette.
   const levels=[[0,12],[5,12],[16,9],[30,5],[82,5]],pos=[],uv=[],indices=[],groups=[];
   for(let edge=0;edge<4;edge++){
    const begin=indices.length;
    for(let j=0;j<levels.length-1;j++){
     const section=(level)=>{const [y,front]=level;return [[-18,y,front],[18,y,front],[18,y,-10],[-18,y,-10]];};
     const bottom=section(levels[j]),top=section(levels[j+1]),a=bottom[edge],b=bottom[(edge+1)%4],c=top[(edge+1)%4],d=top[edge],offset=pos.length/3;
     for(const p of [a,b,c,d]){pos.push(...p);uv.push(edge===0||edge===2?p[0]+18:p[2]+10,p[1]);}
     indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
    }
    groups.push([begin,indices.length-begin,edge===0?0:1]);
   }
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('facadeUV',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();groups.forEach(g=>geo.addGroup(...g));
   const glass=N.facadeMaterial(THREE,{color:'#78918c',style:'coop',storeyM:3.2,lightFlavour:'cool'});
   const mesh=new THREE.Mesh(geo,[glass,stone]);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
   box(38,1,17,0,82.5,-2.5);box(38,1.4,24,0,3.8,1);
   // Pale end piers and central service slot are original approximations.
   for(const x of [-17,17])box(2,78,2,x,42,5.2);
   const core=new THREE.MeshStandardMaterial({color:0x8c7760,roughness:0.91});box(.1,76,3.5,18.05,41,-4,core);
   const slot=new THREE.MeshStandardMaterial({color:0x323c3b,roughness:.65});for(let y=8;y<80;y+=3.2)box(.12,.22,2.1,18.12,y,-4,slot);
  }else{
   const grid=N.facadeMaterial(THREE,{color:'#b9ae91',style:'farmers',storeyM:3.2,lightFlavour:'amber'});
   block([[-8,-8],[20,-8],[20,8],[-8,8]],36,grid);
   block([[-20,-10],[-8,-10],[-8,12],[-20,12]],42.3,N.facadeMaterial(THREE,{color:'#918d7c',style:'core-louver',storeyM:3.2}));
   // Real depth, not painted black squares: broad shading fins sit in front
   // of recessed glazing. Count/spacing is an artistic proportional study.
   for(let x=-7.5;x<20;x+=3)box(.32,35,1.1,x,17.5,8.25);
   for(let y=3.2;y<36;y+=3.2)box(28,.34,1.2,6,y,8.3);
   for(let y=3.2;y<43;y+=3.2)box(12,.18,.35,-14,y,12.1);
   box(29,.7,17,6,36.35,0);box(12,.7,22,-14,42.65,1);
  }
  group.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)N.linearMaterial(m);});
  return group;
 }
 const api={models,createStudy};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraLandmarkStudies=api;
})(typeof globalThis!=='undefined'?globalThis:this);
