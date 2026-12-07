#!/usr/bin/env node
'use strict';
// Offline source-bound preflight; no renderer, network, construction/access approval.
const fs=require('node:fs'),path=require('node:path'),N=require('./nairobi_roadwork');
async function main(){const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p))),p=read('data/generated/nairobi-roadwork.json'),index=read('data/generated/city_network/index.json'),city=read('data/generated/city_network/'+index.cities.find(c=>c.id==='nairobi').file);await N.verifyIntegrity(p);const r=N.layout(p,city),report={summary:r.summary,audit:r.audit,lamps:r.lamps,lampReferences:r.lampReferences,rendererCreated:false,navigationReady:false,policy:p.policy};const out=path.join(root,'data/generated/construction-batch35');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'preflight.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.summary,null,2));return report;}
module.exports={main};if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
