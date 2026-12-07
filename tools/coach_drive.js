/* One coach geometry for the workshop and Nairobi. This adapter consumes the
 * authoritative simulation snapshot; it does not run a second drivetrain. */
(function(root){
 'use strict';
 function create(T,Parts,Systems,options={}){
  const lateral=1; // fixed LHD coach; independent of road traffic side
  const cgFront=options.cgFront??3.9854,offset=cgFront-3.6675;
  const e=Parts.buildCurrentVehicle(T,options.vehicle||Parts.currentVehicle.id,{driving:true,cgX:-offset,paint:options.paint});
  e.group.position.x=offset;e.group.scale.z=lateral;
  const group=new T.Group();group.add(e.group);group.name='Nairobi assembled Tourismo';
  e.group.userData.drivingCoach={source:'buildCoachExperience',factory:'buildCurrentVehicle',revision:Parts.currentVehicle.revision,lateral,axleOffset:offset,passengerSeats:55,tyres:8};
  group.userData={...e.group.userData};
  e.fabrication.bench.visible=false;
  const response=Systems.suspension(),wheelStates=e.ride.wheels.map(w=>{
   const spin=new T.Group();for(const child of w.children.slice())spin.add(child);w.add(spin);
   return {wheel:w,spin,side:Math.sign(w.position.z),front:w.userData.axle==='front',angle:0};
  });
  const matrix=new T.Matrix4(),rotation=new T.Matrix4(),capPose=new T.Object3D(),capMatrix=new T.Matrix4();
  let inspection={xray:false,explode:false,visible:{}},disposed=false;
  const chassis=e.fabrication.records.get('underbody').mount;
  const bases=new Map([e.parts.roof,e.engine,e.gearbox,chassis].map(o=>[o,o.position.clone()]));
  const subGroups={body:e.parts.band,cockpit:e.cockpit.group,engine:e.engine,drivetrain:e.gearbox,chassis,axles:e.fabrication.records.get('running_gear').mount};
  function update(snapshot,dt,view={}){
   if(disposed)return;dt=Math.max(0,Math.min(.25,dt||0));const p=snapshot.player||{},dash=snapshot.dash||{};
   const pose=response.update(dt,p),bodyPose={pitch:pose.pitch,roll:pose.roll*lateral,heave:pose.heave+(p.roadHeave||0)};
   e.set('cutaway',inspection.xray||inspection.visible.body===false);
   e.update(dt,{...snapshot,presentationPose:bodyPose,cabinLights:view.cabinLights});
    e.driverSeat.visible=!['cockpit','dash'].includes(view.camera);if(e.driver)e.driver.setFirstPerson(['cockpit','dash'].includes(view.camera));
   for(const w of wheelStates){
    const side=w.side*lateral,corner=(w.front?0:2)+(side>0?1:0),radius=.52175;
    const deflect=Math.max(0,Math.min(radius*.25,(p.tireDeflection||[])[corner]||0));
    w.wheel.position.y=radius-deflect+((p.roadWheelHeight||[])[corner]||0);
    w.wheel.scale.y=(radius-deflect)/radius;w.wheel.scale.x=1+Math.max(0,Math.min(.12,(p.tireBulge||[])[corner]||0));
    // Same tyre radius as the simulated Tourismo; both inner duals roll too.
    const omega=w.front?(p.wSpinF??p.wRoll??0):(p.wSpin??p.wRoll??0);
    w.angle=(w.angle-omega*dt*w.side)%(Math.PI*2);w.spin.rotation.x=w.angle;
    // The authoritative steering angle is radians, not a normalized pedal.
    const delta=Math.max(-.516876,Math.min(.516876,p.steer||0))*lateral,wb=p.wb||6.09;
    const front=Math.abs(delta)<1e-6?0:Math.sign(delta)*Math.atan(wb/(wb/Math.tan(Math.abs(delta))-Math.sign(delta)*w.side*1.13));
    w.wheel.rotation.y=-w.side*Math.PI/2+(w.front?front:0); // fixed tag at road speed
   }
   // Brake carriers stay on the wheel ends; rotors and nut covers roll,
   // but the calipers do not. Keep steering and road-height offsets matched.
   const kit=e.fabrication.records.get('running_gear').live;
   kit.update({steering:(p.steer||0)*lateral/.516876,driving:true});
   for(let i=0;i<kit.slots.length;i++){
    const slot=kit.slots[i],w=wheelStates.find(w=>w.wheel.userData.axle===slot.role&&w.side===slot.side),side=slot.side*lateral,corner=(slot.role==='front'?0:2)+(side>0?1:0);
    const dy=((p.roadWheelHeight||[])[corner]||0)-Math.max(0,Math.min(.52175*.25,(p.tireDeflection||[])[corner]||0));
    for(const mesh of [kit.rotors,kit.calipers,kit.carriers,kit.locks]){mesh.getMatrixAt(i,matrix);matrix.elements[13]+=dy;if(mesh===kit.rotors)matrix.multiply(rotation.makeRotationX(w.angle));mesh.setMatrixAt(i,matrix);}
    for(let j=0;j<2;j++){kit.guidePins.getMatrixAt(i*2+j,matrix);matrix.elements[13]+=dy;kit.guidePins.setMatrixAt(i*2+j,matrix);}
    kit.locks.getMatrixAt(i,matrix);
    for(let n=0;n<10;n++){const a=n*Math.PI/5+w.angle;capPose.position.set(.207,Math.cos(a)*.52175*.25,Math.sin(a)*.52175*.25);capPose.updateMatrix();capMatrix.multiplyMatrices(matrix,capPose.matrix);kit.caps.setMatrixAt(i*10+n,capMatrix);}
   }
   for(const mesh of [kit.rotors,kit.calipers,kit.carriers,kit.locks,kit.guidePins,kit.caps])mesh.instanceMatrix.needsUpdate=true;
   wheelStates.forEach(w=>{w.wheel.visible=inspection.visible.axles!==false;});
   for(const [key,obj]of Object.entries(subGroups))if(key!=='body')obj.visible=inspection.visible[key]!==false;
   for(const [obj,base]of bases)obj.position.copy(base);
   if(inspection.explode){e.parts.roof.position.y+=1.1;e.engine.position.x-=1.5;e.gearbox.position.y-=.35;chassis.position.y-=.25;}
   e.group.userData.liveTelemetry={speed:dash.speed||0,rpm:dash.rpm||0,gear:dash.gear||0,engineLoad:p.engineLoad||0};
  }
  function camera(mode,look=0,navigation=null){
   const eyes={cockpit:[3.70,2.12,-.54],dash:[3.92,2.02,-.54],cabin:[2.70,2.30,0]},looks={cockpit:[8,1.98,-.54],dash:[4.95,1.68,-.54],cabin:[-5.5,2.20,0]};
   if(navigation&&eyes[mode]){e.group.updateWorldMatrix(true,true);const points=navigation.points(T);return {eye:e.ride.payload.localToWorld(points.eye),look:e.ride.payload.localToWorld(points.look)};}
   if(!eyes[mode])return null;if(mode==='cockpit')looks.cockpit[2]-=Math.tan(Math.max(-1,Math.min(1,look)))*4;e.group.updateWorldMatrix(true,true);
   const point=p=>e.ride.payload.localToWorld(new T.Vector3(p[0],p[1],p[2]));return {eye:point(eyes[mode]),look:point(looks[mode])};
  }
  function inspect(visible,xray,explode){inspection={visible:{...visible},xray:!!xray,explode:!!explode};}
  function dispose(){disposed=true;const geometries=new Set(),materials=new Set(),textures=new Set();e.group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
  const api={experience:e,group,update,camera,inspect,dispose,wheelStates,response,subGroups};return api;
 }
 const api={create};root.AuraCoachDrive=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
