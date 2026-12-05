'use strict';
// Phase B2a: the typed UI bundle pipeline — committed bundle integrity, the
// workshop inspector wiring, the server route, the boot-script build step.
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.join(__dirname,'..');

// Toolchain files exist and parse.
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
assert.ok(pkg.scripts&&pkg.scripts.build&&pkg.scripts.typecheck,'package.json build/typecheck scripts');
assert.ok(pkg.dependencies&&pkg.dependencies.preact,'preact dependency');
const tsconfig=JSON.parse(fs.readFileSync(path.join(root,'tsconfig.json'),'utf8'));
assert.equal(tsconfig.compilerOptions.jsxImportSource,'preact','TSX compiles as preact');
assert.equal(tsconfig.compilerOptions.strict,true,'strict TypeScript');
assert.ok(fs.existsSync(path.join(root,'vite.config.mjs')),'vite config present');

// The committed bundle: present, minified IIFE exposing the documented API.
const bundlePath=path.join(root,'tools','ui','dist','ui-bundle.js');
assert.ok(fs.existsSync(bundlePath),'committed ui-bundle.js (regenerate: npm run build)');
const bundle=fs.readFileSync(bundlePath,'utf8');
assert.ok(bundle.includes('var AuraUIPreact='),'IIFE attaches window.AuraUIPreact');
assert.ok(bundle.includes('mountInspector')&&bundle.includes('inspectPart'),'bundle exports the inspector API');
assert.ok(bundle.length>2000&&bundle.length<200000,'bundle is real code, sanity-bounded');

// Inspector sources exist (the bundle must stay regenerable).
assert.ok(fs.existsSync(path.join(root,'tools','ui','src','inspector.tsx')),'inspector TSX source');
assert.ok(fs.existsSync(path.join(root,'tools','ui','src','main.ts')),'bundle entry source');

// Workshop wiring: panel section, menu button, toggler pair, bundle script,
// and the inspectPart calls from both kit lists.
const page=fs.readFileSync(path.join(root,'tools','engineer_yard.html'),'utf8');
assert.ok(page.includes('<section class="panel" id="inspectorPanel" hidden>'),'inspector panel section');
assert.ok(page.includes('id="showInspector"'),'panel-menu inspector button');
assert.ok(page.includes("['inspectorPanel','showInspector']"),'toggler pair for the inspector');
assert.ok(page.includes('src="/ui-bundle.js"'),'bundle script tag');
assert.ok(page.includes('mountInspector(el(\'inspectorMount\'))'),'inspector mounted');
assert.ok((page.match(/inspectPart\(/g)||[]).length>=2,'both kit lists feed the inspector');

// Yard plinths carry mesh counts (part data sheet), server serves the route,
// and the boot rebuilds the bundle when npm is available.
const yardSrc=fs.readFileSync(path.join(root,'tools','engineer_yard.js'),'utf8');
assert.ok(yardSrc.includes('meshCount:meshCount'),'plinths carry meshCount');
const cpp=fs.readFileSync(path.join(root,'tools','web_preview.cpp'),'utf8');
assert.ok(cpp.includes('"tools/ui/dist/ui-bundle.js"'),'/ui-bundle.js server route');
const boot=fs.readFileSync(path.join(root,'tools','run_preview.py'),'utf8');
assert.ok(boot.includes("npm,'ci'")&&boot.includes("npm,'run','build'"),'boot rebuilds the UI bundle');
assert.ok(boot.includes('serving the committed bundle'),'boot falls back to the committed bundle');

console.log('PASS: phase B2 toolchain + committed bundle + inspector wiring + route + boot integration');
