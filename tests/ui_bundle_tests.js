'use strict';
// Phase B2a: the typed UI bundle pipeline — committed bundle integrity, the
// workshop inspector wiring, the server route, the boot-script build step.
// Slice 13 adds the stylesheet checks and the parts-polish geometry checks.
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.join(__dirname,'..');
globalThis.THREE=require('../tools/web/three.min.js');
const P=require('../tools/vehicle_parts.js');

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
// the inspectPart calls from both kit lists, and the B2b StepList migration
// (typed component renders the rows, legacy loop is the fallback).
const page=fs.readFileSync(path.join(root,'tools','engineer_yard.html'),'utf8');
assert.ok(page.includes('<section class="panel" id="inspectorPanel" hidden>'),'inspector panel section');
assert.ok(page.includes('id="showInspector"'),'panel-menu inspector button');
assert.ok(page.includes("['inspectorPanel','showInspector']"),'toggler pair for the inspector');
assert.ok(page.includes('src="/ui-bundle.js"'),'bundle script tag');
assert.ok(page.includes('mountInspector(el(\'inspectorMount\'))'),'inspector mounted');
assert.ok((page.match(/inspectPart\(/g)||[]).length>=2,'both kit lists feed the inspector');
assert.ok(page.includes('mountStepList(el(\'prodSteps\')'),'production steps render through the typed StepList');
assert.ok(page.includes('stepList.setSteps('),'update() pushes step snapshots into the component');
assert.ok(page.includes("if(!stepList)for(const st of"),'legacy inline loop retained as no-bundle fallback');
assert.ok(bundle.includes('mountStepList'),'bundle exports mountStepList');

// B2b part 2: the drive page's telemetry pod migrates to the typed
// TelemetryPod — paxBar/hudFlags stay legacy, snapshot push + legacy write
// path both present, bundle script loaded by the drive page.
const drive=fs.readFileSync(path.join(root,'tools','web_preview3d.html'),'utf8');
assert.ok(drive.includes('src="/ui-bundle.js"'),'drive page loads the UI bundle');
assert.ok(drive.includes('<div id="podMain">'),'telemetry blocks wrapped in the podMain mount target');
assert.ok(drive.includes('mountTelemetryPod($(\'podMain\'))'),'typed pod mounted at boot');
assert.ok(drive.includes('hudBridge.setHud('),'updateHud pushes typed snapshots');
assert.ok(drive.includes("else {\n    $('spd').textContent"),'legacy direct-write path retained as fallback');
assert.ok(drive.includes('<div id="paxBar">'),'passenger bar stays legacy inside the pod');
assert.ok(fs.existsSync(path.join(root,'tools','ui','src','hud.tsx')),'hud TSX source');
assert.ok(bundle.includes('mountTelemetryPod'),'bundle exports mountTelemetryPod');

// B2b remainder: the four quick buttons migrate to the typed HudActions
// strip — badge stays legacy, guarded fallback listeners, boot callbacks.
assert.ok(drive.includes('<span id="quickMain">'),'quick strip wrapped in the quickMain mount target');
assert.ok(drive.includes("mountHudActions($('quickMain')"),'typed actions strip mounted at boot');
assert.ok(drive.includes("onIgnition: () => act('engine_toggle')"),'ignition callback preserves the legacy action');
assert.ok(drive.includes('onCamera: camCycle')&&drive.includes('onXray: xrayToggle'),'camera/xray callbacks reuse the shared handlers');
assert.ok(drive.includes('if (!window.AuraUIPreact) {\n  $(\'ignQuickBtn\')'),'legacy quick-strip listeners kept as no-bundle fallback');
assert.ok(drive.includes('actionsBridge.setActions('),'updateHud pushes the actions snapshot');
assert.ok(drive.includes("if ($('engIgnTxt')) $('engIgnTxt').textContent"),'panel-side controls stay direct-write');
assert.ok(drive.includes("</span>\n  <span id=\"vehQuickBadge\""),'vehicle badge stays outside the typed strip');
assert.ok(fs.existsSync(path.join(root,'tools','ui','src','actions.tsx')),'actions TSX source');
assert.ok(bundle.includes('mountHudActions'),'bundle exports mountHudActions');

// B2b remainder 2: passenger-state strip migrates — paxBar stays the
// legacy click target (door action bubbles), content becomes typed.
assert.ok(drive.includes("mountHudPassenger($('paxBar'))"),'typed passenger strip mounted into paxBar');
assert.ok(drive.includes('paxBridge.setPax('),'passenger content pushed as typed snapshots');
assert.ok(drive.includes('window._hudPax = window.AuraUIPreact.mountHudPassenger'),'passenger bridge registered at boot');
assert.ok(drive.includes("$('paxBar').addEventListener('click'"),'paxBar click (door action) stays legacy via bubbling');
assert.ok(drive.includes("else if (paxBarEl) {\n    const isBus = state.class"),'legacy direct-write path retained as fallback');
assert.ok(drive.includes("paxState = `STOPPED — [${state.trafficSide === 'left' ? 'Q' : 'E'}] DOORS`"),'doors-prompt state preserved in the typed path');
assert.ok(fs.existsSync(path.join(root,'tools','ui','src','pax.tsx')),'pax TSX source');
assert.ok(bundle.includes('mountHudPassenger'),'bundle exports mountHudPassenger');
// Phase A exposure fix: city materials get a capped envMapIntensity (0.18)
// so facades no longer clip white; parts keep their tuned values.
assert.ok(drive.includes('!mat.userData.envTuned'),'world env cap skips tagged parts materials');
assert.ok(drive.includes('mat.envMapIntensity = 0.18'),'city env cap applied after world build');
assert.ok(drive.includes('toneMappingExposure = 1.04'),'exposure lowered from the blowing-out value');

// Phase C slice 1: spec sheets + FSM wiring in the workshop.
const yardPage=fs.readFileSync(path.join(root,'tools','engineer_yard.html'),'utf8');
assert.ok(yardPage.includes('src="/line-fsm.js"'),'workshop loads the FSM module');
assert.ok(yardPage.includes('<div id="stepSpecMount">'),'spec-sheet mount inside the inspector panel');
assert.ok(yardPage.includes("fetch('/step-specs.json'"),'workshop fetches the spec data');
assert.ok(yardPage.includes('specBridge.show(st.id'),'step pick opens the spec sheet');
assert.ok(yardPage.includes('window.AuraLineFSM.derivePhases('),'update() derives FSM phases');
assert.ok(yardPage.includes('phase:phases?phases[i]:undefined'),'StepView carries the FSM phase');
assert.ok(bundle.includes('mountStepSpec'),'bundle exports mountStepSpec');
const css2=fs.readFileSync(path.join(root,'tools','ui','ui.css'),'utf8');
assert.ok(css2.includes('.step.rejected'),'rejected-step styling present');
const cpp2=fs.readFileSync(path.join(root,'tools','web_preview.cpp'),'utf8');
assert.ok(cpp2.includes('"data/manufacturing/step_specs.json"'),'/step-specs.json route');
const stepsSrc=fs.readFileSync(path.join(root,'tools','ui','src','steps.tsx'),'utf8');
assert.ok(stepsSrc.includes('step.phase'),'StepList renders the FSM phase');

// Phase C slice 2: rework loop wiring — failed attempts recorded, evidence
// re-requested on rework, history rendered in the spec sheet.
const yardPage2=fs.readFileSync(path.join(root,'tools','engineer_yard.html'),'utf8');
assert.ok(yardPage2.includes('prod.recordAttempt(i,false,'),'failed gate attempts recorded');
assert.ok(yardPage2.includes('prod.recordAttempt(i,true,'),'successful builds recorded');
assert.ok(yardPage2.includes("fetch('/manufacturing.json?vehicle=mercedes_tourismo',{cache:'no-store'})"),'rework re-requests the plant evidence');
assert.ok(yardPage2.includes('Rework: correcting per spec sheet'),'rework message points at the spec sheet');
assert.ok(yardPage2.includes('specBridge.show(st.id,{attempts:prod.history(i)})'),'history flows into the spec sheet');
assert.ok(yardPage2.includes('i===prod.nextIndex()&&gate'),'rework only on the current step (sequence stays first)');
const specSrc=fs.readFileSync(path.join(root,'tools','ui','src','stepspec.tsx'),'utf8');
assert.ok(specSrc.includes('Rework history'),'spec sheet renders the rework history');
assert.ok(css2.includes('.attempt.fail'),'failed-attempt styling present');
const yardSrc2=fs.readFileSync(path.join(root,'tools','engineer_yard.js'),'utf8');
assert.ok(yardSrc2.includes('recordAttempt(i,ok,log)')&&yardSrc2.includes('reworks()'),'session tracks attempts');

// Yard plinths carry mesh counts (part data sheet), server serves the route,
// and the boot rebuilds the bundle when npm is available.
const yardSrc=fs.readFileSync(path.join(root,'tools','engineer_yard.js'),'utf8');
assert.ok(yardSrc.includes('meshCount:meshCount'),'plinths carry meshCount');
const cpp=fs.readFileSync(path.join(root,'tools','web_preview.cpp'),'utf8');
assert.ok(cpp.includes('"tools/ui/dist/ui-bundle.js"'),'/ui-bundle.js server route');
const boot=fs.readFileSync(path.join(root,'tools','run_preview.py'),'utf8');
assert.ok(boot.includes("npm,'ci'")&&boot.includes("npm,'run','build'"),'boot rebuilds the UI bundle');
assert.ok(boot.includes('serving the committed bundle'),'boot falls back to the committed bundle');

// Slice 13: the shared stylesheet — tokens present, offline-safe (no
// external url() assets), braces balanced, linked from the workshop and
// served by the C++ server.
const css=fs.readFileSync(path.join(root,'tools','ui','ui.css'),'utf8');
assert.ok(css.includes(':root')&&css.includes('--af-accent'),'CSS design tokens');
assert.ok(!/url\(\s*['"]?https?:/.test(css),'no external CSS assets (offline constraint)');
const openB=(css.match(/{/g)||[]).length,closeB=(css.match(/}/g)||[]).length;
assert.equal(openB,closeB,'CSS braces balanced');
assert.ok(css.includes('prefers-reduced-motion'),'reduced motion respected');
assert.ok(page.includes('href="/ui.css"'),'workshop links the stylesheet');
assert.ok(cpp.includes('"tools/ui/ui.css"'),'/ui.css server route');

// Slice 13: parts polish — wheel stud detail, MAN LED emitter dots,
// Scania curved lens cover; and node-safe texture degradation.
const partsSrc=fs.readFileSync(path.join(root,'tools','vehicle_parts.js'),'utf8');
assert.ok(partsSrc.includes("makeTex("),'procedural texture helper present');
assert.ok(partsSrc.includes("typeof document === 'undefined'"),"textures degrade without a document");
const wheelsBuilt=P.buildWheel(THREE,P.makeMaterials(THREE,{}),{r:0.522});
let hexNuts=0;
wheelsBuilt.group.traverse(o=>{if(o.geometry&&o.geometry.type==='CylinderGeometry'&&o.geometry.parameters&&o.geometry.parameters.radialSegments===6)hexNuts++;});
assert.ok(hexNuts>=10,'wheel nuts detail ('+hexNuts+')');
const manLampBuilt=P.buildManLampModule(THREE,P.makeMaterials(THREE,{}));
let dotsBuilt=0;
manLampBuilt.traverse(o=>{if(o.geometry&&o.geometry.type==='SphereGeometry')dotsBuilt++;});
assert.ok(dotsBuilt>=3,'MAN LED emitter dots');

console.log('PASS: phase B2 toolchain + committed bundle + inspector wiring + route + boot integration');
