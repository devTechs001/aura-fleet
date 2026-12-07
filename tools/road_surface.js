/* Road appearance only. No grip, geometry, topology, access or map inference.
 * Profiles are artistic starting points, NOT measured pavement specifications.
 * Existing texture credits: assets/environment/README.md (CC0).
 */
(function(root) {
  'use strict';
  const profiles = Object.freeze({
    asphalt: {label:'Weathered asphalt', color:0x555856, dry:0.88, wet:0.38, normal:0.14, darken:0.32, tileM:0.8, map:'road01'},
    fresh: {label:'Fresh asphalt · study only', color:0x454b47, dry:0.83, wet:0.30, normal:0.10, darken:0.24, tileM:0.8, map:'road01'},
    chipseal: {label:'Surface dressing · study only', color:0xa19b8e, dry:0.96, wet:0.56, normal:0.58, darken:0.28, tileM:1.8, map:'gravel01'},
    concrete: {label:'Concrete · study only', color:0xbab7aa, dry:0.91, wet:0.53, normal:0.10, darken:0.17, tileM:3, map:null},
    sett: {label:'Stone setts', color:0xb5aea1, dry:0.94, wet:0.48, normal:0.15, darken:0.24, tileM:2, map:'stone01'},
    gravel: {label:'Unbound gravel', color:0xc5b79c, dry:0.98, wet:0.83, normal:0.65, darken:0.32, tileM:2.5, map:'gravel01'},
    dirt: {label:'Compacted earth', color:0xa4815b, dry:1, wet:0.70, normal:0.30, darken:0.38, tileM:3, map:'gravel01'},
    mud: {label:'Mud', color:0x77604b, dry:0.86, wet:0.43, normal:0.24, darken:0.26, tileM:3, map:'gravel01'},
    grass: {label:'Grass', color:0x9caa79, dry:1, wet:0.91, normal:0.36, darken:0.21, tileM:2, map:'grass01'},
    sand: {label:'Loose sand', color:0xd6c29a, dry:1, wet:0.87, normal:0.25, darken:0.30, tileM:3, map:'gravel01'},
    rock: {label:'Exposed rock', color:0xb5ada0, dry:0.96, wet:0.64, normal:0.56, darken:0.24, tileM:3, map:'rocks01'},
    unknown: {label:'Artistic asphalt fallback · source surface unknown', color:0x555856, dry:0.90, wet:0.43, normal:0.12, darken:0.24, tileM:0.8, map:'road01'}
  });
  for (const p of Object.values(profiles)) Object.freeze(p);
  const surfaceKeys = Object.freeze(['asphalt','sett','gravel','dirt','mud','grass','sand','rock']);
  function keyForLane(lane, sourceDraft) {
    // Source exports may default missing surface tags to asphalt: do not certify that default.
    return (sourceDraft && !lane.surfaceTagged) || !Number.isInteger(lane.surface) ? 'unknown' : (surfaceKeys[lane.surface] || 'unknown');
  }
  function clamp01(value) { return Number.isFinite(value) ? Math.max(0,Math.min(1,value)) : 0; }
  function appearance(key, wetness) {
    const p = profiles[key] || profiles.unknown, w = clamp01(wetness);
    return {roughness:p.dry+(p.wet-p.dry)*w, brightness:1-p.darken*w,
      normalScale:p.normal*(1-0.46*w), envIntensity:(0.22+0.73*w), metalness:0};
  }
  function roughnessData(size=64) {
    if (!Number.isInteger(size) || size<4 || size>512) throw Error('Invalid texture size');
    const data=new Uint8Array(size*size*4);
    // Seeded, seamless-at-wrap fine aggregate; no random map-dependent damage.
    let seed=13007;
    for(let i=0;i<data.length;i+=4) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const v=220+(seed>>>27);
      data[i]=data[i+1]=data[i+2]=v; data[i+3]=255;
    }
    return data;
  }
  function createRoughnessTexture(THREE) {
    const t=new THREE.DataTexture(roughnessData(),64,64,THREE.RGBAFormat);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter;
    t.generateMipmaps=true; t.needsUpdate=true;
    return t;
  }
  function createMaterial(THREE, key, maps={}, environment=null) {
    const p=profiles[key] || profiles.unknown;
    const mat=new THREE.MeshStandardMaterial({color:p.color, map:maps.map || null,
      normalMap:maps.normalMap || null, roughnessMap:maps.roughnessMap || null,
      normalScale:new THREE.Vector2(p.normal,p.normal), metalness:0, roughness:p.dry,
      envMap:environment, envMapIntensity:0.22});
    // Profile swatches are display sRGB, not linear light. Convert exactly once.
    mat.color.convertSRGBToLinear();mat.userData.colorEncoding='srgb-decoded';
    mat.extensions={derivatives:true};
    mat.defaultAttributeValues={roadEdge:[0]};
    mat.userData.roadProfile=profiles[key]?key:'unknown';
    mat.userData.roadBaseColor=mat.color.clone();
    mat.userData.roadWetness={value:0};
    const waterResponse=['asphalt','fresh','unknown','sett','concrete'].includes(mat.userData.roadProfile)?1:.25;
    const projectedAsphalt=['asphalt','fresh','unknown'].includes(mat.userData.roadProfile);
    mat.userData.roadProjection=projectedAsphalt?'world-xz-offset-blend':'metric-ribbon';
    // Asphalt joins must not restart a woven photographic motif on each graph edge.
    // Same world projection on ribbons, junction discs and existing bump overlays.
    // Other surface types retain their established metric UV mapping. No displacement.
    mat.onBeforeCompile=shader=>{
      shader.uniforms=shader.uniforms||{};shader.uniforms.uRoadWet=mat.userData.roadWetness;
      shader.vertexShader='attribute float roadEdge; varying float vRoadEdge; varying vec3 vRoadPosition;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvRoadPosition=(modelMatrix*vec4(transformed,1.0)).xyz;vRoadEdge=roadEdge;');
      shader.fragmentShader='uniform float uRoadWet; varying float vRoadEdge; varying vec3 vRoadPosition;\nfloat roadHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\nfloat roadNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(roadHash(i),roadHash(i+vec2(1,0)),f.x),mix(roadHash(i+vec2(0,1)),roadHash(i+vec2(1,1)),f.x),f.y); }\n'+shader.fragmentShader;
      if(projectedAsphalt) {
        // Two unrotated, offset samples: compatible tangent frame for colour/normal.
        // Do not rotate normals independently or derive tangents from ribbon UVs.
        const projectedUV=`(vRoadPosition.xz/${p.tileM.toFixed(3)})`;
        shader.fragmentShader=shader.fragmentShader.replace('#include <normalmap_pars_fragment>',
          THREE.ShaderChunk.normalmap_pars_fragment.replace(/vUv\.st/g,projectedUV));
        const sampling=`
          vec2 roadUV=${projectedUV};
          float roadBlend=smoothstep(.15,.85,roadNoise(vRoadPosition.xz*.19));
          vec2 roadOffset=vec2(.371,.683);
        `;
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          sampling+THREE.ShaderChunk.map_fragment.replace('texture2D( map, vUv )',
            'mix(texture2D(map,roadUV),texture2D(map,roadUV+roadOffset),roadBlend)')
            .replace('diffuseColor *= sampledDiffuseColor;',
              // Keep photographic aggregate, suppress baked lighting / coarse dark veins.
              'diffuseColor *= vec4(mix(vec3(1.0),sampledDiffuseColor.rgb,.32),sampledDiffuseColor.a);'));
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
          THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vUv \)/g,
            'mix(texture2D(normalMap,roadUV),texture2D(normalMap,roadUV+roadOffset),roadBlend)'));

      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
        `#include <color_fragment>
        float roadVariation=(.65*roadNoise(vRoadPosition.xz*.055)+.35*roadNoise(vRoadPosition.xz*.31))*2.0-1.0;
        float wetPatch=smoothstep(.25,.76,roadNoise(vRoadPosition.xz*.48)+.17*roadNoise(vRoadPosition.xz*1.9));
        float edgeDust=smoothstep(.82+.08*roadNoise(vRoadPosition.xz*1.3),1.0,abs(vRoadEdge));
        float aggregate=fract(sin(dot(floor(vRoadPosition.xz*72.0),vec2(127.1,311.7)))*43758.5453);
        float fineFade=1.0-smoothstep(0.02,0.12,max(fwidth(vRoadPosition.x),fwidth(vRoadPosition.z)));
        diffuseColor.rgb *= 0.98 + ${projectedAsphalt?'0.16':'0.04'}*roadVariation+(aggregate-0.5)*0.20*fineFade;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.06,1.025,0.94),edgeDust*(.15+.25*roadNoise(vRoadPosition.xz*.7))*(1.0-uRoadWet*.7));
        diffuseColor.rgb*=1.0-uRoadWet*${waterResponse.toFixed(2)}*wetPatch*.08;`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
        `${projectedAsphalt?THREE.ShaderChunk.roughnessmap_fragment.replace(/vUv/g,'roadUV'):'#include <roughnessmap_fragment>'}\nroughnessFactor=clamp(roughnessFactor+0.045*roadVariation+0.045*edgeDust+uRoadWet*${waterResponse.toFixed(2)}*(.06-.14*wetPatch),0.22,1.0);`);
    };
    mat.customProgramCacheKey=()=> 'aura-road-surface-v5-projected-'+(projectedAsphalt?p.tileM:'ribbon')+'-'+waterResponse;
    updateMaterial(mat,0);
    return mat;
  }
  function addEdgeAppearance(THREE,geometry) {
    const count=geometry.attributes.position.count;
    if(count%2)throw Error('Road ribbon requires paired edge vertices');
    const values=new Float32Array(count);for(let i=0;i<count;i++)values[i]=i%2?1:-1;
    geometry.setAttribute('roadEdge',new THREE.Float32BufferAttribute(values,1));return geometry;
  }
  function updateMaterial(mat, wetness, lightLevel=1) {
    if(!mat.userData.roadProfile) return;
    const a=appearance(mat.userData.roadProfile,wetness);
    if(mat.userData.roadWetness)mat.userData.roadWetness.value=clamp01(wetness);
    mat.roughness=a.roughness; mat.metalness=0;
    mat.color.copy(mat.userData.roadBaseColor).multiplyScalar(a.brightness);
    mat.normalScale.set(a.normalScale,a.normalScale);
    mat.envMapIntensity=a.envIntensity*clamp01(lightLevel);
  }
  function createMarkingMaterial(THREE, color, dashed=false) {
    const data=new Uint8Array(8*64*4);
    for(let y=0;y<64;y++) for(let x=0;x<8;x++) {
      const k=(y*8+x)*4;
      data[k]=data[k+1]=data[k+2]=240;
      // Restrained edge wear, NOT emissive paint or a retroreflection model.
      data[k+3]=(!dashed || y<21) && !((x===0 || x===7) && y%7===0)?255:0;
    }
    const map=new THREE.DataTexture(data,8,64,THREE.RGBAFormat);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;
    map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;
    return new THREE.MeshStandardMaterial({color,map,alphaTest:0.5,roughness:0.86,metalness:0,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  }
  function createEnvironment(THREE, renderer) {
    // Synthetic sky-only probe, not SSR, a road photograph or reflected scene geometry.
    const sky=new THREE.Scene();
    const material=new THREE.ShaderMaterial({side:THREE.BackSide,
      vertexShader:'varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`varying vec3 vP; void main(){float h=normalize(vP).y;
        vec3 c=mix(vec3(0.12,0.13,0.12),vec3(0.65,0.73,0.79),smoothstep(-0.08,0.12,h));
        c=mix(c,vec3(0.21,0.36,0.54),smoothstep(0.12,1.0,h));
        gl_FragColor=vec4(c,1.0);}`});
    const geometry=new THREE.SphereGeometry(10,24,16);
    sky.add(new THREE.Mesh(geometry,material));
    const generator=new THREE.PMREMGenerator(renderer);
    const target=generator.fromScene(sky,0.12,0.1,30);
    generator.dispose(); geometry.dispose(); material.dispose();
    return target; // Owner disposes target at preview teardown.
  }
  function metricUV(width, distance, tileM) {
    if (![width,distance,tileM].every(Number.isFinite) || width<=0 || distance<0 || tileM<=0)
      throw Error('Invalid metric UV dimensions');
    return [width/tileM,distance/tileM];
  }
  const api={addEdgeAppearance,profiles,surfaceKeys,keyForLane,appearance,roughnessData,createRoughnessTexture,
    createMaterial,updateMaterial,createMarkingMaterial,createEnvironment,metricUV};
  root.AuraRoadSurface=api;
  if(typeof module!=='undefined' && module.exports) module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
