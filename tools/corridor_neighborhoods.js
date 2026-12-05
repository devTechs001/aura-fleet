/* Source-plan neighborhood construction, separate from named artistic landmarks.
 * A conflicting source plan is audited and withheld, never moved to fit scenery.
 */
(function(root){
 'use strict';
 const F=typeof module!=='undefined'&&module.exports?require('./corridor_frontage.js'):root.AuraCorridorFrontage;
 const P=typeof module!=='undefined'&&module.exports?require('./source_building_mesh.js'):root.AuraSourceBuildingMesh;
 const N=typeof module!=='undefined'&&module.exports?require('./nairobi_detail.js'):root.AuraNairobiDetail;
 function bounds(poly){return [Math.min(...poly.map(p=>p[0])),Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[0])),Math.max(...poly.map(p=>p[1]))];}
 function near(a,b,gap){return a[0]<=b[2]+gap&&a[2]+gap>=b[0]&&a[1]<=b[3]+gap&&a[3]+gap>=b[1];}
 function create(T,plan,{frame,layers,roads,keepOut,buildRoads,roadProfile,ribbon,roof,facade,tag}){
  if(plan?.schemaVersion!==1||plan.mapPlacement!==false||plan.navigationReady!==false||plan.collision!==false||plan.connectionPolicy!=='none-no-inferred-joins'||JSON.stringify(plan.frame)!==JSON.stringify(frame)||plan.regions?.length!==2||new Set(plan.regions.map(r=>r.id)).size!==2)throw Error('Invalid neighborhood construction');
  const targets={},audit=[],renderedBuildings=[],regions=[],seen=new Set();
  const roadQuads=[];
  for(const r of roads){const edges=r.ribbon||ribbon(r.points,roadProfile(r).widthM+1);for(let i=0;i<r.points.length-1;i++){const polygon=[edges[2*i],edges[2*i+1],edges[2*i+3],edges[2*i+2]];roadQuads.push({id:r.sourceId,polygon,bounds:bounds(polygon),kind:'road-display-envelope'});}}
  const obstacles=keepOut.map(k=>({...k,bounds:bounds(k.polygon)})).concat(roadQuads);
  for(const region of plan.regions){
   const key=region.id==='upper-hill'?'upperHill':region.id==='thika-side'?'thika':null;
   if(!key||!region.buildings?.length||region.buildings.length>400||!region.approaches?.length||region.approaches.length>160||!region.views?.length||region.views.length>5)throw Error('Invalid bounded neighborhood region');
   const construction=buildRoads(region.approaches,layers[key+'Roads']);let rendered=0,withheld=0;
   for(const b of region.buildings){
    if(!/^way\/[1-9]\d*$/.test(b.sourceId)||seen.has(b.sourceId)||!Array.isArray(b.footprint)||b.footprint.length>255||b.footprint.length<3||b.footprint.some(p=>p.length!==2||!p.every(Number.isFinite))||!Number.isFinite(b.heightM)||b.heightM<.5||b.heightM>300||!Number.isInteger(b.floors)||b.floors<1||b.floors>60)throw Error('Invalid unique neighborhood source building');seen.add(b.sourceId);
    const bb=bounds(b.footprint),conflict=obstacles.find(o=>near(bb,o.bounds,.35)&&F.polygonDistance(b.footprint,o.polygon)<.35);
    if(conflict){audit.push({sourceId:b.sourceId,region:region.id,status:'withheld-display-conflict',conflictId:conflict.id,conflictKind:conflict.kind,displayShiftM:0});withheld++;continue;}
    const glass=b.tags?.['building:material']==='glass',wall=facade(glass?'#5a787b':['#aaa18a','#969c8d','#ac987f','#929e98'][rendered%4],glass?'tower':'city',b.heightM/b.floors),mesh=P.createPrism(T,b,N.center(b.footprint),roof,wall);
    mesh.userData.sourceId=b.sourceId;mesh.userData.geometryStatus='retained-source-footprint; source-tagged-or-explicit-artistic-height; artistic-facade; no relocation';layers[key+'Buildings'].add(mesh);renderedBuildings.push(b);rendered++;
    audit.push({sourceId:b.sourceId,region:region.id,status:'constructed-source-plan',displayShiftM:0});
   }
   for(const r of region.approaches){const xs=r.points.map(p=>p[0]),ns=r.points.map(p=>p[1]);targets['neighborhood-road:'+r.sourceId]={point:[(Math.min(...xs)+Math.max(...xs))/2,-(Math.min(...ns)+Math.max(...ns))/2],distance:Math.max(150,Math.min(3800,r.lengthM*.65)),elevation:.8,name:r.name+' · '+r.sourceId,status:'Constructed pavement on a complete retained simplified map piece. '+roadProfile(r).status+'. No junctions, current turns, entrances or flyover profiles are inferred.',url:plan.roadSource.url};}
   for(const view of region.views){
    if(!Array.isArray(view.point)||view.point.length!==2||!view.point.every(Number.isFinite)||!view.id?.startsWith(region.id+'-'))throw Error('Invalid neighborhood view');
    const b=region.buildings.find(b=>b.sourceId==='way/'+view.buildingWayId);if(!b)throw Error('Unbound neighborhood view');
    const [x,n]=view.point,drawn=audit.find(a=>a.sourceId===b.sourceId)?.status==='constructed-source-plan';
    targets[view.id]={point:[x,-n],distance:key==='thika'?650:850,elevation:.65,name:view.name,status:view.status+' '+rendered+' source-plan buildings constructed in this region; '+withheld+' plans withheld where they conflict with existing display geometry. Heights/facades and road cross-sections are artistic. Camera-anchor building '+(drawn?'is constructed.':'is withheld; source point still anchors this area camera.'),url:view.url};
    tag(view.name.toUpperCase()+' · SOURCE-PLAN AREA',x,Math.min(100,b.heightM+13),-n,150,layers.neighborhoodLabels);
   }
   regions.push({id:region.id,name:region.name,sourceBuildings:region.buildings.length,constructedBuildings:rendered,withheldBuildings:withheld,constructedRoads:construction.count,construction});
  }
  return {targets,audit,regions,renderedBuildings,pending:plan.pending,policy:plan.policy,buildingSource:plan.buildingSource,roadSource:plan.roadSource};
 }
 const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCorridorNeighborhoods=api;
})(typeof globalThis!=='undefined'?globalThis:this);
