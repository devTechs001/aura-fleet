/* Mombasa38: presentation/camera only; never adds source or navigation geometry. */
(function(root){
 'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<30000);
 const length=points=>points.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-points[i][0],b[1]-points[i][1]),0);
 function eligible(r){const t=r?.tags;return /^way\/[1-9]\d*$/.test(r?.sourceId||'')&&t&&Array.isArray(r.points)&&r.points.length>=2&&r.points.length<=512&&r.points.every(validPoint)&&Array.isArray(r.nodeIds)&&r.nodeIds.length===r.points.length&&r.nodeIds.every(n=>Number.isSafeInteger(n)&&n>0)&&r.nodeIds[0]!==r.nodeIds.at(-1)&&r.points.slice(1).every((b,i)=>Math.hypot(b[0]-r.points[i][0],b[1]-r.points[i][1])>.01)&&length(r.points)>8&&['residential','living_street','tertiary','secondary','primary','trunk'].includes(t.highway)&&!['bridge','tunnel','ford'].some(k=>t[k]&&t[k]!=='no')&&!['layer','level'].some(k=>t[k]&&t[k]!=='0')&&(!t.incline||['no','0','0%'].includes(t.incline))&&!r.gradeContextSourceIds?.length&&t.area!=='yes'&&!Object.entries(t).some(([k,v])=>k.includes(':conditional')||['access','foot','vehicle','motor_vehicle'].includes(k)&&!['yes','permissive','designated'].includes(v));}
 function destinations(accepted,cityId='mombasa'){
  if(!Array.isArray(accepted)||accepted.length>2000)throw Error('Invalid accepted scene street budget');
  const unique=new Map();for(const r of accepted)if(eligible(r)&&!unique.has(r.sourceId))unique.set(r.sourceId,r);
  const candidates=[...unique.values()].sort((a,b)=>length(b.points)-length(a.points)||a.sourceId.localeCompare(b.sourceId)),chosen=[];
  for(const name of (cityId==='nairobi'?['Kenyatta Avenue','Moi Avenue','Haile Selassie Avenue','Tom Mboya Street','Kimathi Street']:['Moi Avenue','Digo Road','Nkrumah Road','Haile Selassie Avenue','Jomo Kenyatta Avenue'])){const r=candidates.find(r=>r.tags.name===name);if(r)chosen.push(r);}
  if(!chosen.length&&candidates.length)chosen.push(candidates[0]);
  return chosen.slice(0,5).map(r=>({id:r.sourceId,name:r.tags.name||'Retained source street',points:r.points.map(p=>p.slice()),nodeIds:r.nodeIds.slice(),lengthM:length(r.points),navigationReady:false}));
 }
 class StreetCamera{
  constructor(){this.street=null;this.station=0;this.lookYaw=0;this.lookPitch=.015;this.held=new Set();this.atEnd=false;}
  choose(street){if(!street||!Array.isArray(street.points)||street.points.length<2||street.points.length>512||street.points.some(p=>!validPoint(p))||street.points.slice(1).some((p,i)=>Math.hypot(p[0]-street.points[i][0],p[1]-street.points[i][1])<=.01))throw Error('Invalid single-part street camera geometry');this.street=street;this.stations=[0];for(let i=1;i<street.points.length;i++)this.stations.push(this.stations.at(-1)+Math.hypot(street.points[i][0]-street.points[i-1][0],street.points[i][1]-street.points[i-1][1]));this.station=this.stations.at(-1)*.45;this.lookYaw=0;this.lookPitch=.015;this.release();this.atEnd=false;}
  release(){this.held.clear();}
  seek(fraction){if(!Number.isFinite(fraction))throw Error('Nonfinite camera station');this.release();this.station=clamp(fraction,0,1)*this.stations.at(-1);this.atEnd=fraction<=0||fraction>=1;}
  look(dx,dy){if(!Number.isFinite(dx)||!Number.isFinite(dy))return;this.lookYaw=(this.lookYaw-clamp(dx,-500,500)*.004)%(2*Math.PI);this.lookPitch=clamp(this.lookPitch-clamp(dy,-500,500)*.003,-.8,.8);}
  update(dt){if(!this.street)return null;dt=Number.isFinite(dt)?clamp(dt,0,.05):0;const delta=(this.held.has('forward')?1:0)-(this.held.has('back')?1:0),end=this.stations.at(-1);this.station=clamp(this.station+delta*1.6*dt,0,end);this.atEnd=this.station===0||this.station===end;return this.sample();}
  sample(){const s=this.station,ps=this.street.points;let i=1;while(i<this.stations.length-1&&this.stations[i]<s)i++;const a=ps[i-1],b=ps[i],t=(s-this.stations[i-1])/(this.stations[i]-this.stations[i-1]),point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],heading=Math.atan2(b[0]-a[0],b[1]-a[1])+this.lookYaw,c=Math.cos(this.lookPitch),position=[point[0],1.75,-point[1]];return {position,target:[point[0]+Math.sin(heading)*c*10,1.75+Math.sin(this.lookPitch)*10,-point[1]-Math.cos(heading)*c*10],point,heading,stationM:s,lengthM:this.stations.at(-1),eyeHeightM:1.75,atEnd:this.atEnd};}
 }
 function palette(T,id,roof=false){const walls=[0xd6c9ac,0xdcd5bd,0xc8bda3,0xe0d5c1,0xb9c9bd,0xc7d1cb],roofs=[0x8b7763,0xa38370,0x9a8d7a,0xb5aa95];let n=0;for(const c of id)n=(n*31+c.charCodeAt(0))>>>0;return new T.Color((roof?roofs:walls)[n%(roof?roofs:walls).length]).convertSRGBToLinear();}
 function facadeMaterial(T){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,metalness:0});
  m.onBeforeCompile=shader=>{shader.vertexShader='attribute vec2 facadeUV; attribute float sourceHeight; varying vec2 vFacade; varying float vWall; varying float vSourceHeight;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFacade=facadeUV; vWall=1.0-step(0.5,abs(normal.y)); vSourceHeight=sourceHeight;');shader.fragmentShader='varying vec2 vFacade; varying float vWall; varying float vSourceHeight;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec2 cell=fract(vFacade/vec2(3.4,3.2));\nfloat pane=step(0.24,cell.x)*step(cell.x,0.65)*step(0.35,cell.y)*step(cell.y,0.76)*vWall*step(0.8,vFacade.y)*step(vFacade.y,vSourceHeight-0.5);\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.045,0.085,0.095),pane*0.92);\nfloat plinth=(1.0-smoothstep(0.0,0.75,vFacade.y))*vWall;\ndiffuseColor.rgb*=1.0-plinth*0.15;');};
  m.customProgramCacheKey=()=> 'mombasa38-generic-facade-not-surveyed';m.userData={appearance:'generic-illustrative-not-acquired-facades',geometryModified:false};return m;
 }
 function finishExisting(roots){
  // Existing older materials supplied CSS/sRGB colours to a linear-output viewer.
  // Decode once for this scene's sRGB output; never modify positions or evidence.
  const seen=new Set();for(const root of roots)root?.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.color&&!seen.has(m)){seen.add(m);if(!m.userData.scene38Decoded){m.color.convertSRGBToLinear();m.userData.scene38Decoded=true;}}});return seen.size;
 }
 function cameraSettings(mode,distance){const d=Number.isFinite(distance)?clamp(distance,25,100000):240;return mode==='street'?{near:.08,far:18000,fogNear:350,fogFar:3500}:{near:Math.max(.5,d*.01),far:Math.max(18000,d*4),fogNear:Math.max(3500,d*.8),fogFar:Math.max(30000,d*4)};}
 function environment(T,city){
  const group=new T.Group(),b=city.bounds;if(!Array.isArray(b)||b.length!==4||b.some(v=>!Number.isFinite(v))||b[2]<=b[0]||b[3]<=b[1])throw Error('Invalid city presentation extent');
  const g=new T.PlaneGeometry(b[2]-b[0]+600,b[3]-b[1]+600),m=city.id==='nairobi'&&root.AuraNairobiPublicRealm?root.AuraNairobiPublicRealm.surfaceMaterial(T,'datum'):new T.MeshStandardMaterial({color:new T.Color(0x77786e).convertSRGBToLinear(),roughness:1}),ground=new T.Mesh(g,m);ground.receiveShadow=true;ground.rotation.x=-Math.PI/2;ground.position.set((b[0]+b[2])/2,-.5,-(b[1]+b[3])/2);ground.userData={kind:'artistic-flat-reference-datum',physical:false,sourceGeometry:false};group.add(ground);let disposed=false;return {group,dispose(){if(disposed)return;disposed=true;g.dispose();m.dispose();group.removeFromParent();}};
 }
 function create(T,options){
  const {city,accepted,rig,scene,canvas,onMode}=options,streets=destinations(accepted,city.id),$=id=>document.getElementById(id),camera=new StreetCamera(),listeners=[];let mode='orbit',disposed=false,towerFocus=null;
  for(const id of ['sceneStreet','sceneEye','sceneAerial','sceneMovement','sceneProgress','sceneStatus','sceneDrawer','sceneForward','sceneBack'])if(!$(id))throw Error('City-scene controls missing');
  const env=environment(T,city);scene.add(env.group);
  const listen=(el,type,fn,opts)=>{el.addEventListener(type,fn,opts);listeners.push(()=>el.removeEventListener(type,fn,opts));};
  if($('sceneTitle'))$('sceneTitle').textContent=city.id==='nairobi'?'Nairobi':'Mombasa';if($('sceneRegion'))$('sceneRegion').textContent=city.id==='nairobi'?'KENYA · THE CAPITAL':'KENYA · THE COAST';$('sceneStreet').setAttribute('aria-label',(city.id==='nairobi'?'Nairobi':'Mombasa')+' street viewpoint');
  $('sceneStreet').replaceChildren();for(const s of streets){const o=document.createElement('option');o.value=s.id;o.textContent=s.name+' · '+s.lengthM.toFixed(0)+' m source part';$('sceneStreet').append(o);}
  function url(){const u=new URL(location.href);for(const k of ['construction','island','local','connections','neighborhoods','loops','links','roadwork','utilities','finish'])u.searchParams.delete(k);u.searchParams.set('city',city.id);u.searchParams.set('mode',mode);if(camera.street)u.searchParams.set('street',camera.street.id);history.replaceState(null,'',u);}
  function modeUI(){camera.release();$('sceneEye').setAttribute('aria-pressed',String(mode==='street'));$('sceneAerial').setAttribute('aria-pressed',String(mode==='orbit'));$('sceneMovement').hidden=mode!=='street';onMode?.(mode);url();}
  function orbit(){towerFocus=null;if(camera.street){const p=camera.sample();rig.target=p.point.slice();rig.distance=240;rig.pitch=.63;rig.yaw=-p.heading+Math.PI;}mode='orbit';modeUI();}
  const tall=typeof AuraCitySkyline!=='undefined'?AuraCitySkyline.sourceTargets(city):[];
  if($('iconicStudyLink')){const link=$('iconicStudyLink'),coast=city.id==='mombasa';link.hidden=!coast&&city.id!=='nairobi';link.href='/architecture-studies?model='+(coast?'swahili':'kicc');link.textContent=coast?'Coastal architecture & landmarks · separate studies ↗':'KICC & iconic towers · detailed studies ↗';}
  if($('skylineStudyLink'))$('skylineStudyLink').href='/skyline-study?city='+city.id;
  if($('sceneTower')){
   $('sceneTower').replaceChildren();const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Inspect a mapped tall building…';$('sceneTower').append(placeholder);
   for(const t of tall){const o=document.createElement('option');o.value=t.id;o.textContent=t.name+' · '+t.heightM.toFixed(0)+' m · '+t.heightStatus;o.title=t.id+' · '+t.heightStatus+' · identity unverified';$('sceneTower').append(o);}
   $('sceneTower').disabled=!tall.length;
   listen($('sceneTower'),'change',()=>{const t=tall.find(t=>t.id===$('sceneTower').value);if(!t)return;orbit();rig.target=t.point.slice();rig.distance=t.distanceM;rig.pitch=.48;rig.yaw=city.id==='nairobi'&&t.id==='way/1396270912'?-1.1:.5;towerFocus=t;});
  }
  function street(){if(!camera.street)return;towerFocus=null;if($('sceneTower'))$('sceneTower').value='';mode='street';modeUI();canvas.focus();}
  function choose(id){const s=streets.find(s=>s.id===id);if(!s)return false;camera.choose(s);$('sceneStreet').value=s.id;street();return true;}
  listen($('sceneStreet'),'change',()=>choose($('sceneStreet').value));listen($('sceneEye'),'click',street);listen($('sceneAerial'),'click',orbit);
  listen($('sceneProgress'),'input',()=>{if(camera.street){mode='street';camera.seek(Number($('sceneProgress').value));modeUI();}});
  listen($('sceneDrawer'),'click',()=>{const open=!document.body.classList.contains('scene-inspect');document.body.classList.toggle('scene-inspect',open);$('sceneDrawer').setAttribute('aria-expanded',String(open));if(open)orbit();});
  for(const [id,key]of [['sceneForward','forward'],['sceneBack','back']]){const button=$(id);listen(button,'pointerdown',e=>{e.preventDefault();if(mode==='street'){button.setPointerCapture?.(e.pointerId);camera.held.add(key);}});for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(button,event,()=>camera.held.delete(key));listen(button,'keydown',e=>{if([' ','Enter'].includes(e.key)&&mode==='street'){e.preventDefault();camera.held.add(key);}});listen(button,'keyup',()=>camera.held.delete(key));listen(button,'blur',()=>camera.held.delete(key));}
  listen(root,'blur',()=>camera.release());listen(canvas,'blur',()=>camera.release());listen(document,'visibilitychange',()=>camera.release());listen(root,'keyup',e=>keyUp(e));
  const editable=e=>/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)||e.target?.isContentEditable;
  function keyDown(e){if(mode!=='street'||editable(e))return false;const k=e.key.toLowerCase(),key={w:'forward',s:'back',arrowup:'forward',arrowdown:'back'}[k];if(key){e.preventDefault();camera.held.add(key);return true;}if(k==='arrowleft'||k==='arrowright'){e.preventDefault();camera.look(k==='arrowleft'?20:-20,0);return true;}return false;}
  function keyUp(e){const key={w:'forward',s:'back',arrowup:'forward',arrowdown:'back'}[e.key.toLowerCase()];if(key)camera.held.delete(key);}
  const q=new URL(location.href).searchParams,initial=streets.find(s=>s.id===q.get('street'))||streets[0],initialMode=q.get('mode');if(initial)choose(initial.id);else{$('sceneEye').disabled=true;$('sceneStreet').disabled=true;$('sceneStatus').textContent='No eligible displayed street part. Aerial source view only; no replacement road invented.';}
  if(initialMode==='orbit')orbit();
  return {get mode(){return mode;},streets,camera,orbit,release:()=>camera.release(),keyDown,keyUp,look:(dx,dy)=>{if(mode==='street')camera.look(dx,dy);},pose(dt){if(disposed||!camera.street)return null;const p=camera.update(mode==='street'?dt:0);$('sceneProgress').value=String(p.stationM/p.lengthM);$('sceneStatus').textContent=towerFocus?('Mapped building · '+towerFocus.name+' · '+towerFocus.heightM.toFixed(1)+' m · '+towerFocus.heightStatus+' · identity not verified; appearance illustrative'):(mode==='street'?'Street eye · 1.75 m display height':'Aerial orbit')+' · '+camera.street.name+' · '+p.stationM.toFixed(0)+' / '+p.lengthM.toFixed(0)+' m'+(p.atEnd?' · Source endpoint: stopped':'');return mode==='street'?p:null;},summary(){return {mode,towerFocus:towerFocus?.id||null,street:camera.street?.id||null,stationM:camera.station,eyeHeightM:mode==='street'?1.75:null,atEnd:camera.atEnd,partCount:streets.length,geometryModified:false,navigationReady:false};},dispose(){if(disposed)return;disposed=true;camera.release();listeners.forEach(fn=>fn());env.dispose();}};
 }
 const api={eligible,destinations,StreetCamera,palette,facadeMaterial,finishExisting,cameraSettings,environment,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraMombasaScene=api;
})(typeof globalThis!=='undefined'?globalThis:this);
