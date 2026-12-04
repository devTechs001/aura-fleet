/* CPU-testable local source topology inspection; NEVER legal navigation. */
(function(root){
  'use strict';
  const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  function prepare(city){
    if(city.type!=='source-city-construction-view'||!Array.isArray(city.lanes)||city.lanes.length>20000||
       !Array.isArray(city.buildings)||city.buildings.length>10000||
       city.geo?.projection!=='local-equirectangular-sphere'||city.geo.scale!==1||city.geo.axis!=='+x east, +y north')throw Error('Unsupported or oversized source city');
    const lanes=new Map();let count=0;
    for(const lane of city.lanes){
      if(!Number.isInteger(lane.id)||lanes.has(lane.id)||!Array.isArray(lane.points)||lane.points.length<2||
         lane.points.some(p=>!finitePoint(p)||p.some(n=>Math.abs(n)>30000))||
         !Array.isArray(lane.next)||!Array.isArray(lane.source?.nodeIds)||lane.source.nodeIds.length!==lane.points.length)throw Error('Invalid source lane');
      count+=lane.points.length;if(count>500000)throw Error('City point budget exceeded');
      lanes.set(lane.id,lane);
    }
    for(const lane of lanes.values())for(const next of lane.next)if(!lanes.has(next))throw Error('Dangling source connection');
    if(!Array.isArray(city.bounds)||city.bounds.length!==4||!city.bounds.every(Number.isFinite))throw Error('Invalid city bounds');
    for(const building of city.buildings){
      if(!Array.isArray(building.footprint)||building.footprint.length<3||building.footprint.length>4096||
         building.footprint.some(p=>!finitePoint(p)||p.some(n=>Math.abs(n)>30000))||
         !Number.isFinite(building.heightM)||building.heightM<.5||building.heightM>1000)throw Error('Invalid source building');
      count+=building.footprint.length;if(count>500000)throw Error('City point budget exceeded');
    }
    return lanes;
  }
  function joined(a,b){
    return a.source.nodeIds.at(-1)===b.source.nodeIds[0]&&Math.hypot(a.points.at(-1)[0]-b.points[0][0],a.points.at(-1)[1]-b.points[0][1])<=.01;
  }
  function connection(lanes,from,to){
    if(!lanes.has(from)||!lanes.has(to))throw Error('Choose two source segments in this city');
    const queue=[from],parent=new Map([[from,null]]);
    for(let i=0;i<queue.length&&!parent.has(to);i++){
      const a=lanes.get(queue[i]);
      for(const id of a.next){const b=lanes.get(id);if(!b||!joined(a,b)||parent.has(id))continue;parent.set(id,a.id);queue.push(id);}
    }
    if(!parent.has(to))return null;
    const ids=[];for(let at=to;at!==null;at=parent.get(at))ids.push(at);ids.reverse();
    const parts=ids.map(id=>lanes.get(id).points);
    const points=parts.flatMap((p,i)=>i?p.slice(1):p);
    let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
    return {ids,points,length,method:'fewest source segments, not shortest/legal route'};
  }
  function search(lanes,text){const q=text.trim().toLowerCase();return [...lanes.values()].filter(l=>{
    const t=l.source.tags;return !q||`${t.name||''} ${t.ref||''} ${l.source.wayId} ${l.id}`.toLowerCase().includes(q);
  });}
  const api={prepare,joined,connection,search};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCityNetwork=api;
})(typeof globalThis!=='undefined'?globalThis:this);
