/* View-dependent planar render-to-texture reflections projected onto the convex mirror meshes.
 * Two shared side targets; approximation of curved optics, not a camera replay or ray tracer. */
(function(root){'use strict';
function reflectedPoint(T,point,centre,normal){return point.clone().addScaledVector(normal,-2*point.clone().sub(centre).dot(normal));}
function create(T,renderer,scene,model){
 const faces=[];model.mirrors.traverse(o=>{if(o.isMesh&&o.userData.convex)faces.push(o);});
 const records=[-1,1].map(side=>({side,faces:faces.filter(f=>f.userData.side===side),target:null,materials:[],camera:new T.PerspectiveCamera(),matrix:new T.Matrix4(),updates:0}));
 const originals=new Map(faces.map(f=>[f,f.material]));let quality='off',last=-Infinity,cursor=0,disposed=false;
 const settings={economy:{width:128,height:192,interval:1/6},high:{width:256,height:384,interval:1/12}};
 function release(){for(const record of records){for(const face of record.faces)face.material=originals.get(face);record.target?.dispose();record.target=null;record.materials.forEach(m=>m.dispose());record.materials=[];}}
 function setQuality(value){if(!['off','economy','high'].includes(value))throw Error('Unknown mirror quality');if(disposed)throw Error('Mirror renderer disposed');if(value===quality)return value;release();quality=value;last=-Infinity;
  if(value!=='off')for(const record of records){const s=settings[value];record.target=new T.WebGLRenderTarget(s.width,s.height,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,depthBuffer:true,stencilBuffer:false});record.target.texture.generateMipmaps=false;record.target.texture.encoding=T.LinearEncoding;
   for(const face of record.faces){const material=new T.ShaderMaterial({uniforms:{reflection:{value:record.target.texture},textureMatrix:{value:record.matrix},ready:{value:0}},vertexShader:'uniform mat4 textureMatrix; varying vec4 mirrorCoord; void main(){ vec4 world=modelMatrix*vec4(position,1.0); mirrorCoord=textureMatrix*world; gl_Position=projectionMatrix*viewMatrix*world; }',fragmentShader:'uniform sampler2D reflection; uniform float ready; varying vec4 mirrorCoord; void main(){vec3 fallback=vec3(0.17,0.25,0.29);vec3 image=texture2DProj(reflection,mirrorCoord).rgb;gl_FragColor=vec4(mix(fallback,image*vec3(0.91,0.97,1.0),ready),1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}',side:T.DoubleSide});material.name='live projected mirror reflection';material.userData.liveMirror=true;face.material=material;record.materials.push(material);}
  }
  model.mirrors.userData.reflections=value==='off'?'static fallback':'live scene render, convex optics approximation';return value;
 }
 function update(viewCamera,seconds){if(disposed||quality==='off'||!Number.isFinite(seconds)||seconds-last<settings[quality].interval)return false;
  if(!model.body.visible||!model.shell.visible||!model.mirrors.visible)return false;
  scene.updateMatrixWorld(true);viewCamera.updateMatrixWorld(true);
  const eye=viewCamera.getWorldPosition(new T.Vector3()),worldRotation=new T.Matrix3().getNormalMatrix(model.mirrors.matrixWorld),normal=new T.Vector3(-1,0,0).applyMatrix3(worldRotation).normalize();
  let record,centre;
  for(let attempt=0;attempt<records.length;attempt++){const candidate=records[(cursor+attempt)%records.length],c=model.mirrors.localToWorld(new T.Vector3(6.81,2.78,candidate.side*2));if(eye.clone().sub(c).dot(normal)<=.01)continue;const projected=c.clone().project(viewCamera);if(Math.abs(projected.x)>1.5||Math.abs(projected.y)>1.5||projected.z>1)continue;record=candidate;centre=c;cursor=(records.indexOf(record)+1)%records.length;break;}
  if(!record)return false;last=seconds;
  const virtual=record.camera,direction=viewCamera.getWorldDirection(new T.Vector3()).reflect(normal),up=new T.Vector3(0,1,0).applyQuaternion(viewCamera.getWorldQuaternion(new T.Quaternion())).reflect(normal);
  virtual.position.copy(reflectedPoint(T,eye,centre,normal));virtual.up.copy(up);virtual.lookAt(virtual.position.clone().add(direction));virtual.near=.05;virtual.far=viewCamera.far;virtual.fov=viewCamera.fov;virtual.aspect=viewCamera.aspect;virtual.zoom=viewCamera.zoom;virtual.updateProjectionMatrix();virtual.updateMatrixWorld(true);
  record.matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
  const previousTarget=renderer.getRenderTarget(),previousPlanes=renderer.clippingPlanes,previousAuto=renderer.autoClear,previousXr=renderer.xr.enabled,previousShadow=renderer.shadowMap.autoUpdate,viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest(),visibility=faces.map(f=>f.visible);
  try{
   faces.forEach(f=>f.visible=false);renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.autoClear=true;renderer.clippingPlanes=[new T.Plane().setFromNormalAndCoplanarPoint(normal,centre.clone().addScaledVector(normal,.005))];renderer.setRenderTarget(record.target);renderer.setScissorTest(false);renderer.clear();renderer.render(scene,virtual);record.updates++;record.materials.forEach(m=>m.uniforms.ready.value=1);
  }finally{
   faces.forEach((f,i)=>f.visible=visibility[i]);renderer.clippingPlanes=previousPlanes;renderer.autoClear=previousAuto;renderer.xr.enabled=previousXr;renderer.shadowMap.autoUpdate=previousShadow;renderer.setRenderTarget(previousTarget);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
  }
  return true;
 }
 return {setQuality,update,records,getState:()=>({quality,updates:records.map(r=>r.updates),disposed}),dispose(){if(disposed)return;release();quality='off';disposed=true;}};
}
const api={create,reflectedPoint};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraScaniaLiveMirrors=api;
})(typeof globalThis!=='undefined'?globalThis:this);
