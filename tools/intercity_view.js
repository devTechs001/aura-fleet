/* Shared 3D / 2D regional route-study view. Does not modify the simulation. */
'use strict';
(async function(){
  const $=id=>document.getElementById(id),core=globalThis.AuraIntercity,params=new URLSearchParams(location.search);
  const audit=globalThis.intercityView={ready:false,drivable:false,navigationReady:false,connectorsAdded:0};
  const viewport=$('viewport'),canvas=$('scene'),map=$('map'),ns='http://www.w3.org/2000/svg';
  let report,cityPoints=[],selection=[],selectedParts=[],background=[],currentPair=null,currentChain=null,focusedPart=null,mode='3d';
  let renderer,scene,camera,group,width=1,height=1,dirty=true,webglFailed=false;
  const rig={target:[0,0],distance:650,yaw:0,pitch:.92};
  const pointers=new Map();let gesture=null;
  const options=(node,entries)=>{node.replaceChildren();for(const [value,text] of entries){const o=document.createElement('option');o.value=value;o.textContent=text;node.append(o);}};
  function element(tag,attrs={}){const el=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);return el;}
  function fit(points){const b=core.bounds(points);rig.target=[(b[0]+b[2])/2,(b[1]+b[3])/2];rig.distance=Math.max(2,Math.max((b[2]-b[0])*height/width,b[3]-b[1])*(mode==='2d'?1.9:1.3));rig.distance=Math.min(2400,rig.distance);dirty=true;}
  function fitSelection(){focusedPart=null;$('part').value='';fit(selectedParts.flatMap(p=>p.points).concat(cityPoints.filter(c=>report.corridors.some(r=>selection.includes(r.id)&&r.cities.includes(c.id))).map(c=>c.point)));}
  function zoom(factor){rig.distance=Math.max(.15,Math.min(2400,rig.distance*factor));dirty=true;}
  function pan(dx,dy){const s=rig.distance/Math.max(100,height),angle=mode==='2d'?0:rig.yaw,c=Math.cos(angle),sn=Math.sin(angle);rig.target[0]-=(dx*c+dy*sn)*s;rig.target[1]+=(-dx*sn+dy*c)*s;rig.target=rig.target.map(v=>Math.max(-1200,Math.min(1200,v)));dirty=true;}
  function sourceLinks(){
    $('sources').replaceChildren();const ids=new Set(report.corridors.filter(c=>selection.includes(c.id)).flatMap(c=>c.evidenceIds));
    for(const e of report.network.evidence.filter(e=>ids.has(e.id))){const li=document.createElement('li'),a=document.createElement('a');if(/^https:\/\//.test(e.url)){a.href=e.url;a.target='_blank';a.rel='noopener';}a.textContent=e.title;li.append(a,document.createTextNode(' · '+e.type+'. '+e.scope));$('sources').append(li);}
  }
  function evidence(){
    const corridors=report.corridors.filter(c=>selection.includes(c.id));
    $('selectionTitle').textContent=corridors.length===1?corridors[0].name:'Combined corridor study';
    let text=corridors.map(c=>`${c.name}: ${c.partCount} separate parts, ${c.gapCount} unjoined boundaries, ${c.selectedSourceLengthKm.toFixed(1)} km selected fragments (NOT trip distance). ${c.admittedToStudyGraph?'Research-graph leg only; continuity/access unverified.':'BLOCKED / excluded from route combinations.'} ${c.sourceError||''} ${c.segmentFailures.length?'Failed source selections: '+c.segmentFailures.join('; ')+'. ':''}${c.researchNote}`).join('\n\n');
    if(currentChain)text+=`\n\n${currentChain.cityJoins.length} city joins: ${currentChain.unmatchedCityJoinCount} unmatched. No city connector is drawn or verified. Reversed legs are study views only.`;
    if(focusedPart!==null){const p=selectedParts[focusedPart];text+=`\n\nFocused original part ${p.partIndex+1} of ${p.corridorId}. No extension to the next part. Way-ID sets and endpoint separations are in the evidence JSON.`;}
    $('evidence').textContent=text;$('evidence').style.whiteSpace='pre-line';sourceLinks();
  }
  function choose(ids,chain=null){
    selection=[...new Set(ids)];currentChain=chain;selectedParts=core.parts(report,selection);background=core.parts(report,report.corridors.filter(c=>!selection.includes(c.id)).map(c=>c.id));
    focusedPart=null;options($('part'),[['','Whole selection'],...selectedParts.map((p,i)=>[String(i),`${p.corridorId} · source part ${p.partIndex+1}`])]);$('part').disabled=!selectedParts.length;
    if(!chain){$('chain').value='';$('itinerary').textContent=selection.length===1?'Single corridor inspection · not a journey or driving connection.':'Whole network overview · not one journey or driving connection.';}else{const names=Object.fromEntries(report.network.cities.map(c=>[c.id,c.name]));$('itinerary').textContent=chain.cities.map(c=>names[c]).join(' → ');}
    evidence();rebuild3d();fitSelection();audit.selection=selection.slice();audit.selectedPartCount=selectedParts.length;audit.unmatchedCityJoinCount=chain?.unmatchedCityJoinCount||0;
  }
  function chooseChain(){const value=$('chain').value;if(value==='')return;const chain=currentPair.chains[Number(value)];$('corridor').value='';choose(chain.legs.map(l=>l.corridorId),chain);}
  function choosePair(){
    currentPair=report.network.pairs[Number($('pair').value)];options($('chain'),[['','Choose study combination…'],...currentPair.chains.map((c,i)=>[String(i),`${i+1}. ${c.legs.map(l=>l.corridorId+(l.reversed?' [reverse]':'')).join(' + ')}`])]);
    $('chain').disabled=!currentPair.chains.length;
    if(currentPair.chains.length){$('chain').value='0';chooseChain();}else{choose([]);$('evidence').textContent='No admitted study chain for this pair. Inspect the blocked corridor alternatives below.';}
  }
  function focusPart(index){focusedPart=index;$('part').value=String(index);fit(selectedParts[index].points);evidence();audit.focusedPart={corridorId:selectedParts[index].corridorId,partIndex:selectedParts[index].partIndex};}
  function disposeGroup(){if(!group)return;scene.remove(group);group.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});group=null;}
  function lines(parts,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(core.segments(parts),3));return new THREE.LineSegments(g,new THREE.LineBasicMaterial({color}));}
  function rebuild3d(){
    if(!renderer)return;disposeGroup();group=new THREE.Group();
    if($('context').checked)group.add(lines(background,0x345056));
    const blocked=new Set(report.corridors.filter(c=>!c.admittedToStudyGraph).map(c=>c.id));group.add(lines(selectedParts.filter(p=>!blocked.has(p.corridorId)),0x9ee0c4));group.add(lines(selectedParts.filter(p=>blocked.has(p.corridorId)),0xe1a38d));
    if($('cities').checked){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(cityPoints.flatMap(c=>[c.point[0],.02,-c.point[1]]),3));group.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xc9e2ed,size:6,sizeAttenuation:false,depthTest:false})));}
    if($('gaps').checked){const positions=core.gapPoints(report,selection).flatMap(p=>[p[0],.01,-p[1]]),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));group.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xffbd75,size:4,sizeAttenuation:false,depthTest:false})));}
    scene.add(group);dirty=true;audit.renderedSegmentCount=core.segments(selectedParts).length/6;
  }
  function init3d(){
    if(renderer||webglFailed)return;
    try{if(!globalThis.THREE)throw Error('Three.js asset unavailable');renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setClearColor(0x101f29);scene=new THREE.Scene();const grid=new THREE.GridHelper(1400,28,0x29423d,0x1a3032);grid.position.y=-.02;scene.add(grid);camera=new THREE.PerspectiveCamera(48,1,.001,10000);rebuild3d();resize();}
    catch(e){renderer?.dispose();renderer=null;webglFailed=true;$('error').textContent='3D unavailable: '+e.message+'. The 2D source map remains available.';$('error').hidden=false;$('view3d').disabled=true;setMode('2d');}
  }
  function setMode(next){
    const previous=mode;mode=next;if(previous!==mode)rig.distance*=mode==='2d'?1.9/1.3:1.3/1.9;if(mode==='3d'){init3d();if(webglFailed)mode='2d';}
    canvas.hidden=mode!=='3d';map.toggleAttribute('hidden',mode!=='2d');$('view3d').setAttribute('aria-pressed',String(mode==='3d'));$('view2d').setAttribute('aria-pressed',String(mode==='2d'));
    $('viewHelp').textContent=mode==='3d'?'3D orbit · drag to rotate · right-drag / two fingers to pan · scroll / pinch to zoom':'2D map · drag / two fingers to pan · scroll / pinch to zoom · tap a selected source part to inspect';
    for(const id of ['left','right','top'])$(id).disabled=mode==='2d';
    document.body.dataset.view=mode;params.set('view',mode);history.replaceState(null,'','?'+params);dirty=true;audit.mode=mode;
  }
  function screen(p){const scale=height/rig.distance*1.55;return [(p[0]-rig.target[0])*scale+width/2,(rig.target[1]-p[1])*scale+height/2];}
  function drawMap(){
    map.replaceChildren();map.setAttribute('viewBox',`0 0 ${width} ${height}`);
    function draw(parts,color,selected){for(const p of parts){const line=element('polyline',{points:p.points.map(p=>screen(p).join(',')).join(' '),fill:'none',stroke:color,'stroke-width':selected?2.5:1,'data-corridor':p.corridorId,'data-part':p.partIndex});if(selected){line.onclick=()=>focusPart(selectedParts.indexOf(p));const title=element('title');title.textContent=`${p.corridorId} · separate source part ${p.partIndex+1}`;line.append(title);}map.append(line);}}
    if($('context').checked)draw(background,'#345056',false);draw(selectedParts.filter(p=>report.corridors.find(c=>c.id===p.corridorId).admittedToStudyGraph),'#9ee0c4',true);draw(selectedParts.filter(p=>!report.corridors.find(c=>c.id===p.corridorId).admittedToStudyGraph),'#e1a38d',true);
    if($('gaps').checked)for(const p of core.gapPoints(report,selection)){const [x,y]=screen(p);map.append(element('circle',{cx:x,cy:y,r:2.5,fill:'#ffbd75',class:'boundaryMarker','pointer-events':'none'}));}
    if($('cities').checked)for(const c of cityPoints){const [x,y]=screen(c.point);map.append(element('circle',{cx:x,cy:y,r:3,fill:'#c9e2ed',class:'cityMarker','pointer-events':'none'}));}
    const scale=element('text',{x:15,y:25,fill:'#b6cfca','font-size':11});scale.textContent=`N ↑ · 100 px ≈ ${(100*rig.distance/height/1.55).toFixed(1)} km`;map.append(scale);
  }
  function labels(){
    const placed=[];
    for(const c of cityPoints){const el=c.label;el.hidden=!$('cities').checked;if(el.hidden)continue;let x,y,visible=true;
      if(mode==='2d')[x,y]=screen(c.point);else{const v=new THREE.Vector3(c.point[0],0,-c.point[1]).project(camera);x=(v.x+1)*width/2;y=(1-v.y)*height/2;visible=v.z>=-1&&v.z<=1;}
      el.hidden=!visible||x<0||x>width||y<0||y>height;if(!el.hidden){let at=[x,y-4];for(const [dx,dy] of [[0,-4],[0,-44],[0,38],[85,-4],[-85,-4],[0,-84]]){const box=[x+dx-48,y+dy-38,x+dx+48,y+dy];if(box[0]>=0&&box[2]<=width&&box[1]>=0&&box[3]<=height&&!placed.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1])){at=[x+dx,y+dy];placed.push(box);break;}}el.style.left=at[0]+'px';el.style.top=at[1]+'px';}
    }
  }
  function frame(){
    if(dirty&&report){dirty=false;if(mode==='3d'&&renderer){const c=Math.cos(rig.pitch),d=rig.distance;camera.position.set(rig.target[0]+Math.sin(rig.yaw)*c*d,Math.sin(rig.pitch)*d,-rig.target[1]+Math.cos(rig.yaw)*c*d);camera.lookAt(rig.target[0],0,-rig.target[1]);camera.updateMatrixWorld();renderer.render(scene,camera);}else if(mode==='2d')drawMap();labels();audit.renderedFrames=(audit.renderedFrames||0)+1;audit.camera={target:rig.target.slice(),distance:rig.distance,yaw:rig.yaw,pitch:rig.pitch};}
    requestAnimationFrame(frame);
  }
  function resize(){width=Math.max(1,viewport.clientWidth);height=Math.max(1,viewport.clientHeight);if(renderer){renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}dirty=true;}
  for(const target of [canvas,map]){
    target.addEventListener('contextmenu',e=>e.preventDefault());target.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(Math.max(-1000,Math.min(1000,e.deltaY))*.001));},{passive:false});
    target.addEventListener('pointerdown',e=>{target.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);gesture=null;});
    target.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){const [a,b]=[...pointers.values()],next={x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.hypot(a[0]-b[0],a[1]-b[1])};if(gesture){if(next.d>0)zoom(gesture.d/next.d);pan(next.x-gesture.x,next.y-gesture.y);}gesture=next;}else if(pointers.size===1){const dx=e.clientX-old[0],dy=e.clientY-old[1];if(mode==='2d'||e.buttons===2||e.shiftKey)pan(dx,dy);else{rig.yaw-=dx*.006;rig.pitch=Math.max(.08,Math.min(1.54,rig.pitch+dy*.005));dirty=true;}}});
    const end=e=>{pointers.delete(e.pointerId);gesture=null;};for(const type of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(type,end);
  }
  try{
    const response=await fetch('/intercity.json');if(!response.ok)throw Error('Intercity report HTTP '+response.status);report=core.validate(await response.json());
    cityPoints=core.cityPoints(report);const names=Object.fromEntries(cityPoints.map(c=>[c.id,c.name]));
    for(const c of cityPoints){const localMap=['nairobi','nakuru','eldoret','kisumu','kakamega','mombasa'].includes(c.id),a=document.createElement('a');a.className='cityLabel';a.href=localMap?'/'+c.id+'-map/':'/cities?city='+encodeURIComponent(c.id);a.textContent=c.name;a.title=c.locationStatus+(localMap?' · open local source map (may require acquisition)':' · local source acquisition target');const note=document.createElement('span');note.textContent=localMap?'local source map ↗':'acquisition target';a.append(note);$('cityLabels').append(a);c.label=a;}
    $('summary').textContent=`${cityPoints.length} cities · ${report.network.coveredPairCount}/${report.network.pairCount} city pairs · ${report.corridors.length} corridor studies · ${report.network.chainCount} graph combinations`;
    $('provenance').textContent=`${report.source.attribution} · ${report.source.license} · ${report.source.repository}@${report.source.commit}. Unknown source snapshot date. Separate polylines/line segments only: no inferred connections.`;
    options($('pair'),report.network.pairs.map((p,i)=>[String(i),p.cities.map(c=>names[c]).join(' ↔ ')+` · ${p.chainCount} combinations`]));
    options($('corridor'),[['','Choose one corridor…'],...report.corridors.map(c=>[c.id,(c.admittedToStudyGraph?'':'BLOCKED · ')+c.name])]);
    for(const id of ['pair','corridor','fit','all'])$(id).disabled=false;
    $('pair').onchange=choosePair;$('chain').onchange=chooseChain;$('corridor').onchange=()=>{if($('corridor').value)choose([$('corridor').value]);};$('part').onchange=()=>{$('part').value===''?fitSelection():focusPart(Number($('part').value));};
    $('fit').onclick=fitSelection;$('all').onclick=()=>{options($('chain'),[['','All catalogue studies · not one route']]);$('chain').disabled=true;$('pair').selectedIndex=-1;currentPair=null;$('corridor').value='';choose(report.corridors.map(c=>c.id));};
    for(const id of ['context','gaps','cities'])$(id).onchange=()=>{rebuild3d();dirty=true;};
    $('view3d').onclick=()=>setMode('3d');$('view2d').onclick=()=>setMode('2d');$('in').onclick=()=>zoom(.75);$('out').onclick=()=>zoom(1.33);$('left').onclick=()=>{rig.yaw-=.25;dirty=true;};$('right').onclick=()=>{rig.yaw+=.25;dirty=true;};$('top').onclick=()=>{rig.pitch=1.54;dirty=true;};
    new ResizeObserver(resize).observe(viewport);resize();
    const city=params.get('city'),wanted=params.get('corridor'),pair=report.network.pairs.findIndex(p=>city?p.cities.includes(city):p.cities.includes('nairobi')&&p.cities.includes('nakuru'));
    $('pair').value=String(Math.max(0,pair));choosePair();if(wanted&&report.corridors.some(c=>c.id===wanted)){$('corridor').value=wanted;choose([wanted]);}
    setMode(params.get('view')==='2d'?'2d':'3d');frame();audit.ready=true;audit.pairCount=report.network.pairCount;audit.cityCount=cityPoints.length;
    window.addEventListener('pagehide',()=>{disposeGroup();renderer?.dispose();},{once:true});
  }catch(e){$('summary').textContent='Route studies unavailable';$('error').hidden=false;$('error').textContent=e.message+'. Run tools/build_intercity_network.py using verified source data. No substitute roads loaded.';audit.error=e.message;}
})();
