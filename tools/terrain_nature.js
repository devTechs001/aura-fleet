/* Synthetic scenery helpers for the Three.js preview; not land-cover or weather data.
 * Coordinates at the API boundary: east, north, height in metres. Three: east/up/south.
 * All numeric profiles are artistic, not measured species or cloud heights.
 */
(function(root) {
  'use strict';
  const clamp=(v,a=0,b=1)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
  const profiles=Object.freeze({
    short:Object.freeze({label:'Short / cropped',min:0.08,max:0.24,dry:0.16}),
    tall:Object.freeze({label:'Tall / tussock',min:0.55,max:1.35,dry:0.24}),
    mixed:Object.freeze({label:'Mixed-height mosaic',min:0.10,max:1.25,dry:0.26}),
    dry:Object.freeze({label:'Dry / sparse mix',min:0.16,max:0.85,dry:0.87})
  });
  const clouds=Object.freeze(['clear','cirrus','cumulus','stratocumulus','stratus','nimbostratus']);
  function random(seed=2026) {
    let s=seed>>>0;
    return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
  }
  function validGrid(t) {
    return !!t && Number.isInteger(t.c) && Number.isInteger(t.r) && t.c>=2 && t.r>=2 &&
      t.c*t.r<=262144 && Number.isFinite(t.cell) && t.cell>0 &&
      Number.isFinite(t.x0) && Number.isFinite(t.y0) && t.h && t.h.length===t.c*t.r &&
      Array.from(t.h).every(Number.isFinite);
  }
  function terrainSampler(t) {
    if(!validGrid(t)) throw Error('Invalid/budget-exceeding terrain grid');
    // Validate once; match the two triangles rendered per cell, not a different bilinear surface.
    return (x,north)=>{
      const u=(x-t.x0)/t.cell,v=(north-t.y0)/t.cell;
      if(!Number.isFinite(u+v) || u<0 || v<0 || u>t.c-1 || v>t.r-1)return null;
      const col=Math.min(t.c-2,Math.floor(u)),row=Math.min(t.r-2,Math.floor(v)),a=u-col,b=v-row;
      const i=row*t.c+col,h00=t.h[i],h10=t.h[i+1],h01=t.h[i+t.c],h11=t.h[i+t.c+1];
      const lower=a+b<=1;
      const dx=(lower?h10-h00:h11-h01)/t.cell,dy=(lower?h01-h00:h11-h10)/t.cell;
      const height=lower?h00+a*(h10-h00)+b*(h01-h00):h11+(1-a)*(h01-h11)+(1-b)*(h10-h11);
      return {height,slope:Math.atan(Math.hypot(dx,dy)),normal:[-dx,1,dy]};
    };
  }
  function terrainGeometry(THREE,t) {
    if(!validGrid(t))throw Error('Invalid/budget-exceeding terrain grid');
    const pos=[],uv=[],indices=[];
    for(let row=0;row<t.r;row++)for(let col=0;col<t.c;col++){
      pos.push(t.x0+col*t.cell,t.h[row*t.c+col],-(t.y0+row*t.cell));
      uv.push(col*t.cell/5,row*t.cell/5);
      if(row<t.r-1 && col<t.c-1){const a=row*t.c+col;indices.push(a,a+1,a+t.c,a+1,a+t.c+1,a+t.c);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
  }
  function pointSegmentDistance(x,y,a,b) {
    const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
    const u=d?clamp(((x-a[0])*dx+(y-a[1])*dy)/d):0;
    return Math.hypot(x-a[0]-u*dx,y-a[1]-u*dy);
  }
  function exclusion(world) {
    // Bounded spatial hash of complete road/river segments, not sparse vertices.
    const grid=new Map(),cell=32;let refs=0,segments=0;
    const add=(a,b,radius)=>{
      if(![...a.slice(0,2),...b.slice(0,2),radius].every(Number.isFinite) || radius<0)throw Error('Invalid exclusion segment');
      if(++segments>100000)throw Error('Exclusion segment budget exceeded');
      const nx=Math.floor((Math.max(a[0],b[0])+radius)/cell)-Math.floor((Math.min(a[0],b[0])-radius)/cell)+1;
      const ny=Math.floor((Math.max(a[1],b[1])+radius)/cell)-Math.floor((Math.min(a[1],b[1])-radius)/cell)+1;
      if(nx*ny+refs>500000)throw Error('Exclusion spatial budget exceeded');
      for(let ix=Math.floor((Math.min(a[0],b[0])-radius)/cell);ix<=Math.floor((Math.max(a[0],b[0])+radius)/cell);ix++)
        for(let iy=Math.floor((Math.min(a[1],b[1])-radius)/cell);iy<=Math.floor((Math.max(a[1],b[1])+radius)/cell);iy++){
          if(++refs>500000)throw Error('Exclusion spatial budget exceeded');
          const key=ix+','+iy;if(!grid.has(key))grid.set(key,[]);grid.get(key).push({a,b,radius});
        }
    };
    for(const lane of world.lanes||[])for(let i=1;i<lane.pts.length;i++)add(lane.pts[i-1],lane.pts[i],lane.w/2+1.6);
    for(const [ri,r]of (world.rivers||[]).entries())for(let i=2;i<r.length;i+=2)add(r.slice(i-2,i),r.slice(i,i+2),((world.riverWidths||[])[ri]||8)/2+2);
    const buildings=[...(world.buildings||[]),...(world.gasStations||[]).map(g=>[g.x,g.y,g.w+3,g.d+3])];
    // Terminal radius is a gameplay trigger, NOT the footprint. Reserve only the authored shelter vicinity.
    const patches=[...(world.mudpits||[]),...(world.terrainPatches||[]),...(world.terminals||[]).map(t=>[t[0],t[1],8])];
    if(buildings.length+patches.length>10000)throw Error('Exclusion object budget exceeded');
    return(x,y)=>{
      for(const s of grid.get(Math.floor(x/cell)+','+Math.floor(y/cell))||[])if(pointSegmentDistance(x,y,s.a,s.b)<s.radius)return false;
      for(const b of buildings)if(Math.abs(x-b[0])<b[2]/2+1.5 && Math.abs(y-b[1])<b[3]/2+1.5)return false;
      for(const p of patches)if(Math.hypot(x-p[0],y-p[1])<p[2]+1)return false;
      return true;
    };
  }
  function plant(candidates,{profile='mixed',seed=2026,sample=()=>({height:0,slope:0}),allow=()=>true,sourceDraft=false,max=12000}={}) {
    if(sourceDraft)return []; // Fail closed before evaluating geography or synthetic callbacks.
    if(!Number.isInteger(max)||max<0||max>24000||candidates.length>48000)throw Error('Grass input budget exceeded');
    const p=Object.hasOwn(profiles,profile)?profiles[profile]:null;if(!p)throw Error('Unknown grass profile');
    if(max===0)return [];
    const rand=random(seed),out=[];
    for(const candidate of candidates){
      const [x,y]=candidate,r=rand(),heightRandom=rand(),yaw=rand()*Math.PI*2,tint=rand();
      if(!Number.isFinite(x+y) || !allow(x,y))continue;
      const s=sample(x,y);
      if(!s || !Number.isFinite(s.height) || !Number.isFinite(s.slope) || s.slope>0.65 || s.slope<0)continue;
      // Spatial clustering plus gaps; dry cover is sparse, not a uniform yellow carpet.
      const patch=0.5+0.5*Math.sin(x*0.17+Math.sin(y*0.13))*Math.cos(y*0.11);
      if(r>(profile==='dry'?0.28:0.62)+patch*0.24)continue;
      if(s.normal && (s.normal.length!==3 || !s.normal.every(Number.isFinite) || Math.hypot(...s.normal)<1e-8))continue;
      const blend=profile==='mixed'?(patch>0.57?0.48+0.52*heightRandom:0.22*heightRandom):heightRandom;
      out.push({x,north:y,height:s.height,bladeHeight:p.min+(p.max-p.min)*blend,yaw,tint,dry:p.dry,normal:s.normal || [0,1,0]});
      if(out.length>=max)break;
    }
    return max===0?[]:out;
  }
  function bladeGeometry(THREE,segments=4,blades=5) {
    if(!Number.isInteger(segments)||segments<2||segments>8||!Number.isInteger(blades)||blades<1||blades>8)throw Error('Blade geometry budget invalid');
    const pos=[],colors=[],indices=[];
    for(let blade=0;blade<blades;blade++){
      const angle=blade*2.4,cs=Math.cos(angle),sn=Math.sin(angle),root=blade*0.036;
      for(let j=0;j<=segments;j++){
        const t=j/segments,width=0.027*(1-t)+0.001,curve=0.18*t*t;
        for(const side of [-1,1]){
          const x=root+side*width;
          pos.push(cs*x-sn*curve,t,sn*x+cs*curve);
          const brightness=0.38+0.62*Math.sqrt(t);colors.push(brightness,brightness,brightness);
        }
        if(j<segments){const a=blade*(segments+1)*2+j*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
  }
  function createGrass(THREE,placements,{maxChunks=1024}={}) {
    if(placements.length>24000)throw Error('Grass instance budget exceeded');
    const group=new THREE.Group(),chunks=new Map(),nearG=bladeGeometry(THREE),farG=bladeGeometry(THREE,2,3);
    const uniforms={time:{value:0},wind:{value:0.25},dry:{value:0.25}};
    // Authored display swatch: decode once for the r128 linear colour slot
    // (docs/research/city_color_scheme.md). Vertex greys are brightness ratios.
    const material=new THREE.MeshStandardMaterial({color:0x8b9c52,side:THREE.DoubleSide,roughness:0.96,vertexColors:true});
    material.color.convertSRGBToLinear();material.userData.colorEncoding='srgb-decoded';
    material.onBeforeCompile=shader=>{
      shader.uniforms.natureTime=uniforms.time;shader.uniforms.natureWind=uniforms.wind;shader.uniforms.natureDry=uniforms.dry;
      shader.vertexShader='uniform float natureTime;uniform float natureWind;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        #ifdef USE_INSTANCING
        float phase=instanceMatrix[3].x*0.13+instanceMatrix[3].z*0.09;
        float gust=sin(natureTime*1.7+phase)+0.35*sin(natureTime*3.1+phase*1.3);
        transformed.x+=gust*natureWind*0.22*position.y*position.y;
        transformed.z+=sin(natureTime+phase)*natureWind*0.09*position.y*position.y;
        float rootDistance=length((modelViewMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz);
        transformed.y*=1.0-smoothstep(110.0,140.0,rootDistance);
        #endif`);
      shader.fragmentShader='uniform float natureDry;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float luminance=dot(diffuseColor.rgb,vec3(0.3,0.6,0.1));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.25,0.99,0.57)*luminance,natureDry);`);
    };
    material.customProgramCacheKey=()=> 'aura-grass-v1';
    for(const p of placements){const key=Math.floor(p.x/48)+','+Math.floor(p.north/48);if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(p);}
    if(chunks.size>maxChunks){nearG.dispose();farG.dispose();material.dispose();throw Error('Grass chunk budget exceeded');}
    const dummy=new THREE.Object3D(),color=new THREE.Color(),meshes=[],up=new THREE.Vector3(0,1,0),normal=new THREE.Vector3(),yawQ=new THREE.Quaternion();
    for(const list of chunks.values()){
      const near=new THREE.InstancedMesh(nearG,material,list.length),far=new THREE.InstancedMesh(farG,material,list.length);
      list.forEach((p,i)=>{
        dummy.position.set(p.x,p.height+0.006,-p.north);
        normal.fromArray(p.normal || [0,1,0]).normalize();
        dummy.quaternion.setFromUnitVectors(up,normal).multiply(yawQ.setFromAxisAngle(up,p.yaw));
        dummy.scale.set(0.8+p.tint*0.6,p.bladeHeight,0.8+p.tint*0.6);dummy.updateMatrix();
        near.setMatrixAt(i,dummy.matrix);far.setMatrixAt(i,dummy.matrix);
        color.setHSL(0.20+p.tint*0.055,0.29+p.tint*0.12,0.32+p.tint*0.08);
        near.setColorAt(i,color);far.setColorAt(i,color);
      });
      // Explicit bounds include every height and a conservative shader-wind margin.
      const box=new THREE.Box3();for(const p of list){box.expandByPoint(new THREE.Vector3(p.x-2,p.height-0.3,-p.north-2));box.expandByPoint(new THREE.Vector3(p.x+2,p.height+p.bladeHeight+1,-p.north+2));}
      for(const mesh of [near,far]){mesh.boundingBox=box.clone();mesh.boundingSphere=box.getBoundingSphere(new THREE.Sphere());mesh.frustumCulled=false;group.add(mesh);}
      meshes.push({near,far,box,centre:box.getCenter(new THREE.Vector3())});
    }
    let disposed=false;
    return {group,uniforms,stats:{instances:placements.length,chunks:chunks.size,visibleChunks:0},
      update(camera,time,wind,dry=0.25){
        if(disposed)return;
        uniforms.time.value=Number.isFinite(time)?time:0;uniforms.wind.value=clamp(wind);uniforms.dry.value=clamp(dry);
        let visible=0;
        for(const c of meshes){const distance=Math.hypot(camera.position.x-c.centre.x,camera.position.z-c.centre.z);
          c.near.visible=distance<65;c.far.visible=distance>=65 && distance<180;if(c.near.visible||c.far.visible)visible++;}
        this.stats.visibleChunks=visible;
      },
      dispose(){if(disposed)return;disposed=true;nearG.dispose();farG.dispose();material.dispose();for(const c of meshes){c.near.dispose();c.far.dispose();}group.clear();}
    };
  }
  function createLandMaterial(THREE,map=null) {
    const dry={value:0.26};
    const material=new THREE.MeshStandardMaterial({color:0xa5ae85,map,roughness:1,metalness:0});
    material.color.convertSRGBToLinear();material.userData.colorEncoding='srgb-decoded';
    material.userData.natureDry=dry;
    material.onBeforeCompile=shader=>{
      shader.uniforms.landDry=dry;
      shader.vertexShader='varying float landSlope;varying vec3 landPoint;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlandSlope=1.0-abs(normal.y);landPoint=position;');
      shader.fragmentShader='uniform float landDry;varying float landSlope;varying vec3 landPoint;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float landPatch=0.5+0.5*sin(landPoint.x*0.17+sin(landPoint.z*0.13))*cos(landPoint.z*0.11);
        float bare=clamp(smoothstep(0.08,0.30,landSlope)+landDry*0.25+landPatch*0.12,0.0,1.0);
        vec3 growth=mix(vec3(0.38,0.48,0.20),vec3(0.63,0.53,0.30),landDry);
        diffuseColor.rgb*=mix(growth,vec3(0.50,0.43,0.33),bare);`);
    };
    material.customProgramCacheKey=()=> 'aura-synthetic-land-v1';return material;
  }
  function skyState({regime='cumulus',rain=0,dark=0}={}) {
    const index=Math.max(0,clouds.indexOf(regime)),r=clamp(rain),d=clamp(dark);
    const coverage=[0,0.24,0.48,0.72,0.91,0.98][index];
    return {index,coverage,dark:d,rain:r,transmission:1-coverage*(index>=4?0.92:0.48)};
  }
  function createSky(THREE,{low=false}={}) {
    const uniforms={detail:{value:low?0:1},phase:{value:0},kind:{value:2},cover:{value:0.48},dark:{value:0},rain:{value:0},
      sun:{value:new THREE.Vector3(0.4,0.5,-0.7).normalize()},base:{value:new THREE.Color(0x6997c6)}};
    const material=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,uniforms,
      vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`varying vec3 direction;uniform float phase,kind,cover,dark,rain,detail;uniform vec3 sun,base;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
      float fbm(vec2 p){float v=0.0;float a=0.57;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(7.1,3.9);a*=0.46;}return v;}
      void main(){vec3 d=normalize(direction);float h=max(0.0,d.y);
        vec3 skyBase=base*base;
        vec3 horizon=mix(skyBase*1.10,vec3(0.36,0.42,0.46)*(1.0-dark*0.93),0.25);
        vec3 sky=mix(horizon,skyBase*0.55,pow(h,0.45));
        float facing=max(0.0,dot(normalize(d.xz+vec2(0.0001)),normalize(sun.xz+vec2(0.0001))));
        float golden=(1.0-smoothstep(0.0,0.40,abs(sun.y)))*(1.0-dark);
        sky+=vec3(0.25,0.10,0.025)*pow(facing,5.0)*pow(1.0-h,5.0)*golden;
        // Two inexpensive, independently advected 2D layers. No ray marching,
        // transparent cloud meshes, texture downloads or extra render passes.
        vec2 p=d.xz/(0.24+h)*4.2+vec2(phase,phase*0.28);
        float n=0.0,density=0.0;
        if(kind>0.5 && kind<1.5){n=fbm(p*vec2(0.35,4.0));density=smoothstep(0.50,0.78,n)*0.62;}
        else if(kind>1.5){
          n=fbm(p);
          if(kind<2.5)density=smoothstep(0.48,0.64,n);
          else if(kind<3.5)density=smoothstep(0.32,0.62,n);
          else density=mix(0.78,1.0,smoothstep(0.2,0.75,n));
        }
        float upper=0.0;
        if(detail>0.5 && kind>1.5 && kind<3.5){
          vec2 high=d.xz/(0.35+h)*vec2(2.4,8.0)+vec2(-phase*0.38,phase*0.12)+vec2(11.0);
          upper=smoothstep(0.57,0.77,fbm(high))*0.22;
        }
        float horizonFade=smoothstep(-0.02,0.16,d.y);
        density*=horizonFade*min(1.0,cover*2.6);
        // Broad shaded bases, soft bright tops and a sun-facing silver edge.
        float edge=(1.0-smoothstep(0.12,0.45,density))*density;
        float sunFacing=pow(max(0.0,dot(d,sun)),8.0);
        vec3 underside=mix(vec3(0.24,0.32,0.44),vec3(0.27,0.31,0.37),rain);
        vec3 top=mix(vec3(1.0,0.98,0.93),vec3(0.56,0.59,0.63),clamp(rain+step(4.5,kind)*0.5,0.0,1.0));
        vec3 lit=mix(underside,top,smoothstep(0.4,0.66,n));
        lit+=vec3(0.8,0.68,0.46)*edge*sunFacing*(1.0-rain);
        lit*=1.0-dark*0.95;lit+=vec3(0.22,0.075,0.018)*golden*facing;
        sky=mix(sky,vec3(0.84,0.88,0.94)*(1.0-dark*0.96),upper*horizonFade);
        gl_FragColor=vec4(mix(sky,lit,density),1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`});
    const geometry=new THREE.SphereGeometry(1800,32,16),mesh=new THREE.Mesh(geometry,material);
    mesh.userData.type='proceduralSky';mesh.renderOrder=-10000;mesh.frustumCulled=false;
    let phase=0,disposed=false;
    return {mesh,uniforms,state:skyState(),update(camera,{dt=0,wind=0.2,regime='cumulus',rain=0,dark=0,sunDirection=null,skyColor=null,moving=true}={}){
      if(disposed)return;
      this.state=skyState({regime,rain,dark});phase=(phase+(moving?clamp(dt,0,0.1):0)*clamp(wind)*0.055)%10000;
      uniforms.phase.value=phase;uniforms.kind.value=this.state.index;uniforms.cover.value=this.state.coverage;
      uniforms.rain.value=this.state.rain;uniforms.dark.value=this.state.dark;
      if(sunDirection && sunDirection.length===3 && sunDirection.every(Number.isFinite) && Math.hypot(...sunDirection)>0)uniforms.sun.value.fromArray(sunDirection).normalize();
      if(skyColor)uniforms.base.value.copy(skyColor);
      mesh.position.copy(camera.position);
    },dispose(){if(disposed)return;disposed=true;geometry.dispose();material.dispose();}};
  }
  const api={profiles,clouds,random,validGrid,terrainSampler,terrainGeometry,pointSegmentDistance,exclusion,plant,bladeGeometry,createGrass,createLandMaterial,skyState,createSky};
  root.AuraTerrainNature=api;if(typeof module!=='undefined' && module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
