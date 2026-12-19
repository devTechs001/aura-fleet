// Shared optional CC0 photographic polish. Numeric data stays non-colour;
// the colour textures are decoded by Three.js's sRGB texture pipeline.
let surfaceTextureLibrary=null;
export const surfacePolishUniform={value:1};
export function setSurfaceTextureLibrary(library){surfaceTextureLibrary=library;}
// Source tags select a visual material family, not proof of current condition.
export const ROAD_MATERIALS = {
  asphalt: {color: '#343b3b', grain: .13}, concrete: {color: '#999e97', grain: .05},
  paved: {color: '#747d79', grain: .07}, unknown: {color: '#666b67', grain: .10},
  dirt: {color: '#9a8060', grain: .15}, gravel: {color: '#8d8975', grain: .22},
  pavers: {color: '#8d8c80', grain: .08}, construction: {color: '#ad8b65', grain: .16},
};
export function materialKey(road) {
  if (road.highway === 'construction') return 'construction';
  const surface = road.surface;
  if (surface === 'asphalt') return 'asphalt';
  if (['concrete', 'concrete:plates', 'concrete:lanes'].includes(surface)) return 'concrete';
  if (surface === 'paved') return 'paved';
  if (['paving_stones', 'sett', 'cobblestone'].includes(surface)) return 'pavers';
  if (['gravel', 'fine_gravel', 'compacted', 'pebblestone'].includes(surface)) return 'gravel';
  if (['ground', 'earth', 'dirt', 'unpaved', 'mud', 'sand'].includes(surface)) return 'dirt';
  return 'unknown';
}
// Grain/joints are reversible artistic finishes. No surveyed cracks, lane paint,
// curbs, actual stair treads, engineering works or altered source edges implied.
export function surfaceMaterial(T,key,{color,grain,road=false,worldProjected,allowPhoto=true,depthLayer}={}){
 const useWorld=worldProjected!==false;
 const photographic=allowPhoto&&surfaceTextureLibrary&&(key==='asphalt'||key==='green');
 const library=surfaceTextureLibrary;
 const profile=ROAD_MATERIALS[key]||{color:0x64734e,grain:.1};
 const m=new T.MeshStandardMaterial({color:color??profile.color,roughness:key==='water'?.4:.96,metalness:0});
 const layer=depthLayer??(key==='ground'?4:['green','forest','water'].includes(key)?1:0);
 if(layer){m.polygonOffset=true;m.polygonOffsetFactor=layer;m.polygonOffsetUnits=layer;}
 m.userData.visualEstimate=true;m.userData.sourceCondition=false;m.userData.surfaceFamily=key;
 m.onBeforeCompile=s=>{
  if(photographic){
   s.uniforms.uSurfacePolish=surfacePolishUniform;
   s.uniforms.uSurfacePhoto={value:key==='asphalt'?library.roadColor:library.grassColor};
   s.uniforms.uSurfaceNormal={value:key==='asphalt'?library.roadNormal:library.grassNormal};
   s.fragmentShader='uniform sampler2D uSurfacePhoto; uniform sampler2D uSurfaceNormal; uniform float uSurfacePolish;\n'+s.fragmentShader;
  }
  s.vertexShader='varying vec3 vSurfacePoint;\n'+s.vertexShader;
  if(road)s.vertexShader='attribute float sourceEdge; varying float vSourceEdge;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\n${useWorld?'vSurfacePoint=(modelMatrix*vec4(position,1.0)).xyz;':'vSurfacePoint=position;'}${road?'vSourceEdge=sourceEdge;':''}`);
  s.fragmentShader=`float citySurfaceHash(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
float citySurfaceNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(citySurfaceHash(i),citySurfaceHash(i+vec2(1,0)),f.x),mix(citySurfaceHash(i+vec2(0,1)),citySurfaceHash(i+vec2(1,1)),f.x),f.y);}
varying vec3 vSurfacePoint;\n`+(road?'varying float vSourceEdge;\n':'')+s.fragmentShader;
  if(photographic){
   const uv=`(vSurfacePoint.xz/${key==='asphalt'?'0.8':'2.4'})`;
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-uSurfacePolish*.10, .65, 1.0);`);
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec2 polishUV=${uv};
    vec3 polishN=texture2D(uSurfaceNormal,polishUV).xyz*2.0-1.0;
    vec3 dpX=dFdx(-vViewPosition),dpY=dFdy(-vViewPosition);
    vec2 duX=dFdx(polishUV),duY=dFdy(polishUV);
    vec3 tangent=dpX*duY.y-dpY*duX.y, bitangent=-dpX*duY.x+dpY*duX.x;
    tangent/=max(length(tangent),.00001);bitangent/=max(length(bitangent),.00001);
    normal=normalize(normal+uSurfacePolish*.10*(tangent*polishN.x+bitangent*polishN.y));`);
  }
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 metric=vSurfacePoint.xz;
   ${photographic?`vec2 photoUV=metric/${key==='asphalt'?'0.8':'2.4'};
   vec3 photoA=texture2D(uSurfacePhoto,photoUV).rgb;
   vec3 photoB=texture2D(uSurfacePhoto,photoUV+vec2(.37,.61)).rgb;
   float photoMix=.5+.25*sin(metric.x*.11+sin(metric.y*.09));
   vec3 photo=mix(photoA,photoB,photoMix);
   // Restrain dark low-frequency mottle; keep millimetre/centimetre aggregate.
   vec3 photoTone=${key==='asphalt'?'clamp(photo*2.8,vec3(.55),vec3(1.7))':'clamp(photo*2.1,vec3(.45),vec3(1.7))'};
   diffuseColor.rgb*=mix(vec3(1.),photoTone,uSurfacePolish*.62);`:''}
   float broad=(citySurfaceNoise(metric/37.)-.5)*.65+(citySurfaceNoise(metric/173.+vec2(8.3,17.1))-.5)*.35;
   float fade=1.0-smoothstep(.02,.3,max(fwidth(metric.x),fwidth(metric.y)));
   float grain=fract(sin(dot(floor(metric*${key==='gravel'?'15.0':'65.0'}),vec2(12.9898,78.233)))*43758.5453);
   diffuseColor.rgb*=1.0+${(grain??profile.grain).toFixed(3)}*(grain-.5)*fade+${key==='forest'?'0.0':key==='ground'?'.018':'.035'}*broad;
   ${key==='forest'?`// Tonal canopy study only: no invented tree locations or displaced polygon vertices.
   vec2 canopyUV=metric*.18,cell=floor(canopyUV),blend=fract(canopyUV);blend=blend*blend*(3.0-2.0*blend);
   vec4 seed=vec4(dot(cell,vec2(127.1,311.7)),dot(cell+vec2(1,0),vec2(127.1,311.7)),dot(cell+vec2(0,1),vec2(127.1,311.7)),dot(cell+vec2(1,1),vec2(127.1,311.7)));
   vec4 tone=fract(sin(seed)*43758.5453);
   float canopy=mix(mix(tone.x,tone.y,blend.x),mix(tone.z,tone.w,blend.x),blend.y);
   diffuseColor.rgb*=.90+.20*canopy;`:''}
   ${road?'float dust=smoothstep(.70,1.0,abs(vSourceEdge));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.19,1.11,.95),dust*.45);':''}
   ${key==='pavers'?`vec2 cell=fract(metric/vec2(.42,.24)+vec2(mod(floor(metric.y/.24),2.0)*.5,0));vec2 aa=max(fwidth(metric/vec2(.42,.24)),vec2(.001));float joints=(1.0-smoothstep(.025,.025+aa.x,cell.x))+(1.0-smoothstep(.04,.04+aa.y,cell.y));diffuseColor.rgb*=1.0-min(1.0,joints)*.20*fade;`:''}
   ${key==='pedestrian-tiles'?`// Illustrative 600 mm paving rhythm, not a surveyed tile layout.
   vec2 tileUV=metric/.60,tileAA=max(fwidth(tileUV),vec2(.0005));
   vec2 tileEdge=.5-abs(fract(tileUV)-.5);
   float tileJoint=1.-smoothstep(.004,.004+max(tileAA.x,tileAA.y),min(tileEdge.x,tileEdge.y));
   float tileFade=1.-smoothstep(.10,.65,max(tileAA.x,tileAA.y));
   float tileTone=(citySurfaceHash(floor(tileUV))-.5)*.025;
   diffuseColor.rgb*=1.+tileFade*(tileTone-.12*tileJoint);`:''}
   ${key==='concrete'?`vec2 seam=abs(fract(metric/4.0)-.5);float line=smoothstep(.494,.499,max(seam.x,seam.y));diffuseColor.rgb*=1.0-.13*line*fade;`:''}
   ${['green','soil','ground'].includes(key)?'float fleck=step(.94,grain)*fade;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.08,.86),fleck*.22);':''}`);
 };
 m.customProgramCacheKey=()=>`source-surface-natural-v7-${!!photographic}-${key}-${road}-${worldProjected}-${grain??profile.grain}`;return m;
}

// Preserve every source segment and its compiled width. No joins, offsets,
// connections, vertical grade or additional lane geometry are introduced.
export function roadBuffers(tile){
 const buckets={};
 for(const road of tile.roads){const key=materialKey(road),out=buckets[key]||(buckets[key]={positions:[],edges:[]});
  for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<1e-6)continue;
   const nx=-dy/len*road.widthM/2,ny=dx/len*road.widthM/2;
   const v=[[a[0]+nx,.03,-a[1]-ny],[a[0]-nx,.03,-a[1]+ny],[b[0]+nx,.03,-b[1]-ny],[b[0]-nx,.03,-b[1]+ny]];
   for(const j of [0,1,2,1,3,2]){out.positions.push(...v[j]);out.edges.push(j%2?-1:1);}
  }
 }return buckets;
}

// Optional display-only bend finish. Original per-edge ribbons stay byte-for-byte
// intact; small outer fans fill only an internal turn of one source fragment.
// This is not smoothing/repositioning centerlines or joining geographic ways.
const bendBox=points=>({minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),minY:Math.min(...points.map(p=>p[1])),maxY:Math.max(...points.map(p=>p[1]))});
const boxesTouch=(a,b)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minY<=b.maxY&&a.maxY>=b.minY;
const turn2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function onBendSegment(p,a,b){return Math.abs(turn2(a,b,p))<1e-8&&p[0]>=Math.min(a[0],b[0])-1e-8&&p[0]<=Math.max(a[0],b[0])+1e-8&&p[1]>=Math.min(a[1],b[1])-1e-8&&p[1]<=Math.max(a[1],b[1])+1e-8;}
function insideBendPolygon(p,polygon){let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[j],b=polygon[i];if(onBendSegment(p,a,b))return true;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
function bendSegmentsMeet(a,b,c,d){return turn2(a,b,c)*turn2(a,b,d)<0&&turn2(c,d,a)*turn2(c,d,b)<0||onBendSegment(a,c,d)||onBendSegment(b,c,d)||onBendSegment(c,a,b)||onBendSegment(d,a,b);}
function bendPolygonsMeet(a,b){if(a.some(p=>insideBendPolygon(p,b))||b.some(p=>insideBendPolygon(p,a)))return true;for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)if(bendSegmentsMeet(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return true;return false;}
function bendGuards(tile){
 const cells=new Map(),large=[],size=64;
 function add(points){if(points.length<3)return;const box=bendBox(points),guard={box,points},x0=Math.floor(box.minX/size),x1=Math.floor(box.maxX/size),y0=Math.floor(box.minY/size),y1=Math.floor(box.maxY/size);if((x1-x0+1)*(y1-y0+1)>256){large.push(guard);return;}for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const key=x+':'+y;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(guard);}}
 for(const b of tile.buildings||[])add(b.footprint);
 for(const f of tile.details||[]){if(f.kind==='water')add(f.points);else if(f.kind==='tree'){const p=f.points[0],raw=f.tags?.diameter_crown??f.tags?.crown_diameter,match=/^\s*(\d+(?:\.\d+)?)\s*(?:m)?\s*$/.exec(raw||''),n=match?Number(match[1]):NaN,r=Number.isFinite(n)&&n>=1&&n<=30?n/2:1.9;add([[p[0]-r,p[1]-r],[p[0]+r,p[1]-r],[p[0]+r,p[1]+r],[p[0]-r,p[1]+r]]);}}
 return polygon=>{const box=bendBox(polygon),found=new Set(large);for(let x=Math.floor(box.minX/size);x<=Math.floor(box.maxX/size);x++)for(let y=Math.floor(box.minY/size);y<=Math.floor(box.maxY/size);y++)for(const g of cells.get(x+':'+y)||[])found.add(g);for(const g of found)if(boxesTouch(box,g.box)&&bendPolygonsMeet(polygon,g.points))return true;return false;};
}
export function roadBendBuffers(tile){
 const buckets=roadBuffers(tile),blocked=bendGuards(tile),owners=new Map();
 const stats={candidateBends:0,addedBends:0,addedTriangles:0,skippedObstacle:0,skippedJunction:0,skippedGeometry:0,sourceCenterlinesUnchanged:true,geometryStatus:'illustrative-outer-bend-fans-not-engineering'};
 for(const [index,r] of tile.roads.entries())for(const id of r.nodeIds||[]){if(!owners.has(id))owners.set(id,new Set());owners.get(id).add(r.sourceId??index);}
 for(const r of tile.roads){const width=r.widthM;if(!Number.isFinite(width)||width<.5||width>60)continue;const half=width/2,out=buckets[materialKey(r)],occurrences=new Map();for(const id of r.nodeIds||[])occurrences.set(id,(occurrences.get(id)||0)+1);
  for(let i=1;i<r.points.length-1;i++){
   const a=r.points[i-1],p=r.points[i],b=r.points[i+1],dx=p[0]-a[0],dy=p[1]-a[1],ex=b[0]-p[0],ey=b[1]-p[1],l=Math.hypot(dx,dy),m=Math.hypot(ex,ey);if(l<1e-6||m<1e-6)continue;const sweep=Math.atan2(dx*ey-dy*ex,dx*ex+dy*ey);if(Math.abs(sweep)<1e-5)continue;stats.candidateBends++;
   if(Math.abs(sweep)>Math.PI*170/180||Math.min(l,m)<half*.5){stats.skippedGeometry++;continue;}
   const id=r.nodeIds?.[i];if(id!==undefined&&((owners.get(id)?.size||0)>1||(occurrences.get(id)||0)>1)){stats.skippedJunction++;continue;}
   const side=sweep>0?-1:1,start=Math.atan2(dy,dx)+side*Math.PI/2,steps=Math.ceil(Math.abs(sweep)/(Math.PI/12)),rim=[];
   for(let j=0;j<=steps;j++){const angle=start+sweep*j/steps;rim.push([p[0]+Math.cos(angle)*half,p[1]+Math.sin(angle)*half]);}
   if(blocked([p,...rim])){stats.skippedObstacle++;continue;}
   for(let j=0;j<steps;j++){const vertices=sweep>0?[p,rim[j],rim[j+1]]:[p,rim[j+1],rim[j]];for(let k=0;k<3;k++){const v=vertices[k];out.positions.push(v[0],.03,-v[1]);out.edges.push(k===0?0:side);}}
   stats.addedBends++;stats.addedTriangles+=steps;
  }
 }
 return {buckets,stats};
}
