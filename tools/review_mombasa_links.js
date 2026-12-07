#!/usr/bin/env node
'use strict';
// CLI preflight: arrays/topology only; does not create a renderer or approve access.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..'),M=require('./mombasa_construction'),L=require('./mombasa_local'),S=require('./mombasa_links');
function main(){
 const read=p=>JSON.parse(fs.readFileSync(path.join(ROOT,p))),p=read('data/generated/mombasa-links.json');
 const raw=fs.readFileSync(path.join(ROOT,'data/raw/mombasa-mirror.json'));
 if(crypto.createHash('sha256').update(raw).digest('hex')!==p.sourceSha256)throw Error('Pinned raw source SHA mismatch');
 const idx=read('data/generated/city_network/index.json'),city=read('data/generated/city_network/'+idx.cities.find(c=>c.id==='mombasa').file),base=M.layout(read('data/generated/mombasa-construction.json'),city),local=L.layout(read('data/generated/mombasa-local.json'),city,base);
 const result=S.layout(p,city,{local}),report={sourceSha256:p.sourceSha256,summary:{sourceLinks:44,geometryPassed:result.pavement.length,lengthM:result.audit.reduce((s,r)=>s+r.lengthM,0),newSurfaces:0,newGraphEdges:0,verifiedPublicWays:0},rows:result.audit.map(r=>({...r,status:'reference-only-link-preflight',geometryStatus:r.status,pavement:false})),limitations:'Trial geometry only, no GPU layer or access approval.'};
 const output=path.join(ROOT,'data/generated/construction-batch33');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'link-preflight.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.summary,null,2));return report;
}
module.exports={main};if(require.main===module)main();
