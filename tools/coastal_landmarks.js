/* Original local-coordinate form studies; no surveyed plans, copied carvings,
 * source parcels, collision/routing changes or redistributed reference images. */
(function(root){
 'use strict';
 const N=typeof module!=='undefined'&&module.exports?require('./nairobi_detail'):root.AuraNairobiDetail;
 const models={
  swahili:{city:'mombasa',name:'Coastal townhouse',subtitle:'Swahili-inspired · shutters, timber balcony & baraza',height:10.625,distance:30,angle:24,notice:'Generic authored townhouse, not a replica of an identified Old Town property. Limewashed walls, split shutters, shading balcony, original geometric door ornament and baraza explore a documented coastal vocabulary. All dimensions, colours and arrangements are illustrative. No map placement or heritage designation.',references:[['Academic study · Swahili architecture / Nottingham','https://mediatum.ub.tum.de/doc/1169323/1169323.pdf']]},
  tusks:{city:'mombasa',name:'Mombasa Tusks',subtitle:'Moi Avenue · paired tapered arches',height:12.675,distance:44,angle:12,notice:'Isolated proportional form study: four painted-aluminium tusks in two crossing pairs. Curves, section, height, spacing and plinths are authored, not measured road clearances. The acquired map has three reference points, not four verified bases. No roadway, traffic alignment, current elephant display or city placement is claimed.',references:[['Historical report · Business Insider Africa','https://africa.businessinsider.com/lifestyle/how-mombasa-iconic-tusks-came-to-be-and-why-it-has-refused-to-die-from-kenyan-hearts/d0gr189']]},
  fortjesus:{city:'mombasa',name:'Fort Jesus',subtitle:'Coral-rag bastions · ramparts & open courtyard',height:16.5,distance:182,angle:32,elevation:.58,notice:'Reference-informed bastion and courtyard form study, not a surveyed replica. Angular battered walls, coral/lime tones, parapets and a small lookout interpret the fort’s architectural character. Plan, dimensions, openings and interior arrangement are authored. No acquired Fort Jesus footprint, coastline, moat, access route or city placement is claimed.',references:[['UNESCO · Fort Jesus, Mombasa','https://whc.unesco.org/en/list/1295/'],['National Museums of Kenya · Fort Jesus Museum','https://museums.or.ke/fort-jesus-museum/']]}
 };
 function createStudy(T,key){
  if(!Object.hasOwn(models,key))throw Error('Unknown coastal study');
  const group=new T.Group();group.name=models[key].name;group.userData={type:'authoredArchitectureStudy',key,mapPlacement:false,geometryStatus:'proportional-reference-not-surveyed',sourceGeometryModified:false};
  const material=(color,roughness=.88)=>N.linearMaterial(new T.MeshStandardMaterial({color,roughness}));
  const lime=material(0xddd0ad),wood=material(0x62442d),dark=material(0x263b36),ochre=material(0xa5855c),white=material(0xe3e3d4,.57),stone=material(0xa48d68);
  const cache=new Map();
  function mesh(geometry,mat,name){const o=new T.Mesh(geometry,mat);o.name=name||'';o.castShadow=true;o.receiveShadow=true;group.add(o);return o;}
  function box(w,h,d,x,y,z,mat=lime,name=''){const k=[w,h,d].join('/');if(!cache.has(k))cache.set(k,new T.BoxGeometry(w,h,d));const o=mesh(cache.get(k),mat,name);o.position.set(x,y,z);return o;}
  function beam(a,b,width,mat=wood,name=''){const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start),o=box(width,v.length(),width,...start.clone().add(end).multiplyScalar(.5).toArray(),mat,name);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;}
  // Deterministic metric noise: original procedural plaster/coral grain, no texture assets.
  for(const mat of [lime,stone,ochre]){mat.extensions={derivatives:true};mat.onBeforeCompile=s=>{s.vertexShader='varying vec3 vCoast;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCoast=position;');s.fragmentShader='varying vec3 vCoast;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float grain=fract(sin(dot(floor(vCoast*43.0),vec3(12.98,78.23,37.71)))*43758.54);
   float broad=sin(vCoast.x*.37+sin(vCoast.y*.52+vCoast.z*.27))*sin(vCoast.y*.29+cos(vCoast.x*.41-vCoast.z*.36));
   float fade=1.0-smoothstep(.03,.16,max(length(dFdx(vCoast)),length(dFdy(vCoast))));
   diffuseColor.rgb*=.96+.06*broad+(grain-.5)*.16*fade;`);};mat.customProgramCacheKey=()=> 'coastal42-grain-v1';}
  if(key==='swahili'){
   box(12,.35,10,0,.175,0,stone,'raised-plinth');box(12,9.6,9,0,5.15,0,lime,'limewashed-shell');
   for(const y of [.55,4.35,8.35,9.95])box(12.3,.18,9.3,0,y,0,ochre,'lime-string-course');
   // Roof behind a perimeter parapet, not a filled fake courtyard.
   box(11.4,.16,8.6,0,10.03,0,stone,'flat-roof');
   box(12,.55,.24,0,10.35,4.4);box(12,.55,.24,0,10.35,-4.4);for(const x of [-5.88,5.88])box(.24,.55,8.8,x,10.35,0);
   // Original carved-door motif: concentric borders, raised panels and studs.
   box(2.65,3.45,.16,0,2.05,4.57,ochre,'door-surround');box(2.28,3.15,.18,0,1.92,4.68,wood,'carved-door');
   for(const x of [-1.02,1.02])box(.09,2.95,.08,x,1.92,4.81,ochre);
   box(.065,3,.1,0,1.92,4.85,ochre,'door-meeting-stile');
   for(const x of [-.55,.55])for(const y of [.95,1.95,2.95]){box(.76,.73,.06,x,y,4.8,ochre,'door-panel-frame');box(.62,.59,.065,x,y,4.85,wood);const diamond=box(.2,.2,.04,x,y,4.91,ochre,'original-diamond-carving');diamond.rotation.z=Math.PI/4;}
   for(let x=-1;x<=1.01;x+=.2)box(.05,.05,.06,x,3.35,4.91,ochre,'door-stud');
   // Baraza intentionally belongs only to the isolated design, never a mapped sidewalk.
   for(const x of [-3.8,3.8]){box(3.6,.55,.8,x,.62,4.85,lime,'baraza-bench');box(3.75,.12,.92,x,.94,4.85,stone);}
   function window(x,y,z,side=false){
    const start=group.children.length;
    box(1.68,2.25,.13,x,y,z,ochre,'window-reveal');box(1.42,2.04,.15,x,y,z+.09,dark,'recessed-window');
    for(const offset of [-.4,.4]){box(.68,.86,.12,x+offset,y-.48,z+.21,wood,'solid-lower-shutter');for(let k=0;k<7;k++)box(.65,.065,.15,x+offset,y+.04+k*.13,z+.24,wood,'upper-louver');}
    box(1.9,.12,.36,x,y-1.18,z+.09,lime,'projecting-sill');
    if(side)for(const o of group.children.slice(start)){const px=o.position.x,pz=o.position.z;o.position.set(pz,o.position.y,-px);o.rotation.y=Math.PI/2;}
   }
   for(const x of [-3.8,0,3.8])window(x,6.15,4.56);
   for(const x of [-3.8,3.8])window(x,2.5,4.56);
   for(const x of [-2.6,2.6])for(const y of [2.5,6.15])window(x,y,6.06,true);
   box(12.8,.24,1.95,0,4.48,5.08,wood,'shading-balcony-deck');
   box(12.8,.16,.18,0,5.65,6.02,wood,'balcony-handrail');box(12.8,.15,.16,0,4.75,6.02,wood);
   for(let x=-6;x<=6.01;x+=.4)box(.07,.85,.07,x,5.17,6.02,wood,'balcony-baluster');
   for(const x of [-5.7,-1.9,1.9,5.7]){beam([x,3.65,4.55],[x,4.35,5.9],.15,wood,'balcony-bracket');box(.13,3.45,.13,x,6.25,6,wood,'balcony-post');}
   box(13,.2,2.05,0,8.12,5.05,wood,'balcony-shade');
   for(let x=-6.3;x<=6.31;x+=.32)box(.11,.31,.12,x,7.91,6.06,wood,'timber-eave-fringe');
  }else if(key==='tusks'){
   // Four separate continuously tapered bent surfaces. Each crossing has a slight
   // fore/aft offset; no coincident surfaces or borrowed decorative inscriptions.
   function tusk(base,tip,z){
    const curve=new T.CubicBezierCurve3(new T.Vector3(base,.48,z),new T.Vector3(base,5.2,z),new T.Vector3(tip*.57,11.9,z),new T.Vector3(tip,12.65,z));
    const positions=[],indices=[],steps=64,sides=16;
    for(let i=0;i<=steps;i++){const t=i/steps,p=curve.getPoint(t),tangent=curve.getTangent(t),normal=new T.Vector3(-tangent.y,tangent.x,0),radius=.025+.77*Math.pow(1-t,.85);for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2;positions.push(p.x+normal.x*Math.cos(a)*radius,p.y+normal.y*Math.cos(a)*radius,p.z+Math.sin(a)*radius*.72);if(i<steps&&j<sides){const n=i*(sides+1)+j;indices.push(n,n+1,n+sides+1,n+1,n+sides+2,n+sides+1);}}}
    // Close both cut ends with triangle fans; outward winding on the skin.
    for(let j=1;j<sides-1;j++){indices.push(0,j+1,j);const top=steps*(sides+1);indices.push(top,top+j,top+j+1);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();mesh(g,white,'tapered-aluminium-tusk');box(1.95,.48,1.6,base,.24,z,stone,'isolated-base');
   }
   for(const center of [-4.8,4.8]){tusk(center-3.8,center+3.3,-.38);tusk(center+3.8,center-3.3,.38);}
  }else{
   // Stylised bastion envelope, deliberately not a georeferenced fort plan.
   const outer=[[-39,-26],[-48,-42],[-27,-43],[-19,-32],[23,-32],[34,-45],[48,-37],[38,-23],[39,25],[48,37],[32,45],[23,33],[-23,32],[-34,44],[-48,34],[-38,22]],inner=[[-29,-23],[29,-23],[29,23],[-29,23]];
   function ringGeometry(){
    const shape=new T.Shape(outer.map(p=>new T.Vector2(...p))),hole=new T.Path(inner.map(p=>new T.Vector2(...p)));shape.holes.push(hole);const g=new T.ExtrudeGeometry(shape,{depth:10.5,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);g.translate(0,1.5,0);return g;
   }
   mesh(ringGeometry(),stone,'open-bastion-ramparts');box(98,1.2,93,0,.6,0,ochre,'abstract-rock-datum');box(58,.15,46,0,1.3,0,ochre,'open-courtyard-floor');
   // Battered outer skirts are sloping strips; not fake measured foundation courses.
   for(let i=0;i<outer.length;i++){
    const a=outer[i],b=outer[(i+1)%outer.length],edge=new T.Vector2(b[0]-a[0],b[1]-a[1]),out=new T.Vector2(edge.y,-edge.x).normalize().multiplyScalar(2);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([a[0]+out.x,1.2,-a[1]-out.y,b[0]+out.x,1.2,-b[1]-out.y,b[0],9,-b[1],a[0],9,-a[1]],3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const skirt=mesh(g,stone,'battered-wall-skirt');skirt.material.side=T.DoubleSide;
    const length=edge.length(),mid=new T.Vector2().addVectors(new T.Vector2(...a),new T.Vector2(...b)).multiplyScalar(.5),parapet=box(length+.15,1.35,.85,mid.x,12.4,-mid.y,stone,'continuous-parapet');parapet.rotation.y=Math.atan2(edge.y,edge.x);
   }
   // A small cylindrical lookout and slit apertures evoke documented exterior
   // character; count and exact location are not asserted as the real fort.
   const lookout=mesh(new T.CylinderGeometry(1.7,1.9,3.5,16),stone,'lookout-turret');lookout.position.set(-34,13.25,40);
   const cap=mesh(new T.ConeGeometry(1.9,1.5,16),ochre,'lookout-cap');cap.position.set(-34,15.75,40);
   for(const x of [-17,-8,2,12,22])box(.48,1.1,.08,x,10.6,32.06,dark,'shaded-wall-slit');
   // Low courtyard range and original shaded colonnade, not an excavated layout.
   box(36,3.4,7,0,3.15,-18,lime,'courtyard-range');box(39,.35,10,0,5.05,-16.5,ochre,'courtyard-roof');
   for(let x=-17;x<=17;x+=4.25)box(.6,3.1,.6,x,3,-12,stone,'courtyard-column');
   box(2.6,3.8,.1,0,3.4,32.08,wood,'illustrative-gate');
  }
  // Dispose unused palette members too (not attached to a particular model).
  const used=new Set();group.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)used.add(m);});for(const m of [lime,wood,dark,ochre,white,stone])if(!used.has(m))m.dispose();
  return group;
 }
 const api={models,createStudy};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCoastalLandmarks=api;
})(typeof globalThis!=='undefined'?globalThis:this);
