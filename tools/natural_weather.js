/* Bounded stochastic weather presentation. Never writes simulation weather/grip.
 * Production uses fresh randomness, not a fixed lightning timeline. Tests inject RNG.
 */
(function(root){
 'use strict';
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:a));
 function create(T,{low=false,random=Math.random,onThunder=()=>{},groundHeight=null}={}){
  const group=new T.Group(),capacity=low?700:2000,pos=new Float32Array(capacity*6),drops=new Float32Array(capacity*4),boltPos=new Float32Array(128*6),queue=[];
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setDrawRange(0,0);
  const material=new T.LineBasicMaterial({color:0xb9c8d1,transparent:true,opacity:0,depthWrite:false});
  const rain=new T.LineSegments(geo,material);rain.frustumCulled=false;group.add(rain);
  const boltGeo=new T.BufferGeometry();boltGeo.setAttribute('position',new T.BufferAttribute(boltPos,3));boltGeo.setDrawRange(0,0);
  const boltMat=new T.LineBasicMaterial({color:0xdbe9ff,transparent:true,opacity:0,depthWrite:false,fog:false});
  const bolt=new T.LineSegments(boltGeo,boltMat);bolt.frustumCulled=false;bolt.visible=false;group.add(bolt);
  const flash=new T.PointLight(0xd7e6ff,0,650,1);group.add(flash);
  let time=0,gust=0,target=0,flashLife=0,disposed=false,initial=true,lightningCooldown=0,segments=0,previousCount=0;
  const stats={synthetic:true,source:'stochastic-presentation-not-observed-weather',intensity:0,activeDrops:0,strikes:0,thunder:0,flash:0,time:0,paused:false,pendingThunder:0,capacity};
  const rand=()=>clamp(random(),.000001,.999999);
  for(let i=0;i<capacity;i++)drops[i*4+3]=rand();
  function reset(i,c,fill=false){const j=i*4;drops[j]=c.x+(rand()-.5)*100;drops[j+2]=c.z+(rand()-.5)*100;drops[j+1]=c.y+(fill?rand()*40-10:25+rand()*15);}
  function strike(c){
   const angle=rand()*Math.PI*2,distance=180+rand()*2800,x=c.x+Math.cos(angle)*distance,z=c.z+Math.sin(angle)*distance,base=typeof groundHeight==='function'?groundHeight(x,z):0;
   const y=Number.isFinite(base)?base:0;segments=0;
   function line(a,b){if(segments>=128)return;boltPos.set([...a,...b],segments++*6);}
   let p=[x+(rand()-.5)*90,y+250+rand()*120,z+(rand()-.5)*90];
   for(let i=1;i<=15;i++){const q=[x+(rand()-.5)*36,y+(1-i/15)*280,z+(rand()-.5)*36];line(p,q);if(i>3&&i<11&&rand()<.35){let b=q;for(let k=0;k<3;k++){const n=[b[0]+(rand()-.5)*55,b[1]-15-rand()*15,b[2]+(rand()-.5)*55];line(b,n);b=n;}}p=q;}
   boltGeo.setDrawRange(0,segments*2);boltGeo.attributes.position.needsUpdate=true;flash.position.set(x,y+80,z);flashLife=.16+rand()*.12;lightningCooldown=4+rand()*6;
   // Speed-of-sound delay; bounded queue, cleared on pause/disable/dry weather.
   if(queue.length<4)queue.push({due:time+distance/343,distance,energy:.35+rand()*.65});stats.strikes++;
  }
  function update({dt=0,camera,rain:amount=0,wind=0,lightning=false,reducedMotion=false,paused=false,enabled=true}={}){
   if(disposed)return;const step=clamp(dt,0,.1),r=clamp(amount);stats.paused=paused||!enabled;
   if(!camera?.position||!step||paused||!enabled){queue.length=0;flashLife=0;bolt.visible=false;flash.intensity=0;stats.flash=0;stats.pendingThunder=0;if(!enabled)group.visible=false;return;}
   group.visible=true;time+=step;stats.time=time;const c=camera.position;
   if(rand()<1-Math.exp(-step/2.7))target=(rand()-.5)*.32;
   gust+=(target-gust)*(1-Math.exp(-step/1.4));const intensity=clamp(r*(1+gust));stats.intensity=intensity;
   const count=r>.015?Math.round(capacity*Math.pow(intensity,.8)):0;stats.activeDrops=count;geo.setDrawRange(0,count*2);rain.visible=count>0;
   material.opacity=.18+intensity*.42;const sway=(3+clamp(wind)*12)*(1+gust),fall=15+intensity*20;
   for(let i=0;i<count;i++){const j=i*4,k=i*6;if(initial||i>=previousCount||Math.abs(drops[j]-c.x)>55||Math.abs(drops[j+2]-c.z)>55||drops[j+1]<c.y-12||drops[j+1]>c.y+45)reset(i,c,initial||i>=previousCount);drops[j]+=step*sway;drops[j+2]+=step*Math.sin(time*.13)*sway*.28;drops[j+1]-=step*fall*(.8+drops[j+3]*.4);const len=.35+intensity*1.5+drops[j+3]*.5;pos[k]=drops[j];pos[k+1]=drops[j+1];pos[k+2]=drops[j+2];pos[k+3]=drops[j]-sway/fall*len;pos[k+4]=drops[j+1]+len;pos[k+5]=drops[j+2];}
   previousCount=count;
   if(count){initial=false;geo.attributes.position.needsUpdate=true;}
   if(!count)initial=true;
   const storm=lightning&&!reducedMotion&&r>=.65;
   lightningCooldown=Math.max(0,lightningCooldown-step);
   if(!storm){queue.length=0;flashLife=0;}
   // Poisson hazard: irregular events depend on rain, not time-of-day or script.
   if(storm&&!lightningCooldown&&rand()<1-Math.exp(-step*(r-.6)*.12))strike(c);
   flashLife=Math.max(0,flashLife-step);const f=flashLife>0?Math.min(1,flashLife*9):0;
   bolt.visible=f>0;boltMat.opacity=f;flash.intensity=f*3;stats.flash=f;
   for(let i=queue.length-1;i>=0;i--)if(queue[i].due<=time){const event=queue.splice(i,1)[0];onThunder(event);stats.thunder++;}
   stats.pendingThunder=queue.length;
  }
  function dispose(){if(disposed)return;disposed=true;queue.length=0;for(const g of [geo,boltGeo])g.dispose();for(const m of [material,boltMat])m.dispose();group.removeFromParent();stats.activeDrops=0;stats.pendingThunder=0;}
  return {group,rain,bolt,flash,stats,update,dispose};
 }
 const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraNaturalWeather=api;
})(typeof globalThis!=='undefined'?globalThis:this);
