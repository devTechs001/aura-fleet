import { validateCitySurface } from './source_city_surface.mjs';
export { CITY_GROUND_COLOR, makeCitySurface, disposeCitySurface } from './source_city_surface.mjs';
import { thikaProfile, thikaAliasMatches, isThikaKind, canonicalThikaKind, validKasaraniRecord, validThikaReference, validThikaBuildingView, createThikaMaterials, makeThikaLandmark } from './source_thika_landmarks.mjs';
import { cbdProfile, cbdAliasMatches, createCbdMaterials, makeCbdLandmark, canonicalPolishKind as canonicalCbdKind } from './source_cbd_landmarks.mjs';
import { corridorProfile, corridorPartProfile, corridorAliasMatches, corridorPartAliasMatches, canonicalCorridorKind, isCorridorKind, createCorridorMaterials, makeCorridorLandmark, CORRIDOR_PARTS } from './source_corridor_landmarks.mjs';
export { cbdAliasMatches } from './source_cbd_landmarks.mjs';
export function landmarkAliasMatches(city,b,q){return thikaAliasMatches(city,b,q)||cbdAliasMatches(city,b,q)||corridorAliasMatches(city,b,q)||(city==='nairobi'&&corridorPartAliasMatches(b,q));}
export function canonicalPolishKind(kind){return canonicalCbdKind(kind)||canonicalCorridorKind(kind)||canonicalThikaKind(kind);}
// Reference-informed rendering only. No source edits, physics or surveyed-condition claims.
export function loadPolishTextures(T, maxAnisotropy = 4) {
  const library = { loaded: 0, failed: 0 }, loader = new T.TextureLoader();
  for (const [key, url, color] of [
    ['roadColor', '/environment/road01_c.jpg', true], ['roadNormal', '/environment/road01_n.jpg', false],
    ['grassColor', '/environment/grass01_c.jpg', true], ['grassNormal', '/environment/grass01_n.jpg', false],
  ]) {
    const texture = loader.load(url, () => { library.loaded++; }, undefined, () => { library.failed++; });
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
    texture.anisotropy = Math.min(4, maxAnisotropy); library[key] = texture;
  }
  return library;
}
export function inside(p, polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}
export function segmentDistance(p, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y);
}
const polygonDistance = (p, points) => Math.min(...points.map((a, i) => segmentDistance(p, a, points[(i + 1) % points.length])));
const hash = s => { let n = 2166136261; for (const c of String(s)) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n >>> 0; };
function rng(seed) { let n = seed; return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296); }
export function grassPlacements(tile, budget = 1000) {
  budget = Math.max(0, Math.min(1200, Math.floor(budget)));
  const rows = [], obstacles = (tile.buildings || []).map(b => b.footprint);
  obstacles.push(...(tile.details || []).filter(f => f.kind === 'water').map(f => f.points));
  const areas = (tile.details || []).filter(f => f.kind === 'green' &&
    (f.tags?.landuse === 'grass' || f.tags?.landcover === 'grass' || f.tags?.natural === 'grassland'));
  const bounds = points => {
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  };
  const overlap=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
  const obstacleBoxes=obstacles.map(p=>({p,b:bounds(p)}));
  const roadBoxes=(tile.roads||[]).map(r=>{const b=bounds(r.points),m=r.widthM*.5+.45;return {r,b:[b[0]-m,b[1]-m,b[2]+m,b[3]+m]};});
  let attempts = 0;
  for (const f of areas) {
    if (rows.length >= budget || attempts >= 8000) break;
    const pts = f.points, random = rng(hash(f.sourceId)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys), width = Math.max(...xs) - minX, depth = Math.max(...ys) - minY;
    const box=[minX-.5,minY-.5,minX+width+.5,minY+depth+.5];
    const nearbyObstacles=obstacleBoxes.filter(o=>overlap(o.b,box)).map(o=>o.p),nearbyRoads=roadBoxes.filter(o=>overlap(o.b,box)).map(o=>o.r);
    const count = Math.min(3000, Math.ceil(width * depth / 6));
    for (let i = 0; i < count && rows.length < budget && attempts < 8000; i++) {
      attempts++;
      const p = [minX + random() * width, minY + random() * depth];
      if(tile.cellSizeM&&Math.max(Math.abs(p[0]),Math.abs(p[1]))>tile.cellSizeM*.5-2)continue;
      if (!inside(p, pts) || polygonDistance(p, pts) < .3 || nearbyObstacles.some(poly => inside(p, poly) || polygonDistance(p, poly) < .35)) continue;
      let onRoad = false;
      for (const r of nearbyRoads) {
        for (let k = 1; k < r.points.length; k++) if (segmentDistance(p, r.points[k - 1], r.points[k]) < r.widthM * .5 + .45) { onRoad = true; break; }
        if (onRoad) break;
      }
      if (!onRoad) rows.push({ x: p[0], y: p[1], height: .09 + random() * .25, angle: random() * Math.PI * 2, dry: random(), sourceId: f.sourceId });
    }
  }
  return rows;
}
export function makeGrass(T, tile, material, budget) {
  const group = new T.Group(), rows = grassPlacements(tile, budget);
  if (rows.length) {
    const pos = [];
    for (let blade = 0; blade < 3; blade++) {
      const angle = blade * Math.PI * 2 / 3, x = Math.cos(angle), z = Math.sin(angle), width = .035;
      const a = [-z * width, 0, x * width], b = [z * width, 0, -x * width], c = [x * .12, .55, z * .12], d = [x * .23, 1, z * .23];
      pos.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
    const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geometry.computeVertexNormals();
    const mesh = new T.InstancedMesh(geometry, material, rows.length), dummy = new T.Object3D();
    rows.forEach((r, i) => {
      dummy.position.set(r.x, -.015, -r.y); dummy.rotation.y = r.angle; dummy.scale.set(.8, r.height, .8); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new T.Color().setRGB(.28 + .20 * r.dry, .36 + .10 * r.dry, .13 + .10 * r.dry));
    });
    mesh.computeBoundingSphere(); group.add(mesh);
  }
  group.userData = { clumps: rows.length, visualEstimate: true, speciesKnown: false, sourcePolygonsUnchanged: true }; return group;
}
export function grassMaterial(T) {
  const material = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .95, side: T.DoubleSide });
  material.onBeforeCompile = s => {
    s.vertexShader = 'varying float vBladeHeight; varying float vGrassDistance;\n' + s.vertexShader;
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBladeHeight=position.y;vGrassDistance=length((modelMatrix*instanceMatrix*vec4(position,1.)).xyz-cameraPosition);');
    s.fragmentShader = 'varying float vBladeHeight; varying float vGrassDistance;\n' + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(vGrassDistance>220.)discard;diffuseColor.rgb*=mix(.55,1.1,vBladeHeight);');
  }; material.customProgramCacheKey = () => 'source-grass-blades-v1'; return material;
}
export function tileLandmarkKind(city, b) {
  if (city !== 'nairobi') return null;
  if (b.sourceId === 'way/1585904862' && b.tags?.wikidata === 'Q6392606') return 'archives';
  if (b.sourceId === 'way/1579741701' && b.tags?.wikidata === 'Q4384864') return 'times';
  return cbdProfile(city,b)||corridorProfile(city,b)||thikaProfile(city,b);
}
function shapeFor(T, points, holes = []) {
  const shape = new T.Shape(); points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y)); shape.closePath();
  for (const hole of holes) { const path = new T.Path(); hole.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); path.closePath(); shape.holes.push(path); }
  return shape;
}
function prism(T, group, points, bottom, top, material, holes = []) {
  const g = new T.ExtrudeGeometry(shapeFor(T, points, holes), { depth: top - bottom, bevelEnabled: false, steps: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, bottom, 0); const mesh = new T.Mesh(g, material); group.add(mesh); return mesh;
}
export function landmarkMaterials(T) {
  const materials = {};
  for (const [kind, color] of Object.entries({ archives: 0xd8c99e, times: 0x5a7473, kicc: 0x925d48, parliament: 0xbba27c, stone: 0xd2c7aa, dark: 0x263b3a, roof: 0x777c76, kerb: 0xa9a797, soil: 0x687046 })) {
    const m = new T.MeshStandardMaterial({ color, roughness: kind === 'times' ? .48 : .86, metalness: 0 });
    if (['archives', 'times', 'kicc', 'parliament'].includes(kind)) {
      m.onBeforeCompile = s => {
        s.vertexShader = 'varying vec3 vArchitecture; varying float vArchitectureWall;\n' + s.vertexShader;
        s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvArchitecture=position;vArchitectureWall=1.-step(.5,abs(normal.y));');
        s.fragmentShader = 'varying vec3 vArchitecture; varying float vArchitectureWall;\n' + s.fragmentShader;
        const storey = kind === 'kicc' ? 103 / 33 : kind === 'times' ? 140 / 30 : 3.2;
        s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          float level=fract(vArchitecture.y/${storey.toFixed(4)}),aa=max(fwidth(vArchitecture.y/${storey.toFixed(4)}),.001);
          float band=smoothstep(.18-aa,.18+aa,level)*(1.-smoothstep(.83-aa,.83+aa,level));
          float along=abs(vArchitecture.x)+abs(vArchitecture.z),bay=fract(along/${kind === 'archives' ? '4.2' : '2.1'});
          float pane=smoothstep(.20,.24,bay)*(1.-smoothstep(.76,.80,bay))*band*vArchitectureWall;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.06,.055),pane*.88);
          diffuseColor.rgb*=1.-.10*(1.-smoothstep(.025,.065,level))*vArchitectureWall;`);
      }; m.customProgramCacheKey = () => `source-landmark-${kind}-v1`;
    }
    materials[kind] = m;
  }
  return {...materials,...createCbdMaterials(T),...createCorridorMaterials(T),...createThikaMaterials(T)};
}
// Facade relief stays inside source plans. Counts/proportions are authored details,
// not measured elevations. Original height/ring data and building picking survive.
export function makeLandmark(T, model, kind, materials) {
  const thika=isThikaKind(kind),corridor=isCorridorKind(kind),extra=thika||corridor||canonicalCbdKind(kind)&&!['archives','times'].includes(kind);
  const group = extra?(thika?makeThikaLandmark:corridor?makeCorridorLandmark:makeCbdLandmark)(T,model,kind,materials,{prism,inside,polygonDistance}):new T.Group(), points = model.footprint, holes = model.holes || [], bottom = model.minHeightM || 0, height = model.heightM;
  const cx = points.reduce((n, p) => n + p[0], 0) / points.length, cy = points.reduce((n, p) => n + p[1], 0) / points.length;
  const inset = amount => points.map(p => { const dx = cx - p[0], dy = cy - p[1], l = Math.hypot(dx, dy); return [p[0] + dx * amount / Math.max(l, 1), p[1] + dy * amount / Math.max(l, 1)]; });
  if(extra){ /* Source-bound CBD study was assembled by its dedicated renderer. */
  } else if (kind === 'amphitheatre') {
    const pos = [];
    for (let i = 0; i < points.length; i++) { const a = points[i], b = points[(i + 1) % points.length]; pos.push(a[0], bottom, -a[1], b[0], bottom, -b[1], cx, height, -cy); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const mesh = new T.Mesh(g, materials.roof); mesh.material.side = T.DoubleSide; group.add(mesh);
  } else {
    const basePoints = ['archives', 'times'].includes(kind) ? inset(.42) : points;
    prism(T, group, basePoints.every(p => inside(p, points)) ? basePoints : points, bottom, height, materials[kind] || materials.stone, holes);
    if (['archives', 'times'].includes(kind)) {
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (len < 8) continue;
        const count = Math.min(18, Math.max(2, Math.floor(len / (kind === 'archives' ? 4.2 : 6))));
        for (let k = 1; k < count; k++) {
          const p = [a[0] + dx * k / count, a[1] + dy * k / count], toward = [cx - p[0], cy - p[1]], l = Math.hypot(...toward);
          p[0] += toward[0] / l * .24; p[1] += toward[1] / l * .24;
          if (!inside(p, points) || holes.some(h => inside(p, h)) || polygonDistance(p, points) < .23) continue;
          const h = kind === 'archives' ? height * .72 : height * .94;
          const g = kind === 'archives' ? new T.CylinderGeometry(.15, .18, h, 10) : new T.BoxGeometry(.30, h, .30);
          const mesh = new T.Mesh(g, materials.stone); mesh.position.set(p[0], h * .5 + bottom, -p[1]); group.add(mesh);
        }
      }
      for (const fraction of kind === 'archives' ? [.12, .78, .94] : [.94, .97]) {
        const y = height * fraction;
        prism(T, group, points, y, Math.min(height, y + (kind === 'archives' ? .24 : .45)), materials.stone, holes);
      }
    }
  }
  group.traverse(o=>{if(o.isMesh)o.userData.ranges=[{start:0,end:(o.geometry.index?.count||o.geometry.attributes.position.count)/3,model}];});
  group.userData = { ...group.userData, landmark: kind, sourceId: model.sourceId, heightStatus: model.heightStatus, referenceInformedEstimate: true, collision: false };
  return group;
}
export function validateCityPolish(data, manifest, digest) {
  if (manifest?.city?.id !== 'nairobi' || data?.kind !== 'source-city-visual-polish' || data.schemaVersion !== 1 || data.city !== 'nairobi' || data.manifestSha256 !== digest || data.navigationReady !== false || data.collision !== false || !Array.isArray(data.roundabouts) || !Array.isArray(data.landmarks)) throw Error('Invalid city polish binding');
  for (const k of ['id', 'commit', 'compressedSha256', 'xmlSha256']) if (!manifest.sourceReceipt?.[k] || data.sourceReceipt?.[k] !== manifest.sourceReceipt[k]) throw Error('City polish source mismatch');
  const ids = new Set();
  const validPoints = p => Array.isArray(p) && p.length >= 3 && p.length <= 4096 && p.every(v => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite));
  if(data.roundabouts.length>600||data.landmarks.length>32)throw Error('Polish budget exceeded');
  const profiles={'relation/2353087':'kasarani',...Object.fromEntries(Object.entries(CORRIDOR_PARTS).map(([id,p])=>[id,p.kind])),'way/123414928':'kicc','way/1553682723':'stone','way/123414930':'amphitheatre','way/1396270912':'roof','relation/3224460':'parliament'};
  for (const r of [...data.roundabouts, ...data.landmarks]) {
    if (!r || ids.has(r.sourceId) || !/^(way|relation)\/\d+$/.test(r.sourceId) || !Array.isArray(r.originLatLon) || r.originLatLon.length !== 2 || !r.originLatLon.every(Number.isFinite) || Math.abs(r.originLatLon[0]) > 85 || Math.abs(r.originLatLon[1]) > 180 || !Array.isArray(r.grid) || r.grid.length !== 2 || !r.grid.every(Number.isInteger)) throw Error('Invalid polish source record');
    ids.add(r.sourceId);
    if (r.type === 'roundabout') {
      if (!validPoints(r.ownerBounds) || !validPoints(r.points) || !Array.isArray(r.nodeIds) || r.nodeIds.length !== r.points.length || r.nodeIds[0] !== r.nodeIds.at(-1) || !r.nodeIds.every(Number.isSafeInteger) || !Number.isFinite(r.widthM) || r.widthM < .5 || r.widthM > 60 || r.islandStatus !== 'inscribed-visual-estimate-not-source-boundary') throw Error('Invalid roundabout cycle');
    } else if (r.type === 'landmark') {
      if (profiles[r.sourceId]!==r.profile || !validPoints(r.footprint) || !Array.isArray(r.holes) || !r.holes.every(validPoints) || !Number.isFinite(r.heightM) || r.heightM <= (r.minHeightM || 0) || !Number.isFinite(r.minHeightM) || r.minHeightM < 0 || r.heightM > 200 || (!['kicc', 'amphitheatre', 'parliament', 'roof', 'stone'].includes(r.profile)&&corridorPartProfile(r)!==r.profile&&!validKasaraniRecord(r)) || !['source-height-tag-unverified', 'inferred-3.2m-per-source-level','inferred-default-9.6m'].includes(r.heightStatus)) throw Error('Invalid landmark source geometry');
      if(r.occludedBelowM!==undefined&&(r.sourceId!=='way/1548466192'||!Number.isFinite(r.occludedBelowM)||r.occludedBelowM<0||r.occludedBelowM>=r.heightM))throw Error('Invalid podium occlusion split');
    } else throw Error('Unknown polish record');
  }
  const tower=data.landmarks.find(r=>r.sourceId==='way/1548466192');
  if(tower?.occludedBelowM!==undefined){
   const podium=data.landmarks.find(r=>r.sourceId==='way/1548466202');
   const covered=p=>inside(p,podium.footprint)||polygonDistance(p,podium.footprint)<.001;
   if(!podium||tower.occludedBelowM!==podium.heightM||JSON.stringify(tower.originLatLon)!==JSON.stringify(podium.originLatLon)||!tower.footprint.every((p,i)=>[p,[(p[0]+tower.footprint[(i+1)%tower.footprint.length][0])/2,(p[1]+tower.footprint[(i+1)%tower.footprint.length][1])/2]].every(covered)))throw Error('Unbound podium occlusion split');
  }
  if(data.views!==undefined){
   if(!Array.isArray(data.views)||data.views.length>3)throw Error('Polish view budget exceeded');
   for(const v of data.views){if(validThikaReference(v))continue;if(v.sourceId!=='way/895826899'||v.name!=='Sameer Business Park'||v.type!=='source-compound-view'||v.positionStatus!=='mean-of-source-boundary-vertices-camera-only'||!Array.isArray(v.latLon)||v.latLon.length!==2||!v.latLon.every(Number.isFinite)||v.latLon[0]<-1.34||v.latLon[0]>-1.32||v.latLon[1]<36.85||v.latLon[1]>36.88||!Number.isFinite(v.spanM)||v.spanM<=0||v.spanM>1500||v.heightM!==12||!Array.isArray(v.memberSourceIds)||v.memberSourceIds.join(',')!=='way/895824926,way/895824927,way/895826183,way/895826184,way/895826185')throw Error('Invalid source-compound view');}
   if(new Set(data.views.map(v=>v.sourceId)).size!==data.views.length)throw Error('Duplicate source views');
  }
  if(data.buildingViews!==undefined&&(!Array.isArray(data.buildingViews)||data.buildingViews.length>1||!data.buildingViews.every(validThikaBuildingView)))throw Error('Invalid source-building view');
  validateCitySurface(data,manifest);
  return data;
}
export function roundaboutIsland(record, tileObstacles = []) {
  const pts = record.points, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys), w = Math.max(...xs) - minX, h = Math.max(...ys) - minY;
  let best = null;
  for (let x = 1; x < 12; x++) for (let y = 1; y < 12; y++) {
    const p = [minX + w * x / 12, minY + h * y / 12]; if (!inside(p, pts)) continue;
    const radius = Math.min(14, polygonDistance(p, pts) - record.widthM * .5 - 1.4);
    if (radius < 1.5 || tileObstacles.some(poly => inside(p, poly) || polygonDistance(p, poly) < radius + .5)) continue;
    if (!best || radius > best.radius) best = { center: p, radius };
  }
  return best;
}
export function disposePolish(group) {
  group?.removeFromParent(); const geometry = new Set();
  group?.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) geometry.add(o.geometry); }); geometry.forEach(g => g.dispose());
}
// Tile-local decoration. Source geometry is never snapped, closed or widened here.
export function makeTilePolish(T, tile, city, index, materials, blades, cellSizeM) {
  const group = new T.Group(), grass = makeGrass(T, {...tile,cellSizeM}, blades, 650);
  grass.userData.polishCover = true; group.add(grass);
  for (const b of tile.buildings || []) {
    const kind = tileLandmarkKind(city, b); if (kind) group.add(makeLandmark(T, b, kind, materials));
  }
  const sameOrigin = r => JSON.stringify(r.originLatLon) === JSON.stringify(tile.originLatLon);
  for (const b of index?.landmarks || []) if (sameOrigin(b)) group.add(makeLandmark(T, b, b.profile, materials));
  let islands = 0;
  const obstacles = (tile.buildings || []).map(b => b.footprint);
  obstacles.push(...(tile.details || []).filter(d => ['water', 'green'].includes(d.kind)).map(d => d.points));
  for (const r of index?.roundabouts || []) {
    if (!sameOrigin(r)) continue;
    // Stay away from tile edges: neighbouring source obstacles are not available.
    const island = roundaboutIsland(r, obstacles); if (!island) continue;
    const [x, y] = island.center, radius = island.radius;
    if(!r.ownerBounds||!inside([x,y],r.ownerBounds)||polygonDistance([x,y],r.ownerBounds)<radius+2)continue;
    // Other mapped roads (including paths) must not cross the inferred planting.
    if ((tile.roads || []).some(road => road.sourceId !== r.sourceId && road.points.some((p, i) => i && segmentDistance([x, y], road.points[i - 1], p) < radius + road.widthM / 2 + .5))) continue;
    const geometry = new T.CylinderGeometry(radius, radius, .14, 40), mesh = new T.Mesh(geometry, materials.soil);
    mesh.position.set(x, .0, -y); mesh.userData = { sourceId: r.sourceId, visualEstimate: true, islandBoundaryKnown: false }; group.add(mesh);
    const kerb = new T.Mesh(new T.TorusGeometry(radius, .10, 5, 48), materials.kerb);
    kerb.rotation.x = Math.PI / 2; kerb.position.set(x, .07, -y); group.add(kerb); islands++;
  }
  group.userData = { islands, clumps: grass.userData.clumps, landmarks: group.children.filter(c => c.userData.landmark).length, visualEstimate: true }; return group;
}
export function setPolishPresentation(group, { cover = true, details = true } = {}) {
  for (const child of group.children) {
    if (child.userData.polishCover) child.visible = cover && details;
    else if (!child.userData.landmark) child.visible = details;
  }
}
