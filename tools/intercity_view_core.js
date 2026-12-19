/* Regional study geometry only. No driving graph, meshes or gap connectors. */
(function(root){
  'use strict';
  const ORIGIN=[37.5,-1.8], KM=6371.0088, RAD=Math.PI/180;
  function project(p){return [(p[0]-ORIGIN[0])*RAD*KM*Math.cos(ORIGIN[1]*RAD),(p[1]-ORIGIN[1])*RAD*KM];}
  function validate(report){
    if(report?.kind!=='intercity-source-gap-review'||report.drivable!==false||report.navigationReady!==false||report.connectorsAdded!==0||!report.network||report.network.drivable!==false)throw Error('Expected non-drivable intercity research report');
    const ids=new Set();let count=0;
    for(const c of report.corridors){
      if(ids.has(c.id)||typeof c.id!=='string'||c.drivable!==false||c.navigationReady!==false||!Array.isArray(c.geometryParts))throw Error('Invalid corridor study');
      ids.add(c.id);
      for(const part of c.geometryParts){
        if(part.length<2||part.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>typeof v!=='number'||!Number.isFinite(v))||p[0]<33||p[0]>43||p[1]<-5||p[1]>6))throw Error('Invalid Kenya source geometry');
        count+=part.length;
      }
      if(count>250000)throw Error('Study point budget exceeded');
      if(c.gapCount!==Math.max(0,c.geometryParts.length-1)||!Array.isArray(c.gaps)||c.gaps.length!==c.gapCount)throw Error('Study boundary count mismatch');
      for(let i=0;i<c.gaps.length;i++){
        const gap=c.gaps[i],a=c.geometryParts[i].at(-1),b=c.geometryParts[i+1][0];
        if(gap.connectorAdded!==false||JSON.stringify(gap.fromLonLat)!==JSON.stringify(a)||JSON.stringify(gap.toLonLat)!==JSON.stringify(b))throw Error('Boundary must preserve original part endpoints');
      }
    }
    if(!Array.isArray(report.network.cities)||report.network.cities.length>8||!Array.isArray(report.network.pairs)||report.network.pairs.length>28)throw Error('Study graph budget invalid');
    const cities=new Set(report.network.cities.map(c=>c.id));
    if(cities.size!==report.network.cities.length)throw Error('Duplicate city identity');
    for(const c of report.network.cities)if(!Array.isArray(c.originLatLon)||c.originLatLon.length!==2||c.originLatLon.some(v=>typeof v!=='number'||!Number.isFinite(v)))throw Error('Invalid city origin');
    for(const pair of report.network.pairs){
      if(pair.drivable!==false||pair.navigationReady!==false||!Array.isArray(pair.chains)||pair.chains.length>10000||pair.cities.length!==2||pair.cities.some(c=>!cities.has(c)))throw Error('Invalid pair study');
      for(const chain of pair.chains){
        if(chain.drivable!==false||chain.navigationReady!==false||chain.directionAccessVerified!==false)throw Error('Driving claims are not accepted');
        if(chain.legs.some(l=>!ids.has(l.corridorId)||!report.corridors.find(c=>c.id===l.corridorId).admittedToStudyGraph))throw Error('Chain includes a withheld/missing corridor');
      }
    }
    return report;
  }
  function parts(report,selection){
    const selected=new Set(selection);
    return report.corridors.filter(c=>selected.has(c.id)).flatMap(c=>c.geometryParts.map((p,i)=>({corridorId:c.id,partIndex:i,points:p.map(project)})));
  }
  function segments(parts){
    const values=[];
    for(const part of parts)for(let i=1;i<part.points.length;i++)for(const p of [part.points[i-1],part.points[i]])values.push(p[0],0,-p[1]);
    return new Float32Array(values);
  }
  function gapPoints(report,selection){
    return report.corridors.filter(c=>selection.includes(c.id)).flatMap(c=>c.gaps.flatMap(g=>[project(g.fromLonLat),project(g.toLonLat)]));
  }
  function bounds(points){
    if(!points.length)return [-250,-280,280,300];
    return points.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity]);
  }
  function cityPoints(report){
    return report.network.cities.map(c=>{
      const anchor=report.corridors.flatMap(r=>r.reviewAnchors||[]).find(a=>a.name===c.name&&a.lonLat);
      const lonLat=anchor?anchor.lonLat:[c.originLatLon[1],c.originLatLon[0]];
      return {...c,point:project(lonLat),locationStatus:anchor?'Pinned settlement location, not a verified city-road join':'Approximate catalogue city origin'};
    });
  }
  const api={project,validate,parts,segments,gapPoints,bounds,cityPoints};
  root.AuraIntercity=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
