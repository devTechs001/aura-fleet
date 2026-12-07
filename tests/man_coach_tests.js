'use strict';const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../tools/web/three.min'),P=require('../tools/vehicle_parts'),M=require('../tools/man_coach'),R=require('../tools/man_profile'),p=R.selected;
assert.deepEqual([p.lengthM,p.widthM,p.heightM,p.wheelbaseM],[12.101,2.55,3.87,6.06]);assert.equal(p.kerbKg,null);assert.equal(p.engine.powerHp,480);assert.equal(p.engine.powerKw,353);assert.equal(p.engine.displacementCm3,12419);assert.equal(p.permissibleTotalKg,19700);assert.equal(p.gearbox.forwardGears,12);assert.equal(p.manufacturerTurningCircleM,20.88);assert.equal(p.manufacturerMaxSeats,53);assert.equal(p.layout.passengerPlaces,41);assert.equal(R.variants.length,4);for(const source of R.sources)assert.ok(/^https:\/\/(media.man.eu|www.man.eu|press.mantruckandbus.com)\//.test(source.url));assert.ok(Object.isFrozen(p.assumptions));assert.ok(Math.abs(p.assumptions.frontOverhangM+p.assumptions.rearOverhangM+p.wheelbaseM-p.lengthM)<1e-9);
const scene=new T.Scene(),a=M.build(T,scene,P),b=M.build(T,scene,P);assert.equal(a.getState().tyres,6);assert.equal(a.getState().passengerPlaces,41);assert.equal(a.getState().manufactured,false);assert.equal(a.getState().roadDynamics,false);let ty=0,seats=0;const names=[];a.group.traverse(o=>{names.push(o.name);if(o.userData.type==='commercialWheelStudy')ty++;if(/^Project (passenger|rear passenger)/.test(o.name))seats++;assert.ok(o.position.toArray().every(Number.isFinite));if(o.geometry?.attributes.position){for(const n of o.geometry.attributes.position.array)assert.ok(Number.isFinite(n));}});assert.equal(ty,6);assert.equal(seats,41);assert.ok(names.includes('12-inch cluster reference'));assert.ok(names.includes('7-inch media reference'));assert.ok(names.includes('SmartSelect rotary-push controller'));for(const input of [-Infinity,NaN,-1,-.5,0,.5,1,Infinity]){a.setSteering(input);for(const pivot of a.steerPivots)assert.ok(Number.isFinite(pivot.rotation.y)&&Math.abs(pivot.rotation.y)<.7);assert.equal(b.getState().steering,0);}a.setDoor(true);for(let i=0;i<30;i++)a.update(.1);assert.equal(a.getState().doorAngle,1.1);assert.equal(b.getState().doorAngle,0);a.setDoor(false);for(let i=0;i<30;i++)a.update(.1);assert.equal(a.getState().doorAngle,0);a.update(NaN);assert.ok(Number.isFinite(a.getState().doorAngle));a.setCutaway(true);assert.equal(a.group.children.find(g=>g.name==='roof').visible,false);const own=fs.readFileSync('tools/man_coach.js','utf8');assert.ok(!/require\('\.\/scania|AuraScania/.test(own),'no Scania assemblies as MAN');const html=fs.readFileSync('tools/man_coach.html','utf8');assert.ok(!/localhost|127\.0\.0\.1/.test(html));assert.ok(html.includes('not finished OEM CAD'));const routes=fs.readFileSync('tools/web_preview.cpp','utf8');for(const route of ['/man-coach','/man-coach.js','/man-profile.js'])assert.ok(routes.includes('"'+route+'"'));a.dispose();a.dispose();b.dispose();assert.equal(scene.children.length,0);console.log('PASS: MAN-only OEM ledger, variant separation, immutable published dimensions vs assumptions, two axles/six tyres/41 project seats, own cockpit, finite parked steering/doors/cutaway, instance isolation/disposal/routes');

// Tyre pressure service — shared pneumatic contract: clamp [0.40, 1.45],
// kPa ∝ scale, static deflection monotone (softer = more squat + bulge).
{
  const s2 = new T.Scene(), m2 = M.build(T, s2, P);
  const t = m2.setTyrePressure(0.01);
  assert.ok(Math.abs(t.scale - 0.40) < 1e-9, 'pressure clamps low');
  const hi = m2.setTyrePressure(99);
  assert.ok(Math.abs(hi.scale - 1.45) < 1e-9, 'pressure clamps high');
  const samples = [0.5, 1.0, 1.45].map(p => m2.setTyrePressure(p));
  for (const s of samples) {
    assert.ok(Math.abs(s.kpaFront - 850 * s.scale) < 1e-6, 'kPa proportional');
    assert.ok(s.bulge >= 0 && s.bulge <= 0.30, 'bulge physical');
    assert.ok(Math.abs(s.drop) < 0.30, 'squat bounded');
  }
  assert.ok(samples[0].drop > samples[1].drop && samples[1].drop > samples[2].drop, 'deflection monotone');
  assert.ok(samples[0].bulge > samples[1].bulge && samples[1].bulge > samples[2].bulge, 'bulge monotone');
  assert.ok(Math.abs(samples[1].drop) < 1e-9, 'nominal pressure = no squat');
  assert.equal(m2.getTyrePressure().scale, 1.45);
  assert.equal(m2.wheels.length, 6);
  const html = fs.readFileSync('tools/man_coach.html', 'utf8');
  for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(script[1]);
  assert.ok(html.includes('manTyreReadout') && html.includes('data-nudge'), 'precision controls present');
  m2.dispose();
}
