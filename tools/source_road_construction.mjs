// Source-tag review only. Never infer active sites or place equipment/closures.
export function validateConstructionIndex(data,receipt){
 if(data?.schemaVersion!==1||data.kind!=='source-road-construction-review-index'||data.geometryAdded!==false||data.constructionReady!==false||data.navigationReady!==false||!Array.isArray(data.records))throw Error('invalid source construction review schema');
 for(const key of ['id','commit','compressedSha256','xmlSha256'])if(!receipt?.[key]||data.sourceReceipt?.[key]!==receipt[key])throw Error('construction review source identity mismatch');
 const ids=new Set();for(const r of data.records){if(!/^way\/\d+$/.test(r.sourceId)||ids.has(r.sourceId)||!Array.isArray(r.nodeIds)||r.nodeIds.length<2||!r.nodeIds.every(Number.isSafeInteger)||!Array.isArray(r.latLon)||r.latLon.length!==2||!r.latLon.every(Number.isFinite)||Math.abs(r.latLon[0])>85||Math.abs(r.latLon[1])>180||r.anchorNodeId!==r.nodeIds[Math.floor(r.nodeIds.length/2)]||r.anchorStatus!=='retained-middle-source-node-camera-only'||r.status!=='unverified-map-construction-tag-not-live-works'||!['eligible-source-fragment-review-only','grade-deferred-camera-only'].includes(r.renderStatus))throw Error('invalid source construction review record');const tags=r.tags;if(!tags||!tags.highway||(tags.highway!=='construction'&&['','no','false','0','none'].includes(String(tags.construction??'').trim().toLowerCase())))throw Error('construction tag absent');const graded=tags.bridge&&tags.bridge!=='no'||tags.tunnel&&tags.tunnel!=='no'||!['0',''].includes(tags.layer??'0');if((r.renderStatus==='grade-deferred-camera-only')!==Boolean(graded))throw Error('construction grade policy mismatch');ids.add(r.sourceId);}const eligible=data.records.filter(r=>r.renderStatus==='eligible-source-fragment-review-only').length;if(data.counts?.sourceTaggedWays!==data.records.length||data.counts?.eligibleFlatReviewWays!==eligible||data.counts?.gradeDeferredWays!==data.records.length-eligible)throw Error('construction review counts mismatch');return data;
}
export function reviewableFragments(tile,index){const records=new Map((index?.records||[]).map(r=>[r.sourceId,r]));return (tile.roads||[]).filter(road=>{
 const r=records.get(road.sourceId);if(r?.renderStatus!=='eligible-source-fragment-review-only'||r.tags?.bridge&&r.tags.bridge!=='no'||r.tags?.tunnel&&r.tags.tunnel!=='no'||!['0',''].includes(r.tags?.layer??'0'))return false;
 const a=road.startNodeIndex,b=road.endNodeIndex;if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<=a||b>=r.nodeIds.length||road.nodeIds?.length!==b-a+1)return false;
 return road.nodeIds.every((node,i)=>node===r.nodeIds[a+i]);
});}
export function makeConstructionReview(T,tile,index){
 const points=[];for(const road of reviewableFragments(tile,index))for(let i=1;i<road.points.length;i++)points.push(road.points[i-1][0],.07,-road.points[i-1][1],road.points[i][0],.07,-road.points[i][1]);
 const group=new T.Group();group.userData={reviewOnly:true,physicalGeometryAdded:false,activeSiteClaim:false,sourceSegments:points.length/6};
 if(points.length){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));const line=new T.LineSegments(geometry,new T.LineDashedMaterial({color:0xf4b56b,dashSize:6,gapSize:4,depthTest:true,transparent:true,opacity:.9}));line.computeLineDistances();group.add(line);}group.visible=false;return group;
}
export function disposeConstructionReview(group){group.children.forEach(o=>{o.geometry.dispose();o.material.dispose();});group.removeFromParent();}
// Browse loaded fragments immediately; optional text filters names and original IDs.
export function loadedRoadMatches(entries,query='',limit=60){const q=query.trim().toLocaleLowerCase(),records=[];
 for(const entry of entries)for(const road of entry.data.roads||[])if(((road.name||'')+' '+road.sourceId).toLocaleLowerCase().includes(q))records.push({key:entry.summary.id+':'+road.sourceId+':'+road.startNodeIndex,tileId:entry.summary.id,road});
 records.sort((a,b)=>Number(!a.road.name)-Number(!b.road.name)||(a.road.name||'').localeCompare(b.road.name||'')||a.key.localeCompare(b.key));
 return {matches:records.slice(0,Math.max(0,limit)),total:records.length};
}

export function validateRoadSearchIndex(data,manifest,manifestSha256){
 if(data?.schemaVersion!==1||data.kind!=='rendered-source-road-search-index'||data.geometryAdded!==false||data.navigationReady!==false||data.constructionReady!==false||data.manifestSha256!==manifestSha256||!Array.isArray(data.records)||data.roadCount!==data.records.length)throw Error('road search index identity/schema mismatch');
 for(const key of ['id','commit','compressedSha256','xmlSha256'])if(data.sourceReceipt?.[key]!==manifest.sourceReceipt?.[key])throw Error('road search source identity mismatch');
 const tiles=new Set(manifest.tiles.map(t=>t.id)),ids=new Set();
 for(const r of data.records){if(!/^way\/\d+$/.test(r.sourceId)||ids.has(r.sourceId)||typeof r.name!=='string'||typeof r.highway!=='string'||!tiles.has(r.tileId)||!Number.isInteger(r.startNodeIndex)||r.startNodeIndex<0||!Number.isSafeInteger(r.anchorNodeId)||!Number.isInteger(r.fragmentCount)||r.fragmentCount<1||!Array.isArray(r.latLon)||r.latLon.length!==2||!r.latLon.every(Number.isFinite)||Math.abs(r.latLon[0])>85||Math.abs(r.latLon[1])>180)throw Error('invalid road search record');ids.add(r.sourceId);}
 return data;
}
export function roadSearchMatches(records,query='',limit=80){const q=query.trim().toLocaleLowerCase(),matches=[];let total=0;for(const r of records)if((r.name+' '+r.sourceId+' '+r.highway).toLocaleLowerCase().includes(q)){total++;if(matches.length<limit)matches.push(r);}return {matches,total};}

export function validateSourceRoadReview(data,manifest){
 const city=manifest.city?.id;if(!['nakuru','eldoret','kisumu','kakamega','nairobi','mombasa'].includes(city))throw Error('unsupported road-review city');
 const expectedReceiptId=city==='nairobi'?'nairobi-upload-xml':city==='mombasa'?'mombasa-mirror-xml':city+'-bbbike-xml';
 if(data?.schemaVersion!==1||data.kind!==city+'-source-road-grade-review'||manifest.sourceReceipt?.id!==expectedReceiptId||data.geometryAdded!==false||data.navigationReady!==false||data.constructionReady!==false||!Array.isArray(data.records))throw Error('invalid source road-grade review identity/schema');
 for(const key of ['id','commit','compressedSha256','xmlSha256'])if(!manifest.sourceReceipt[key]||data.sourceReceipt?.[key]!==manifest.sourceReceipt[key])throw Error('source road review source identity mismatch');
 if(data.counts?.deferredRoadWays!==data.records.length||data.counts.deferredRoadWays!==(manifest.roadRendering?.['grade-separated-ways-not-rendered']||0)||!Number.isInteger(data.counts.constructionTaggedRoadWays)||data.counts.constructionTaggedRoadWays<0)throw Error('source road review counts mismatch');
 const ids=new Set();for(const r of data.records){const t=r.tags;if(!/^way\/\d+$/.test(r.sourceId)||ids.has(r.sourceId)||typeof r.name!=='string'||!t||r.name!==(t.name||'')||typeof t.highway!=='string'||!t.highway||!Object.entries(t).every(([k,v])=>typeof v==='string')||!(t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||!['0',''].includes(t.layer??'0'))||r.renderStatus!=='grade-deferred-camera-only'||r.anchorStatus!=='retained-middle-source-node-camera-only'||!Array.isArray(r.nodeIds)||r.nodeIds.length<2||!r.nodeIds.every(n=>Number.isSafeInteger(n)&&n>0)||r.anchorNodeId!==r.nodeIds[Math.floor(r.nodeIds.length/2)]||!Array.isArray(r.latLon)||r.latLon.length!==2||!r.latLon.every(Number.isFinite)||Math.abs(r.latLon[0])>85||Math.abs(r.latLon[1])>180)throw Error('invalid source road-grade record');ids.add(r.sourceId);}
 return data;
}

// Compatibility entry point remains Nakuru-only; never accept a relabelled city.
export function validateNakuruRoadReview(data,manifest){if(manifest.city?.id!=='nakuru')throw Error('Nakuru source identity required');return validateSourceRoadReview(data,manifest);}
