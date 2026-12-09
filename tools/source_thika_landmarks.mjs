// Thika Road studies, restricted to reviewed identities in the pinned Nairobi upload.
export const THIKA_CANONICAL=Object.freeze({
 'way/321619732':{kind:'trm',name:'Thika Road Mall TRM',building:'supermarket',aliases:['trm','thika road mall']},
 'way/1075984950':{kind:'mountain-mall',building:'yes',aliases:['mountain mall']},
});
export const THIKA_REFERENCES=Object.freeze({
 'way/1212822215':{name:'Garden City Mall',type:'source-area-reference',latLon:[-1.2323813324999997,36.878345187499995],spanM:360,description:'Named source mall area, not a verified building footprint. Camera reference only; no mall shell, solar carports, central park or apartments are invented.'},
 'node/473447881':{name:'Safari Park Hotel',type:'source-poi-reference',latLon:[-1.2252212,36.883482],spanM:600,description:'Retained source hotel POI, not an entrance or verified resort boundary. Camera reference only; no hotel wings, gardens or pools are invented. Camera span is illustrative.'},
});
export function thikaProfile(city,b){
 if(city!=='nairobi'||!Object.hasOwn(THIKA_CANONICAL,b?.sourceId))return null;
 const p=THIKA_CANONICAL[b.sourceId],t=b.tags||{};
 return t.building===p.building&&(!p.name||t.name===p.name)?p.kind:null;
}
export function thikaAliasMatches(city,b,q){
 if(city==='nairobi'&&validKasaraniRecord(b))return ['kasarani','kasarani stadium','moi international sports centre','moi international sports center'].some(a=>a.includes(q));
 if(city!=='nairobi'||!Object.hasOwn(THIKA_CANONICAL,b?.sourceId))return false;
 return THIKA_CANONICAL[b.sourceId].aliases.some(a=>a.includes(q));
}
export function isThikaKind(kind){return ['trm','mountain-mall','kasarani'].includes(kind);}
export function canonicalThikaKind(kind){return ['trm','mountain-mall'].includes(kind);}
export function validThikaReference(v){
 if(!Object.hasOwn(THIKA_REFERENCES,v?.sourceId))return false;
 const p=THIKA_REFERENCES[v.sourceId];return v.name===p.name&&v.type===p.type&&v.heightM===0&&v.spanM===p.spanM&&v.description===p.description&&JSON.stringify(v.latLon)===JSON.stringify(p.latLon)&&v.cameraOnly===true;
}
export function validThikaBuildingView(v){
 return v?.sourceId==='way/1075984950'&&v.evidenceNodeSourceId==='node/3336751358'&&v.name==='Mountain Mall'&&v.type==='source-building-view'&&v.heightM===9.6&&v.heightStatus==='inferred-default-9.6m'&&v.tileId==='x3_y2'&&v.tags?.building==='yes'&&v.identityStatus==='source-poi-contained-in-canonical-plan'&&Array.isArray(v.latLon)&&v.latLon.length===2&&v.latLon.every(Number.isFinite)&&Math.abs(v.latLon[0]+1.2327114)<.000001&&Math.abs(v.latLon[1]-36.87381706666667)<.000001&&Number.isFinite(v.spanM)&&v.spanM>0&&v.spanM<150;
}
export function validKasaraniRecord(r){return r?.sourceId==='relation/2353087'&&r.profile==='kasarani'&&r.tags?.building==='stadium'&&r.outerSourceId==='way/24709575'&&r.innerSourceId==='way/176241786'&&r.name==='Kasarani Stadium'&&r.heightM===9.6&&r.minHeightM===0&&r.heightStatus==='inferred-default-9.6m'&&r.holes?.length===1;}
export function createThikaMaterials(T){
 const m={};for(const[k,color]of Object.entries({'trm':0xc2bba3,'mountain-mall':0xcab788,'thika-glass':0x284144,'thika-accent':0x945a43,'stadium-wall':0xb3afa2,'stadium-seats':0x6f8975,'stadium-canopy':0xe0ddc8}))m[k]=new T.MeshStandardMaterial({color,roughness:k==='thika-glass'?.48:.87,side:k==='stadium-canopy'?T.DoubleSide:T.FrontSide});
 m['stadium-seam']=new T.LineBasicMaterial({color:0x8c8b7f});return m;
}
export function makeThikaLandmark(T,model,kind,materials,{prism,polygonDistance}){
 const group=new T.Group(),outer=model.footprint,height=model.heightM,bottom=model.minHeightM||0;
 if(kind!=='kasarani'){
  prism(T,group,outer,bottom,height,materials[kind]);
  // Closed retail mass with restrained recessed-looking horizontal glazing;
  // avoid turning the whole warehouse-like shell into an office glass tower.
  for(const f of [.12,.43,.74])prism(T,group,outer,height*f,Math.min(height,height*f+.65),materials['thika-glass']);
  for(const f of [.06,.95])prism(T,group,outer,height*f,Math.min(height,height*f+.24),materials['thika-accent']);
  group.userData={sourceEnvelopeUnchanged:true,referenceInformedEstimate:true};return group;
 }
 const hole=model.holes[0];
 prism(T,group,outer,bottom,height*.36,materials['stadium-wall'],[hole]);
 // Keep the exact source opening clear. Canopy slope and tier dimensions are
 // authored studies inside a default-height envelope, not surveyed engineering.
 const roof=prism(T,group,outer,height*.72,height,materials['stadium-canopy'],[hole]);
 const positions=roof.geometry.attributes.position;
 for(let i=0;i<positions.count;i++)if(positions.getY(i)>height-.001){
  const p=[positions.getX(i),-positions.getZ(i)];
  positions.setY(i,polygonDistance(p,hole)<polygonDistance(p,outer)?height:height*.80);
 }
 positions.needsUpdate=true;roof.geometry.computeVertexNormals();roof.geometry.computeBoundingBox();roof.geometry.computeBoundingSphere();
 roof.userData.canopyStudy=true;
 for(const f of [.10,.20,.30])prism(T,group,outer,height*f,height*f+.12,materials['stadium-seats'],[hole]);
 // Fine, illustrative radial seams; no canopy panel count is asserted as fact.
 const seams=[];
 for(const p of outer){const q=hole.reduce((best,q)=>Math.hypot(q[0]-p[0],q[1]-p[1])<Math.hypot(best[0]-p[0],best[1]-p[1])?q:best,hole[0]);
  seams.push(p[0],height*.80+.008,-p[1],q[0],height+.008,-q[1]);
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(seams,3));
 // Keep even non-physical line vertices inside the same height envelope.
 const ys=geometry.attributes.position;for(let i=0;i<ys.count;i++)ys.setY(i,Math.min(height,ys.getY(i)));
 group.add(new T.LineSegments(geometry,materials['stadium-seam']));
 group.userData={sourceEnvelopeUnchanged:true,sourceOpeningUnchanged:true,roofReconstruction:false,surveyedStadiumHeight:false,referenceInformedEstimate:true};return group;
}
