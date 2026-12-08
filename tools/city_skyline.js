/* Batch40. Source-only camera targets + an ISOLATED synthetic skyline study.
 * No concept mesh has source placement, collision or navigation authority.
 */
(function(root){
 'use strict';
 const node=typeof module!=='undefined'&&module.exports,A=node?require('./city_appearance'):root.AuraCityAppearance,P=node?require('./source_building_mesh'):root.AuraSourceBuildingMesh;
 const variants={nairobi:['prismatic','office-grid'],mombasa:['coastal-terraces','slender-coastal']};
 function sourceTargets(city){
  if(!['mombasa','nairobi'].includes(city?.id)||!Array.isArray(city.buildings)||city.buildings.length>10000)throw Error('Invalid source skyline');
  return city.buildings.filter(b=>/^way\/[1-9]\d*$/.test(b.sourceId)&&Number.isFinite(b.heightM)&&b.heightM>=35&&b.heightM<=1000&&Array.isArray(b.footprint)&&b.footprint.length>=3&&b.footprint.length<=2000&&b.footprint.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<30000)))
   .sort((a,b)=>b.heightM-a.heightM||a.sourceId.localeCompare(b.sourceId)).slice(0,8).map(b=>({id:b.sourceId,name:b.name||'Mapped tall building '+b.sourceId,heightM:b.heightM,heightStatus:b.heightStatus||'unknown-source-height',point:b.footprint.reduce((a,p)=>[a[0]+p[0]/b.footprint.length,a[1]+p[1]/b.footprint.length],[0,0]),distanceM:Math.max(160,b.heightM*3.7),sourceGeometryModified:false,identityVerified:false}));
 }
 function layout(city,variant){
  if(!variants[city]||!variants[city].includes(variant))throw Error('Unknown skyline design preset');
  const capital=city==='nairobi',peak=capital?(variant==='prismatic'?162:144):(variant==='coastal-terraces'?84:72),rows=[];
  for(let i=0;i<10;i++)for(const side of [-1,1]){const h=(capital?12:9)+i*(capital?2.5:1.8)+(side===1&&i%3===1?1.2:0);rows.push({id:'study/row/'+i+'/'+side,x:side*36,z:160-i*26,width:22,depth:24,heightM:h,row:i,side});}
  const towers=[{id:'study/focal',x:0,z:-156,width:36,depth:32,heightM:peak,form:variant},{id:'study/secondary-left',x:-99,z:-195,width:28,depth:28,heightM:peak*.58,form:'office-grid'},{id:'study/secondary-right',x:96,z:-221,width:28,depth:30,heightM:peak*.70,form:capital?'office-grid':'coastal-terraces'}];
  return {city,variant,rows,towers,road:{x:0,z:57,width:18,length:286,endZ:-86},plaza:{x:0,z:-111,width:58,depth:42},coordinateSystem:'isolated-local-design-metres',sourceGeometry:false,mapPlacement:false,collision:false,navigationReady:false,dimensionsStatus:'artistic-not-surveyed',replica:false};
 }
 function create(T,city,variant){
  const result=layout(city,variant),group=new T.Group(),materials=new Set(),geometries=new Set(),facade=A.facadeMaterial(T,{city});materials.add(facade);group.userData={...result,rows:result.rows.length,towers:result.towers.length};
  const mat=(hex,roughness=.9)=>{const m=new T.MeshStandardMaterial({color:A.color(T,hex),roughness,metalness:0});materials.add(m);return m;},ground=mat(0x7f8277),paving=mat(0xb5ae9c),asphalt=mat(0x414746),trim=mat(city==='nairobi'?0xc4c4b6:0xe2d2b4);
  function add(g,m,data={}){geometries.add(g);const mesh=new T.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData={...data,synthetic:true,mapPlacement:false,collision:false};group.add(mesh);return mesh;}
  function box(x,y,z,w,h,d,m,data){const mesh=add(new T.BoxGeometry(w,h,d),m,data);mesh.position.set(x,y+h/2,z);return mesh;}
  function attributes(g,source,family){const design=A.style(city,source),uv=g.attributes.facadeUV,n=g.attributes.normal,colors=[],styles=[],heights=[];for(let i=0;i<n.count;i++){const c=A.color(T,Math.abs(n.getY(i))>.5?design.roof:design.wall);colors.push(c.r,c.g,c.b);styles.push(design.bayM,design.storeyM,family??design.family,design.seed);heights.push(source.heightM);}g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('facadeStyle',new T.Float32BufferAttribute(styles,4));g.setAttribute('sourceHeight',new T.Float32BufferAttribute(heights,1));if(!uv)throw Error('Missing study facade coordinates');}
  function prism(id,x,z,w,d,h,base=0,family){const source={sourceId:id,heightM:h,footprint:[[x-w/2,-z-d/2],[x+w/2,-z-d/2],[x+w/2,-z+d/2],[x-w/2,-z+d/2]]},mesh=P.createPrism(T,source,[x,-z],facade,facade);mesh.position.y=base;mesh.updateMatrixWorld(true);mesh.geometry.applyMatrix4(mesh.matrixWorld);mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);attributes(mesh.geometry,source,family);geometries.add(mesh.geometry);mesh.userData={id,synthetic:true,mapPlacement:false,collision:false};mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;}
  const floor=box(0,-.25,0,620,.2,740,ground,{kind:'design-datum'});floor.castShadow=false;
  for(const side of [-1,1])box(side*14.7,-.02,57,10,.1,286,paving,{kind:'synthetic-sidewalk'});
  box(0,0,57,18,.025,286,asphalt,{kind:'synthetic-road-not-public-route'});box(0,0,-111,58,.04,42,paving,{kind:'terminating-plaza'});
  for(const r of result.rows){prism(r.id,r.x,r.z,r.width,r.depth,r.heightM);box(r.x,r.heightM+.015,r.z,r.width+.15,.2,r.depth+.15,trim,{kind:'artistic-coping'});}
  function tower(t){
   const podium=9,capital=city==='nairobi',family=capital?3:4;prism(t.id+'/podium',t.x,t.z,t.width*1.5,t.depth*1.4,podium,0,1);
   if(t.form==='prismatic'){
    const bottom=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(p=>[t.x+p[0]*t.width,podium,t.z+p[1]*t.depth]),top=bottom.map((p,i)=>[t.x+(p[0]-t.x)*.62,t.heightM-[8,0,16,8][i],t.z+(p[2]-t.z)*.62]),v=[],uv=[];
    function tri(points,coords){points.forEach((p,i)=>{v.push(...p);uv.push(...coords[i]);});}
    let along=0;for(let i=0;i<4;i++){const j=(i+1)%4,w=Math.hypot(bottom[i][0]-bottom[j][0],bottom[i][2]-bottom[j][2]);tri([bottom[i],bottom[j],top[j]],[[along,podium],[along+w,podium],[along+w,top[j][1]]]);tri([bottom[i],top[j],top[i]],[[along,podium],[along+w,top[j][1]],[along,top[i][1]]]);along+=w;}
    tri([top[0],top[2],top[1]],[[0,0],[t.width,t.depth],[t.width,0]]);tri([top[0],top[3],top[2]],[[0,0],[0,t.depth],[t.width,t.depth]]);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('facadeUV',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();attributes(g,{sourceId:t.id,heightM:t.heightM},family);add(g,facade,{id:t.id,kind:'abstract-faceted-tower-not-Britam-replica'});
    box(t.x,t.heightM-8,t.z,.8,20,.8,trim,{kind:'sculptural-study-mast'});
   }else if(t.form==='coastal-terraces'){
    const h=t.heightM-podium;prism(t.id+'/shaft',t.x,t.z,t.width,t.depth,h,podium,family);
    const floors=Math.round(h/3.4);for(let i=1;i<floors;i++){const y=podium+i*h/floors;box(t.x,y,t.z,t.width+1.8,.22,t.depth+1.8,trim,{kind:'artistic-balcony-slab'});}
    prism(t.id+'/crown',t.x,t.z,t.width*.68,t.depth*.68,5,t.heightM,family);
   }else{
    const shaft=t.heightM-podium;prism(t.id+'/lower',t.x,t.z,t.width,t.depth,shaft*.78,podium,family);prism(t.id+'/upper',t.x,t.z,t.width*.77,t.depth*.77,shaft*.22,podium+shaft*.78,family);
    // Deliberately simple generic fins; not surveyed columns or a named tower.
    for(const side of [-1,1])for(let k=-2;k<=2;k++)box(t.x+k*t.width/6,podium,t.z+side*t.depth*.51,.45,shaft*.78,.8,trim,{kind:'generic-solar-fin'});
   }
  }
  result.towers.forEach(tower);
  let disposed=false;return {group,result,dispose(){if(disposed)return;disposed=true;geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.removeFromParent();}};
 }
 const api={variants,sourceTargets,layout,create};if(node)module.exports=api;else root.AuraCitySkyline=api;
})(typeof globalThis!=='undefined'?globalThis:this);
