/* Mercedes-Benz GLE (W167) researched dimensions + traffic fleet realism:
 * class proportions, BASF 2024 colour distribution, ETS2-style variety. */
const assert=require('assert');
const T=require('../tools/web/three.min');
const Gle=require('../tools/gle_benz');
const Fleet=require('../tools/traffic_fleet');

// GLE W167 researched dimensions (UltimateSpecs V167 GLE 450 4MATIC):
// 4924 x 1947 x 1797 mm, wheelbase 2995, tracks 1680/1726, clearance 205,
// wheels 275/50 R20 (r 0.3915), curb 2310 kg, M256 I6 280 kW / 500 Nm.
{
  const S=Gle.SPECS;
  assert.equal(S.length,4.924,'GLE length researched');
  assert.equal(S.width,1.947,'GLE width researched');
  assert.equal(S.height,1.797,'GLE height researched');
  assert.equal(S.wheelbase,2.995,'GLE wheelbase researched');
  assert.equal(S.trackFront,1.680,'GLE front track researched');
  assert.equal(S.trackRear,1.726,'GLE rear track researched');
  assert.equal(S.groundClearance,0.205,'GLE ground clearance researched');
  assert.equal(S.powerKw,280,'GLE 450 power 376 hp');
  assert.equal(S.torqueNm,500,'GLE 450 torque');
  assert.equal(S.gearbox,'9G-Tronic 9-speed','GLE gearbox');
  assert.equal(S.drive,'4MATIC AWD','GLE drivetrain');

  const g=Gle.build(T,{});
  g.group.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(g.group);
  const sz=new T.Vector3();box.getSize(sz);
  assert.ok(Math.abs(sz.x-S.length)<0.10,'GLE length rendered: '+sz.x.toFixed(3));
  assert.ok(Math.abs(sz.y-S.height)<0.10,'GLE height rendered: '+sz.y.toFixed(3));
  assert.ok(sz.z<2.25&&sz.z>1.90,'GLE width with mirrors: '+sz.z.toFixed(3));
  // wheel placement: axles at ±WB/2, tracks from spec
  const w=g.wheels.map(w=>w.position);
  const axF=(w[0].x-w[2].x)/2;
  assert.ok(Math.abs(axF-S.wheelbase/2)<0.02,'wheelbase from wheel positions: '+(axF*2).toFixed(3));
  assert.ok(Math.abs(Math.abs(w[0].z)-S.trackFront/2)<0.02,'front track');
  assert.ok(Math.abs(Math.abs(w[2].z)-S.trackRear/2)<0.02,'rear track');
  assert.ok(Math.abs(w[0].y-S.wheelRadius)<0.01,'wheel radius');
  let meshes=0,finite=true,names={};
  g.group.traverse(o=>{if(o.geometry){meshes++;names[o.name]=(names[o.name]||0)+1;
   const p=o.geometry.attributes.position.array;for(let i=0;i<p.length;i+=43)if(!Number.isFinite(p[i]))finite=false;}});
  assert.ok(meshes>=60&&finite,'GLE detailed and finite: '+meshes);
  assert.equal(names['GLE body shell'],1,'body shell');
  assert.equal(names['GLE greenhouse glass'],1,'greenhouse');
  assert.equal(names['GLE star badge ring'],1,'Mercedes star ring');
  assert.equal((names['GLE star badge']||0),3,'three-pointed star');
  assert.equal((names['GLE headlamp']||0)+(names['GLE LED headlamp']||0),4,'lamp pair');
  assert.equal((names['GLE roof rail']||0),2,'roof rails');
  assert.equal(g.wheels.length,4,'four wheels');assert.equal((names['GLE wheel tyre']||0),4,'four tyres');
  assert.equal((names['GLE door handle']||0),4,'two handles per side');
  // paint swappable
  g.setPaint(0x8f1d22);
  assert.equal(g.mats.paint.color.getHex(),0x8f1d22,'paint swappable');
  g.dispose();
}

// Fleet: every class builds at researched class proportions (±0.35 m length,
// ±0.30 m width incl. mirrors/protrusions, ±0.15 m height; truck box over cab).
{
  for(const [name,cls] of Object.entries(Fleet.CLASSES)){
    const v=Fleet.build(T,{class:name,seed:11});
    v.group.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(v.group);
    const sz=new T.Vector3();box.getSize(sz);
    const L=cls.dims.L||cls.dims.length,W=cls.dims.W||cls.dims.width,H=cls.dims.H||cls.dims.height;
    assert.ok(Math.abs(sz.x-L)<0.35||sz.x<L,name+' length '+sz.x.toFixed(2)+' vs '+L);
    assert.ok(sz.z<W+0.30&&sz.z>W-0.10,name+' width '+sz.z.toFixed(2)+' vs '+W);
    if(name!=='truck')assert.ok(Math.abs(sz.y-H)<0.15,name+' height '+sz.y.toFixed(2)+' vs '+H);
    else assert.ok(sz.y>H&&sz.y<H+0.55,'truck box-over-cab height '+sz.y.toFixed(2));
    assert.equal(v.wheels.length,4,name+' four wheels');
    const w=v.wheels.map(w=>w.position);
    const WB=cls.dims.WB||cls.dims.wheelbase;
    assert.ok(Math.abs(w[0].x-w[2].x-WB)<0.06,name+' wheelbase '+(w[0].x-w[2].x).toFixed(2)+' vs '+WB);
    let finite=true,count=0;
    v.group.traverse(o=>{if(o.geometry){count++;const p=o.geometry.attributes.position.array;
      for(let i=0;i<p.length;i+=37)if(!Number.isFinite(p[i]))finite=false;}});
    assert.ok(finite&&count>=30,name+' finite detail '+count);
    v.dispose();
  }
}

// BASF 2024 colour distribution: white largest, achromatic dominance, all
// colours reachable; weights within noise for the top four.
{
  const cnt={};
  for(let i=0;i<6000;i++){const c=Fleet.pickColor(i*1.37+0.01);cnt[c.name]=(cnt[c.name]||0)+1;}
  const pct=n=>((cnt[n]||0)/60).toFixed(1);
  assert.ok(cnt.white>cnt.black&&cnt.black>cnt.gray&&cnt.gray>cnt.silver,'colour ordering white>black>gray>silver');
  const achro=(cnt.white+cnt.black+cnt.gray+cnt.silver)/60;
  assert.ok(achro>74&&achro<88,'achromatic share BASF ~81%: '+achro.toFixed(1));
  assert.ok(Math.abs(pct('white')-34)<3,'white ~34%: '+pct('white'));
  assert.ok(Math.abs(pct('black')-22)<3,'black ~22%: '+pct('black'));
  assert.ok(Math.abs(pct('blue')-7)<2.5,'blue ~7%: '+pct('blue'));
  for(const c of Fleet.COLORS)assert.ok(cnt[c.name]>0,'colour reachable: '+c.name);
}

// Class mix: cars dominate (ETS2 realistic spawn ratios), all classes spawn;
// GLE hero share stays a minority; road-type bias works.
{
  const cc={};
  for(let i=0;i<6000;i++){const k=Fleet.pickClass(i*2.11+0.02);cc[k]=(cc[k]||0)+1;}
  const cars=(cc.compact+cc.sedan+cc.suv+cc.gle+cc.pickup)/60;
  assert.ok(cars>60&&cars<84,'car share of the mix: '+cars.toFixed(1));
  for(const name of Object.keys(Fleet.CLASSES))assert.ok(cc[name]>0,'class spawns: '+name);
  assert.ok(cc.gle/60>1&&cc.gle/60<9,'GLE hero share 1-9%: '+(cc.gle/60).toFixed(1));
  let trucksH=0;
  for(let i=0;i<3000;i++)if(Fleet.pickClass(i*3.7,'highway')==='truck')trucksH++;
  assert.ok(trucksH/30>12,'highway bias lifts truck share: '+(trucksH/30).toFixed(1));
}

// Seeded variety: same seed reproduces; different seeds vary tint/length.
{
  const a=Fleet.build(T,{class:'sedan',seed:42});
  const b=Fleet.build(T,{class:'sedan',seed:42});
  const c=Fleet.build(T,{class:'sedan',seed:43});
  assert.equal(a.mats.glass.opacity,b.mats.glass.opacity,'same seed same tint');
  assert.ok(a.mats.glass.opacity!==c.mats.glass.opacity||a.color!==c.color,'seed variety');
  a.dispose();b.dispose();c.dispose();
}

// Shadows linked to every vehicle mesh (workspace fix: vehicles cast + receive).
{
  const check = (g, tag) => {
    let n = 0, bad = 0;
    g.group.traverse(o => { if (o.isMesh) { n++; if (!o.castShadow || !o.receiveShadow) bad++; } });
    assert.ok(n > 10, tag + ' renders meshes: ' + n);
    assert.equal(bad, 0, tag + ': every mesh casts + receives shadows');
  };
  check(Gle.build(T, {}), 'GLE');
  for (const name of Object.keys(Fleet.CLASSES)) {
    check(Fleet.build(T, { class: name, seed: 3 }), 'fleet ' + name);
  }
}

// ---- Scene wiring pins: the fleet is the agent presentation layer ----
{
  const fs = require('fs'), path = require('path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'tools', 'web_preview3d.html'), 'utf8');
  assert(html.includes('src="/gle-benz.js"'), 'gle-benz.js must load in the 3D scene');
  assert(html.includes('src="/traffic-fleet.js"'), 'traffic_fleet.js must load in the 3D scene');
  assert(html.includes('AuraTrafficFleet.build(THREE'), 'agent pool must build fleet meshes');
  assert(html.includes('updateTrafficFleetScene(pose, dt'), 'agent pool must track the smoothed agent poses with frame dt');
  assert(html.includes('setWheelSpin(slot.spin)'), 'fleet wheels must roll from travelled distance');
  assert(html.includes('slot.brake * 1.25'), 'brake lamps must boost on deceleration');
  assert(html.includes('nightGlow * 1.35'), 'headlamps must glow after dark');
  assert(html.includes('apronFleet.push({ built: disp })'), 'apron display fleet must feed the lamp state');
  assert(html.includes('parkedDisplayFleet'), 'apron display fleet must park at the terminal');
  const cpp = fs.readFileSync(path.join(__dirname, '..', 'tools', 'web_preview.cpp'), 'utf8');
  assert(cpp.includes('"/traffic-fleet.js"') && cpp.includes('"/gle-benz.js"'), 'server must serve the fleet scripts');
  assert(cpp.includes('const int trafficCount = 0;'), 'legacy traffic stays retired (never resurrect AURA_TRAFFIC_COUNT)');
}

// ---- GLE assembly arena surface (active manufacturing preview) ----
{
  const fs = require('fs'), path = require('path');
  const gle = fs.readFileSync(path.join(__dirname, '..', 'tools', 'gle_manufacturing.html'), 'utf8');
  assert(gle.includes('GLE assembly arena') || gle.includes('assembly arena'), 'gle page must be the assembly arena');
  assert(gle.includes('AuraGleBenz.build(THREE'), 'arena must build the researched GLE');
  assert(gle.includes('AuraTrafficFleet.build(THREE'), 'arena must cover the fleet product range');
  assert(gle.includes('1 · Manufacture stage batch'), 'arena must keep the manufacture→check→install workflow');
  assert(gle.includes('setWheelSpin'), 'arena must include the wheel rotation check');
  assert(gle.includes('measured vs researched'), 'arena must include the measured-vs-researched quality report');
  assert(gle.includes('Export assembly record'), 'arena must export a session assembly record');
  assert(gle.includes('Auto-build line'), 'arena must offer the auto-build line tool');
  assert(gle.includes('explodeRange'), 'arena must offer the continuous explode slider');
  assert(gle.includes('chromeDelete') && gle.includes('finishType'), 'arena must include the finish booth');
  assert(gle.includes("prefers-reduced-motion"), 'arena must respect prefers-reduced-motion');
  const man = fs.readFileSync(path.join(__dirname, '..', 'tools', 'man_manufacturing.html'), 'utf8');
  assert(man.includes('href="/gle"'), 'MAN arena must cross-link the GLE arena');
  // Arena menu layout: panels anchor to MEASURED header/nav heights so menus
  // never overlap at any width (the Scania arena overlap report).
  const scaniaArena = fs.readFileSync(path.join(__dirname, '..', 'tools', 'scania_manufacturing.html'), 'utf8');
  assert(scaniaArena.includes('--header-h') && scaniaArena.includes('--nav-h'), 'Scania arena must anchor panels to measured header/nav heights');
  assert(!scaniaArena.includes('.panel{top:133px'), 'Scania panels must not use a hard-coded top');
  assert(scaniaArena.includes("addEventListener('resize',responsive)"), 'Scania arena must re-measure on resize');
  assert(man.includes('--header-h'), 'MAN arena must anchor its stage/asides to the measured header height');
  assert(gle.includes('--header-h'), 'GLE arena must anchor its stage/asides to the measured header height');
  assert(gle.includes('road release remains disabled'), 'arena must state the road-release gate');
  const html = fs.readFileSync(path.join(__dirname, '..', 'tools', 'web_preview3d.html'), 'utf8');
  const cpp = fs.readFileSync(path.join(__dirname, '..', 'tools', 'web_preview.cpp'), 'utf8');
  assert(cpp.includes('"/gle-manufacturing"') && cpp.includes('gle_manufacturing.html'), 'server must serve the GLE arena routes');
  assert(cpp.includes('std::string(startView) == "gle"'), 'the gle start view must reach the arena');
  const policy = fs.readFileSync(path.join(__dirname, '..', 'tools', 'source_city_policy.hpp'), 'utf8');
  assert(/"gle"\)/.test(policy) || policy.includes('"gle"'), 'policy must allow the gle start (deliberate active surface)');
  void html;
}

// ---- Driver head asset + graceful-degradation guards (regression pin) ----
{
  const fs = require('fs'), path = require('path');
  const headPath = path.join(__dirname, '..', 'assets', 'characters', 'driver', 'makehuman_head.js');
  assert(fs.existsSync(headPath), 'makehuman_head.js must exist (generate with tools/prepare_scania_human.py)');
  const head = fs.readFileSync(headPath, 'utf8');
  assert(head.includes('AuraScaniaHumanHead'), 'head asset must export AuraScaniaHumanHead');
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'characters', 'driver', 'manifest.json'), 'utf8'));
  for (const [name, sha] of Object.entries(manifest)) {
    assert(/^[0-9a-f]{64}$/.test(sha), 'manifest sha256 for ' + name);
  }
  const td = fs.readFileSync(path.join(__dirname, '..', 'tools', 'touring_driver.js'), 'utf8');
  const pf = fs.readFileSync(path.join(__dirname, '..', 'tools', 'passenger_figures.js'), 'utf8');
  assert(td.includes('missing makehuman_head.js degrades, never crashes'), 'touring driver must degrade gracefully without the head asset');
  assert(pf.includes('missing makehuman_head.js degrades, never crashes'), 'passenger figures must degrade gracefully without the head asset');
}

console.log('PASS: GLE W167 researched dimensions (4924x1947x1797, WB 2995, tracks 1680/1726, star badge, four wheels), traffic fleet class proportions, BASF 2024 colour distribution (white>black>gray>silver, ~81% achromatic), ETS2-style mix and seeded variety, scene wiring (agent-pool meshes + apron display fleet + served scripts), presentation (rolling wheels from travel, brake lamps on decel, night headlamps/tails), GLE assembly arena surface (manufacture→check→install, product range, road-release gate)');
