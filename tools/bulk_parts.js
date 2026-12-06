/* Bulk planning only. No OEM BOM, stock mutation or manufacturing certification. */
(function(root){
 'use strict';
 const sources={
  mercedes:{label:'Mercedes-Benz · Tourismo technical facts',url:'https://www.mercedes-benz-bus.com/int/en/models/tourismo-rhd/facts-tourismo-rhd.pdf'},
  scania:{label:'Scania UK · Touring 13.7 m · April 2024',url:'https://www.scania.com/content/dam/www/market/uk/pdf-files/Scania_Touring_13.7_Spec_Sheet_April_24.pdf'},
  man:{label:'MAN MEA · current technical specifications',url:'https://www.man.eu/mea/en/bus/coaches/the-man-lion_s-coach/technology-and-specifications/man-lion_s-coach-technical-data.html'}
 };
 const profiles={
  mercedes_tourismo:{name:'Tourismo M/3 · 13.115 m',source:'mercedes',max:59,tyre:'295/80 R22.5',radius:0.52175,layouts:[{id:'standard',label:'55 · standard passenger seats',seats:55},{id:'maximum',label:'59 · published capacity study',seats:59}],note:'55 standard seats; published maximum passenger capacity 59. The 59-place option is quantity planning, not a verified seating drawing. Driver separate.'},
  scania_touring:{name:'Scania Touring HD · 13.7 m · UK 2024',source:'scania',max:59,tyre:'315/80 R22.5',radius:0.53775,layouts:[{id:'standard',label:'59 · passengers + courier',seats:59,courier:1},{id:'accessible',label:'55 · passengers + wheelchair space',seats:55,courier:1,wheelchair:1}],note:'UK April 2024 sheet: 59 + courier or 55 + wheelchair. Courier retained as a planning assumption in the accessible variant; confirm its actual layout. Driver separate. Other markets differ.'},
  man_lions_coach:{name:'MAN Lion’s Coach C · three axles · 13.4 m',source:'man',max:57,tyre:null,radius:0.522,layouts:[{id:'standard',label:'57 · published maximum study',seats:57}],note:'Current MAN MEA page lists 57 maximum for the three-axle C, not 59 (two-axle C) or 61 (13.9 m L). Earlier launch figures differ. Tyre specification not verified in this source.'}
 };
 const disclaimer='Planning estimate only. Not a complete OEM bill of materials, approved seating layout, stock reservation, production run or road-legal capacity. Axle loads, exits, access, belts, anchorages and market approval still require validation.';
 function plan(vehicleId,layoutId,quantity){
  if(!Object.hasOwn(profiles,vehicleId))throw new Error('Unknown vehicle profile');
  const p=profiles[vehicleId],layout=p.layouts.find(l=>l.id===layoutId);
  if(!layout)throw new Error('Unknown seating configuration');
  if(!Number.isInteger(quantity)||quantity<1||quantity>100)throw new Error('Batch must be a whole number from 1 to 100');
  const parts=[
   ['passenger_seat','Passenger seat assemblies',layout.seats,'Published seat/capacity count; maximum layouts not fit-validated'],
   ['driver_seat','Driver seat assembly',1,'Planning allowance; excluded from passenger total'],
   ['courier_seat','Courier seat assembly',layout.courier||0,'Published for Scania 59-seat version; accessible retention assumed'],
   ['axle_set','Three-station axle sets',1,'One front + one drive + one tag; not interchangeable across brands'],
   ['wheel_end','Wheel-end brake assemblies',6,'Derived: two wheel ends per axle × three axles'],
   ['tyre','Road tyres (excludes spare)',8,'Assumed: two front + four dual-drive + two tag; confirm build'],
   ['spare','Spare wheel and tyre',1,vehicleId==='scania_touring'?'Spare listed in UK source':'Planning allowance; mounting and fit unverified'],
   ['engine','Engine assemblies',1,'One per coach; rating and model year require build matching'],
   ['gearbox','Transmission assemblies',1,'One per coach; variant-specific, no compatibility approval'],
   ['cooling','Cooling-pack assemblies',1,'Conceptual kit allowance, not the number of heat exchangers'],
   ['door','Passenger door assemblies',2,'Two-door planning configuration; actual hardware unverified'],
   ['harness','Electrical / pneumatic kits',1,'Conceptual complete-vehicle kit; lengths and fittings unknown']
  ].filter(r=>r[2]>0).map(([id,label,perVehicle,basis])=>({id,label,perVehicle,total:perVehicle*quantity,basis}));
  return {schema:'aurafleet.bulk_parts_plan/1',researchDate:'2026-12-06',vehicleId,model:p.name,layoutId,quantity,passengerSeatsPerVehicle:layout.seats,passengerSeatsTotal:layout.seats*quantity,publishedMaximum:p.max,wheelchairSpacesPerVehicle:layout.wheelchair||0,tyre:p.tyre||'Unverified',source:sources[p.source],note:p.note,disclaimer,parts};
 }
 // A detached generic disc-brake study: annular friction faces, ventilated
 // gap, bell, bolt circle, pads and caliper. Dimensions are illustrative.
 function buildBrakeStudy(T,m){
  const group=new T.Group(),rotor=new T.Group(),caliper=new T.Group();
  group.userData={type:'bulkBrakeStudy',visualOnly:true,dimensions:'illustrative'};
  const ring=new T.Shape();ring.absarc(0,0,0.22,0,Math.PI*2,false);
  const hole=new T.Path();hole.absarc(0,0,0.115,0,Math.PI*2,true);ring.holes.push(hole);
  const geo=new T.ExtrudeGeometry(ring,{depth:0.014,bevelEnabled:false,curveSegments:32});
  for(const z of [-0.033,0.019]){const face=new T.Mesh(geo,m.alloy);face.position.z=z;rotor.add(face);}
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,v=new T.Mesh(new T.BoxGeometry(0.085,0.008,0.038),m.engineBlock);
   v.position.set(Math.cos(a)*0.165,Math.sin(a)*0.165,0);v.rotation.z=a;rotor.add(v);
  }
  const bell=new T.Mesh(new T.CylinderGeometry(0.114,0.114,0.11,32),m.engineBlock);bell.rotation.x=Math.PI/2;bell.position.z=-0.035;rotor.add(bell);
  for(let i=0;i<10;i++){const a=i*Math.PI/5,b=new T.Mesh(new T.CylinderGeometry(0.012,0.012,0.022,6),m.chrome);b.rotation.x=Math.PI/2;b.position.set(Math.cos(a)*0.085,Math.sin(a)*0.085,0.03);rotor.add(b);}
  for(const z of [-0.064,0.064]){const pad=new T.Mesh(new T.BoxGeometry(0.095,0.17,0.022),m.rubber);pad.position.set(0.175,0,z);caliper.add(pad);}
  for(const z of [-0.10,0.10]){const side=new T.Mesh(new T.BoxGeometry(0.12,0.22,0.05),m.engineAlu);side.position.set(0.205,0,z);caliper.add(side);}
  const bridge=new T.Mesh(new T.BoxGeometry(0.06,0.22,0.25),m.engineAlu);bridge.position.x=0.29;caliper.add(bridge);
  group.add(rotor,caliper);
  return {group,setExploded(on){caliper.position.x=on?0.28:0;rotor.position.z=on?-0.10:0;}};
 }
 function createStudy(T,P){
  const group=new T.Group(),m=P.makeMaterials(T,{clearcoat:true}),targets={},brakes=[];
  group.userData={type:'bulkPartsSample',visualOnly:true,notFullBatch:true};
  function platform(x,z,w,d){const b=new T.Mesh(new T.BoxGeometry(w,0.2,d),m.engineBlock);b.position.set(x,0.1,z);group.add(b);}
  platform(0,0,3.5,2.4);platform(5,0,3.5,2.4);platform(0,4,3.5,2.4);platform(5,4,3.5,2.4);
  for(let i=0;i<6;i++){const b=buildBrakeStudy(T,m);b.group.position.set(-1+i%3,0.65,Math.floor(i/3)*0.85-0.4);group.add(b.group);brakes.push(b);}
  for(let i=0;i<4;i++){const seat=P.buildSeat(T,m);seat.position.set(4.3+Math.floor(i/2)*1.1,0.2,(i%2)*1.1-0.55);group.add(seat);}
  const wheels=[];
  for(let i=0;i<4;i++){const wheel=P.buildWheel(T,m,{r:0.52175}).group;wheel.position.set(-1.1+i*0.73,0.722,4);group.add(wheel);wheels.push(wheel);}
  const cooling=P.buildRadiatorPack(T,m);cooling.position.set(5,0.65,4);group.add(cooling);
  targets.brakes=[0,0.65,0];targets.seats=[5,0.8,0];targets.tyres=[0,0.75,4];targets.cooling=[5,0.8,4];
  return {group,targets,brakes,setExploded(on){brakes.forEach(b=>b.setExploded(on));},setTyreRadius(r){wheels.forEach(w=>{w.scale.setScalar(r/0.52175);w.position.y=0.2+r;});}};
 }
 const api={profiles,sources,disclaimer,plan,buildBrakeStudy,createStudy};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraBulkParts=api;
})(typeof globalThis!=='undefined'?globalThis:this);
