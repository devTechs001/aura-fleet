/* Source-city construction mode in the existing C++ simulator preview. */
'use strict';
(function(){
const $=id=>document.getElementById(id),core=AuraCityNetwork,rig=new AuraAtlas.Orbit(),canvas=$('cityCanvas');
let index,city,lanes=new Map(),selected=null,start=null,end=null,route=null,tour=null,station=0,epoch=0,auto=false;
let renderer,scene,camera,roads,buildings,highlight,pathLine,drag=null;
const audit=globalThis.cityConstruction={ready:false,city:null,simulationChanged:false};let construction=null,island=null,local=null,connections=null,neighborhoods=null,loops=null,links=null,roadwork=null,neighborhoodsEvidence=null,finish=null,utilities=null;
const sceneURL=new URL(location.href),scenePath=sceneURL.pathname.replace(/\/$/,''),sceneCity=scenePath==='/nairobi'?'nairobi':scenePath==='/mombasa'?'mombasa':document.body?.dataset?.startScene||(['mombasa','nairobi'].includes(sceneURL.searchParams.get('city'))?sceneURL.searchParams.get('city'):'mombasa');
const sceneRequested=['/mombasa','/nairobi'].includes(scenePath)||sceneURL.searchParams.get('view')==='city'||['mombasa','nairobi'].includes(document.body?.dataset?.startScene),immersive=sceneRequested&&typeof AuraMombasaScene!=='undefined',detailed=typeof AuraCityAppearance!=='undefined';
if(immersive)document.body.classList.add('cityScene');
let publicRealm=null,iconic=null,presentation=null,grid=null,sunLight=null,shadowCenter=null;
const pointers=new Map();let pinch=null,midpoint=null;
function message(text){$('message').textContent=text;}
async function json(url){const r=await fetch(url);if(!r.ok)throw Error(`Cannot load ${url}`);if(Number(r.headers.get('Content-Length'))>32*1024*1024)throw Error('Source response over 32 MiB');const d=await r.json();if(d.error)throw Error(d.error);return d;}
function remove(object){if(!object)return;scene.remove(object);object.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});}
function lines(list,color=0x8bd6bb,y=.6){
  let size=0;for(const l of list)size+=(l.points.length-1)*6;
  const values=new Float32Array(size),owners=[];let k=0;
  for(const l of list)for(let i=1;i<l.points.length;i++){for(const p of [l.points[i-1],l.points[i]]){values[k++]=p[0];values[k++]=y;values[k++]=-p[1];}owners.push(l.id);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(values,3));
  const line=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color,depthTest:y<1}));line.userData.owners=owners;scene.add(line);return line;
}
function buildingBatch(source){
  // A single draw call instead of thousands of independent prism meshes.
  const positions=[],normals=[],colors=[],facades=[],heights=[],styles=[],material=detailed?AuraCityAppearance.facadeMaterial(THREE,{city:city.id}):immersive?AuraMombasaScene.facadeMaterial(THREE):new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
  let inferred=0;
  for(const b of source){
    const center=b.footprint.reduce((a,p)=>[a[0]+p[0]/b.footprint.length,a[1]+p[1]/b.footprint.length],[0,0]);
    const mesh=AuraSourceBuildingMesh.createPrism(THREE,b,center,material,material);
    mesh.updateMatrixWorld(true);mesh.geometry.applyMatrix4(mesh.matrixWorld);
    const p=mesh.geometry.getAttribute('position').array,n=mesh.geometry.getAttribute('normal').array;
    for(const value of p)positions.push(value);for(const value of n)normals.push(value);
    const unknown=String(b.heightStatus).startsWith('inferred');if(unknown)inferred++;
    const color=new THREE.Color(unknown?0x657984:0xb9b294);
    const design=detailed?AuraCityAppearance.style(city.id,b):null,wall=design?AuraCityAppearance.color(THREE,design.wall):immersive?AuraMombasaScene.palette(THREE,b.sourceId):color,roof=design?AuraCityAppearance.color(THREE,design.roof):immersive?AuraMombasaScene.palette(THREE,b.sourceId,true):color,uv=detailed||immersive?mesh.geometry.getAttribute('facadeUV'):null;
    for(let i=0;i<p.length;i+=3){const c=Math.abs(n[i+1])>.5?roof:wall;colors.push(c.r,c.g,c.b);if(uv){facades.push(uv.getX(i/3),uv.getY(i/3));heights.push(b.heightM);if(design)styles.push(design.bayM,design.storeyM,design.family,design.seed);}}
    mesh.geometry.dispose();
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  if(detailed||immersive){geometry.setAttribute('facadeUV',new THREE.Float32BufferAttribute(facades,2));geometry.setAttribute('sourceHeight',new THREE.Float32BufferAttribute(heights,1));}
  if(detailed)geometry.setAttribute('facadeStyle',new THREE.Float32BufferAttribute(styles,4));
  const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=immersive&&detailed;mesh.receiveShadow=immersive&&detailed;mesh.userData.inferred=inferred;scene.add(mesh);return mesh;
}
function stop(){tour=null;$('tour').textContent='Tour inspected connection';}
function reset(){
 publicRealm?.dispose();publicRealm=null;audit.publicRealm=null;audit.publicRealmWarning=null;$('realmStatus').textContent='';
  stop();start=end=selected=route=null;
  remove(highlight);remove(pathLine);highlight=pathLine=null;
  $('selected').textContent='Choose a street.';$('segment').textContent='Source centrelines, not physical carriageway meshes.';
  $('anchors').textContent='Start: — · End: —';
  for(const id of ['start','end','connect','tour'])$(id).disabled=true;
  $('routeStatus').textContent='Local topology inspection only. No legal route, lane guidance, autopilot or intercity drive is enabled.';
}
function search(){const matches=core.search(lanes,$('search').value);$('matches').textContent=`${matches.length.toLocaleString()} directed source segments · first 30 shown`;$('results').replaceChildren();
  for(const lane of matches.slice(0,30)){
    const b=document.createElement('button');b.type='button';b.textContent=lane.source.tags.name||'Unnamed source street';const note=document.createElement('small');note.textContent=`${lane.source.tags.ref||lane.source.tags.highway||''} · way/${lane.source.wayId} · segment ${lane.id}`;b.append(note);b.onclick=()=>select(lane,true);$('results').append(b);
  }
}
function select(lane,fit=false){selected=lane;stop();remove(highlight);highlight=lines([lane],0xffe5a7,2);
  const t=lane.source.tags;$('selected').textContent=t.name||'Unnamed source street';
  $('segment').textContent=`way/${lane.source.wayId} · segment ${lane.id} · ${t.highway||'road'} · ${lane.next.length} outgoing source links. Source access: ${t.access||'not tagged'}; one-way: ${t.oneway||'not tagged'}. Restrictions and bridge heights remain unreviewed.`;
  $('start').disabled=$('end').disabled=false;
  if(fit){const p=lane.points;rig.target=p[Math.floor(p.length/2)].slice();rig.distance=Math.max(350,Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])*2);}
}
function anchor(which){if(!selected)return;stop();if(which==='start')start=selected.id;else end=selected.id;
  route=null;remove(pathLine);pathLine=null;$('tour').disabled=true;$('connect').disabled=start===null||end===null;
  $('anchors').textContent=`Start: ${start??'—'} · End: ${end??'—'}`;$('routeStatus').textContent='Anchors changed. Inspect source connectivity again; nothing is automatically linked.';
}
async function load(id){
  iconic?.dispose();iconic=null;audit.iconic=null;audit.iconicWarning=null;
  presentation?.dispose();presentation=null;shadowCenter=null;audit.scene=null;audit.appearance=null;
  // Shared appearance uses sRGB output; absent optional helpers keep the earlier renderer.
  renderer.outputEncoding=id==='nairobi'||immersive||detailed?THREE.sRGBEncoding:THREE.LinearEncoding;renderer.toneMapping=id==='nairobi'||immersive||detailed?THREE.ACESFilmicToneMapping:THREE.NoToneMapping;renderer.toneMappingExposure=1;
  const requestedUtilities=new URL(location.href).searchParams.get('utilities');
  utilities?.dispose();utilities=null;$('mombasaUtilities').hidden=true;$('utilitiesWarning').hidden=true;for(const id of ['utilitiesView','utilitiesFeature']){$(id).replaceChildren();const o=document.createElement('option');o.value='';o.textContent=id==='utilitiesView'?'Choose a mapped cluster…':'Inspect a source utility node…';$(id).append(o);}Object.assign(audit,{utilities:null,utilitiesFocus:null,utilitiesLayers:null,utilitiesWarning:null});
  const requestedFinish=new URL(location.href).searchParams.get('finish');
  const requestedRoadwork=new URL(location.href).searchParams.get('roadwork');
  const requestedLinks=new URL(location.href).searchParams.get('links');
  const requestedLoops=new URL(location.href).searchParams.get('loops');
  const requestedNeighborhoods=new URL(location.href).searchParams.get('neighborhoods');
  const requestedConnections=new URL(location.href).searchParams.get('connections');
  const requestedLocal=new URL(location.href).searchParams.get('local');
  const requestedIsland=new URL(location.href).searchParams.get('island'),requestedConstruction=new URL(location.href).searchParams.get('construction');
  finish?.dispose();finish=null;$('nairobiFinish').hidden=true;$('finishWarning').hidden=true;for(const id of ['finishView','finishFeature']){$(id).replaceChildren();const o=document.createElement('option');o.value='';o.textContent=id==='finishView'?'Choose a view…':'Inspect original source evidence…';$(id).append(o);}Object.assign(audit,{finish:null,finishFocus:null,finishLayers:null,finishWarning:null});
  const ticket=++epoch;reset();roadwork?.dispose();roadwork=null;neighborhoodsEvidence=null;$('mombasaRoadwork').hidden=true;$('roadworkWarning').hidden=true;for(const name of ['roadworkView','roadworkFeature']){$(name).replaceChildren();const o=document.createElement('option');o.value='';o.textContent=name==='roadworkView'?'Choose a staged-work sector…':'Inspect a parent or original-node run…';$(name).append(o);}links?.dispose();links=null;$('mombasaLinks').hidden=true;$('linksWarning').hidden=true;for(const name of ['linksView','linksFeature']){$(name).replaceChildren();const o=document.createElement('option');o.value='';o.textContent=name==='linksView'?'Choose a source link sector…':'Inspect one original source link…';$(name).append(o);}loops?.dispose();loops=null;$('mombasaLoops').hidden=true;$('loopsWarning').hidden=true;$('loopsView').replaceChildren();const loopOption=document.createElement('option');loopOption.value='';loopOption.textContent='Choose a closed source loop…';$('loopsView').append(loopOption);neighborhoods?.dispose();neighborhoods=null;$('mombasaNeighborhoods').hidden=true;$('neighborhoodsWarning').hidden=true;for(const name of ['neighborhoodsView','neighborhoodsFeature']){$(name).replaceChildren();const option=document.createElement('option');option.value='';option.textContent=name==='neighborhoodsView'?'Choose a source review sector…':'Inspect a remaining source way…';$(name).append(option);}connections?.dispose();connections=null;$('mombasaConnections').hidden=true;$('connectionsWarning').hidden=true;for(const name of ['connectionsView','connectionsFeature']){$(name).replaceChildren();const option=document.createElement('option');option.value='';option.textContent=name==='connectionsView'?'Choose a source-connection view…':'Inspect one source way…';$(name).append(option);}local?.dispose();local=null;$('mombasaLocal').hidden=true;$('localWarning').hidden=true;$('localView').replaceChildren();const localPlaceholder=document.createElement('option');localPlaceholder.value='';localPlaceholder.textContent='Choose a local view…';$('localView').append(localPlaceholder);island?.dispose();island=null;$('mombasaIsland').hidden=true;$('islandWarning').hidden=true;$('islandView').replaceChildren();const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Choose an island view…';$('islandView').append(placeholder);construction?.dispose();construction=null;$('mombasaConstruction').hidden=true;$('constructionWarning').hidden=true;$('constructionView').replaceChildren();Object.assign(audit,{ready:false,city:id,construction:null,constructionFocus:null,island:null,islandFocus:null,islandLayers:null,islandWarning:null,local:null,localFocus:null,localLayers:null,localWarning:null,connections:null,connectionsFocus:null,connectionsFeature:null,connectionsLayers:null,connectionsWarning:null,neighborhoods:null,neighborhoodsFocus:null,neighborhoodsFeature:null,neighborhoodsLayers:null,neighborhoodsWarning:null,loops:null,loopsFocus:null,loopsLayers:null,loopsWarning:null,links:null,linksFocus:null,linksFeature:null,linksLayers:null,linksWarning:null,roadwork:null,roadworkFocus:null,roadworkFeature:null,roadworkLayers:null,roadworkWarning:null,layers:null,sourceSegments:0,buildingCount:0,frame:null,warning:null,error:null});city=null;lanes=new Map();$('search').value='';search();remove(roads);remove(buildings);roads=buildings=null;
  $('roads').textContent=$('buildings').textContent='—';$('components').textContent=$('source').textContent='';$('warnings').replaceChildren();
  const entry=index.cities.find(c=>c.id===id);$('cityName').textContent=entry.name.toUpperCase()+' / CONSTRUCTION';$('coverage').textContent=entry.review;
  const hash=new URL(location.href);hash.searchParams.set('city',id);history.replaceState(null,'',hash);
  if(!entry.file){message(`${entry.name}: source acquisition pending. No road geometry or generic city blocks substituted.`);audit.ready=true;return;}
  message(`Loading ${entry.name} source geometry…`);
  try{
    if(!/^[a-z0-9-]+\.json$/.test(entry.file))throw Error('Unsafe source filename');
    const data=await json('/city-data/'+entry.file);if(ticket!==epoch)return;
    const prepared=core.prepare(data);if(data.id!==id)throw Error('City identity mismatch');
    city=data;lanes=prepared;roads=lines([...lanes.values()]);
    if(typeof AuraIconicLandmarks!=='undefined'&&typeof AuraNairobiDetail!=='undefined')try{iconic=AuraIconicLandmarks.createCity(THREE,city);scene.add(iconic.group);audit.iconic=iconic.result;}catch(e){iconic?.dispose();iconic=null;audit.iconicWarning=e.message;}
    const detailedIds=new Set(iconic?.result.sourceIds||[]);buildings=buildingBatch(city.buildings.filter(b=>!detailedIds.has(b.sourceId)));
    if(immersive)$('roadLayer').checked=false;
    roads.visible=$('roadLayer').checked;buildings.visible=$('buildingLayer').checked;if(iconic)iconic.group.visible=buildings.visible;rig.fit(city.bounds);rig.pitch=.8;
    $('roads').textContent=String(entry.roadWayCount??'—');$('buildings').textContent=city.buildings.length.toLocaleString();
    const sizes=city.validation.weakComponentSizes||[];
    $('components').textContent=`${lanes.size.toLocaleString()} directed source segments · ${sizes.length} weak components (segment counts: ${sizes.join(', ')}). ${buildings.userData.inferred.toLocaleString()} building heights inferred; facade colours are artistic or unverified source tags, not height confidence. None independently surveyed.`;
    $('source').textContent=`${city.source.attribution} · ODbL-1.0. Map snapshot: ${city.source.date||'unknown'}. Mirror SHA-256: ${city.source.mirrorSha256||city.source.sha256}. Original geometry and map rights remain separate from application code.`;
    const link=document.createElement('a');link.href=city.source.url;link.textContent='Pinned source ↗';link.target='_blank';link.rel='noopener noreferrer';$('source').append(document.createElement('br'),link);
    for(const warning of city.validation.warnings||[]){const li=document.createElement('li');li.textContent=warning;$('warnings').append(li);}
    search();message('SOURCE DRAFT / Partial coverage. Inspect connected street segments; no missing streets, intercity roads or sea crossings are filled in.');
    if(id==='mombasa')try{
      if(typeof AuraMombasaConstruction==='undefined')throw Error('Optional construction renderer unavailable');
      const evidence=await json('/mombasa-construction.json');if(ticket!==epoch)return;
      construction=AuraMombasaConstruction.create(THREE,evidence,city);scene.add(construction.group);audit.construction=construction.result;$('mombasaConstruction').hidden=false;
      for(const v of construction.result.targets){const option=document.createElement('option');option.value=v.id;option.textContent=v.name;$('constructionView').append(option);}
      syncConstructionLayers();
      const a=construction.result;$('constructionSummary').textContent=a.pavement.length+' complete arterial pieces constructed / '+a.audit.filter(r=>r.status==='withheld-building-envelope-conflict').length+' building-envelope conflicts withheld / '+a.audit.filter(r=>r.status==='reference-only-grade-unresolved').length+' grade-only pieces. Widths/paint and flat datum are display estimates, not surveyed carriageways.';
      const requested=requestedConstruction;focusConstruction(a.targets.some(v=>v.id===requested)?requested:'makupa-circus');
    }catch(e){if(ticket!==epoch)return;construction?.dispose();construction=null;audit.construction=null;audit.warning=e.message;$('constructionWarning').hidden=false;$('constructionWarning').textContent='Optional Mombasa construction evidence unavailable/invalid. Earlier source streets and buildings remain available; no replacement geometry is invented.';}
    if(id==='mombasa'&&construction)try{
      if(typeof AuraMombasaIsland==='undefined')throw Error('Optional island renderer unavailable');
      const evidence=await json('/mombasa-island.json');if(ticket!==epoch)return;
      island=AuraMombasaIsland.create(THREE,evidence,city,construction.result);scene.add(island.group);audit.island=island.result;$('mombasaIsland').hidden=false;
      for(const v of island.result.targets){const option=document.createElement('option');option.value=v.id;option.textContent=v.name;$('islandView').append(option);}
      syncIslandLayers();const a=island.result;$('islandSummary').textContent=a.constructed.length+' additional complete street pieces / '+a.references.length+' withheld · 2 existing market plans / no duplicate buildings · 2 bounded water polygons. Tudor Creek: 27/29 missing members; Kilindini Harbour: 3/6 missing. No invented closure.';
      if(requestedIsland||!requestedConstruction)focusIsland(a.targets.some(v=>v.id===requestedIsland)?requestedIsland:'nkrumah');
    }catch(e){if(ticket!==epoch)return;island?.dispose();island=null;audit.island=null;audit.islandWarning=e.message;$('islandWarning').hidden=false;$('islandWarning').textContent='Optional island source evidence unavailable/invalid; earlier arterial construction and source city remain available. No replacement streets, market plans or shoreline invented.';}
    if(id==='mombasa'&&construction)try{
      if(typeof AuraMombasaLocal==='undefined')throw Error('Optional local renderer unavailable');
      const evidence=await json('/mombasa-local.json');if(ticket!==epoch)return;
      local=AuraMombasaLocal.create(THREE,evidence,city,construction.result);scene.add(local.group);audit.local=local.result;$('mombasaLocal').hidden=false;
      for(const v of local.result.targets){const option=document.createElement('option');option.value=v.id;option.textContent=v.name;$('localView').append(option);}
      syncLocalLayers();const a=local.result;$('localSummary').textContent=a.constructed.length+' complete local street pieces / '+a.references.length+' withheld (including one unresolved grade) · '+a.greenAudit.length+' exact green-space plans · '+a.palms.length+' original artistic palms in five mapped parks. No new buildings, paths or driving links.';
      if(requestedLocal)focusLocal(a.targets.some(v=>v.id===requestedLocal)?requestedLocal:'uhuru-garden');
    }catch(e){if(ticket!==epoch)return;local?.dispose();local=null;audit.local=null;audit.localWarning=e.message;$('localWarning').hidden=false;$('localWarning').textContent='Optional local streets / park scenery unavailable or invalid. Earlier street construction, water and source city remain available. No replacement planting or local streets invented.';}
    if(id==='mombasa'&&construction)try{
      if(typeof AuraMombasaConnections==='undefined'||!local)throw Error('Optional connections renderer / previous planting context unavailable');
      const evidence=await json('/mombasa-connections.json');if(ticket!==epoch)return;
      connections=AuraMombasaConnections.create(THREE,evidence,city,construction.result,local.result);scene.add(connections.group);audit.connections=connections.result;$('mombasaConnections').hidden=false;
      for(const v of connections.result.targets){const option=document.createElement('option');option.value=v.id;option.textContent=v.name;$('connectionsView').append(option);}
      for(const v of connections.result.inspections){const option=document.createElement('option');option.value=v.sourceId;option.textContent=v.sourceId+' · '+v.name+' · '+v.status;$('connectionsFeature').append(option);}
      syncConnectionsLayers();const a=connections.result;$('connectionsSummary').textContent=a.streets.length+' additional unnamed street pieces · '+a.walking.length+' walking lines / '+a.areas.length+' exact footway area · '+a.references.length+' withheld/reference-only pieces. No new source joins, stairs, bridge decks or routes.';
      if(requestedConnections)focusConnections(a.targets.some(v=>v.id===requestedConnections)?requestedConnections:'mapped-park-paths');
    }catch(e){if(ticket!==epoch)return;connections?.dispose();connections=null;audit.connections=null;audit.connectionsWarning=e.message;$('connectionsWarning').hidden=false;$('connectionsWarning').textContent='Optional pedestrian/local-gap evidence unavailable or invalid. Earlier construction, parks, water and source-city inspection remain available. No replacement connections invented.';}
    if(id==='mombasa'&&construction)try{
      if(typeof AuraMombasaNeighborhoods==='undefined'||!local||!connections)throw Error('Optional neighborhood renderer / earlier source context unavailable');
      const evidence=await json('/mombasa-neighborhoods.json');if(ticket!==epoch)return;
      neighborhoods=AuraMombasaNeighborhoods.create(THREE,evidence,city,{base:construction.result,local:local.result,connections:connections.result});scene.add(neighborhoods.group);neighborhoodsEvidence=evidence;audit.neighborhoods=neighborhoods.result;$('mombasaNeighborhoods').hidden=false;
      for(const v of neighborhoods.result.targets){const option=document.createElement('option');option.value=v.id;option.textContent=v.name;$('neighborhoodsView').append(option);}
      for(const v of neighborhoods.result.inspections){const option=document.createElement('option');option.value=v.sourceId;option.textContent=v.sourceId+' · '+v.status;$('neighborhoodsFeature').append(option);}
      syncNeighborhoodsLayers();const a=neighborhoods.result;$('neighborhoodsSummary').textContent=a.pavement.length+' additional complete unnamed street pieces · '+a.conflicts.length+' footprint conflicts withheld · '+a.references.length+' access/closed-loop references. All 350 remaining source residential pieces reviewed, not full Mombasa coverage.';
      if(requestedNeighborhoods)focusNeighborhoods(a.targets.some(v=>v.id===requestedNeighborhoods)?requestedNeighborhoods:'middle-central');
    }catch(e){if(ticket!==epoch)return;neighborhoods?.dispose();neighborhoods=null;neighborhoodsEvidence=null;audit.neighborhoods=null;audit.neighborhoodsWarning=e.message;$('neighborhoodsWarning').hidden=false;$('neighborhoodsWarning').textContent='Optional remaining-residential evidence unavailable or invalid. Earlier source city and available construction/park/walking layers remain. No replacement streets invented.';}
    if(id==='mombasa'&&construction)try{
      if(typeof AuraMombasaLoops==='undefined'||!local||!neighborhoods)throw Error('Optional loop renderer / earlier source context unavailable');
      const evidence=await json('/mombasa-loops.json');if(ticket!==epoch)return;
      loops=AuraMombasaLoops.create(THREE,evidence,city,{local:local.result,neighborhoods:neighborhoods.result});scene.add(loops.group);audit.loops=loops.result;$('mombasaLoops').hidden=false;
      for(const v of loops.result.targets){const option=document.createElement('option');option.value=v.id;option.textContent=v.name;$('loopsView').append(option);}
      syncLoopsLayers();const a=loops.result;$('loopsSummary').textContent=a.pavement.length+' closed source loops surfaced / '+a.references.length+' withheld. Original polygonal alignments, welded GPU seams and unfilled centres. Earlier batch30 review inventory unchanged.';
      if(requestedLoops)focusLoops(a.targets.some(v=>v.id===requestedLoops)?requestedLoops:'source-roundabout');
    }catch(e){if(ticket!==epoch)return;loops?.dispose();loops=null;audit.loops=null;audit.loopsWarning=e.message;$('loopsWarning').hidden=false;$('loopsWarning').textContent='Optional closed-loop evidence unavailable or invalid. Earlier city and construction remain available; batch30 source-loop references are retained. No replacement circles or centre fill invented.';}
    if(id==='mombasa'&&construction)try{
      if(typeof AuraMombasaLinks==='undefined'||!local)throw Error('Optional link renderer / previous planting context unavailable');
      const evidence=await json('/mombasa-links.json');if(ticket!==epoch)return;
      links=AuraMombasaLinks.create(THREE,evidence,city,{local:local.result});scene.add(links.group);audit.links=links.result;$('mombasaLinks').hidden=false;
      for(const v of links.result.targets){const o=document.createElement('option');o.value=v.id;o.textContent=v.name;$('linksView').append(o);}
      for(const v of links.result.inspections){const o=document.createElement('option');o.value=v.sourceId;o.textContent=v.sourceId+' · '+v.status;$('linksFeature').append(o);}
      syncLinksLayers();const a=links.result;$('linksSummary').textContent=a.pavement.length+' complete source link strips / '+a.references.length+' withheld. Original vertices and source ends; no new junction fill. All 276 service ways stay reference-only in the earlier source audit.';
      if(requestedLinks){const feature=a.inspections.some(v=>v.sourceId===requestedLinks);focusLinks(feature?requestedLinks:a.targets.some(v=>v.id===requestedLinks)?requestedLinks:'middle-central',feature);}
    }catch(e){if(ticket!==epoch)return;links?.dispose();links=null;audit.links=null;audit.linksWarning=e.message;$('linksWarning').hidden=false;$('linksWarning').textContent='Optional source-link evidence unavailable or invalid. Earlier source city/construction remain available. No replacement links, junction fills or service-road permissions invented.';}
    if(id==='mombasa'&&construction)try{
      if(typeof AuraMombasaRoadwork==='undefined'||!local||!neighborhoods||!neighborhoodsEvidence)throw Error('Optional staged-work renderer / previous conflict context unavailable');
      const evidence=await json('/mombasa-roadwork.json');if(ticket!==epoch)return;
      roadwork=AuraMombasaRoadwork.create(THREE,evidence,city,{local:local.result,neighborhoods:neighborhoods.result,waterGuards:neighborhoodsEvidence.waterGuards});scene.add(roadwork.group);audit.roadwork=roadwork.result;$('mombasaRoadwork').hidden=false;
      for(const v of roadwork.result.targets){const o=document.createElement('option');o.value=v.id;o.textContent=v.name;$('roadworkView').append(o);}
      for(const v of roadwork.result.inspections){const o=document.createElement('option');o.value=v.id;o.textContent=v.id+' · '+v.status;$('roadworkFeature').append(o);}
      syncRoadworkLayers();const a=roadwork.result.summary;$('roadworkSummary').textContent=a.acceptedRuns+' separately staged runs · '+(a.constructedLengthM/1000).toFixed(3)+'km on '+a.parentsWithWork+' conflict parents · '+a.withheldEdges+' original edges remain unbuilt. All 123 whole-way exclusions and all 276 service references stay unchanged.';
      if(requestedRoadwork){const feature=roadwork.result.inspections.some(v=>v.id===requestedRoadwork);focusRoadwork(feature?requestedRoadwork:roadwork.result.targets.some(v=>v.id===requestedRoadwork)?requestedRoadwork:'middle-central',feature);}
    }catch(e){if(ticket!==epoch)return;roadwork?.dispose();roadwork=null;audit.roadwork=null;audit.roadworkWarning=e.message;$('roadworkWarning').hidden=false;$('roadworkWarning').textContent='Optional staged road-work evidence unavailable or invalid. Earlier construction/conflict references remain. No gap bridging, replacement surfaces or access permissions invented.';}
    if(id==='mombasa'&&construction)try{
      if(typeof AuraMombasaUtilities==='undefined'||!local||!connections||!neighborhoodsEvidence)throw Error('Optional mapped utility renderer / guard context unavailable');
      const evidence=await json('/mombasa-utilities.json');if(ticket!==epoch)return;await AuraMombasaUtilities.verifyIntegrity(evidence);if(ticket!==epoch)return;
      utilities=AuraMombasaUtilities.create(THREE,evidence,city,{local:local.result,connections:connections.result,waterGuards:neighborhoodsEvidence.waterGuards});scene.add(utilities.group);audit.utilities=utilities.result;$('mombasaUtilities').hidden=false;
      for(const v of utilities.result.targets){const o=document.createElement('option');o.value=v.id;o.textContent=v.name;$('utilitiesView').append(o);}
      for(const v of utilities.result.inspections){const o=document.createElement('option');o.value=v.sourceId;o.textContent=v.sourceId+' · '+v.status;$('utilitiesFeature').append(o);}
      const a=utilities.result.summary;$('utilitiesSummary').textContent=a.displayedPoles+'/'+a.mappedPoles+' mapped utility locations displayed; '+a.referencePoles+' remain conflict references. This partial source contains 0 street lamps and 0 drain/ditch ways, not evidence that none exist. Existing 36 mapped pathways remain in their original review layer.';
      syncUtilitiesLayers();if(requestedUtilities)focusUtilities(requestedUtilities);
    }catch(e){if(ticket!==epoch)return;utilities?.dispose();utilities=null;audit.utilities=null;audit.utilitiesWarning=e.message;$('mombasaUtilities').hidden=true;$('utilitiesWarning').hidden=false;$('utilitiesWarning').textContent='Optional utility evidence unavailable or invalid. Original city, paths, palms and roadwork remain unchanged; no substitute pole locations, wires, lights or drains invented.';}
    if(id==='nairobi')try{
      if(typeof AuraNairobiRoadwork==='undefined')throw Error('Optional Nairobi road-finish renderer unavailable');
      const evidence=await json('/nairobi-roadwork.json');if(ticket!==epoch)return;await AuraNairobiRoadwork.verifyIntegrity(evidence);if(ticket!==epoch)return;
      finish=AuraNairobiRoadwork.create(THREE,evidence,city,{loadTextures:true});if(immersive&&detailed)finish.group.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});scene.add(finish.group);audit.finish=finish.result;$('nairobiFinish').hidden=false;
      for(const v of finish.result.targets){const o=document.createElement('option');o.value=v.id;o.textContent=v.name;$('finishView').append(o);}
      for(const v of finish.result.inspections){const o=document.createElement('option');o.value=v.id;o.textContent=v.name+' · '+v.status;$('finishFeature').append(o);}
      const a=finish.result.summary;$('finishSummary').textContent=a.constructedRoads+' checked road ways · '+(a.roadLengthM/1000).toFixed(3)+'km / '+a.constructedPaths+' mapped pathways · '+(a.pathLengthM/1000).toFixed(3)+'km. '+a.referenceWays+' ways stay references. '+a.displayedLamps+'/'+a.mappedLamps+' mapped lamp positions displayed; '+a.mappedDrainReferences+' mapped drains in this incomplete source. No invented drainage or city links.';
      if(typeof AuraNairobiPublicRealm!=='undefined')try{
       const realmEvidence=await json('/nairobi-public-realm.json');if(ticket!==epoch)return;await AuraNairobiPublicRealm.verifyIntegrity(realmEvidence);if(ticket!==epoch)return;
       publicRealm=AuraNairobiPublicRealm.create(THREE,realmEvidence,city,finish.result);scene.add(publicRealm.group);
       const r=publicRealm.result;audit.publicRealm={sourceAreas:r.sourceAreas,renderedAreas:r.renderedAreas,withheldAreas:r.withheldAreas.length,displayedTrees:r.trees.length,withheldTrees:r.withheldTrees.length,kerbBlocks:r.kerbs.length,sourceIslands:r.sourceIslands,sourceDrains:r.sourceDrains,sourcePoles:r.sourcePoles,newRoadConnections:0,newInferredMedians:0,newInferredDrains:0};
       $('realmStatus').textContent=r.renderedAreas+'/'+r.sourceAreas+' source ground areas displayed · '+r.trees.length+' mapped trees, varied illustrative foliage · raised edge blocks within accepted road shoulders. This source has '+r.sourceIslands+' mapped splitter islands and '+r.sourceDrains+' drain ways; missing infrastructure is not inferred. Colours/condition and kerb dimensions are artistic, not surveyed.';
       publicRealm.layers.trees.visible=$('realmTrees').checked;publicRealm.layers.kerbs.visible=$('realmKerbs').checked;
      }catch(e){publicRealm?.dispose();publicRealm=null;audit.publicRealmWarning=e.message;$('realmStatus').textContent='Optional surface/trees unavailable: '+e.message+'. Original streets remain.';}
      syncFinishLayers();finish.updateWetness(Number($('finishWetness').value));if(requestedFinish)focusFinish(requestedFinish);else focusFinish('cbd');
    }catch(e){if(ticket!==epoch)return;finish?.dispose();finish=null;audit.finish=null;audit.finishWarning=e.message;$('nairobiFinish').hidden=true;$('finishWarning').hidden=false;$('finishWarning').textContent='Optional Nairobi finish unavailable or invalid. Original city streets/buildings remain; no replacement geography or infrastructure invented.';}
    const appearanceRoots=[construction?.group,island?.group,local?.group,connections?.group,neighborhoods?.group,loops?.group,links?.group,roadwork?.group,utilities?.group];
    audit.appearance=null;if(detailed){if(id==='mombasa')AuraCityAppearance.decodeRoots(appearanceRoots);audit.appearance={version:39,city:id,buildings:city.buildings.length,geometryModified:false,observedFacades:false,roads:id==='mombasa'?AuraCityAppearance.finishRoads(THREE,appearanceRoots):{meshes:finish?.layers.roads.children.length||0,sharedRoadFinish:true}};}
    if(immersive&&['mombasa','nairobi'].includes(id))try{
      if(!detailed&&id==='mombasa')AuraMombasaScene.finishExisting(appearanceRoots);
      const accepted=id==='nairobi'?(finish?.result.roads||[]):[...(construction?.result.pavement||[]),...(island?.result.constructed||[]),...(local?.result.constructed||[])];
      presentation=AuraMombasaScene.create(THREE,{city,accepted,rig,scene,canvas,onMode:()=>{stop();auto=false;$('orbit').setAttribute('aria-pressed','false');}});
      document.title=(id==='nairobi'?'Nairobi':'Mombasa')+' · AuraFleet city scene';$('sceneShell').hidden=false;message('');
    }catch(e){audit.sceneWarning=e.message;document.body.classList.remove('cityScene');message('Street presentation unavailable; original aerial city remains. No replacement geometry invented.');}
    else if(sceneRequested&&!immersive)message('Optional city-scene module unavailable. Showing the original engineering view; no substitute city geometry.');
    Object.assign(audit,{ready:true,city:id,sourceSegments:lanes.size,buildingCount:city.buildings.length,frame:city.geo});

  }catch(e){if(ticket===epoch){iconic?.dispose();iconic=null;audit.iconic=null;remove(roads);remove(buildings);roads=buildings=null;city=null;lanes=new Map();search();message(e.message+' · See the acquisition guide. No fallback geography is used.');audit.ready=true;audit.error=e.message;}}
}


function clearUtilitiesFocus(){if(!audit.utilitiesFocus)return;audit.utilitiesFocus=null;$('utilitiesView').value=$('utilitiesFeature').value='';const u=new URL(location.href);u.searchParams.delete('utilities');history.replaceState(null,'',u);}
function focusUtilities(id){if(!utilities)return;const feature=utilities.result.inspections.find(v=>v.id===id),v=feature||utilities.result.targets.find(v=>v.id===id);if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;
 for(const name of ['construction','island','local','connections','neighborhoods','loops','links','roadwork']){$(name+'View').value='';$(name+'Prev').disabled=$(name+'Next').disabled=true;if($(name+'Feature'))$(name+'Feature').value='';audit[name+'Focus']=null;if(name+'Feature' in audit)audit[name+'Feature']=null;}
 $('utilitiesView').value=feature?'':id;$('utilitiesFeature').value=feature?id:'';audit.utilitiesFocus=id;$('utilitiesEvidence').textContent=feature?JSON.stringify({sourceId:v.sourceId,tags:v.tags,sourceGeometry:v.sourceGeometry,point:v.point,status:v.status,conflicts:v.conflicts,displayShiftM:0,heightM:6,formStatus:v.formStatus,publicAccessVerified:false,newWires:0,newLights:0,newDrainGeometry:0},null,2):'Mapped locations only. Symbolic 6 m supports at unchanged source points; no inferred wires, luminaire, operational power network or engineered drainage.';
 if(feature&&v.conflicts.length){$('utilitiesReferences').checked=true;syncUtilitiesLayers();}const u=new URL(location.href);for(const name of ['construction','island','local','connections','neighborhoods','loops','links','roadwork','finish'])u.searchParams.delete(name);u.searchParams.set('utilities',id);history.replaceState(null,'',u);
}
function syncUtilitiesLayers(){if(!utilities)return;const map={poles:'utilitiesPoles',references:'utilitiesReferences'};audit.utilitiesLayers={};for(const [k,id]of Object.entries(map)){utilities.layers[k].visible=$(id).checked;audit.utilitiesLayers[k]=utilities.layers[k].visible;}}
$('utilitiesView').onchange=()=>focusUtilities($('utilitiesView').value);$('utilitiesFeature').onchange=()=>focusUtilities($('utilitiesFeature').value);for(const id of ['utilitiesPoles','utilitiesReferences'])$(id).onchange=syncUtilitiesLayers;

function focusFinish(id){clearUtilitiesFocus();if(!finish)return;const feature=finish.result.inspections.find(v=>v.id===id),v=feature||finish.result.targets.find(v=>v.id===id);if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;$('finishView').value=feature?'':id;$('finishFeature').value=feature?id:'';audit.finishFocus=id;
 $('finishEvidence').textContent=feature?v.sourceId+' · '+v.status+' · '+(v.lengthM==null?'Mapped lamp; artistic6m upright form, not an authentic lamp survey.':v.widthM+'m illustrative width / '+v.material+' ('+v.surfaceStatus+'). ')+(v.warning||'')+' No new topology, gap fill, legal access or verified current condition.':v.name+' · checked original alignments only; no fabricated roads, drains or flyover decks.';
 if(feature&&v.status!=='constructed-source-strip'&&v.status!=='mapped-location-artistic-pole'){$('finishReferences').checked=true;syncFinishLayers();}const u=new URL(location.href);u.searchParams.set('finish',id);history.replaceState(null,'',u);
}
function syncFinishLayers(){if(!finish)return;audit.finishLayers={};for(const [k,id]of Object.entries({roads:'finishRoads',paths:'finishPaths',lamps:'finishLamps',references:'finishReferences'})){finish.layers[k].visible=$(id).checked;audit.finishLayers[k]=finish.layers[k].visible;}if(publicRealm)publicRealm.layers.paths.visible=$('finishPaths').checked;}
$('finishView').onchange=()=>focusFinish($('finishView').value);$('finishFeature').onchange=()=>focusFinish($('finishFeature').value);
for(const id of ['finishRoads','finishPaths','finishLamps','finishReferences'])$(id).onchange=syncFinishLayers;
for(const [id,key]of [['realmTrees','trees'],['realmKerbs','kerbs']])$(id).onchange=()=>{if(publicRealm)publicRealm.layers[key].visible=$(id).checked;};
$('finishWetness').oninput=()=>{finish?.updateWetness(Number($('finishWetness').value));publicRealm?.updateWetness(Number($('finishWetness').value));audit.finishWetness=Number($('finishWetness').value);};

function clearRoadworkFocus(){$('roadworkView').value=$('roadworkFeature').value='';$('roadworkPrev').disabled=$('roadworkNext').disabled=true;audit.roadworkFocus=audit.roadworkFeature=null;}
function focusRoadwork(id,feature=false){clearUtilitiesFocus();
 if(!roadwork)return;const ts=feature?roadwork.result.inspections:roadwork.result.targets,i=ts.findIndex(v=>v.id===id),v=ts[i];if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;
 for(const name of ['construction','island','local','connections','neighborhoods','loops','links']){$(name+'View').value='';$(name+'Prev').disabled=$(name+'Next').disabled=true;}
 for(const name of ['connections','neighborhoods','links'])$(name+'Feature').value='';audit.constructionFocus=audit.islandFocus=audit.localFocus=audit.connectionsFocus=audit.connectionsFeature=audit.neighborhoodsFocus=audit.neighborhoodsFeature=audit.loopsFocus=audit.linksFocus=audit.linksFeature=null;
 $('roadworkView').value=feature?'':id;$('roadworkFeature').value=feature?id:'';$('roadworkPrev').disabled=feature||i===0;$('roadworkNext').disabled=feature||i===ts.length-1;$('roadworkEvidence').textContent=feature?v.statusText:v.status;audit.roadworkFocus=feature?null:id;audit.roadworkFeature=feature?id:null;
 if(feature&&v.status!=='constructed-source-node-run'){$('roadworkWithheld').checked=true;syncRoadworkLayers();}
 const url=new URL(location.href);for(const k of ['construction','island','local','connections','neighborhoods','loops','links'])url.searchParams.delete(k);url.searchParams.set('roadwork',id);history.replaceState(null,'',url);
}
function syncRoadworkLayers(){if(!roadwork)return;audit.roadworkLayers={};for(const [k,id]of Object.entries({pavement:'roadworkPavement',withheld:'roadworkWithheld',references:'roadworkReferences'})){roadwork.layers[k].visible=$(id).checked;audit.roadworkLayers[k]=roadwork.layers[k].visible;}}
$('roadworkView').onchange=()=>focusRoadwork($('roadworkView').value);
$('roadworkFeature').onchange=()=>focusRoadwork($('roadworkFeature').value,true);
for(const [button,delta]of [['roadworkPrev',-1],['roadworkNext',1]])$(button).onclick=()=>{if(roadwork){const ts=roadwork.result.targets,i=ts.findIndex(v=>v.id===$('roadworkView').value);focusRoadwork(ts[Math.max(0,Math.min(ts.length-1,i+delta))].id);}};
for(const id of ['roadworkPavement','roadworkWithheld','roadworkReferences'])$(id).onchange=syncRoadworkLayers;

function clearLinksFocus(){$('linksView').value=$('linksFeature').value='';$('linksPrev').disabled=$('linksNext').disabled=true;audit.linksFocus=audit.linksFeature=null;}
function focusLinks(id,feature=false){clearUtilitiesFocus();clearRoadworkFocus();
 if(!links)return;const ts=feature?links.result.inspections:links.result.targets,i=ts.findIndex(v=>(feature?v.sourceId:v.id)===id),v=ts[i];if(!v)return;
 stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;
 for(const name of ['construction','island','local','connections','neighborhoods','loops']){$(name+'View').value='';$(name+'Prev').disabled=$(name+'Next').disabled=true;}
 $('connectionsFeature').value=$('neighborhoodsFeature').value='';audit.constructionFocus=audit.islandFocus=audit.localFocus=audit.connectionsFocus=audit.connectionsFeature=audit.neighborhoodsFocus=audit.neighborhoodsFeature=audit.loopsFocus=null;
 $('linksView').value=feature?'':id;$('linksFeature').value=feature?id:'';$('linksPrev').disabled=feature||i===0;$('linksNext').disabled=feature||i===ts.length-1;$('linksEvidence').textContent=feature?v.statusText:v.status;audit.linksFocus=feature?null:id;audit.linksFeature=feature?id:null;
 const url=new URL(location.href);for(const k of ['construction','island','local','connections','neighborhoods','loops'])url.searchParams.delete(k);url.searchParams.set('links',id);url.searchParams.delete('roadwork');history.replaceState(null,'',url);
}
function syncLinksLayers(){if(!links)return;audit.linksLayers={};for(const [k,id]of Object.entries({pavement:'linksPavement',references:'linksReferences'})){links.layers[k].visible=$(id).checked;audit.linksLayers[k]=links.layers[k].visible;}}
$('linksView').onchange=()=>focusLinks($('linksView').value);
$('linksFeature').onchange=()=>focusLinks($('linksFeature').value,true);
for(const [button,delta]of [['linksPrev',-1],['linksNext',1]])$(button).onclick=()=>{if(links){const ts=links.result.targets,i=ts.findIndex(v=>v.id===$('linksView').value);focusLinks(ts[Math.max(0,Math.min(ts.length-1,i+delta))].id);}};
for(const id of ['linksPavement','linksReferences'])$(id).onchange=syncLinksLayers;

function clearLoopsFocus(){$('loopsView').value='';$('loopsPrev').disabled=$('loopsNext').disabled=true;audit.loopsFocus=null;}
function clearNeighborhoodsFocus(){$('neighborhoodsView').value=$('neighborhoodsFeature').value='';$('neighborhoodsPrev').disabled=$('neighborhoodsNext').disabled=true;audit.neighborhoodsFocus=audit.neighborhoodsFeature=null;}
function clearConnectionsFocus(){$('connectionsView').value=$('connectionsFeature').value='';$('connectionsPrev').disabled=$('connectionsNext').disabled=true;audit.connectionsFocus=audit.connectionsFeature=null;}
function clearLocalFocus(){$('localView').value='';$('localPrev').disabled=$('localNext').disabled=true;audit.localFocus=null;}
function focusConstruction(id){clearUtilitiesFocus();clearRoadworkFocus();clearLinksFocus();clearLoopsFocus();clearNeighborhoodsFocus();clearConnectionsFocus();clearLocalFocus();$('islandView').value='';$('islandPrev').disabled=$('islandNext').disabled=true;audit.islandFocus=null;if(!construction)return;const targets=construction.result.targets,i=targets.findIndex(v=>v.id===id),v=targets[i];if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;$('constructionView').value=id;$('constructionEvidence').textContent=v.status;$('constructionPrev').disabled=i===0;$('constructionNext').disabled=i===targets.length-1;audit.constructionFocus=id;const url=new URL(location.href);url.searchParams.set('construction',id);url.searchParams.delete('island');url.searchParams.delete('local');url.searchParams.delete('connections');url.searchParams.delete('neighborhoods');url.searchParams.delete('loops');url.searchParams.delete('links');url.searchParams.delete('roadwork');history.replaceState(null,'',url);}
$('constructionView').onchange=()=>focusConstruction($('constructionView').value);
for(const [button,delta]of [['constructionPrev',-1],['constructionNext',1]])$(button).onclick=()=>{if(construction){const targets=construction.result.targets,i=targets.findIndex(v=>v.id===$('constructionView').value);focusConstruction(targets[Math.max(0,Math.min(targets.length-1,i+delta))].id);}};
function syncConstructionLayers(){if(!construction)return;construction.layers.pavement.visible=$('constructionPavement').checked;construction.layers.references.visible=$('constructionReferences').checked;audit.layers={pavement:construction.layers.pavement.visible,references:construction.layers.references.visible};}
$('constructionPavement').onchange=syncConstructionLayers;$('constructionReferences').onchange=syncConstructionLayers;
function focusIsland(id){clearUtilitiesFocus();clearRoadworkFocus();clearLinksFocus();clearLoopsFocus();clearNeighborhoodsFocus();clearConnectionsFocus();clearLocalFocus();if(!island)return;const targets=island.result.targets,i=targets.findIndex(v=>v.id===id),v=targets[i];if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;$('islandView').value=id;$('islandEvidence').textContent=v.status;$('islandPrev').disabled=i===0;$('islandNext').disabled=i===targets.length-1;$('constructionView').value='';$('constructionPrev').disabled=$('constructionNext').disabled=true;audit.islandFocus=id;audit.constructionFocus=null;const url=new URL(location.href);url.searchParams.set('island',id);url.searchParams.delete('construction');url.searchParams.delete('local');url.searchParams.delete('connections');url.searchParams.delete('neighborhoods');url.searchParams.delete('loops');url.searchParams.delete('links');url.searchParams.delete('roadwork');history.replaceState(null,'',url);}
function syncIslandLayers(){if(!island)return;const map={streets:'islandStreets',water:'islandWater',markets:'islandMarkets',references:'islandReferences'};audit.islandLayers={};for(const [key,id]of Object.entries(map)){island.layers[key].visible=$(id).checked;audit.islandLayers[key]=island.layers[key].visible;}}
$('islandView').onchange=()=>focusIsland($('islandView').value);
for(const [button,delta]of [['islandPrev',-1],['islandNext',1]])$(button).onclick=()=>{if(island){const targets=island.result.targets,i=targets.findIndex(v=>v.id===$('islandView').value);focusIsland(targets[Math.max(0,Math.min(targets.length-1,i+delta))].id);}};
for(const id of ['islandStreets','islandWater','islandMarkets','islandReferences'])$(id).onchange=syncIslandLayers;
function focusLocal(id){clearUtilitiesFocus();clearRoadworkFocus();clearLinksFocus();clearLoopsFocus();clearNeighborhoodsFocus();clearConnectionsFocus();if(!local)return;const targets=local.result.targets,i=targets.findIndex(v=>v.id===id),v=targets[i];if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;$('localView').value=id;$('localEvidence').textContent=v.status;$('localPrev').disabled=i===0;$('localNext').disabled=i===targets.length-1;for(const name of ['island','construction']){$(name+'View').value='';$(name+'Prev').disabled=$(name+'Next').disabled=true;}audit.localFocus=id;audit.islandFocus=audit.constructionFocus=null;const url=new URL(location.href);url.searchParams.delete('island');url.searchParams.delete('construction');url.searchParams.set('local',id);url.searchParams.delete('connections');url.searchParams.delete('neighborhoods');url.searchParams.delete('loops');url.searchParams.delete('links');url.searchParams.delete('roadwork');history.replaceState(null,'',url);}
function syncLocalLayers(){if(!local)return;const map={streets:'localStreets',green:'localGreen',palms:'localPalms',references:'localReferences'};audit.localLayers={};for(const [key,id]of Object.entries(map)){local.layers[key].visible=$(id).checked;audit.localLayers[key]=local.layers[key].visible;}}
$('localView').onchange=()=>focusLocal($('localView').value);
for(const [button,delta]of [['localPrev',-1],['localNext',1]])$(button).onclick=()=>{if(local){const targets=local.result.targets,i=targets.findIndex(v=>v.id===$('localView').value);focusLocal(targets[Math.max(0,Math.min(targets.length-1,i+delta))].id);}};
for(const id of ['localStreets','localGreen','localPalms','localReferences'])$(id).onchange=syncLocalLayers;
function focusConnections(id,feature=false){clearUtilitiesFocus();clearRoadworkFocus();clearLinksFocus();clearLoopsFocus();clearNeighborhoodsFocus();if(!connections)return;const list=feature?connections.result.inspections:connections.result.targets,i=list.findIndex(v=>(feature?v.sourceId:v.id)===id),v=list[i];if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;for(const name of ['construction','island','local']){$(name+'View').value='';$(name+'Prev').disabled=$(name+'Next').disabled=true;}audit.constructionFocus=audit.islandFocus=audit.localFocus=null;$('connectionsView').value=feature?'':id;$('connectionsFeature').value=feature?id:'';$('connectionsPrev').disabled=feature||i===0;$('connectionsNext').disabled=feature||i===list.length-1;$('connectionsEvidence').textContent=feature?v.statusText:v.status;audit.connectionsFocus=feature?null:id;audit.connectionsFeature=feature?id:null;if(feature&&/reference|withheld/.test(v.status)||!feature&&['makupa-grade','floating-reference'].includes(id)){$('connectionsReferences').checked=true;syncConnectionsLayers();}const url=new URL(location.href);for(const key of ['construction','island','local'])url.searchParams.delete(key);if(feature)url.searchParams.delete('connections');else url.searchParams.set('connections',id);url.searchParams.delete('neighborhoods');url.searchParams.delete('loops');url.searchParams.delete('links');url.searchParams.delete('roadwork');history.replaceState(null,'',url);}
function syncConnectionsLayers(){if(!connections)return;const map={streets:'connectionsStreets',walking:'connectionsWalking',areas:'connectionsAreas',references:'connectionsReferences'};audit.connectionsLayers={};for(const [key,id]of Object.entries(map)){connections.layers[key].visible=$(id).checked;audit.connectionsLayers[key]=connections.layers[key].visible;}}
$('connectionsView').onchange=()=>focusConnections($('connectionsView').value);
$('connectionsFeature').onchange=()=>focusConnections($('connectionsFeature').value,true);
for(const [button,delta]of [['connectionsPrev',-1],['connectionsNext',1]])$(button).onclick=()=>{if(connections){const ts=connections.result.targets,i=ts.findIndex(v=>v.id===$('connectionsView').value);focusConnections(ts[Math.max(0,Math.min(ts.length-1,i+delta))].id);}};
for(const id of ['connectionsStreets','connectionsWalking','connectionsAreas','connectionsReferences'])$(id).onchange=syncConnectionsLayers;
function focusNeighborhoods(id,feature=false){clearUtilitiesFocus();clearRoadworkFocus();clearLinksFocus();clearLoopsFocus();if(!neighborhoods)return;const list=feature?neighborhoods.result.inspections:neighborhoods.result.targets,i=list.findIndex(v=>(feature?v.sourceId:v.id)===id),v=list[i];if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;for(const name of ['construction','island','local','connections']){$(name+'View').value='';$(name+'Prev').disabled=$(name+'Next').disabled=true;}$('connectionsFeature').value='';audit.constructionFocus=audit.islandFocus=audit.localFocus=audit.connectionsFocus=audit.connectionsFeature=null;$('neighborhoodsView').value=feature?'':id;$('neighborhoodsFeature').value=feature?id:'';$('neighborhoodsPrev').disabled=feature||i===0;$('neighborhoodsNext').disabled=feature||i===list.length-1;$('neighborhoodsEvidence').textContent=feature?v.statusText:v.accepted+' accepted / '+v.withheld+' withheld / '+v.review+' review-only. '+v.status;audit.neighborhoodsFocus=feature?null:id;audit.neighborhoodsFeature=feature?id:null;if(feature&&v.status!=='constructed-source-residential'){$(v.status.startsWith('withheld-')?'neighborhoodsConflicts':'neighborhoodsReferences').checked=true;syncNeighborhoodsLayers();}const url=new URL(location.href);for(const key of ['construction','island','local','connections'])url.searchParams.delete(key);if(feature)url.searchParams.delete('neighborhoods');else url.searchParams.set('neighborhoods',id);url.searchParams.delete('loops');url.searchParams.delete('links');url.searchParams.delete('roadwork');history.replaceState(null,'',url);}
function syncNeighborhoodsLayers(){if(!neighborhoods)return;const map={pavement:'neighborhoodsPavement',conflicts:'neighborhoodsConflicts',references:'neighborhoodsReferences'};audit.neighborhoodsLayers={};for(const [key,id]of Object.entries(map)){neighborhoods.layers[key].visible=$(id).checked;audit.neighborhoodsLayers[key]=neighborhoods.layers[key].visible;}}
$('neighborhoodsView').onchange=()=>focusNeighborhoods($('neighborhoodsView').value);
$('neighborhoodsFeature').onchange=()=>focusNeighborhoods($('neighborhoodsFeature').value,true);
for(const [button,delta]of [['neighborhoodsPrev',-1],['neighborhoodsNext',1]])$(button).onclick=()=>{if(neighborhoods){const ts=neighborhoods.result.targets,i=ts.findIndex(v=>v.id===$('neighborhoodsView').value);focusNeighborhoods(ts[Math.max(0,Math.min(ts.length-1,i+delta))].id);}};
for(const id of ['neighborhoodsPavement','neighborhoodsConflicts','neighborhoodsReferences'])$(id).onchange=syncNeighborhoodsLayers;
function focusLoops(id){clearUtilitiesFocus();clearRoadworkFocus();clearLinksFocus();if(!loops)return;const ts=loops.result.targets,i=ts.findIndex(v=>v.id===id),v=ts[i];if(!v)return;stop();rig.target=v.point.slice();rig.distance=v.distanceM;rig.pitch=.85;rig.yaw=.6;for(const name of ['construction','island','local','connections','neighborhoods']){$(name+'View').value='';$(name+'Prev').disabled=$(name+'Next').disabled=true;}$('connectionsFeature').value=$('neighborhoodsFeature').value='';audit.constructionFocus=audit.islandFocus=audit.localFocus=audit.connectionsFocus=audit.connectionsFeature=audit.neighborhoodsFocus=audit.neighborhoodsFeature=null;$('loopsView').value=id;$('loopsPrev').disabled=i===0;$('loopsNext').disabled=i===ts.length-1;$('loopsEvidence').textContent=v.status;audit.loopsFocus=id;const url=new URL(location.href);for(const key of ['construction','island','local','connections','neighborhoods'])url.searchParams.delete(key);url.searchParams.set('loops',id);url.searchParams.delete('links');url.searchParams.delete('roadwork');history.replaceState(null,'',url);}
function syncLoopsLayers(){if(!loops)return;const map={pavement:'loopsPavement',references:'loopsReferences',seams:'loopsSeams'};audit.loopsLayers={};for(const [key,id]of Object.entries(map)){loops.layers[key].visible=$(id).checked;audit.loopsLayers[key]=loops.layers[key].visible;}}
$('loopsView').onchange=()=>focusLoops($('loopsView').value);
for(const [button,delta]of [['loopsPrev',-1],['loopsNext',1]])$(button).onclick=()=>{if(loops){const ts=loops.result.targets,i=ts.findIndex(v=>v.id===$('loopsView').value);focusLoops(ts[Math.max(0,Math.min(ts.length-1,i+delta))].id);}};
for(const id of ['loopsPavement','loopsReferences','loopsSeams'])$(id).onchange=syncLoopsLayers;
function corridors(){for(const c of index.corridors){const div=document.createElement('div');div.className='corridor';const name=document.createElement('strong');name.textContent=c.name;const status=document.createElement('small');status.textContent='UNBUILT CONNECTION / Continuous source geometry missing';const p=document.createElement('p');p.className='muted';p.textContent='Review areas: '+c.reviewAreas.join(' → ')+'. '+c.referencePolicy;const review=document.createElement('a');review.href='/city-links#corridor='+encodeURIComponent(c.id);review.textContent='Inspect source parts, boundaries & city approaches ↗';review.className='muted';div.append(name,status,p,review);$('corridors').append(div);}}
function init(){
  renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));renderer.setClearColor(0x0b161e);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(50,1,.5,100000);scene.add(new THREE.HemisphereLight(detailed?0xe4edf0:0xcce5ed,detailed?0x8a7e6c:0x27353e,detailed?.8:1.5));const sun=new THREE.DirectionalLight(detailed?0xfff0d7:0xffe6bf,detailed?2:1.5);sun.position.set(-100,300,100);scene.add(sun);sunLight=sun;
  if(immersive&&detailed){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-150,right:150,top:150,bottom:-150,near:1,far:650});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00015;sun.shadow.normalBias=.06;scene.add(sun.target);}
  grid=new THREE.GridHelper(30000,60,0x38535f,0x1b303c);grid.position.y=-1;grid.visible=!immersive;scene.add(grid);
  if(immersive){renderer.setClearColor(0xc8dcdf);scene.background=new THREE.Color(0xc8dcdf);scene.fog=new THREE.Fog(0xc8dcdf,350,3500);camera.fov=62;camera.near=.08;camera.far=18000;camera.updateProjectionMatrix();}
  new ResizeObserver(()=>{const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();}).observe(canvas);
}
$('city').onchange=()=>{if(immersive&&$('city').value!==sceneCity){location.href=['mombasa','nairobi'].includes($('city').value)?'/'+$('city').value:'/cities?city='+encodeURIComponent($('city').value);return;}load($('city').value);};$('search').oninput=search;
$('fit').onclick=()=>{stop();if(city)rig.fit(city.bounds);};$('top').onclick=()=>{stop();rig.pitch=1.54;rig.yaw=0;};$('orbit').onclick=()=>{auto=!auto;$('orbit').setAttribute('aria-pressed',String(auto));};
$('buildingLayer').onchange=()=>{if(iconic)iconic.group.visible=$('buildingLayer').checked;if(buildings)buildings.visible=$('buildingLayer').checked;if(immersive&&detailed)renderer.shadowMap.needsUpdate=true;};$('roadLayer').onchange=()=>{if(roads)roads.visible=$('roadLayer').checked;};
$('start').onclick=()=>anchor('start');$('end').onclick=()=>anchor('end');$('clear').onclick=reset;$('stop').onclick=stop;
$('connect').onclick=()=>{stop();remove(pathLine);pathLine=null;route=null;$('tour').disabled=true;
  try{route=core.connection(lanes,start,end);if(!route){$('routeStatus').textContent='No directed source connection. Stopped: no gap filling, proximity joins or invented streets.';return;}
    pathLine=lines([{id:-1,points:route.points}],0xe5ba7c,1.5);$('tour').disabled=false;
    $('routeStatus').textContent=`${route.ids.length} source segments · ${(route.length/1000).toFixed(2)} km of source centrelines · ${route.method}. Exact node-ID joins only. NOT legal navigation; restrictions, decks and access unreviewed.`;
  }catch(e){$('routeStatus').textContent=e.message;}
};
$('tour').onclick=()=>{if(tour){stop();return;}if(route&&route.length>0){tour=AuraAtlas.partTour(route.points);station=0;rig.distance=350;rig.pitch=.5;auto=false;$('orbit').setAttribute('aria-pressed','false');$('tour').textContent='Stop camera tour';}};
canvas.addEventListener('pointerdown',e=>{stop();canvas.focus();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===1)drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,pan:e.button===2||e.shiftKey};else{drag=null;pinch=null;midpoint=null;}});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){if(presentation?.mode==='street')return;const[a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pinch>0)rig.zoom(Math.log(pinch/Math.max(d,1))*1000);if(midpoint)rig.pan(m[0]-midpoint[0],m[1]-midpoint[1],canvas.clientHeight);pinch=d;midpoint=m;return;}if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(presentation?.mode==='street')presentation.look(dx,dy);else if(drag.pan||e.shiftKey)rig.pan(dx,dy,canvas.clientHeight);else rig.rotate(dx,dy);drag.x=e.clientX;drag.y=e.clientY;});
canvas.addEventListener('pointerup',e=>{if(drag&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5&&presentation?.mode!=='street'&&roads?.visible){const rect=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();ray.params.Line.threshold=rig.distance*.002;ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const hit=ray.intersectObject(roads,false)[0],id=hit?.object.userData.owners[Math.floor(hit.index/2)];if(lanes.has(id))select(lanes.get(id));}pointers.delete(e.pointerId);drag=null;pinch=midpoint=null;});
for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{pointers.delete(e.pointerId);drag=null;pinch=midpoint=null;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{e.preventDefault();stop();if(presentation?.mode!=='street')rig.zoom(e.deltaY);},{passive:false});
canvas.addEventListener('keydown',e=>{if(presentation?.keyDown(e))return;const pan={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]};if(pan[e.key]){e.preventDefault();stop();rig.pan(...pan[e.key],canvas.clientHeight);}if(e.key==='+'||e.key==='=')rig.zoom(-150);if(e.key==='-')rig.zoom(150);if(e.key.toLowerCase()==='f'&&city)rig.fit(city.bounds);});
let previous=performance.now();function frame(now){const dt=Math.min(.05,(now-previous)/1000);previous=now;if(renderer){if(immersive&&scene.fog){const c=AuraMombasaScene.cameraSettings(presentation?.mode,rig.distance);scene.fog.near=c.fogNear;scene.fog.far=c.fogFar;if(camera.near!==c.near||camera.far!==c.far){camera.near=c.near;camera.far=c.far;camera.updateProjectionMatrix();}}if(auto&&!drag)rig.yaw+=dt*.12;if(tour){station+=dt*20;const sample=tour.sample(station);rig.target=sample.point;if(sample.done){stop();$('routeStatus').textContent+=' Camera stopped at end of inspected source connection.';}}const pose=presentation?.pose(dt)||rig.pose();audit.scene=presentation?.summary()||null;camera.position.set(...pose.position);camera.lookAt(...pose.target);if(immersive&&detailed){const eye=presentation?.mode==='street';if(sunLight.castShadow!==eye){sunLight.castShadow=eye;shadowCenter=null;}if(eye&&(!shadowCenter||Math.hypot(pose.position[0]-shadowCenter[0],pose.position[2]-shadowCenter[1])>3)){shadowCenter=[pose.position[0],pose.position[2]];sunLight.position.set(shadowCenter[0]-100,300,shadowCenter[1]+100);sunLight.target.position.set(shadowCenter[0],0,shadowCenter[1]);renderer.shadowMap.needsUpdate=true;}}renderer.render(scene,camera);audit.geometries=renderer.info.memory?.geometries||0;audit.layers=construction?{pavement:construction.layers.pavement.visible,references:construction.layers.references.visible}:null;$('position').textContent=`E ${rig.target[0].toFixed(0)} / N ${rig.target[1].toFixed(0)} m\n${renderer.info.render.calls} draws · ${(rig.distance/1000).toFixed(2)} km range`;requestAnimationFrame(frame);}}
(async()=>{try{init();requestAnimationFrame(frame);index=await json('/city-data/index.json');if(index.type!=='source-city-network'||index.schemaVersion!==1)throw Error('Build the local source-city network first');$('city').replaceChildren();for(const c of index.cities){const o=document.createElement('option');o.value=c.id;o.textContent=c.name+(c.file?' · source draft':' · awaiting source');$('city').append(o);}corridors();$('city').disabled=false;
  const requested=sceneRequested?sceneCity:new URL(location.href).searchParams.get('city');$('city').value=index.cities.some(c=>c.id===requested)?requested:'mombasa';
  try{const w=await json('/survey-world');$('simulation').textContent=`Drive / source inspector currently use: ${w.name||'unnamed world'}. Changing this construction view does NOT switch the running simulation.`;}catch(_){$('simulation').textContent='Current driving world unavailable; this viewer never switches it.';}
  await load($('city').value);
}catch(e){if(immersive)document.body.classList.remove('cityScene');audit.error=e.message;audit.ready=true;message(e.message+' · Run the city acquisitions, then python3 tools/build_city_network.py. See /city-guide.');}})();
})();
