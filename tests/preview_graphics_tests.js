'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('tools/web_preview3d.html','utf8'),code=html.split('// PREVIEW_GRAPHICS_BEGIN')[1].split('// PREVIEW_GRAPHICS_END')[0];
const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);};let status,redirect;
const ctx={window:{},$,URL,location:{href:'https://preview.invalid/drive?vehicle=bus',assign:u=>redirect=u},sceneStatus:(text,failed)=>status={text,failed}};
vm.createContext(ctx);vm.runInContext(code,ctx);
for(const [w,h,dpr]of [[390,844,3],[1920,1080,2],[3840,2160,3],[1280,800,1]]){
 for(const low of [false,true]){
  const ratio=ctx.previewPixelRatio(w,h,dpr,low);assert.ok(ratio>0);assert.ok(ratio<=dpr);assert.ok(w*h*ratio*ratio<=(low?900000:1600000)+.01);
 }
}
assert.ok(Number.isFinite(ctx.previewPixelRatio(0,NaN,Infinity)));
ctx.graphicsFailure(new Error('Synthetic GPU context loss'));assert.equal(ctx.window._graphicsLost,true);assert.match(status.text,/Synthetic GPU context loss/);assert.equal(status.failed,true);$('sceneRetry').onclick();assert.match(redirect,/graphics=low/);assert.match(redirect,/vehicle=bus/);
assert.match(html,/webglcontextlost/);assert.match(html,/webglcontextrestored/);assert.match(html,/if\(window\._graphicsLost\|\|!renderer\)/);
console.log('PASS: bounded retina/4K render buffers, explicit WebGL recovery, lower-graphics retry preserves URL, stopped renderer is not called every frame.');
