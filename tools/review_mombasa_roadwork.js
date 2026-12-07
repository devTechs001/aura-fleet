#!/usr/bin/env node
'use strict';
// Reproducible staged-run preflight; no renderer and no whole-road/access approval.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..'),M=require('./mombasa_construction'),L=require('./mombasa_local'),C=require('./mombasa_connections'),N=require('./mombasa_neighborhoods'),W=require('./mombasa_roadwork');
function main(){
 const read=p=>JSON.parse(fs.readFileSync(path.join(ROOT,p))),p=read('data/generated/mombasa-roadwork.json'),raw=fs.readFileSync(path.join(ROOT,'data/raw/mombasa-mirror.json'));
 if(crypto.createHash('sha256').update(raw).digest('hex')!==p.sourceSha256)throw Error('Pinned raw SHA mismatch');
 const idx=read('data/generated/city_network/index.json'),city=read('data/generated/city_network/'+idx.cities.find(c=>c.id==='mombasa').file),base=M.layout(read('data/generated/mombasa-construction.json'),city),local=L.layout(read('data/generated/mombasa-local.json'),city,base),connections=C.layout(read('data/generated/mombasa-connections.json'),city,base,local),np=read('data/generated/mombasa-neighborhoods.json'),neighborhoods=N.layout(np,city,{base,local,connections}),r=W.layout(p,city,{local,neighborhoods,waterGuards:np.waterGuards});
 const report={sourceSha256:p.sourceSha256,summary:r.summary,parents:r.parents.map(a=>({...a,candidates:a.candidates.map(({strip,body,...run})=>({...run,envelopeAreaM2:strip?.areaM2||null,pavementAreaM2:body?.areaM2||null}))})),rendererCreated:false,publicAccessVerified:false,limitations:p.policy};
 const output=path.join(ROOT,'data/generated/construction-batch34');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'preflight.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(r.summary,null,2));return report;
}
module.exports={main};if(require.main===module)main();
