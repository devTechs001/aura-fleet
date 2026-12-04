/* Pure atlas camera/geometry helpers, shared by browser and CPU tests.
 * No routing graph: source parts stay separate, even at plan crossings.
 */
(function(root){
  'use strict';
  const finitePoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  class Orbit {
    constructor(){this.target=[0,0];this.yaw=0;this.pitch=.8;this.distance=9000;}
    rotate(dx,dy){this.yaw=(this.yaw-dx*.006)%(2*Math.PI);this.pitch=clamp(this.pitch+dy*.005,.06,1.54);}
    zoom(delta){this.distance=clamp(this.distance*Math.exp(clamp(delta,-1000,1000)*.001),25,120000);}
    pan(dx,dy,height=800){
      const scale=this.distance*1.15/Math.max(100,height);
      const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
      this.target[0]+=(-dx*c-dy*s)*scale;
      this.target[1]+=(-dx*s+dy*c)*scale;
      this.target=this.target.map(n=>clamp(n,-150000,150000));
    }
    pose(){const c=Math.cos(this.pitch),d=this.distance;return {
      position:[this.target[0]+Math.sin(this.yaw)*c*d,Math.sin(this.pitch)*d,-this.target[1]+Math.cos(this.yaw)*c*d],
      target:[this.target[0],0,-this.target[1]]};}
    fit(bounds){this.target=[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2];this.distance=clamp(Math.max(bounds[2]-bounds[0],bounds[3]-bounds[1])*1.4,120,120000);}
  }
  function validateRoads(roads){
    if(!Array.isArray(roads)||roads.length>100000)throw Error('Road budget/array invalid');
    let count=0;const ids=new Set();
    for(const r of roads){
      if(typeof r.id!=='string'||ids.has(r.id)||!Array.isArray(r.parts)||!r.parts.length)throw Error('Invalid/duplicate source identity');
      ids.add(r.id);
      for(const p of r.parts){if(!Array.isArray(p)||p.length<2||p.some(v=>!finitePoint(v)||v.some(n=>Math.abs(n)>200000)))throw Error('Invalid atlas geometry');count+=p.length;}
      if(count>2000000)throw Error('Atlas point budget exceeded');
    }
    return count;
  }
  function detailCells(tiles,target,maxTiles=6,maxPoints=350000){
    const distance=t=>Math.hypot(Math.max(t.bounds[0]-target[0],0,target[0]-t.bounds[2]),Math.max(t.bounds[1]-target[1],0,target[1]-t.bounds[3]));
    const nearby=tiles.filter(t=>distance(t)<14000).sort((a,b)=>distance(a)-distance(b)||a.file.localeCompare(b.file));
    const selected=[];let points=0;
    for(const tile of nearby){if(selected.length>=maxTiles||points+tile.pointCount>maxPoints)continue;selected.push(tile);points+=tile.pointCount;}
    return {selected,points,budgetLimited:selected.length<nearby.length};
  }
  function partTour(points){
    if(!Array.isArray(points)||points.length<2||points.some(p=>!finitePoint(p)))throw Error('Invalid tour part');
    const stations=[0];
    for(let i=1;i<points.length;i++)stations.push(stations[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    const length=stations.at(-1);
    if(length<=.001)throw Error('Collapsed tour part');
    return {length,sample(station){
      const s=clamp(station,0,length);let i=1;while(i<stations.length-1&&stations[i]<s)i++;
      const a=points[i-1],b=points[i],span=stations[i]-stations[i-1],t=span?(s-stations[i-1])/span:0;
      return {point:[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],done:station>=length};
    }};
  }
  function buildingTransform(world,frame){
    const g=world.geo;
    if(!g||g.projection!=='local-equirectangular-sphere'||g.scale!==1||g.axis!=='+x east, +y north'||
       !Number.isFinite(g.referenceLat)||!Number.isFinite(g.referenceLon)||!Number.isFinite(g.earthRadiusM)||g.earthRadiusM<=0||
       Math.abs(g.referenceLat)>85||Math.abs(frame.originLatLon[0])>85)throw Error('Building overlay requires a declared 1:1 east/north local source frame');
    const rad=Math.PI/180,r=frame.earthRadiusM;
    return point=>{
      if(!finitePoint(point))throw Error('Invalid overlay point');
      const lat=g.referenceLat+point[1]/g.earthRadiusM/rad;
      const lon=g.referenceLon+point[0]/(g.earthRadiusM*Math.cos(g.referenceLat*rad))/rad;
      return [(lon-frame.originLatLon[1])*rad*r*Math.cos(frame.originLatLon[0]*rad),(lat-frame.originLatLon[0])*rad*r];
    };
  }
  function search(roads,text,county){const q=text.trim().toLocaleLowerCase();return roads.filter(r=>(!county||r.county===county)&&(!q||(r.name+' '+r.ref).toLocaleLowerCase().includes(q)));}
  const api={Orbit,validateRoads,detailCells,partTour,buildingTransform,search};
  root.AuraAtlas=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
