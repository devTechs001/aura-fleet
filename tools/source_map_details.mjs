// Exact source plans with illustrative symbols; never terrain/utility engineering.
export const DETAIL_COLORS={boundary:0x7a8067,waterway:0x527d7d,water:0x648681,green:0x64734e,tree:0x52613e,lamp:0xb3a984,utility:0x8e8a79,opening:0xc4b48d,place:0xd1b984};
export function makeDetails(T,tile){
 const group=new T.Group(),lineBuckets={},pointBuckets={};
 for(const f of tile.details||[]){
  if(['green','water'].includes(f.kind)){
   const shape=new T.Shape();f.points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
   const geometry=new T.ShapeGeometry(shape);geometry.rotateX(-Math.PI/2);
   const material=new T.MeshStandardMaterial({color:DETAIL_COLORS[f.kind],roughness:f.kind==='water'?.38:1,metalness:0});
   const mesh=new T.Mesh(geometry,material);mesh.position.y=-.025;mesh.userData.sourceDetail=f;group.add(mesh);
  }else if(f.points.length>1){
   const out=lineBuckets[f.kind]||(lineBuckets[f.kind]=[]);
   for(let i=1;i<f.points.length;i++)out.push(f.points[i-1][0],.14,-f.points[i-1][1],f.points[i][0],.14,-f.points[i][1]);
  }else{const out=pointBuckets[f.kind]||(pointBuckets[f.kind]=[]);out.push(f.points[0][0],f.kind==='tree'?3:1,-f.points[0][1]);}
 }
 for(const [kind,points]of Object.entries(lineBuckets)){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const o=new T.LineSegments(g,new T.LineBasicMaterial({color:DETAIL_COLORS[kind]}));o.userData.detailKind=kind;group.add(o);
 }
 for(const [kind,points]of Object.entries(pointBuckets)){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  // Mapped points only. Small symbols deliberately do not invent pole/gate forms.
  const o=new T.Points(g,new T.PointsMaterial({color:DETAIL_COLORS[kind],size:kind==='tree'?4:2.5,sizeAttenuation:true}));o.userData.detailKind=kind;group.add(o);
 }
 group.userData.sourceDetails=true;return group;
}
export function disposeDetails(group){group?.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
