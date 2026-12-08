/* Shared touring driver: real skin, gripping hands, motion bounds and
 * per-coach integration (MAN studio + drive-experience brands). */
const assert=require('assert');
const T=require('../tools/web/three.min');
const Touring=require('../tools/touring_driver');

function mockRig(){
  const parent=new T.Group();
  const wheel=new T.Group();wheel.name='mock wheel mount';wheel.position.set(0.42,1.72,0);parent.add(wheel);
  return {parent,wheel};
}

// Build + anatomy: real head data, hands with fingers/nails, finite geometry.
{
  const {parent,wheel}=mockRig();
  const d=Touring.build(T,{parent,wheelMount:wheel,handwheel:wheel,hip:[0,1.5,0]});
  let meshes=0,finite=true,names={};
  d.group.traverse(o=>{if(o.geometry){meshes++;names[o.name]=(names[o.name]||0)+1;const p=o.geometry.attributes.position.array;for(let i=0;i<p.length;i+=31)if(!Number.isFinite(p[i]))finite=false;}});
  assert.ok(meshes>=60,'driver is detailed, meshes='+meshes);
  assert.ok(finite,'driver geometry finite');
  assert.equal(names['MakeHuman anatomical head and neck'],1,'anatomical head');
  assert.equal(names['styled hair crown'],1,'hair crown');
  assert.equal(names['hair nape'],1,'hair nape');
  assert.equal(names['hair sideburn'],2,'sideburns');
  assert.equal(names['eyebrow'],2,'eyebrows');
  assert.equal(names['curled grip finger'],8,'four fingers per hand');
  assert.equal(names['opposed thumb'],2,'opposed thumbs');
  assert.equal(names['fingernail'],8,'fingernails present');
  assert.equal(names['thenar thumb muscle pad'],2,'thumb muscle pads');
  assert.equal(d.hands.length,2,'two hands');
  assert.ok(d.group.userData.partId==='cockpit','cockpit-owned for manufacturing partition');
  d.dispose();
}

// Pose bounds: hands ride the rim across the steering range; reach clamp is a
// physical bound that keeps the two-bone solve well posed.
{
  const {parent,wheel}=mockRig();
  const d=Touring.build(T,{parent,wheelMount:wheel,handwheel:wheel,hip:[0,1.5,0]});
  for(const spin of[-2.2,-1,0,1,2.2]){
    wheel.rotation.x=spin;d.pose();parent.updateMatrixWorld(true);
    const c=wheel.getWorldPosition(new T.Vector3());
    for(const h of d.hands){const dist=h.getWorldPosition(new T.Vector3()).distanceTo(c);assert.ok(dist<0.35,'hand on rim, spin='+spin+' dist='+dist.toFixed(3));}
  }
  wheel.position.set(20,10,7);d.pose();parent.updateMatrixWorld(true);
  for(const a of d.arms){
    const reach=a.hand.position.distanceTo(a.shoulder);
    assert.ok(reach<=Touring.REACH_MAX+1e-6,'reach clamp holds: '+reach.toFixed(3));
    assert.ok(Number.isFinite(a.joint.position.x+a.joint.position.y+a.joint.position.z),'elbow finite under clamp');
  }
  assert.ok(Touring.REACH_MAX>=0.45,'REACH_MAX physical bound sane');
  d.dispose();
}

// Motion bounds: breath/blink/gaze stay in physical ranges; reduced motion
// collapses to neutral; cues accept only known ids.
{
  const {parent,wheel}=mockRig();
  const d=Touring.build(T,{parent,wheelMount:wheel,handwheel:wheel,hip:[0,1.5,0]});
  let maxBreath=0,maxYaw=0,maxPitch=0;
  for(let i=0;i<400;i++){const s=d.update(0.016);maxBreath=Math.max(maxBreath,Math.abs(s.breath));maxYaw=Math.max(maxYaw,Math.abs(s.yaw));maxPitch=Math.max(maxPitch,Math.abs(s.pitch));assert.ok(s.blink>=0&&s.blink<=1,'blink in [0,1]');}
  assert.ok(maxBreath<=1.001,'breath bound');
  assert.ok(maxYaw<=0.35,'yaw bound '+maxYaw.toFixed(3));
  assert.ok(maxPitch<=0.12,'pitch bound');
  assert.equal(d.react('mirrors'),true,'known cue accepted');
  assert.equal(d.react('nonsense'),false,'unknown cue rejected');
  d.life.setReducedMotion(true);
  const s=d.update(0.016);
  assert.ok(Math.abs(s.breath)<1e-9&&Math.abs(s.yaw)<1e-9&&Math.abs(s.pitch)<1e-9,'reduced motion neutral');
  d.dispose();
}

// Skin tones: three real shades, invalid rejected.
{
  const {parent,wheel}=mockRig();
  const d=Touring.build(T,{parent,wheelMount:wheel,handwheel:wheel,hip:[0,1.5,0],skinTone:'deep'});
  assert.equal(d.getSkinTone(),'deep');
  assert.equal(d.setSkinTone('light'),'light');
  assert.throws(()=>d.setSkinTone('plastic'),/skin tone/);
  d.dispose();
}

// MAN studio integration: driver seated at the wheel, cockpit view keeps the
// real hands on the rim and hides only the head.
{
  const P=require('../tools/vehicle_parts.js');
  const M=require('../tools/man_coach.js');
  const scene=new T.Group();
  const model=M.build(T,scene,P);
  assert.ok(model.driver,'MAN studio exposes the driver');
  model.setSteering(0.5);model.update(0.016);
  model.group.updateMatrixWorld(true);
  const rim=model.group.getObjectByName('leather wrapped rim');
  rim.geometry.computeBoundingSphere();
  const c=rim.getWorldPosition(new T.Vector3());
  for(const h of model.driver.hands){const dist=h.getWorldPosition(new T.Vector3()).distanceTo(c);assert.ok(dist<0.32,'MAN hands on rim: '+dist.toFixed(3));}
  model.setCockpitView(true);
  assert.equal(model.driver.head.visible,false,'cockpit view hides the head');
  assert.equal(model.driver.hands[0].visible!==false,true,'hands stay visible in cockpit view');
}

// Drive-experience integration: the shared driver poses on the experience
// steering for the Mercedes Tourismo pack (same wiring serves all brands).
{
  const P=require('../tools/vehicle_parts.js');
  const exp=P.buildCoachExperience(T,{brand:'mercedes_tourismo'});
  exp.update(0.016,{});
  assert.ok(exp.driver,'experience exposes the driver');
  exp.interior.updateMatrixWorld(true);
  const spin=exp.cockpit.spin||exp.cockpit.wheel;
  spin.updateMatrixWorld(true);
  const c=spin.getWorldPosition(new T.Vector3());
  for(const h of exp.driver.hands){const dist=h.getWorldPosition(new T.Vector3()).distanceTo(c);assert.ok(dist<0.30,'Tourismo hands on rim: '+dist.toFixed(3));}
  exp.driver.setFirstPerson(true);
  assert.equal(exp.driver.head.visible,false,'first person hides head');
}

// Browser-order regression (the MAN workspace failed to load): shared modules
// resolve at CALL time and degrade when absent. A page that evaluates this
// file before /driver-life.js or /scania-human-head.js executes must still
// build — never crash. Simulated here in module-less browser mode.
{
  const vm=require('node:vm'),fs2=require('node:fs'),path2=require('node:path');
  const ctx=vm.createContext({});
  vm.runInContext(fs2.readFileSync(path2.join(__dirname,'..','tools','touring_driver.js'),'utf8'),ctx,{filename:'touring_driver.js'});
  assert.ok(ctx.AuraTouringDriver,'browser-mode export without module');
  const rig=mockRig();
  const d=ctx.AuraTouringDriver.build(T,{parent:rig.parent,wheelMount:rig.wheel,handwheel:rig.wheel});
  assert.ok(d.group,'build degrades when AuraDriverLife/AuraScaniaHumanHead load later');
  assert.ok(d.head.getObjectByName('head placeholder'),'missing head asset degrades to a placeholder');
  assert.equal(d.getState().breath,0,'neutral life state when driver_life is absent');
  d.update(.016);
  d.dispose();
}

console.log('PASS: touring driver anatomy (head/hands/nails), pose + reach-clamp bounds, motion bounds, skin tones, MAN studio and Mercedes experience integration');
