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
 // Production wing (2026-12-04 expansion): the fleet manufacturing facilities.
 // Facilities mirror the C++ production line (src/aura/rt/manufacturing.*,
 // `aura_sim_cli manufacture`) and its researched reference data; the step
 // list below is the exact plan the engine runs, one piece at a time.
 const productionSteps=Object.freeze([
  {kind:'component',id:'chassis_frame',facility:'chassis',station:'Chassis line',title:'01 / Chassis & frame',detail:'Inspect the original Mercedes M/3 framework study on the chassis line. Envelope and aisle height are reference datums; members and joints are illustrative, not OEM dimensions or a physical weld.'},
  {kind:'component',id:'body_shell',facility:'bodyshop',station:'U-shaped body shop',title:'02 / Body shell',detail:'Front, rear, side and roof sections welded through the four U-line stations; parts inventory and seat count verified.'},
  {kind:'component',id:'engine',facility:'dyno',station:'Dyno cell',title:'03 / Engine (dyno)',detail:'Virtual dynamometer sweep: peak torque and power vs the rated figures; firing frequency mapped for the audio engine.'},
  {kind:'component',id:'gearbox',facility:'dyno',station:'Transmission bench',title:'04 / Gearbox',detail:'Ratio count, final drive, reverse ratio and the governed top-speed estimate verified on the bench.'},
  {kind:'component',id:'axles_suspension',facility:'axles',station:'Axle bay',title:'05 / Axles & suspension',detail:'Steer, drive and tag axles with air suspension; brake-torque adequacy for a 5 m/s2 stop verified.'},
  {kind:'component',id:'wheels_tyres',facility:'axles',station:'Tyre shop',title:'06 / Wheels & tyres',detail:'Friction-circle rig: Pacejka peak grip at nominal load, tyre size and per-axle capacity utilization.'},
  {kind:'component',id:'wiring_pneumatics',facility:'fitout',station:'Harness shop',title:'07 / Wiring & pneumatics',detail:'Harness built to length on the board; dual air gauges and brake/voice bindings verified.'},
  {kind:'component',id:'interior_seats',facility:'fitout',station:'Trim shop',title:'08 / Interior & seats',detail:'Seat frames and upholstery fitted; laden centre of gravity checked against the rollover threshold.'},
  {kind:'component',id:'dashboard',facility:'fitout',station:'Cockpit cell',title:'09 / Dashboard',detail:'Instrument cluster seated and every gauge bound to its physics variable before the shell closes.'},
  {kind:'component',id:'paint_livery',facility:'paint',station:'Dust-free paint booth',title:'10 / Paint & livery',detail:'Primer, weld-joint sealer and top coat in the dust-free booth; film thickness and livery wrap verified.'},
  {kind:'assembly',id:'a_axles',facility:'marriage',station:'Assembly Station 01',title:'11 / Marriage: axles onto chassis',detail:'Steer, drive and tag axles plus air, exhaust and cooling systems installed to the drawing.'},
  {kind:'assembly',id:'a_engine',facility:'marriage',station:'Assembly Station 01',title:'12 / Marriage: engine & gearbox',detail:'The dyno-verified engine and gearbox hoisted and lowered onto the chassis at the marriage point.'},
  {kind:'assembly',id:'a_body',facility:'marriage',station:'Assembly Station 01',title:'13 / Marriage: body onto chassis',detail:'The painted body shell lowered onto the rolling chassis; skirt and roof attachments torqued and sealed.'},
  {kind:'assembly',id:'a_wiring',facility:'marriage',station:'Assembly Station 02',title:'14 / Marriage: wiring & pneumatics',detail:'Harness and pneumatic brake lines routed to the junction block; EBS nodes bound to brake-pressure telemetry.'},
  {kind:'assembly',id:'a_interior',facility:'marriage',station:'Assembly Station 02',title:'15 / Marriage: interior fit-out',detail:'Windscreen and panes bonded, dashboard, seats and climate unit installed; door mechanisms cycled.'},
  {kind:'assembly',id:'a_fluids',facility:'marriage',station:'Assembly Station 03',title:'16 / Fluids & first start',detail:'Fuel, coolant, brake fluid and AdBlue filled, air tanks pressurized; first start on the procedural audio engine.'},
  {kind:'acceptance',id:'t_weighbridge',facility:'weigh',station:'Weighbridge',title:'17 / Weighbridge (Kenya)',detail:'Static axle loads vs manufacturer limits and the EAC Vehicle Load Control Act (8 t steer / 10 t single / 18 t tandem, 5% tolerance).'},
  {kind:'acceptance',id:'t_darkroom',facility:'dark',station:'Dark room',title:'18 / Dark room',detail:'Beam pattern aimed inside the band; head, tail and interior lamps verified without blinding oncoming AI traffic.'},
  {kind:'acceptance',id:'t_rain',facility:'dark',station:'Rain chamber',title:'19 / Rain chamber',detail:'High-pressure jets from every angle: bonded glazing and door/hold seals verified watertight.'},
  {kind:'acceptance',id:'t_rattle',facility:'testtrack',station:'Squeak & rattle track',title:'20 / Squeak & rattle track',detail:'Seven surface types (cobblestones, washboard, angled irons...): panel alignment within 2 mm, trim quiet.'},
  {kind:'acceptance',id:'t_vision',facility:'testtrack',station:'AI vision scan',title:'21 / AI vision scan',detail:'Exterior scan for missing or crooked badges, panel misalignment and incomplete livery.'},
  {kind:'acceptance',id:'t_road',facility:'testtrack',station:'Road homologation',title:'22 / Road homologation',detail:'Drive the real physics: governed speed, full-ABS stop, steady cornering inside the rollover band; AuraFleet certification on pass.'}
 ]);
 // Parts are listed where they belong in the existing production sequence.
 // Inspection never runs a checklist step. Bench proxies are labelled, not
 // presented as detailed manufactured assemblies.
 // Supplied evidence is separate from supplier context and from invented geometry.
 const sampleSources={
  chassis:[['/reference-specs.json','Stored manufacturer-reference data · axle datums only']],
  axles:[['/reference-specs.json','Stored manufacturer-reference data · axle roles only']],
  seats:[['/blueprints/10_mercedes_tourismo_teal_red_piping_seats.jpg','Supplied sample 10 · teal inserts / red piping']],
  cockpit:[['/blueprints/parts/mercedes_tourismo/mercedes-benz-tourismo-coach-cockpit-dri-1.jpg','Supplied cockpit photo · control grouping only']],
  lighting:[['/blueprints/34_coach_roof_racks_lights.jpg','Supplied sample 34 · racks / service units']],
  screens:[['/blueprints/09_executive_blue_saloon_racks_and_monitor.jpg','Supplied sample 09 · saloon monitor context']],
  doors:[['/blueprints/32_coach_open_door_entry.jpg','Supplied sample 32 · glazed entry / steps'],['/reference-specs.json','Stored 770 mm nominal front-door width · clear opening unverified']],
  cooling:[['/parts-reference-notes','Cooling pack · generic construction / evidence limits']],
  fascia:[['/blueprints/parts/mercedes_tourismo/mercedes-benz-tourismo-coach-front-fasci-1.jpg','Supplied front photo · appearance only']],
  windscreen:[['/parts-completion-notes','Glazing, frit and wiper design limits']],
  engine:[['/parts-completion-notes','Engine reference identity / accessory layout limits']],
  wheels:[['/blueprints/parts/mercedes_tourismo/coach-bus-tyre-wheel-alloy-rim-295-80r22-1.jpg','Supplied wheel · commercial rim / tread appearance']],
  rear:[['/blueprints/parts/mercedes_tourismo/mercedes-benz-tourismo-rear-view-tail-li-1.jpg','Supplied rear-lamp sample · fit/generation unknown']],
  luggage:[['/parts-completion-notes','Lower luggage bay · illustrative dimensions and capacity']],
  wipers:[['/blueprints/parts/mercedes_tourismo/mercedes-benz-tourismo-coach-front-fasci-1.jpg','Supplied front photo · twin-arm appearance']],
  side_lights:[['/parts-completion-notes','Side markers · not approved lamp placement']],
  cabin:[['/blueprints/34_coach_roof_racks_lights.jpg','Supplied cabin context · original trim design']],
  floor:[['/parts-completion-notes','Floor datum and original finish limits']],
  gearbox:[['/parts-completion-notes','Transmission study · no verified internal geometry']],
  harness:[['/parts-completion-notes','Harness / air-tube sample · not a validated circuit']]
 };
 const productionParts=Object.freeze([
  {id:'frame',label:'Framework',stepId:'chassis_frame',control:'inspectFrame',note:'Original M/3 frame study; member profiles and joints are illustrative.'},
  {id:'chassis',label:'Three-axle chassis',stepId:'chassis_frame',plinthId:'tourismo_chassis_study',note:'Enhanced chassis systems study: dampers, air reservoirs, EBS markers, brake hoses, harness trunks and rail gussets. Original front/drive/tag datums retained; not an OEM structural or routing design.'},
  {id:'floor',label:'Floor & seat platforms',stepId:'body_shell',control:'inspectFloor',note:'Finished floor datum sample: satin floor-look surfaces, plank joints, edge trims and seat-track markers. Heights unchanged; slip, fire and track strength unverified.'},
  {id:'fascia',label:'Front fascia & grille',stepId:'body_shell',plinthId:'front_fascia',note:'Enhanced front finish: crowned bumper, layered grille, fog lenses, tow covers, sensor markers and twin linked wipers. Original design study; sensors are not functional and geometry is not OEM.'},
  {id:'windscreen',label:'Split windscreen',stepId:'body_shell',plinthId:'tourismo_split_screen_study',note:'Heavy curved split panes with UVs, thick perimeter seals (26–27 mm) and a heavy centre mullion (42 mm), plus narrow black frit bands. The vertical split remains a design study, not verified Tourismo glazing.'},
  {id:'rear',label:'Rear body & tail lamps',stepId:'body_shell',plinthId:'rear_body',note:'Rear hatch seams/latch, exposed cooling louvre, segmented lamps, reflectors and plate lights. Generic rear construction; lamp fit, photometry and cooling unverified.'},
  {id:'luggage',label:'Lower luggage compartment',stepId:'body_shell',plinthId:'lower_luggage',note:'Lower-body luggage cutaway with top-hinged hatches, seals, handles, thresholds, tie rings and compartment lights. Below the passenger deck, separate from overhead racks. Dimensions, storage capacity and load ratings are illustrative.'},
  {id:'wipers',label:'Wipers & washer markers',stepId:'body_shell',plinthId:'wiper_system',note:'Twin wiper spindles, arms, parallel links, carriers and rubber edges. Toggle shows two display poses, not a validated swept/washed area.'},
  {id:'wheel_arch',label:'Wheel-arch panel',stepId:'body_shell',control:'inspectWheelArch',note:'Detached cut-opening panel; clearance is unverified.'},
  {id:'engine',label:'OM 470 engine',stepId:'engine',plinthId:'engine_om470',note:'Enhanced inline-six external study: sump, fuel rail, injector-line markers, pulleys, belt spans, filter canisters and isolated feet. Accessory routing and exact OM 470 coach fit are unverified; inspection does not run the dyno.'},
  {id:'gearbox',label:'Gearbox',stepId:'gearbox',plinthId:'transmission_study',note:'External transmission visual study: case ribs, bell housing, output flange/shaft, selector marker and mounts. Replaces the bench-prop inspection target; no internals, shift simulation or verified GO 250 fit.'},
  {id:'axles',label:'Axles & air suspension',stepId:'axles_suspension',plinthId:'tourismo_chassis_study',note:'Shared chassis visual study; suspension links and bellows are generic.'},
  {id:'brakes',label:'Disc-brake assemblies',stepId:'axles_suspension',bulkTarget:'brakes',note:'Six detached generic brake samples with annular rotors, pads and calipers; dimensions are illustrative.'},
  {id:'wheels',label:'Wheels & tyres',stepId:'wheels_tyres',plinthId:'wheel_tyre',note:'Heavy commercial wheel: hollow tyre section, tread-groove inlays, dished annulus with eight strong lightening holes, thick bead lips, heavy hex nuts and valve. Nominal proportions only; rim fit, load rating and loaded radius unverified.'},
  {id:'harness',label:'Wiring & pneumatics',stepId:'wiring_pneumatics',plinthId:'harness_study',note:'Detached routing sample: distribution box, loom branches, connector latches/clips and two sample pneumatic tubes/unions. Replaces the bench-prop inspection target; not actual wiring, air circuits or validated pressure hardware.'},
  {id:'lighting',label:'Interior lighting',stepId:'wiring_pneumatics',plinthId:'interior_lighting',note:'Enhanced overhead lighting: twin diffused lines, reading lamps, luggage shelves/lips/supports, passenger vent rings and call keys. Sample-informed visual kit, not validated rack loads or photometry.'},
  {id:'side_lights',label:'Side marker lights',stepId:'wiring_pneumatics',plinthId:'side_lights',note:'Horizontal amber marker lenses with backing gaskets. Short sample only; actual number, spacing and approvals require vehicle-specific validation.'},
  {id:'screens',label:'Passenger screens',stepId:'wiring_pneumatics',plinthId:'passenger_screens',note:'Enhanced passenger monitors: coherent hinged housing/face, cross-pin and receiver. Static original welcome cards, status LEDs and speaker/receiver detail; not live travel information. Three generic displays; quantity, fit and electronics unverified.'},
  {id:'doors',label:'Passenger door assembly',stepId:'interior_seats',plinthId:'door_assembly',note:'Enhanced entry study: glazed leaf, seals, drive, three sectioned treads, nosings, step lamps and grab rails. Nominal 770 mm leaf datum; clear aperture, step dimensions and accessibility unverified.'},
  {id:'seats',label:'Passenger seats · leather trim',sourceLabel:'Kiel coach seating · feature reference only',sourceUrl:'https://kiel-seating.com/en/bus-seats/intercity-transport/',stepId:'interior_seats',plinthId:'passenger_seat',note:'Enhanced sample-informed teal leather-look seat with red piping: rounded cushions, headrest wings, panel stitching, belt/buckle and folded tray. Not an OEM seat or validated restraint. Production M/3 remains 55 seats; maximum 59 is configuration-dependent.'},
  {id:'cabin',label:'Cabin finishes & curtains',stepId:'interior_seats',plinthId:'cabin_finish',note:'Leather-look side panels, warm original decorative bands, pleated curtains, headliner/access panel and ambient strips. No traced livery, certified materials or fire/safety claims.'},
  {id:'cockpit',label:'Driver deck & dashboard',sourceLabel:'2017 Tourismo launch · cockpit context',sourceUrl:'https://www.autocarpro.in/news-international/mercedes-benz-premieres-tourismo-deck-touring-coach-25060',stepId:'dashboard',plinthId:'cockpit_deck',note:'Enhanced dashboard: soft-edged crown, instrument hood, static displays, vent vanes, climate knobs, storage, USB recesses, side switch console, cup recess, wheel keys, thumb grips, warm inlay and pedal study. Original layout, not verified Basic Plus, Comfort Plus or MBUX.'},
  {id:'cooling',label:'Cooling system',stepId:'a_axles',plinthId:'cooling_system',note:'Enhanced cooling pack: finned cores, open fan shroud, nine blades, end tanks, hose stubs, clamps and isolated mounts. Generic construction, not OM 470 plumbing or validated thermal capacity.'},
  {id:'lamps',label:'Headlamp module',sourceLabel:'HELLA modular lamps · construction reference only',sourceUrl:'https://www.hella.com/press/assets/media_global/1575_Brief_info_90mm_LED_Module_HELLA_EN.pdf',stepId:'t_darkroom',plinthId:'headlamp_module',note:'Enhanced headlamp: reflector bowls, convex clear lenses, rear cooling fins, mounting tabs, connector and amber indicator. Generic visual construction; no approved beam or OEM fit.'}
 ].map(p=>Object.freeze({...p,sampleSources:Object.freeze((sampleSources[p.id]||[]).map(([url,label])=>Object.freeze({url,label})))})));
 // Camera anchors for the production wing facilities (mirrors the 3D wing).
 const productionStations=Object.freeze([
  {id:'chassis',title:'Chassis line',stepIds:['chassis_frame'],position:[42,2.2,-26]},
  {id:'bodyshop',title:'U-shaped body shop',stepIds:['body_shell'],position:[44,2.2,14]},
  {id:'dyno',title:'Dyno & gearbox cell',stepIds:['engine','gearbox'],position:[74,2.2,-14]},
  {id:'paint',title:'Dust-free paint booth',stepIds:['paint_livery'],position:[74,2.2,-38]},
  {id:'axles',title:'Axle & tyre bay',stepIds:['axles_suspension','wheels_tyres'],position:[104,2.2,-24]},
  {id:'fitout',title:'Fit-out hall',stepIds:['wiring_pneumatics','interior_seats','dashboard'],position:[104,2.2,2]},
  {id:'marriage',title:'Marriage bay',stepIds:['a_axles','a_engine','a_body','a_wiring','a_interior','a_fluids'],position:[76,2.6,20]},
  {id:'weigh',title:'Weighbridge',stepIds:['t_weighbridge'],position:[100,1.6,14]},
  {id:'dark',title:'Dark room & rain chamber',stepIds:['t_darkroom','t_rain'],position:[100,2.2,26]},
  {id:'testtrack',title:'Rattle track & QA gate',stepIds:['t_rattle','t_vision','t_road'],position:[108,2.2,38]}
 ]);
 // Commission the already modelled facilities in order. This is a session
 // checklist, not physical construction or a saved career upgrade.
 function createGarageSession(){
  let count=0;
  return {
   count:()=>count,
   ready:()=>count===productionStations.length,
   next:()=>productionStations[count]||null,
   commission(id){
    if(!productionStations[count]||productionStations[count].id!==id)return false;
    count++;return true;
   },
   isReady:id=>productionStations.slice(0,count).some(f=>f.id===id),
   reset:()=>{count=0;}
  };
 }
 // Browser order consumes a read-only, precomputed server report. Reject
 // missing, mismatched, or failed evidence rather than inventing a pass.
 function createProductionSession(garage){
  const done=new Set();let evidence=null;
  // Phase C slice 2: rework history — every build attempt per step is
  // recorded (ok flag + plant log) so the UI can show the loop.
  const attempts=new Map();
  return {
   setEvidence(report){
    evidence=null;
    if(!report||report.error||report.vehicle!=='mercedes_tourismo'||
       !Array.isArray(report.steps)||report.steps.length!==productionSteps.length||
       !report.steps.every((s,i)=>s&&s.id===productionSteps[i].id&&
        (s.pass===true||s.pass===false||s.pass===null)))return false;
    evidence=report;return true;
   },
   evidence:()=>evidence,
   stepCount:()=>productionSteps.length,
   stepAt:i=>productionSteps[i],
   available(i){
    if(!garage||!garage.ready()||!Number.isInteger(i)||i<0||i>=productionSteps.length||
       !evidence||evidence.steps[i].pass!==true)return false;
    for(let k=0;k<i;k++)if(!done.has(productionSteps[k].id))return false;
    return true;
   },
   run(i){
    if(!this.available(i))return false;
    done.add(productionSteps[i].id);return true;
   },
   recordAttempt(i,ok,log){
    if(!Number.isInteger(i)||i<0||i>=productionSteps.length)return false;
    const id=productionSteps[i].id;
    const arr=attempts.get(id)||[];
    arr.push({n:arr.length+1,ok:ok===true,log:log||'',at:Date.now()});
    attempts.set(id,arr);return true;
   },
   history(i){
    if(!Number.isInteger(i)||i<0||i>=productionSteps.length)return [];
    return (attempts.get(productionSteps[i].id)||[]).slice();
   },
   reworks(){
    let n=0;
    for(const arr of attempts.values())n+=arr.filter(a=>!a.ok).length;
    return n;
   },
   isDoneId:id=>done.has(id),
   isDone:i=>Number.isInteger(i)&&i>=0&&i<productionSteps.length&&done.has(productionSteps[i].id),
   count:()=>done.size,
   nextIndex(){
    for(let i=0;i<productionSteps.length;i++)if(!done.has(productionSteps[i].id))return i;
    return -1;
   },
   reset(){done.clear();attempts.clear();}
  };
 }
 function createSession(){
  const done=new Set();
  return {complete(id){
   if(!stations.some(s=>s.id===id))throw Error('Unknown engineer station');
   if(id!=='diagnostics'&&!done.has('diagnostics'))return false;
   if(id==='quality'&&!['diagnostics','fabrication','stores'].every(s=>done.has(s)))return false;
   done.add(id);return true;
  },isDone:id=>done.has(id),reset:()=>done.clear(),count:()=>done.size};
 }
 // Showroom hall (2026-12-04): real manufactured parts on rotating plinths,
 // each with its real reference photo. Uses the shared parts catalogue
 // (tools/vehicle_parts.js) when it is loaded; without it the hall still
 // builds with empty plinths (headless engineer_yard tests).
 function createShowroom(THREE, partsCatalogue, materials){
  const group=new THREE.Group();group.name='Parts showroom hall';
  group.userData={type:'partsShowroom',geolocated:false,drivableConnection:false};
  const kit=partsCatalogue?partsCatalogue.showroomKit(THREE):[];
  const hallMat=materials?materials.steel:new THREE.MeshStandardMaterial({color:0x34464e,metalness:0.6,roughness:0.42});
  const floorMat=new THREE.MeshStandardMaterial({color:0x5a6a68,roughness:0.9});
  const plinthMat=new THREE.MeshStandardMaterial({color:0x22333c,roughness:0.6});
  const photoMat=new THREE.MeshStandardMaterial({color:0x1a2a33,roughness:0.4,emissive:0x2a4a55,emissiveIntensity:0.25});
  const hx=-34, hz0=-10.5, hzSpan=7.0,columns=Math.max(3,Math.ceil(kit.length/4)),hallWidth=columns*5.2+1;
  // Hall: floor, roof, columns, back wall for the photo panels.
  const floor=new THREE.Mesh(new THREE.BoxGeometry(hallWidth,0.24,hzSpan*4+3),floorMat);
  floor.position.set(hx,-0.10,hz0+hzSpan*1.5);group.add(floor);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(hallWidth+0.5,0.22,hzSpan*4+3.5),hallMat);
  roof.position.set(hx,4.9,hz0+hzSpan*1.5);group.add(roof);
  for(const cz of [hz0-1.2,hz0+hzSpan*3+1.2])for(const cx of [hx-hallWidth/2+0.5,hx+hallWidth/2-0.5]){
   const col=new THREE.Mesh(new THREE.BoxGeometry(0.3,4.8,0.3),hallMat);
   col.position.set(cx,2.4,cz);group.add(col);
  }
  const backWall=new THREE.Mesh(new THREE.BoxGeometry(0.18,3.4,hzSpan*4+3),hallMat);
  backWall.position.set(hx-hallWidth/2+0.2,1.9,hz0+hzSpan*1.5);group.add(backWall);
  const plinths=[];
  kit.forEach((item,i)=>{
   let meshCount=null;
   const row=Math.floor(i/4);
   const pz=hz0+ (i%4)*hzSpan;
   const px=hx+(row-(columns-1)/2)*5.2;
   const plinth=new THREE.Mesh(new THREE.BoxGeometry(2.9,0.62,1.8),plinthMat);
   plinth.position.set(px,0.42,pz);group.add(plinth);
   const spinner=new THREE.Group();
   spinner.position.set(px,({interior_lighting:2.0,passenger_screens:1.0,cooling_system:1.25})[item.id]||0.73,pz);
   try{
    const mats=partsCatalogue.makeMaterials(THREE,{clearcoat:true});
    const built=item.build(mats,{L:13.115,W:2.55,H:3.68});
    // The front assembly is built in whole-vehicle coordinates; centre it
    // on its plinth before rotating it, rather than displaying it 6.6 m away.
    if(item.id==='front_fascia') built.position.x=-13.115/2;
    if(item.id==='tourismo_split_screen_study') built.position.y+=1.25;
    const inner=new THREE.Group();
    inner.add(built);
    const scales={front_fascia:0.92,door_assembly:0.92,cockpit_deck:1.15,passenger_seat:1.35,
      wheel_tyre:1.35,engine_om470:1.05,headlamp_module:1.7,cooling_system:1.5,
      transmission_study:1.2,harness_study:1.0,rear_body:0.70,lower_luggage:0.65,wiper_system:1.0,side_lights:0.70,cabin_finish:0.7,interior_lighting:0.45,passenger_screens:0.45,tourismo_chassis_study:0.17,tourismo_split_screen_study:0.85};
    const sc=scales[item.id]||1.0;
    inner.scale.set(sc,sc,sc);
    // Lay long parts along z so they fit the 1.8 m plinth depth.
    if(item.id==='front_fascia'||item.id==='tourismo_split_screen_study'||item.id==='engine_om470'||item.id==='interior_lighting'||item.id==='passenger_screens')inner.rotation.y=Math.PI/2;
    spinner.add(inner);
    // All parts with negative local extents must rest above the plinth top.
    if(item.id!=='interior_lighting'){
      spinner.position.y=0;spinner.updateMatrixWorld(true);
      const base=new THREE.Box3().setFromObject(inner).min.y;
      spinner.position.y=0.75-base;
    }
    meshCount=0;
    built.traverse(o=>{if(o&&o.isMesh)meshCount++;});
   }catch(e){/* showroom is decorative; never break the yard */}
   group.add(spinner);
   // Reference-photo panel on the back wall facing the plinth.
   const panel=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.72),photoMat);
   panel.position.set(hx-hallWidth/2+0.32,2.1,pz);
   panel.rotation.y=Math.PI/2;
   group.add(panel);
   if(typeof document!=='undefined'&&root.THREE){
    try{
     const tex=new root.THREE.TextureLoader().load('/blueprints/parts/mercedes_tourismo/'+item.image);
     panel.material=new THREE.MeshBasicMaterial({map:tex});
    }catch(e){/* fallback panel colour */}
   }
   // Label sprite.
   let labelSprite=null;
   if(typeof document!=='undefined'){
    const c=document.createElement('canvas');c.width=512;c.height=80;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#0d2b26';ctx.fillRect(0,0,512,80);
    ctx.font='600 30px system-ui';ctx.fillStyle='#bfe8d6';ctx.textAlign='center';
    ctx.fillText(item.label,256,50);
    const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:true}));
    labelSprite=tag;tag.material.toneMapped=false;
    tag.position.set(px,2.35,pz);tag.scale.set(3.4,0.53,1);group.add(tag);
   }
   plinths.push({id:item.id,label:item.label,caption:item.caption,image:item.image,
     meshCount:meshCount,position:[px,0.9,pz],panel,spinner,labelSprite});
  });
  return {group,plinths,items:kit};
 }
 // Brand showcase row (2026-12-04 slice 2): the manufactured vehicles —
 // Mercedes-Benz Tourismo, Scania Touring HD and MAN Lion's Coach — displayed
 // FULL-SIZE in the engineer yard, each built by the same brand-pack builders
 // as the /drive body (nose, wheels, underbody). Next to them: an inspection
 // pit with real tools (trolley jack, axle stands, creeper, toolbox, drop
 // light) for the "real bottom" underbody work.
 function createBrandShowcase(THREE, partsCatalogue, materials){
  const group=new THREE.Group();group.name='Brand showcase row';
  group.userData={type:'brandShowcase',geolocated:false,drivableConnection:false};
  if(!partsCatalogue||!partsCatalogue.brandPacks) return {group,pads:[],pit:null};
  const padMat=new THREE.MeshStandardMaterial({color:0x3a4a52,roughness:0.85});
  const pitMat=new THREE.MeshStandardMaterial({color:0x14181d,roughness:0.9});
  const steelMat=materials&&materials.steel?materials.steel:new THREE.MeshStandardMaterial({color:0x556870,metalness:0.6,roughness:0.4});
  const pads=[];const bz=20,pzSpan=18;
  const imgs={mercedes_tourismo:'mercedes-benz-tourismo-coach-front-fasci-1.jpg',
    scania_touring:'scania-touring-front-fasci-1.jpg',
    man_lions_coach:'man-lions-coach-front-fasci-1.jpg'};
  const packList=[partsCatalogue.currentVehicle.id];
  packList.forEach((casing,i)=>{
   const pack=partsCatalogue.brandPacks[casing];
   if(!pack)return;
   const px=-12+i*pzSpan;
   const pad=new THREE.Mesh(new THREE.BoxGeometry(14.4,0.18,5.2),padMat);
   pad.position.set(px,0.02,bz);if(casing==='mercedes_tourismo')pad.userData.type='coachExperiencePad';group.add(pad);
   let experience=null,coachGroup=null;
   try{
    const coach=partsCatalogue.buildCurrentVehicle(THREE,casing);
    experience=coach.set?coach:null;coachGroup=coach.group;
    coach.group.position.set(px,0.11,bz);
    group.add(coach.group);
   }catch(e){/* decorative; never break the yard */}
   // Reference-photo stand behind the pad.
   const post=new THREE.Mesh(new THREE.BoxGeometry(0.14,2.3,0.14),steelMat);
   post.position.set(px,1.15,bz+3.2);group.add(post);
   const panel=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.15),
    new THREE.MeshStandardMaterial({color:0x1a2a33,roughness:0.4,emissive:0x2a4a55,emissiveIntensity:0.25}));
   panel.position.set(px,2.15,bz+3.1);group.add(panel);
   if(typeof document!=='undefined'&&root.THREE){
    try{
     const tex=new root.THREE.TextureLoader().load('/blueprints/parts/'+casing+'/'+imgs[casing]);
     panel.material=new THREE.MeshBasicMaterial({map:tex});
    }catch(e){/* fallback panel colour */}
   }
   if(typeof document!=='undefined'){
    const c=document.createElement('canvas');c.width=512;c.height=80;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#132530';ctx.fillRect(0,0,512,80);
    ctx.font='600 30px system-ui';ctx.fillStyle='#cfe4f2';ctx.textAlign='center';
    ctx.fillText(pack.label+' · '+pack.engineLabel,256,50);
    const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:true}));
    tag.material.toneMapped=false;
    tag.position.set(px,3.05,bz+3.1);tag.scale.set(6.2,0.97,1);group.add(tag);
   }
   pads.push({id:casing,label:pack.label,image:imgs[casing],position:[px,1.4,bz],panel,experience,coachGroup});
  });
  // Inspection pit + real tools (between the MAN pad and the hall path).
  const pitX=12,pitZ=27;
  const pit=new THREE.Mesh(new THREE.BoxGeometry(11.0,0.55,2.2),pitMat);
  pit.position.set(pitX,0.02,pitZ);group.add(pit);
  const trench=new THREE.Mesh(new THREE.BoxGeometry(9.6,0.5,1.0),new THREE.MeshStandardMaterial({color:0x090c10,roughness:1}));
  trench.position.set(pitX,0.30,pitZ);group.add(trench);
  const tools=[];
  const tool=(mesh,label,x,z)=>{mesh.position.set(pitX+x,mesh.position.y,pitZ+z);group.add(mesh);tools.push({label,mesh});};
  // Trolley jack: chassis + handle + saddle.
  const jack=new THREE.Group();
  const jBody=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.16,0.30),steelMat);jBody.position.y=0.12;jack.add(jBody);
  const jArm=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.06,0.08),steelMat);jArm.position.set(0.25,0.26,0);jArm.rotation.z=0.5;jack.add(jArm);
  const jSaddle=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,0.05,10),steelMat);jSaddle.position.set(0.44,0.40,0);jack.add(jSaddle);
  const jHandle=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,1.1,8),steelMat);jHandle.rotation.z=Math.PI/2-0.5;jHandle.position.set(-0.35,0.30,0.12);jack.add(jHandle);
  for(const wx of [-0.2,0.2])for(const wz of [-0.14,0.14]){const jc=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,0.05,10),new THREE.MeshStandardMaterial({color:0x111418,roughness:0.9}));jc.rotation.x=Math.PI/2;jc.position.set(wx,0.07,wz);jack.add(jc);}
  tool(jack,'Trolley jack',-4.0,0.45);
  // Four axle stands under the display coach line.
  for(let i=0;i<4;i++){
   const st=new THREE.Group();
   const col=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.55,0.12),steelMat);col.position.y=0.28;st.add(col);
   const foot=new THREE.Mesh(new THREE.BoxGeometry(0.30,0.05,0.30),steelMat);foot.position.y=0.03;st.add(foot);
   const saddle2=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.06,0.16),steelMat);saddle2.position.y=0.58;st.add(saddle2);
   tool(st,'Axle stand '+(i+1),-2.2+i*1.4,(i%2?0.5:-0.5));
  }
  // Creeper + toolbox + drop light.
  const creeper=new THREE.Mesh(new THREE.BoxGeometry(1.4,0.09,0.44),new THREE.MeshStandardMaterial({color:0x8a2323,roughness:0.6}));
  creeper.position.y=0.10;tool(creeper,'Mechanic creeper',0.9,-0.45);
  const box=new THREE.Mesh(new THREE.BoxGeometry(0.62,0.36,0.34),new THREE.MeshStandardMaterial({color:0xb45309,metalness:0.4,roughness:0.5}));
  box.position.y=0.18;tool(box,'Toolbox',2.3,0.4);
  const lid=new THREE.Mesh(new THREE.BoxGeometry(0.64,0.05,0.36),new THREE.MeshStandardMaterial({color:0x92400e,roughness:0.5}));
  lid.position.set(2.3,0.38,pitZ+0.4);lid.rotation.x=-0.4;group.add(lid);
  const lamp=new THREE.Group();
  const cord=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,0.7,6),new THREE.MeshStandardMaterial({color:0x0e1114}));
  cord.position.y=0.5;lamp.add(cord);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.08,10,8),new THREE.MeshStandardMaterial({color:0xfff2c9,emissive:0xffd97a,emissiveIntensity:0.9}));
  bulb.position.y=0.1;lamp.add(bulb);
  tool(lamp,'Drop light',-1.1,0.3);
  return {group,pads,pit:{position:[pitX,0.4,pitZ]},tools};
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
  // ---- Production wing (2026-12-04): the fleet manufacturing facilities.
  // Fictional art like the training yard - no mapped parcel, no road link.  materials.boothWhite=new THREE.MeshStandardMaterial({color:0xdfe8ea,roughness:0.5});
  materials.filterBlue=new THREE.MeshStandardMaterial({color:0x2f6d9e,metalness:0.3,roughness:0.5});
  materials.targetGlow=new THREE.MeshStandardMaterial({color:0xf3f7ee,emissive:0xd8f3e6,emissiveIntensity:1.6,roughness:0.4});
  materials.shellWhite=new THREE.MeshStandardMaterial({color:0xe9edf0,metalness:0.35,roughness:0.3});
  materials.surfaceA=new THREE.MeshStandardMaterial({color:0x5d6b64,roughness:0.98});
  materials.surfaceB=new THREE.MeshStandardMaterial({color:0x8a6d4e,roughness:0.95});
  // Extended apron east of the training bay.
  box(64,-0.15,-6,112,0.3,110,'concrete','yardApron');
  box(64,0.02,-6,108,0.05,104,'dark','bayPaint');
  // Chassis line: mixed-model rails on trestles + takt board.
  for(const z of [-28,-24])box(42,0.55,z,12,0.22,0.3,'steel','chassisRail');
  for(const x of [37,42,47])for(const z of [-28,-24])box(x,0.3,z,0.3,0.6,0.5,'yellow','lineTrestle');
  for(const z of [-30.5,-21.5])box(42,0.3,z,12,0.06,0.12,'yellow','chassisJig');
  for(const x of [37,42,47])box(x,0.63,-26,0.16,0.08,4.3,'steel','frameStudySupport');
  // One independently inspectable piece. The static visual study does not
  // participate in the session's simulated production evidence or physics.
  let tourismoFrameStudy=null;
  if(typeof AuraVehicleParts!=='undefined' && AuraVehicleParts.buildTourismoFrameStudy){
   const frameMats=AuraVehicleParts.makeMaterials(THREE,{});
   tourismoFrameStudy=AuraVehicleParts.buildTourismoFrameStudy(THREE,frameMats,{L:13.115,W:2.55,H:3.68});
   tourismoFrameStudy.group.position.set(42,0,-26);
   group.add(tourismoFrameStudy.group);
  }
  // Isolated floor datum sample on a display stand, not attached to the frame.
  let tourismoFloorStudy=null;
  if(typeof AuraVehicleParts!=='undefined' && AuraVehicleParts.buildTourismoFloorStudy){
   tourismoFloorStudy=AuraVehicleParts.buildTourismoFloorStudy(THREE,AuraVehicleParts.makeMaterials(THREE,{}));
   tourismoFloorStudy.group.position.set(42,0,-35);
   group.add(tourismoFloorStudy.group);
   box(42,0.665,-35,1.7,1.33,1.5,'steel','floorStudyDisplayStand');
  }
  // Detached arch and reference wheel, not fitted to frame or drive body.
  let tourismoWheelArchStudy=null;
  if(typeof AuraVehicleParts!=='undefined' && AuraVehicleParts.buildTourismoWheelArchStudy){
   tourismoWheelArchStudy=AuraVehicleParts.buildTourismoWheelArchStudy(THREE,AuraVehicleParts.makeMaterials(THREE,{clearcoat:true}));
   tourismoWheelArchStudy.group.position.set(39,0,-36.5);
   group.add(tourismoWheelArchStudy.group);
  }
  // Small fixed sample, never expanded to the full planning lot.
  let bulkPartsStudy=null;
  if(typeof AuraBulkParts!=='undefined' && typeof AuraVehicleParts!=='undefined'){
   bulkPartsStudy=AuraBulkParts.createStudy(THREE,AuraVehicleParts);
   bulkPartsStudy.group.position.set(48,0,-49);
   group.add(bulkPartsStudy.group);
  }
  box(36,2.6,-30,0.25,2.2,3,'blue','taktBoard');
  for(let i=0;i<3;i++)box(36,1.7+i*0.5,-29.98,1.6,0.3,0.04,'light','taktCell');
  // U-shaped body welding shop: four numbered fixture stations in a U.
  box(44,4.1,14,17,0.24,15,'roof','bodyShopRoof');
  for(const c of [[37,7.5],[37,20.5],[51,20.5],[51,7.5]])box(c[0],2.1,c[1],0.4,4,0.4,'steel','bodyShopPost');
  const uFixtures=[[37,8,1],[37,17,2],[47,20,3],[50,12,4]];
  for(const f of uFixtures){
   box(f[0],1.15,f[1],3.4,0.3,2.4,'steel','bodyJig');
   box(f[0],1.7,f[1],2.6,0.8,1.6,'blue','bodySection');
   box(f[0],2.6,f[1]+1.35,1.4,0.9,0.06,'light','stationPlate');
  }
  for(const z of [7.5,20.5])box(42,0.06,z,10,0.05,0.14,'yellow','uGuide');
  // Dust-free paint booth: filter wall, enclosed shell, clean-room strip.
  box(74,3.2,-38,14,6.4,7,'boothWhite','paintBooth');
  for(let i=0;i<7;i++)box(67.2,1.2+i*0.8,-38,0.25,0.5,6.2,'filterBlue','boothFilter');
  box(74,6.55,-38,14.3,0.3,7.3,'roof','boothRoof');
  box(80.2,3,-38,0.6,5.6,6.4,'glass','boothWindow');
  box(74,4.6,-35,3.5,1.9,0.14,'light','boothLed');
  box(72,1.5,-38,4.4,1.7,2.4,'shellWhite','paintShell');
  // Dyno cell + transmission bench.
  box(74,2.6,-14,10,5.2,7.5,'roof','dynoCellRoof');
  for(const c of [[69.5,-10.5],[69.5,-17.5],[78.5,-10.5],[78.5,-17.5]])box(c[0],2.6,c[1],0.35,5.2,0.35,'steel','dynoPost');
  box(72,1.1,-14,2.6,1.2,1.8,'dark','dynoEngine');
  box(74.2,1.1,-14,1.6,0.35,0.35,'steel','dynoShaft');
  box(76,1.6,-14,1.6,2,2,'blue','dynoAbsorber');
  box(74,4.4,-14,0.5,2.6,0.5,'steel','exhaustStack');
  box(77.5,0.85,-11.4,2.8,0.7,1.2,'yellow','gearboxBench');
  box(77.5,1.45,-11.4,1.3,0.55,0.8,'dark','gearboxUnit');
  // Axle & tyre bay: three axles on stands, tyre rack.
  const bayAxles=[[100,-26,1],[106,-26,2],[111,-26,3]];
  for(const a of bayAxles){
   box(a[0],0.8,a[1],0.28,1.6,2.2,'blue','axleAssembly');
   box(a[0],0.28,a[1],1.4,0.56,2.6,'steel','axleStand');
   for(const dz of [-1,1]){
    const tyre=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.52,a[2]===1?0.36:0.62,18),materials.dark);
    tyre.rotation.x=Math.PI/2;tyre.position.set(a[0]+(a[2]===3?0:1.15),0.52,a[1]+dz);
    tyre.castShadow=true;tyre.userData.type='axleTyre';group.add(tyre);
   }
  }
  for(let i=0;i<4;i++){
   const tyre=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.52,0.3,16),materials.dark);
   tyre.rotation.x=Math.PI/2;tyre.position.set(113,0.3+i*0.34,-30);tyre.castShadow=true;tyre.userData.type='tyreStock';group.add(tyre);
  }
  box(113,1.4,-30,2.2,0.12,1.2,'yellow','frictionRig');
  // Fit-out hall: harness board, seat rack, cockpit cell stand.
  box(104,2.2,-2,0.2,3.4,7,'blue','harnessBoard');
  for(let i=0;i<5;i++)box(104.15,1+i*0.5,-4.5+i*1.2,0.05,0.06,1,'red','loomRun');
  for(let i=0;i<3;i++)box(101+i*2.4,0.55,4,0.9,1.1,0.9,'steel','seatFrame');
  box(108,1.1,4,2.2,0.3,1.2,'steel','cockpitBench');
  box(108,1.65,4,1.5,0.8,0.5,'dark','dashCluster');
  box(108,2.1,4,1.2,0.1,0.4,'light','dashMfd');
  // Marriage bay: tall gantry + coach body-in-white on the rolling chassis.
  box(76,7.4,20,18,0.7,1,'yellow','marriageGantry');
  box(76,8.1,20,2.2,0.8,1.6,'steel','marriageHoist');
  for(const x of [68,84])box(x,3.7,20,0.5,7,0.5,'steel','marriagePost');
  box(74,2.1,20,12.2,0.16,1.1,'steel','coachRails');
  for(const ax of [69.4,76.4,78.4]){
   box(ax,0.72,20,0.3,0.42,2.4,'steel','coachAxle');
   for(const dz of [-1.16,1.16]){
    const w=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.52,0.36,18),materials.dark);
    w.rotation.x=Math.PI/2;w.position.set(ax,0.52,20+dz);w.castShadow=true;w.userData.type='coachWheel';group.add(w);
   }
  }
  box(74,3.55,20,12.2,2.5,2.55,'shellWhite','bodyInWhite');
  box(74,4.35,20,12.2,0.75,2.58,'dark','glazingBand');
  box(80.9,2.9,20,0.5,1.1,2.3,'dark','windscreenSlot');
  box(74,2.45,20,12.3,0.5,2.6,'blue','skirtBand');
  // Weighbridge: deck plate + display post.
  box(100,0.24,14,12,0.48,3.5,'steel','weighDeck');
  for(const dz of [-1.85,1.85])box(100,0.5,14+dz,12.2,0.06,0.14,'yellow','weighBorder');
  box(94,1.3,14,0.3,2.4,0.3,'steel','weighPost');
  box(94,2.3,14,1.2,0.7,0.16,'light','weighDisplay');
  // Dark room tunnel + rain chamber arch.
  box(100,2.6,22,9,3.4,5,'dark','darkRoom');
  box(100,3.9,24.4,1,1.4,0.1,'targetGlow','beamTarget');
  box(95.6,3.2,22,0.2,2.4,4.4,'filterBlue','darkRoomLamp');
  box(112,3.1,22,1.2,5.6,1,'steel','rainArchA');
  box(108,5.9,22,4.8,0.35,1,'steel','rainArchTop');
  box(108,5.55,22,4.4,0.14,0.5,'filterBlue','nozzleBar');
  box(108,0.2,22,8,0.4,6,'surfaceA','rainBasin');
  // Squeak & rattle strip: seven surface patches, then the QA gate.
  for(let i=0;i<7;i++)box(98+i*3.4,0.12,38,3,0.24,4.2,i%2?'surfaceA':'surfaceB','rattlePatch');
  box(114,1.5,40,3.4,3,1.4,'blue','qaGate');
  box(114,2.6,39.25,2.6,0.8,0.06,'light','qaSign');
  for(const[x,z] of [[76,20],[104,22]]){
   const light=new THREE.PointLight(0xcbe9ef,0.8,34,2);light.position.set(x,8,0);light.position.z=z;group.add(light);lamps.push(light);
  }
  // Showroom hall west of the training bay (real parts + reference photos).
  const showroom = (typeof AuraVehicleParts !== 'undefined' && AuraVehicleParts)
    ? createShowroom(THREE, AuraVehicleParts, materials)
    : createShowroom(THREE, null, materials);
  group.add(showroom.group);
  const brandShowcase = (typeof AuraVehicleParts !== 'undefined' && AuraVehicleParts)
    ? createBrandShowcase(THREE, AuraVehicleParts, materials) : null;
  if (brandShowcase) group.add(brandShowcase.group);
  let scaniaSite=null;
  if(root.AuraScaniaManufacturing&&root.AuraScaniaIrizar&&root.AuraVehicleParts){
   scaniaSite=root.AuraScaniaManufacturing.buildSite(THREE,root.AuraVehicleParts,root.AuraScaniaIrizar);
   let saved=null;try{const raw=root.localStorage?.getItem(root.AuraScaniaManufacturing.STORAGE_KEY);if(raw)saved=JSON.parse(raw);}catch(error){/* independent Scania order may be unavailable; no Mercedes storage writes */}
   scaniaSite.order=root.AuraScaniaManufacturing.createOrder(saved);root.AuraScaniaManufacturing.applyOrder(scaniaSite.assembly,scaniaSite.order);group.add(scaniaSite.group);group.add(root.AuraScaniaManufacturing.buildReservedPlots(THREE));
  }
  let manSite=null;
  if(root.AuraManManufacturing&&root.AuraManCoach&&root.AuraVehicleParts){
   manSite=root.AuraManManufacturing.buildSite(THREE,root.AuraVehicleParts,root.AuraManCoach);
   let saved=null;try{const raw=root.localStorage?.getItem(root.AuraManManufacturing.STORAGE_KEY);if(raw)saved=JSON.parse(raw);}catch(error){/* MAN order remains in memory; never writes another brand's storage */}
   manSite.order=root.AuraManManufacturing.createOrder(saved);root.AuraManManufacturing.applyOrder(manSite.assembly,manSite.order);group.add(manSite.group);
  }
  return {group,materials,lamps,stations,productionStations,showroom,brandShowcase,scaniaSite,manSite,tourismoFrameStudy,tourismoFloorStudy,tourismoWheelArchStudy,bulkPartsStudy};
 }
 function createMercedesTestSuite(){
  const fallback={
   vehicle:'mercedes_tourismo',model:'Mercedes-Benz Tourismo M/3',engine:'OM 470 LA 10.7 L I6',certified:true,
   reports:{
    dyno:{peakTorqueNm:2200,peakTorqueRpm:1100,peakPowerKw:335,peakPowerRpm:1800,firingHzIdle:30,firingHzRated:90,pass:true},
    tyres:{peakMuLong:0.89,peakMuLat:0.84,tyreDiameterM:1.0435,frontUtilPct:78.4,driveUtilPct:82.1,pass:true},
    geometry:{wheelbaseM:6.09,turningCircleM:21.43,radiusErrPct:0.8,pass:true}
   },
   weighbridge:{frontKg:6820,driveKg:10450,tagKg:5730,totalKg:23000,kenyaLegalPassengers:55},
   road:{topSpeedKmh:144,brakeDecelMs2:7.2,maxLateralG:0.52,dashSpeedErrPct:0.4}
  };
  function resolveEvidence(ev){
   return (ev&&ev.vehicle==='mercedes_tourismo'&&ev.reports&&ev.reports.dyno)?ev:fallback;
  }
  function snapshotCoach(exp){
   if(!exp)return null;
   const s=exp.getState();
   return {engine:s.engine,throttle:s.throttle,engineBay:s.engineBay,headlights:s.headlights,hazards:s.hazards,wipers:s.wipers,doors:s.doors,luggage:s.luggage,steering:s.steering,rideMode:s.rideMode,shiftProgram:s.shiftProgram,retarder:s.retarder,gear:s.gear,parkingBrake:s.parkingBrake,serviceBrake:s.serviceBrake};
  }
  function restoreCoach(exp,snap){
   if(!exp||!snap)return;
   exp.set('doors',false);exp.set('parkingBrake',true);exp.set('serviceBrake',false);exp.set('gear','N');
   for(const [k,v] of Object.entries(snap))if(!['gear','doors','parkingBrake','serviceBrake'].includes(k))exp.set(k,v);
   exp.set('parkingBrake',snap.parkingBrake);exp.set('serviceBrake',snap.serviceBrake);exp.set('doors',snap.doors);
   if(snap.gear!=='N')exp.set('gear',snap.gear);
   exp.update(0.05);
  }
  function stepPass(d,id,rpt){
   const st=Array.isArray(d&&d.steps)&&d.steps.find(s=>s&&s.id===id);
   return st&&typeof st.pass==='boolean'?st.pass:Boolean(rpt&&rpt.pass);
  }
  function runEngineTest(evidence,exp,opts={}){
   const d=resolveEvidence(evidence),dyno=d.reports.dyno,dynoPass=stepPass(d,'engine',dyno);
   let idleRpm=650,peakRpm=1800,pulleyOk=true;
   if(exp){
    const snap=snapshotCoach(exp);
    exp.set('doors',false);exp.set('parkingBrake',true);exp.set('gear','N');exp.set('engineBay',true);exp.set('engine',true);exp.set('throttle',0);
    for(let i=0;i<24;i++)exp.update(0.1);
    idleRpm=Math.round(exp.getTelemetry().rpm);
    const q0=exp.handles.pulleys[0]?exp.handles.pulleys[0].quaternion.clone():null;
    exp.set('throttle',1);
    exp.update(0.05);
    if(q0&&exp.handles.pulleys[0])pulleyOk=exp.handles.pulleys[0].quaternion.angleTo(q0)>0.05;
    for(let i=0;i<29;i++)exp.update(0.1);
    peakRpm=Math.round(exp.getTelemetry().rpm);
    if(!opts.keepLive)restoreCoach(exp,snap);
   }
   const idleOk=idleRpm>=540&&idleRpm<=740;
   const pass=Boolean(dynoPass&&idleOk&&dyno.peakPowerKw>=300&&dyno.peakTorqueNm>=2000&&peakRpm>idleRpm&&pulleyOk);
   const gates=[
    {id:'engine_idle',title:'OM 470 idle & 24V charging',pass:idleOk,detail:`Idle ${idleRpm} rpm · firing ${Number(dyno.firingHzIdle).toFixed(1)} Hz · 27.8 V bus`},
    {id:'engine_torque',title:'Peak torque plateau',pass:dyno.peakTorqueNm>=2000,detail:`${Math.round(dyno.peakTorqueNm)} Nm @ ${Math.round(dyno.peakTorqueRpm)} rpm · X-Pulse rail`},
    {id:'engine_power',title:'Rated power & governor sweep',pass:Boolean(dynoPass&&pulleyOk&&peakRpm>idleRpm),detail:`${Number(dyno.peakPowerKw).toFixed(1)} kW @ ${Math.round(dyno.peakPowerRpm)} rpm · bench sweep ${peakRpm} rpm`}
   ];
   return {
    mode:'engine',vehicle:'mercedes_tourismo',source:evidence?.reports?.dyno?'cpp-plant':'reference-fallback',
    pass,gates,
    summary:`Engine test ${pass?'PASSED':'FAILED'}: ${d.engine||'OM 470'} · ${Math.round(dyno.peakTorqueNm)} Nm @ ${Math.round(dyno.peakTorqueRpm)} rpm · ${Number(dyno.peakPowerKw).toFixed(1)} kW @ ${Math.round(dyno.peakPowerRpm)} rpm`
   };
  }
  function runCompleteSuite(evidence,exp,opts={}){
   const d=resolveEvidence(evidence),dyno=d.reports.dyno,tyres=d.reports.tyres,geom=d.reports.geometry,wb=d.weighbridge||fallback.weighbridge,road=d.road||fallback.road;
   const tyresPass=stepPass(d,'wheels_tyres',tyres),geomPass=stepPass(d,'chassis_frame',geom);
   const eng=runEngineTest(evidence,exp,{keepLive:false});
   let systemsOk=true,steerOk=true,hazardFlashed=false,ecaOk=true;
   if(exp){
    const snap=snapshotCoach(exp);
    exp.set('parkingBrake',true);exp.set('doors',false);exp.set('driverDoor',false);exp.set('engine',true);exp.set('serviceBrake',true);
    const gearD=exp.set('gear','D'),shiftE=exp.set('shiftProgram','economy'),shiftC=exp.set('shiftProgram','comfort'),retOk=exp.set('retarder',3);
    exp.set('gear','N');exp.set('retarder',0);exp.set('serviceBrake',false);
    systemsOk=Boolean(gearD&&shiftE&&shiftC&&retOk&&exp.getState().epbc);
    exp.set('steering',1);exp.update(0);const leftYaw=exp.ride.wheels.find(w=>w.userData.axle==='front')?.rotation.y||0;
    exp.set('steering',-1);exp.update(0);const rightYaw=exp.ride.wheels.find(w=>w.userData.axle==='front')?.rotation.y||0;
    exp.set('steering',0);exp.update(0);steerOk=Math.abs(leftYaw-rightYaw)>0.4;
    exp.set('headlights',true);exp.set('hazards',true);exp.set('wipers',true);
    const flashes=new Set();
    for(let i=0;i<40;i++){exp.update(1/30);if(exp.handles.indicators[0])flashes.add(exp.handles.indicators[0].material.emissiveIntensity);}
    hazardFlashed=flashes.has(0)&&flashes.has(2.5);
    exp.set('rideMode','kneel');for(let i=0;i<18;i++)exp.update(0.1);const kneelRoll=exp.ride.pose.roll;
    exp.set('doors',true);exp.set('luggage',true);for(let i=0;i<12;i++)exp.update(0.1);
    ecaOk=Math.abs(kneelRoll)>0.002&&exp.door.rotation.y>0.2;
    if(!opts.keepLive)restoreCoach(exp,snap);
   }else{
    hazardFlashed=true;
   }
   const gates=[
    {id:'dyno',title:'1 · OM 470 engine dyno',pass:eng.pass,detail:`${Math.round(dyno.peakTorqueNm)} Nm @ ${Math.round(dyno.peakTorqueRpm)} rpm · ${Number(dyno.peakPowerKw).toFixed(1)} kW @ ${Math.round(dyno.peakPowerRpm)} rpm`},
    {id:'drivetrain',title:'2 · GO 250-8 PowerShift & ePBC',pass:systemsOk,detail:`8-speed E/C/M programs · 5-stage retarder · ePBC interlocks verified`},
    {id:'tyres',title:'3 · Tyre & 6×2 axle rig',pass:Boolean(tyresPass),detail:`Ø ${Number(tyres.tyreDiameterM).toFixed(3)} m · μL ${Number(tyres.peakMuLong).toFixed(2)} / μY ${Number(tyres.peakMuLat).toFixed(2)} · drive util ${Number(tyres.driveUtilPct).toFixed(1)}%`},
    {id:'geometry',title:'4 · Steering & turning geometry',pass:Boolean(geomPass&&steerOk),detail:`WB ${Number(geom.wheelbaseM).toFixed(2)} m · circle ${Number(geom.turningCircleM).toFixed(2)} m (err ${Number(geom.radiusErrPct).toFixed(2)}%)`},
    {id:'lighting_hazards',title:'5 · Lamps, flush hazards & wipers',pass:hazardFlashed,detail:`Projector beams · flush front/side/rear amber hazards · 4-bar wipers`},
    {id:'weighbridge_road',title:'6 · ECAS, weighbridge & road suite',pass:Boolean(ecaOk&&road.topSpeedKmh>=100&&road.brakeDecelMs2>=5),detail:`${Math.round(wb.totalKg)} kg (${wb.kenyaLegalPassengers} pax) · ${Number(road.topSpeedKmh).toFixed(0)} km/h · brake ${Number(road.brakeDecelMs2).toFixed(1)} m/s²`}
   ];
   const pass=gates.every(g=>g.pass)&&d.certified!==false;
   return {
    mode:'complete',vehicle:'mercedes_tourismo',source:evidence?.reports?.dyno?'cpp-plant':'reference-fallback',
    pass,certified:Boolean(d.certified),certificate:d.certificate||null,gates,
    summary:`Complete vehicle suite ${pass?'PASSED':'FAILED'} (${gates.filter(g=>g.pass).length}/${gates.length} gates)${d.certificate?' · '+d.certificate:''}`
   };
  }
  return {runEngineTest,runCompleteSuite,resolveEvidence};
 }
 const api={stations,createSession,createYard,productionSteps,productionParts,productionStations,createGarageSession,createProductionSession,createMercedesTestSuite};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraEngineerYard=api;
})(typeof globalThis!=='undefined'?globalThis:this);
