// Source anchors only. Every form, size, bearing and support spacing is a visual
// estimate, not traffic authority, surveyed infrastructure or collision geometry.
const CITIES = new Set(['nairobi', 'nakuru', 'eldoret', 'kisumu', 'kakamega', 'mombasa']);
const CONTROL = new Set(['stop', 'give_way', 'traffic_signals']);
export function furnitureDeferred(tags = {}) {
  return tags.highway === 'construction' || tags.bridge && tags.bridge !== 'no' || tags.tunnel && tags.tunnel !== 'no' ||
    !['', '0'].includes(tags.layer ?? '0') ||
    ['construction', 'proposed', 'disused', 'abandoned', 'demolished'].some(k => tags[k] && tags[k] !== 'no');
}
export function roadFurnitureKind(tags = {}) {
  if (tags.traffic_sign && !['no', 'none'].includes(tags.traffic_sign)) return 'traffic_sign';
  return CONTROL.has(tags.highway) ? tags.highway : null;
}
export function validateRoadFurniture(data, manifest, digest) {
  const city = manifest?.city?.id;
  const receiptId = city === 'nairobi' ? 'nairobi-upload-xml' : city === 'mombasa' ? 'mombasa-mirror-xml' : `${city}-bbbike-xml`;
  if (!CITIES.has(city) || data?.schemaVersion !== 1 || data.kind !== 'source-city-road-furniture' ||
      data.city !== city || manifest.sourceReceipt?.id !== receiptId || data.manifestSha256 !== digest ||
      data.navigationReady !== false || data.constructionReady !== false || !Array.isArray(data.records)) throw Error('Invalid road furniture manifest/city binding');
  for (const k of ['id', 'commit', 'compressedSha256', 'xmlSha256']) {
    if (!manifest.sourceReceipt[k] || data.sourceReceipt?.[k] !== manifest.sourceReceipt[k]) throw Error('Road furniture source mismatch');
  }
  const tiles = new Set(manifest.tiles.map(t => t.id)), ids = new Set(), counts = {};
  for (const r of data.records) {
    if (!r || typeof r.tags !== 'object' || !r.tags || Array.isArray(r.tags) ||
        !Object.values(r.tags).every(v => typeof v === 'string') || !roadFurnitureKind(r.tags) ||
        r.kind !== roadFurnitureKind(r.tags) || !Number.isSafeInteger(r.anchorNodeId) || r.anchorNodeId <= 0 ||
        r.sourceId !== `node/${r.anchorNodeId}` || ids.has(r.sourceId) || typeof r.name !== 'string' || r.name !== (r.tags.name || '') ||
        !Array.isArray(r.latLon) || r.latLon.length !== 2 || !r.latLon.every(Number.isFinite) ||
        Math.abs(r.latLon[0]) > 85 || Math.abs(r.latLon[1]) > 180 || r.tileId !== null && !tiles.has(r.tileId) ||
        r.collision !== false || r.positionStatus !== 'exact-source-node' ||
        r.dimensionsStatus !== 'visual-estimate-not-surveyed' || r.orientationStatus !== 'nearby-road-estimate-not-source-bearing') throw Error('Invalid source road furniture record');
    ids.add(r.sourceId); counts[r.kind] = (counts[r.kind] || 0) + 1;
  }
  if (JSON.stringify(Object.entries(counts).sort()) !== JSON.stringify(Object.entries(data.counts || {}).sort())) throw Error('Road furniture counts mismatch');
  return data;
}
function nearestRoad(tile, x, y) {
  let best = null;
  for (const r of tile.roads || []) {
    if (['path', 'footway', 'steps', 'cycleway', 'pedestrian', 'bridleway', 'construction'].includes(r.highway) ||
        furnitureDeferred(r) || !Number.isFinite(r.widthM)) continue;
    for (let i = 1; i < (r.points || []).length; i++) {
      const a = r.points[i - 1], b = r.points[i], dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
      if (len2 < 1) continue;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
      const px = a[0] + dx * t, py = a[1] + dy * t, distance = Math.hypot(x - px, y - py);
      if (!best || distance < best.distance) best = { distance, x: px, y: py, angle: Math.atan2(dy, dx), widthM: r.widthM };
    }
  }
  return best;
}
function nearBuilding(tile, x, y) {
  for (const b of tile.buildings || []) {
    const pts = b.footprint || []; let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[j], c = pts[i], dx = c[0] - a[0], dy = c[1] - a[1], len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2)) : 0;
      if (Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < .5) return true;
      if ((a[1] > y) !== (c[1] > y) && x < (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]) + a[0]) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}
export function signPose(tile, record, project) {
  const [x, y] = project(...record.latLon), road = nearestRoad(tile, x, y);
  if (record.kind !== 'traffic_sign' || furnitureDeferred(record.tags) || !road || road.distance > 40 ||
      road.distance <= road.widthM * .5 + .5 || nearBuilding(tile, x, y)) return null;
  // Generic blank face normal follows the nearby road; never invent sign content.
  return { x, y, angle: road.angle + Math.PI * .5, heightM: 2.2, bearingStatus: 'estimate' };
}
export function lampArmPose(tile, feature) {
  const [x, y] = feature.points[0], road = nearestRoad(tile, x, y);
  if (furnitureDeferred(feature.tags) || !road || road.distance < .8 || road.distance > 30) return { reachM: 0, angle: 0 };
  return { reachM: Math.min(1.4, road.distance * .6), angle: Math.atan2(road.y - y, road.x - x) };
}
export function roadFurnitureBuffers(tile, records, project, { signs = true, barriers = true, drains = true, maxParts = 12000 } = {}) {
  maxParts = Math.min(12000, Math.max(0, Number.isFinite(maxParts) ? Math.floor(maxParts) : 0));
  const parts = [], markers = [], stats = { signs: 0, references: 0, barriers: 0, drains: 0, deferred: 0, budgetWithheld: 0 };
  function add(rows, kind, sourceId) {
    if (parts.length + rows.length > maxParts) { stats.budgetWithheld++; return false; }
    parts.push(...rows.map(row => ({ ...row, sourceId }))); stats[kind]++; return true;
  }
  if (signs) for (const r of records || []) {
    if (r.tileId !== tile.id) continue;
    const pose = signPose(tile, r, project);
    if (!pose) { if(markers.length / 3 >= maxParts){stats.budgetWithheld++;continue;} const [x, y] = project(...r.latLon); markers.push(x, .65, -y); stats.references++; continue; }
    const { x, y, angle } = pose;
    add([
      { x, y, z: 1.1, sx: .065, sy: 2.2, sz: .065, angle: 0, material: 'steel' },
      { x, y, z: 2.04, sx: .62, sy: .46, sz: .055, angle, material: 'sign' },
    ], 'signs', r.sourceId);
  }
  for (const f of tile.details || []) {
    const isBarrier = barriers && f.kind === 'boundary' && f.tags?.barrier === 'guard_rail';
    const isDrain = drains && f.kind === 'waterway' && ['drain', 'ditch'].includes(f.tags?.waterway);
    if (!isBarrier && !isDrain) continue;
    if (furnitureDeferred(f.tags)) { stats.deferred++; continue; }
    const rows = [], pts = f.points || [];
    const match = /^\s*(\d+(?:\.\d+)?)\s*(?:m)?\s*$/.exec(f.tags.width || '');
    const width = match && +match[1] >= .2 && +match[1] <= 8 ? +match[1] : .55;
    let exceeded = false;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
      if (length < .05) continue;
      const angle = Math.atan2(dy, dx), x = (a[0] + b[0]) * .5, y = (a[1] + b[1]) * .5;
      if (isBarrier) {
        rows.push({ x, y, z: .72, sx: length, sy: .28, sz: .10, angle, material: 'steel' });
        const count = Math.max(1, Math.ceil(length / 3));
        if (count + rows.length + parts.length > maxParts) { exceeded = true; break; }
        for (let k = 0; k < count; k++) {
          const t = k / count;
          rows.push({ x: a[0] + dx * t, y: a[1] + dy * t, z: .43, sx: .08, sy: .86, sz: .08, angle, material: 'steel' });
        }
      } else {
        rows.push({ x, y, z: .04, sx: length, sy: .04, sz: width, angle, material: 'drain' });
        for (const side of [-1, 1]) rows.push({
          x: x - Math.sin(angle) * (width * .5 + .05) * side,
          y: y + Math.cos(angle) * (width * .5 + .05) * side,
          z: .15, sx: length, sy: .26, sz: .1, angle, material: 'concrete',
        });
      }
      if (rows.length + parts.length > maxParts) { exceeded = true; break; }
    }
    if (exceeded) stats.budgetWithheld++;
    else if (rows.length) add(rows, isBarrier ? 'barriers' : 'drains', f.sourceId);
  }
  return { parts, markers, stats };
}
export function createRoadFurnitureMaterials(T) {
  const materials = {
    steel: new T.MeshStandardMaterial({ color: 0x9baba9, roughness: .65, metalness: .3 }),
    sign: new T.MeshStandardMaterial({ color: 0xc6cfc5, roughness: .7 }),
    drain: new T.MeshStandardMaterial({ color: 0x565a50, roughness: 1 }),
    concrete: new T.MeshStandardMaterial({ color: 0x979b8f, roughness: .95 }),
    reference: new T.PointsMaterial({ color: 0xc6b880, size: 4, sizeAttenuation: false }),
  };
  return materials;
}
export function makeRoadFurniture(T, tile, records, project, options, materials) {
  const group = new T.Group(), { parts, markers, stats } = roadFurnitureBuffers(tile, records, project, options);
  for (const key of ['steel', 'sign', 'drain', 'concrete']) {
    const rows = parts.filter(p => p.material === key);
    if (!rows.length) continue;
    const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), materials[key], rows.length), dummy = new T.Object3D();
    rows.forEach((p, i) => {
      dummy.position.set(p.x, p.z, -p.y); dummy.rotation.y = p.angle;
      dummy.scale.set(p.sx, p.sy, p.sz); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.computeBoundingSphere(); group.add(mesh);
  }
  if (markers.length) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(markers, 3));
    group.add(new T.Points(g, materials.reference));
  }
  group.userData = { stats, visualEstimate: true, collision: false, sourceAnchorsUnchanged: true };
  return group;
}
export function disposeRoadFurniture(group) {
  group?.removeFromParent();
  const geometries = new Set();
  group?.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) geometries.add(o.geometry); });
  geometries.forEach(g => g.dispose()); // Shared materials belong to the viewer, not a tile.
}
