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
    // Metre-based facade coordinates follow the actual source edge, including
    // diagonal/curved plans. Appearance attributes never alter contact vertices.
    const pos=geometry.attributes.position,norm=geometry.attributes.normal,coords=[];
    let perimeter=0;
    const edges=source.footprint.map((a,i)=>{
      const b=source.footprint[(i+1)%source.footprint.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
      const edge={x:a[0]-center[0],y:a[1]-center[1],dx,dy,len,start:perimeter};perimeter+=len;return edge;
    }).filter(e=>e.len>1e-7);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);let best=Infinity,along=0;
      for(const e of edges){
        const u=((x-e.x)*e.dx+(y-e.y)*e.dy)/(e.len*e.len),t=Math.max(0,Math.min(1,u));
        const score=Math.hypot(x-e.x-e.dx*t,y-e.y-e.dy*t)+Math.abs(norm.getX(i)*e.dx+norm.getY(i)*e.dy)/e.len*10000;
        if(score<best){best=score;along=e.start+u*e.len;}
      }
      coords.push(along,pos.getZ(i));
    }
    geometry.setAttribute('facadeUV',new THREE.Float32BufferAttribute(coords,2));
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
