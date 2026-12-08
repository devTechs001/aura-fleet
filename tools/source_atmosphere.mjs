// Bounded procedural sky/fauna study. No live weather or mapped wildlife claims.
export const ATMOSPHERE_POLICY=Object.freeze({cloudStatus:'procedural-not-live',birdStatus:'ambient-not-surveyed',birdCount:24,cloudDrawCalls:1,birdDrawCalls:1});
export const CLOUD_PRESETS=Object.freeze({
 fair:Object.freeze({coverage:.60,scale:.0012,stretchX:1,stretchY:1,softness:.24,contrast:.55}),
 cumulus:Object.freeze({coverage:.68,scale:.0015,stretchX:1,stretchY:1,softness:.16,contrast:.75}),
 overcast:Object.freeze({coverage:.94,scale:.0008,stretchX:1.25,stretchY:1,softness:.32,contrast:.35}),
 wispy:Object.freeze({coverage:.44,scale:.001,stretchX:2.8,stretchY:.65,softness:.30,contrast:.40}),
});
const bounded=(value,min,max,fallback)=>Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;
export function cloudSettings(options={}){const preset=Object.hasOwn(CLOUD_PRESETS,options.cloudPreset)?options.cloudPreset:'fair',p=CLOUD_PRESETS[preset];return {preset,coverage:bounded(options.cloudCoverage,0,1,p.coverage),speed:bounded(options.cloudSpeed,0,3,1),direction:((bounded(options.cloudDirection,-3600,3600,0)%360)+360)%360,contrast:bounded(options.cloudContrast,0,1,p.contrast),evolve:options.cloudEvolve!==false,...{scale:p.scale,stretchX:p.stretchX,stretchY:p.stretchY,softness:p.softness}};}
// Integrated offsets avoid a phase jump when speed or travel direction changes.
export function advanceCloudDrift(offset,delta,options={}){const dt=advanceSkyTime(0,delta,options),settings=cloudSettings(options),angle=settings.direction*Math.PI/180;return {x:offset.x+Math.cos(angle)*dt*settings.speed*.008,y:offset.y+Math.sin(angle)*dt*settings.speed*.008,evolution:offset.evolution+(settings.evolve?dt*.08:0)};}
// Above the flat display datum, not measured cloud base or sea-level altitude.
export function cloudCeiling(highestBuildingM=0){return Math.max(1800,(Number.isFinite(highestBuildingM)?Math.max(0,highestBuildingM):0)+1200);}
export function advanceSkyTime(time,delta,{motion=true,hidden=false}={}){return time+(motion&&!hidden?Math.max(0,Math.min(.05,Number.isFinite(delta)?delta:0)):0);}
export function birdPose(i,time){const flock=i<12?0:1,phase=i*.73,angle=time*.035+flock*2.6;return {x:Math.cos(angle)*120+(i%4)*15+Math.sin(phase)*12,y:150+flock*80+Math.sin(time*.25+phase)*3,z:Math.sin(angle)*100+Math.floor((i%12)/4)*22,yaw:-angle,scale:1.3+(i%3)*.15};}
export function makeAtmosphere(T){
 const group=new T.Group(),skyGroup=new T.Group(),birdGroup=new T.Group();group.add(skyGroup,birdGroup);
 const uniforms={uTime:{value:0},uDusk:{value:0},uCloudBase:{value:1800},uCameraY:{value:0},uCameraXZ:{value:new T.Vector2()},uCloudOffset:{value:new T.Vector2()},uEvolution:{value:0},uCoverage:{value:.60},uScale:{value:.0012},uStretch:{value:new T.Vector2(1,1)},uSoftness:{value:.24},uContrast:{value:.55}};
 const cloudMaterial=new T.ShaderMaterial({uniforms,side:T.BackSide,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
 vertexShader:'varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w;}',
 fragmentShader:`precision highp float;varying vec3 vDirection;uniform float uTime;uniform float uDusk;uniform float uCloudBase;uniform float uCameraY;uniform vec2 uCameraXZ;uniform vec2 uCloudOffset;uniform float uEvolution;uniform float uCoverage;uniform float uScale;uniform vec2 uStretch;uniform float uSoftness;uniform float uContrast;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return v;}
 void main(){vec3 ray=normalize(vDirection);float horizon=smoothstep(.06,.20,ray.y);if(horizon<.001||uCameraY>=uCloudBase||uCoverage<.001)discard;
 float distanceToLayer=(uCloudBase-uCameraY)/max(ray.y,.001);
 horizon*=1.-smoothstep(16000.,26000.,distanceToLayer);
 vec2 p=((uCameraXZ+ray.xz*distanceToLayer)*uScale-uCloudOffset)*uStretch;
 float base=fbm(p+vec2(sin(uEvolution*.13),cos(uEvolution*.11))*.15),detail=fbm(p*3.5+base+vec2(uEvolution*.08,-uEvolution*.04));float threshold=mix(.74,.27,uCoverage);float density=smoothstep(threshold,threshold+uSoftness,base+.13*(detail-.5));
 float light=clamp(.60+mix(.6,2.6,uContrast)*(fbm(p+vec2(-.1,.08))-base)+.24*detail,0.,1.);
 vec3 shade=mix(vec3(.57,.65,.70),vec3(1.,.98,.91),light);
 shade=mix(shade,mix(vec3(.26,.32,.43),vec3(.82,.66,.57),light),uDusk*.72);
 gl_FragColor=vec4(shade,density*horizon*.88);}`});
 const clouds=new T.Mesh(new T.SphereGeometry(12000,40,20),cloudMaterial);clouds.renderOrder=-100;clouds.frustumCulled=false;skyGroup.add(clouds);
 const g=new T.BufferGeometry();
 // Segmented tapered wings and a small body, animated in the vertex shader.
 const vertices=[0,0,-.35, -.5,0,.12, -1.25,-.08,.35, 0,0,-.35, -1.25,-.08,.35, -.40,0,.38,
 0,0,-.35, 1.25,-.08,.35, .5,0,.12, 0,0,-.35, .40,0,.38, 1.25,-.08,.35,
 -.09,0,-.65, .09,0,-.65, 0,.12,.60];
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('birdPhase',new T.InstancedBufferAttribute(Float32Array.from({length:24},(_,i)=>i*.73),1));
 const birdMaterial=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`attribute float birdPhase;uniform float uTime;void main(){vec3 p=position;float flight=sin(uTime*6.+birdPhase);float flap=sin(uTime*.7+birdPhase)>.4?.10:flight*.48;p.y+=abs(p.x)*flap;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,fragmentShader:'void main(){gl_FragColor=vec4(.105,.125,.13,1.);}'});
 const birds=new T.InstancedMesh(g,birdMaterial,24),dummy=new T.Object3D();birds.frustumCulled=false;birdGroup.add(birds);let elapsed=0,disposed=false,highestBuildingM=0,drift={x:0,y:0,evolution:0},settings=cloudSettings();
 group.userData={...ATMOSPHERE_POLICY,physical:false,geographic:false};
 function update(delta,camera,target,options={}){if(disposed)return;elapsed=advanceSkyTime(elapsed,delta,options);uniforms.uTime.value=elapsed;settings=cloudSettings(options);drift=advanceCloudDrift(drift,delta,options);uniforms.uCloudOffset.value.set(drift.x,drift.y);uniforms.uEvolution.value=drift.evolution;
  const blend=options.motion===false||options.hidden?1:1-Math.exp(-advanceSkyTime(0,delta)*4);
  for(const [key,value] of [['uCoverage',settings.coverage],['uScale',settings.scale],['uSoftness',settings.softness],['uContrast',settings.contrast]])uniforms[key].value+=(value-uniforms[key].value)*blend;
  uniforms.uStretch.value.x+=(settings.stretchX-uniforms.uStretch.value.x)*blend;uniforms.uStretch.value.y+=(settings.stretchY-uniforms.uStretch.value.y)*blend;uniforms.uDusk.value=options.dusk?1:0;highestBuildingM=Number.isFinite(options.highestBuildingM)?Math.max(0,options.highestBuildingM):0;uniforms.uCloudBase.value=cloudCeiling(highestBuildingM);uniforms.uCameraY.value=camera.position.y;uniforms.uCameraXZ.value.set(camera.position.x,camera.position.z);skyGroup.visible=options.clouds!==false;birdGroup.visible=options.birds!==false;skyGroup.position.copy(camera.position);const dx=target.x-camera.position.x,dz=target.z-camera.position.z,length=Math.hypot(dx,dz)||1;
  birdGroup.position.set(camera.position.x+dx/length*480,Math.max(0,camera.position.y-120),camera.position.z+dz/length*480);
  for(let i=0;i<24;i++){const p=birdPose(i,elapsed);dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(p.scale);dummy.updateMatrix();birds.setMatrixAt(i,dummy.matrix);}birds.instanceMatrix.needsUpdate=true;
 }
 function dispose(){if(disposed)return;disposed=true;birds.dispose();g.dispose();birdMaterial.dispose();clouds.geometry.dispose();cloudMaterial.dispose();group.removeFromParent();}
 return {group,update,dispose,state:()=>({...ATMOSPHERE_POLICY,time:elapsed,clouds:skyGroup.visible,birds:birdGroup.visible,cloudControls:{...settings},cloudDrift:{...drift},effectiveCoverage:uniforms.uCoverage.value,cloudBaseM:uniforms.uCloudBase.value,highestBuildingM,minimumRoofClearanceM:1200,roofClearanceM:uniforms.uCloudBase.value-highestBuildingM,cloudSuppressedAboveLayer:uniforms.uCameraY.value>=uniforms.uCloudBase.value,cloudAltitudeStatus:'illustrative-above-flat-display-datum',cloudDepthPolicy:'far-depth-tested-behind-opaque-geometry'})};
}
