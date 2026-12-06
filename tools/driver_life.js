/* Deterministic parked-character animation, not cognition, perception or a driver-monitoring system. */
(function(root){'use strict';
const personalities=Object.freeze({professional:Object.freeze({label:'Attentive professional',breath:1,drift:.012,period:4.8}),welcoming:Object.freeze({label:'Welcoming host',breath:1.05,drift:.022,period:4.3}),relaxed:Object.freeze({label:'Calm on break',breath:1.2,drift:.028,period:5.5})});
const cues=Object.freeze({greet:{duration:2.4,yaw:-.16,pitch:0,nods:2},entry:{duration:2.8,yaw:-.34,pitch:-.035,nods:0},mirrors:{duration:3.4,yaw:.28,pitch:0,nods:0},instruments:{duration:2.2,yaw:0,pitch:-.17,nods:0}});
function create(apply=()=>{}){let clock=0,blinkAt=2.8,blinkStart=null,blinkCount=0,active=null,enabled=true,reducedMotion=false,suspended=false,personality='professional',disposed=false;let state={breath:0,yaw:0,pitch:0,blink:0,action:'forward'};
 const neutral=()=>{state={breath:0,yaw:0,pitch:0,blink:0,action:'forward'};apply({...state});};
 function update(dt){if(disposed||!enabled||suspended)return {...state};if(reducedMotion){neutral();return {...state};}const t=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;clock+=t;const p=personalities[personality];
  if(clock>=blinkAt&&blinkStart===null){blinkStart=clock;blinkCount++;blinkAt=clock+3.2+(blinkCount*1.731%2.4);}
  let blink=0;if(blinkStart!==null){const age=clock-blinkStart;blink=age<.075?age/.075:Math.max(0,1-(age-.075)/.115);if(age>=.19)blinkStart=null;}
  let yaw=p.drift*Math.sin(clock*.61),pitch=.009*Math.sin(clock*.43),action='forward';if(active){const cue=cues[active.id],age=clock-active.start;if(age>=cue.duration)active=null;else{const envelope=Math.min(1,age/.55,(cue.duration-age)/.55),weight=envelope*envelope*(3-2*envelope);yaw+=cue.yaw*weight;pitch+=cue.pitch*weight-(cue.nods?.045*Math.sin(age*Math.PI*cue.nods*2/cue.duration)*weight:0);action=active.id;}}
  state={breath:Math.sin(clock*2*Math.PI/p.period)*p.breath,yaw,pitch,blink,action};apply({...state});return {...state};}
 neutral();return {update,react(id){if(!Object.hasOwn(cues,id))return false;if(disposed||reducedMotion||!enabled||suspended)return false;active={id,start:clock};return true;},setPersonality(id){if(!Object.hasOwn(personalities,id))throw Error('Unknown driver personality');personality=id;return id;},setEnabled(on){enabled=Boolean(on);return enabled;},setReducedMotion(on){reducedMotion=Boolean(on);if(reducedMotion){active=null;blinkStart=null;neutral();}return reducedMotion;},setSuspended(on){suspended=Boolean(on);},getState:()=>({...state,clock,blinkCount,enabled,reducedMotion,suspended,personality}),dispose(){disposed=true;active=null;}};
}
const api={create,personalities,cues};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraDriverLife=api;
})(typeof globalThis!=='undefined'?globalThis:this);
