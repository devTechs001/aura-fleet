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
export function surfaceMaterial(T,key,{color,grain,road=false}={}){
 const profile=ROAD_MATERIALS[key]||{color:0x64734e,grain:.1};
 const m=new T.MeshStandardMaterial({color:color??profile.color,roughness:key==='water'?.4:.96,metalness:0});
 m.userData.visualEstimate=true;m.userData.sourceCondition=false;m.userData.surfaceFamily=key;
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 vSurfacePoint;\n'+s.vertexShader;
  if(road)s.vertexShader='attribute float sourceEdge; varying float vSourceEdge;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nvSurfacePoint=${key==='ground'?'(modelMatrix*vec4(position,1.0)).xyz':'position'};${road?'vSourceEdge=sourceEdge;':''}`);
  s.fragmentShader='varying vec3 vSurfacePoint;\n'+(road?'varying float vSourceEdge;\n':'')+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 metric=vSurfacePoint.xz;
   float broad=sin(metric.x*.13)*sin(metric.y*.17);
   float fade=1.0-smoothstep(.02,.3,max(fwidth(metric.x),fwidth(metric.y)));
   float grain=fract(sin(dot(floor(metric*${key==='gravel'?'15.0':'65.0'}),vec2(12.9898,78.233)))*43758.5453);
   diffuseColor.rgb*=1.0+${(grain??profile.grain).toFixed(3)}*(grain-.5)*fade+.045*broad;
   ${road?'float dust=smoothstep(.70,1.0,abs(vSourceEdge));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.19,1.11,.95),dust*.45);':''}
   ${key==='pavers'?`vec2 cell=fract(metric/vec2(.42,.24)+vec2(mod(floor(metric.y/.24),2.0)*.5,0));vec2 aa=max(fwidth(metric/vec2(.42,.24)),vec2(.001));float joints=(1.0-smoothstep(.025,.025+aa.x,cell.x))+(1.0-smoothstep(.04,.04+aa.y,cell.y));diffuseColor.rgb*=1.0-min(1.0,joints)*.20*fade;`:''}
   ${key==='concrete'?`vec2 seam=abs(fract(metric/4.0)-.5);float line=smoothstep(.494,.499,max(seam.x,seam.y));diffuseColor.rgb*=1.0-.13*line*fade;`:''}
   ${['green','soil','ground'].includes(key)?'float fleck=step(.94,grain)*fade;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.08,.86),fleck*.22);':''}`);
 };
 m.customProgramCacheKey=()=>`source-surface-natural-v2-${key}-${road}-${grain??profile.grain}`;return m;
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
