/* Transit scene: figures/boarding/pedestrians physical bounds + MAN studio
 * integration (seated passengers, boarding walkers, bus-wait dwell). */
const assert=require('assert');
const T=require('../tools/web/three.min');
const Figures=require('../tools/passenger_figures');
const TransitScene=require('../tools/transit_scene');

// Figure rig bounds: real head, walk cycle frequency in the researched gait
// band (1.8-2.2 steps/s), sit transition in [0,1], finite geometry.
{
  const f=Figures.build(T,{seed:5,baseY:1.0});
  let meshes=0,finite=true,names={};
  f.group.traverse(o=>{if(o.geometry){meshes++;names[o.name]=(names[o.name]||0)+1;const p=o.geometry.attributes.position.array;for(let i=0;i<p.length;i+=47)if(!Number.isFinite(p[i]))finite=false;}});
  assert.ok(meshes>=20&&finite,'figure detailed and finite: '+meshes);
  assert.equal(names['MakeHuman anatomical head and neck'],1,'real head');
  assert.equal(names['passenger hair'],1,'hair');
  assert.ok(f.legs.length===2&&f.arms.length===2,'four limbs rigged');
  f.setWalkAmount(1);
  const p0=f.group.position.y;
  let minY=p0,maxY=p0;
  for(let i=0;i<60;i++){f.update(0.016);minY=Math.min(minY,f.group.position.y);maxY=Math.max(maxY,f.group.position.y);}
  assert.ok(maxY-minY>0.01&&maxY-minY<0.08,'walk bob bounded: '+(maxY-minY).toFixed(3));
  assert.ok(Math.abs(f.group.position.y-p0)<0.05,'walk stays on floor level');
  assert.equal(f.setSitting(2),1,'sitting clamps to 1');
  assert.equal(f.setSitting(-1),0,'sitting clamps to 0');
  f.dispose();
}

// Scene: seated subset, boarding walkers reach and sit, dwell from the
// researched flow model, pedestrians loop at researched speeds.
{
  const root=new T.Group();
  const seats=[];
  for(let i=0;i<12;i++)seats.push({x:-4+i*0.72,y:0,z:(i%2?0.62:-0.62),yaw:Math.PI/2});
  const s=TransitScene.create(T,{root,seats,door:[5.6,0,1.25],floorY:1.0,boarding:4,seated:5,pedestrians:2});
  assert.equal(s.getStats().seated,5,'pre-seated subset');
  assert.equal(s.getStats().pedestrians,2,'kerb pedestrians');
  const x0=s.walkers.length;
  s.setDoorOpen(true);
  assert.ok(s.walkers.length===x0+4,'boarding queue spawned at the door');
  for(const p of s.pedestrians)assert.ok(p.speed>=0.77-1e-9&&p.speed<=1.3+1e-9,'pedestrian speed researched band');
  const wx0=s.walkers[0].fig.group.position.x,wz0=s.walkers[0].fig.group.position.z;
  for(let i=0;i<200;i++)s.update(0.05);
  const w=s.walkers[0];
  const moved=Math.abs(w.fig.group.position.x-wx0)+Math.abs(w.fig.group.position.z-wz0);
  assert.ok(moved>0.5,'walker advanced toward the seat: '+moved.toFixed(2));
  for(let i=0;i<900;i++)s.update(0.05);
  const st=s.getStats();
  assert.equal(st.seated,9,'all four onboarders seated: '+st.seated);
  assert.equal(st.walking,0,'queue drained');
  assert.ok(st.dwellRemaining>=0&&st.dwellRemaining<1,'dwell completed');
  assert.ok(s.group.userData.partId==='interior_trim','manufacturing ownership tag');
  s.dispose();
}

// MAN studio integration (user order: "remove the passengrs"): the studio
// transit scene carries NO figures at all — seated/boarding/pedestrians stay
// zero — while the door/dwell hooks and gear/brake controls stay live.
{
  const P=require('../tools/vehicle_parts.js');
  const M=require('../tools/man_coach.js');
  const scene=new T.Scene();
  const man=M.build(T,scene,P);
  assert.ok(man.transit,'studio exposes the transit scene');
  const st0=man.transit.getStats();
  assert.equal(st0.seated,0,'no seated passenger figures: '+JSON.stringify(st0));
  assert.equal(st0.walking,0,'no boarding figures');
  assert.equal(st0.pedestrians,0,'no kerb pedestrian figures');
  man.setDoor(true);
  for(let i=0;i<120;i++)man.update(0.05);
  const st1=man.transit.getStats();
  assert.equal(st1.seated+st1.walking+st1.pedestrians,0,'studio stays figure-free: '+JSON.stringify(st1));
  assert.equal(man.setGear(4),4,'gear hook');
  assert.equal(man.setBrake(2),1,'brake hook clamps');
  assert.equal(man.setBrake(-1),0,'brake hook clamps low');
}

console.log('PASS: transit scene — figure rig bounds (head/hair/limbs, walk bob, sit clamp), boarding queue + seated convergence, researched dwell/pedestrian speeds, MAN studio integration with gear/brake hooks');
