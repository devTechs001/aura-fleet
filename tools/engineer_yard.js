/* Original fictional engineering sandbox. Not a geolocated Nairobi parcel,
 * structural design, real repair procedure, or vehicle/career state editor.
 */
(function(root){
 'use strict';
 const stations=Object.freeze([
  {id:'diagnostics',title:'01 / Inspection bay',task:'Log the training chassis inspection before fabrication.',position:[-7,5,0]},
  {id:'fabrication',title:'02 / Fabrication line',task:'Prepare the simulated mounting bracket at the fabrication bench.',position:[7,3,-9]},
  {id:'stores',title:'03 / Parts store',task:'Pick the training kit from the numbered parts racks.',position:[17,3,-2]},
  {id:'quality',title:'04 / Quality control',task:'Complete the sandbox quality check after all three preparation steps.',position:[7,3,9]}
 ]);
 function createSession(){
  const done=new Set();
  return {complete(id){
   if(!stations.some(s=>s.id===id))throw Error('Unknown engineer station');
   if(id!=='diagnostics'&&!done.has('diagnostics'))return false;
   if(id==='quality'&&!['diagnostics','fabrication','stores'].every(s=>done.has(s)))return false;
   done.add(id);return true;
  },isDone:id=>done.has(id),reset:()=>done.clear(),count:()=>done.size};
 }
 function createYard(THREE){
  const group=new THREE.Group();group.name='Fictional engineer manufacturing yard';
  group.userData={type:'fictionalEngineerYard',geolocated:false,drivableConnection:false};
  const materials={
   steel:new THREE.MeshStandardMaterial({color:0x34464e,metalness:0.6,roughness:0.42}),
   roof:new THREE.MeshStandardMaterial({color:0x26434d,metalness:0.5,roughness:0.52}),
   concrete:new THREE.MeshStandardMaterial({color:0x68716e,roughness:0.94}),
   yellow:new THREE.MeshStandardMaterial({color:0xe9b841,roughness:0.6}),
   blue:new THREE.MeshStandardMaterial({color:0x318596,metalness:0.4,roughness:0.46}),
   red:new THREE.MeshStandardMaterial({color:0xae543f,metalness:0.25,roughness:0.52}),
   dark:new THREE.MeshStandardMaterial({color:0x18232a,roughness:0.9}),
   glass:new THREE.MeshStandardMaterial({color:0x6ba6ac,metalness:0.35,roughness:0.22}),
   light:new THREE.MeshStandardMaterial({color:0xe7f2e9,emissive:0xc6e8e1,emissiveIntensity:0.8,roughness:0.4})};
  const box=(x,y,z,w,h,d,material,type='yardProp')=>{
   const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),materials[material]);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;m.userData.type=type;group.add(m);return m;
  };
  // All dimensions are fictional gameplay art. Open front gives clear inspection access.
  box(0,-0.15,0,64,0.3,54,'concrete','yardApron');
  box(0,0.01,0,39,0.04,26,'dark');box(0,0.04,0,38,0.04,25,'concrete');
  box(0,4.8,-13,40,9.6,0.3,'roof');box(-20,4.8,0,0.3,9.6,26,'roof');
  for(const x of [-19,-6,7,20])for(const z of [-12,12])box(x,4.7,z,0.35,9.4,0.35,'steel');
  for(const z of [-12,-4,4,12])box(0,9.1,z,40,0.4,0.3,'steel');
  // Rear canopy only: front bays stay visible from above, not a disappearing full roof.
  box(0,9.5,-9.5,40,0.28,7,'roof','workshopCanopy');
  box(0,8.2,-3,38,0.6,0.45,'yellow','gantryCrane');
  box(5,7.6,-3,1.6,0.7,1.2,'steel');box(5,6.3,-3,0.06,2,0.06,'dark');
  // Bay boundary paint and safety walk: no real-map roads are touched.
  for(const x of [-14,-1,12]){
   box(x,0.08,0,0.13,0.02,19,'yellow','bayPaint');
   for(const z of [-9.5,9.5])box(x+6.5,0.08,z,13,0.02,0.13,'yellow','bayPaint');
  }
  for(let z=-11;z<=11;z+=1.2)box(22,0.04,z,2.5,0.02,0.55,'yellow','pedestrianPaint');
  // Lift platforms and original stripped training bus chassis, no copied vehicle model.
  for(const x of [-10,-4])for(const z of [-4.2,4.2]){
   box(x,1.35,z,0.45,2.7,0.6,'yellow','mobileLift');box(x,0.18,z,1,0.35,1.2,'steel');
  }
  for(const x of [-8,-6])box(x,1.25,0,0.22,0.35,12,'steel','trainingChassis');
  for(const z of [-4.5,0,4.5]){
   box(-7,1.05,z,4.4,0.22,0.22,'steel');
   for(const x of [-9,-5]){
    const tyre=new THREE.Mesh(new THREE.CylinderGeometry(0.72,0.72,0.45,20),materials.dark);
    tyre.rotation.z=Math.PI/2;tyre.position.set(x,0.8,z);tyre.castShadow=true;group.add(tyre);
   }
  }
  box(-7,1.65,-3,1.2,0.85,1.7,'blue');
  // Fabrication bench, vice, saw, original stock and separated gas-cylinder silhouettes.
  box(7,1.1,-9,7,0.25,2.3,'steel','fabricationBench');
  for(const x of [4,10])box(x,0.55,-9,0.18,1.1,1.9,'steel');
  box(5,1.55,-9,0.6,0.6,0.55,'blue');box(9,1.5,-9,1.1,0.55,1,'yellow');
  for(let i=0;i<6;i++)box(6+i*0.36,1.28,-9,0.2,0.08,1.4,'steel');
  // Stores: open shelves and bins, kept clear of the inspection bay.
  for(const x of [15.5,18.5]){
   for(const z of [-7,3])box(x,2.1,z,0.12,4.2,0.12,'steel');
   for(const y of [0.4,1.6,2.8,4]){
    box(x,y,-2,2.5,0.12,10,'steel');
    if(y<4)for(const z of [-6,-3,0,2])box(x,y+0.42,z,1.7,0.7,1,'blue','partsBin');
   }
  }
  box(6,0.95,9,6,0.22,2,'steel','qualityBench');
  box(6,1.55,9,1.7,1,0.16,'glass');box(4,1.22,9,1.3,0.25,0.8,'blue');
  for(const x of [3.5,8.5])box(x,0.45,9,0.15,0.9,1.6,'steel');
  // Tool chests, bins, emergency cabinets and outside manufacturing stock.
  for(const x of [-16,-11,-3]){
   box(x,0.7,-11,2.3,1.4,0.9,'red','toolChest');
   for(let i=0;i<4;i++)box(x,0.4+i*0.25,-10.53,1.9,0.03,0.03,'steel');
  }
  box(-18,1.5,-12.7,0.8,1.3,0.25,'red');
  for(let i=0;i<5;i++){
   box(-25,0.25+i*0.18,-5,3,0.15,11,'steel','stockRack');
   box(27,0.3+i*0.5,-10,6,0.45,2.4,i%2?'blue':'red','cratedStock');
  }
  for(const x of [-17,-3,11])box(x,8.7,-7,6,0.09,0.22,'light','bayLed');
  const lamps=[];
  for(const x of [-9,8]){
   const light=new THREE.PointLight(0xcbe9ef,0.8,28,2);light.position.set(x,7,0);group.add(light);lamps.push(light);
  }
  return {group,materials,lamps,stations};
 }
 const api={stations,createSession,createYard};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraEngineerYard=api;
})(typeof globalThis!=='undefined'?globalThis:this);
