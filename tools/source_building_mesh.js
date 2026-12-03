/* Shared source-prism construction. No GPU is needed to test its geometry.
 * Source coordinates: x east, y north. Three: x east, y up, z south.
 * Simple solid footprint only; validation/height provenance lives in C++/JSON.
 */
(function (root) {
  'use strict';
  function createPrism(THREE, source, center, roofMaterial, wallMaterial) {
    if (!source || !Array.isArray(source.footprint) || source.footprint.length < 3 ||
        !Number.isFinite(source.heightM) || source.heightM < 0.5 || source.heightM > 1000 ||
        source.footprint.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) {
      throw new Error('Invalid source building prism');
    }
    const shape = new THREE.Shape();
    source.footprint.forEach((p, i) => {
      if (i) shape.lineTo(p[0] - center[0], p[1] - center[1]);
      else shape.moveTo(p[0] - center[0], p[1] - center[1]);
    });
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: source.heightM, bevelEnabled: false, steps: 1, curveSegments: 1
    });
    const mesh = new THREE.Mesh(geometry, [roofMaterial, wallMaterial]);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(center[0], 0, -center[1]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.sourceBuilding = source;
    return mesh;
  }
  const api = { createPrism };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuraSourceBuildingMesh = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
