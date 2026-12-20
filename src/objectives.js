export function createObjectives(THREE, mergeGeometries, scene, metal) {
  const tau = Math.PI * 2, halfPi = Math.PI / 2;
  const sides = [-1, 1];
  const dark = '#122736', steel = '#537185', white = '#d2e2de', orange = '#ef6325', teal = '#137880';
  const aqua = '#36eadf', ice = '#adffff', blue = '#098bff';
  const graphite = '#314453', alloy = '#94afb8', brass = '#bd8150';
  const light = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});
  const box = new THREE.BoxGeometry();
  const tube = new THREE.CylinderGeometry(1, 1, 1, 24);
  const stud = new THREE.CylinderGeometry(1,1,1,6);
  const outline = new THREE.Shape();
  outline.moveTo(-.5,-.314);
  for (const [x,y] of [[-.346,-.5],[.346,-.5],[.5,-.314],[.5,.252],[.302,.5],[-.302,.5],[-.5,.252]]) outline.lineTo(x,y);
  outline.closePath();
  const casing = new THREE.ExtrudeGeometry(outline,{
    depth:.88,bevelSegments:1,bevelSize:.046,bevelThickness:.06
  }).translate(0,0,-.44).scale(.912,.912,1);
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  const batches = new Map();
  const labelSheet=document.createElement('canvas');
  labelSheet.width=1024;labelSheet.height=512;
  const ink=labelSheet.getContext('2d');
  const manifests=[['UPLINK','01 / GRID SYNC'],['ISOLATE','P-03 / COOLANT'],['ARC RELAY','RX-04 / ALIGN'],['RESCUE CELL','12 / 480 V DC']];
  manifests.forEach(([name,serial],i)=>{
    const x=(i%2)*512,y=Math.floor(i/2)*256;
    ink.fillStyle='#d4ded6';ink.fillRect(x,y,512,256);
    ink.fillStyle='#223746';ink.fillRect(x+14,y+14,484,228);
    ink.fillStyle=i===3?'#e48635':'#69b5b4';ink.fillRect(x+26,y+27,10,192);
    ink.fillStyle='#e5eadc';ink.font='900 49px Arial';ink.fillText(name,x+51,y+86,421);
    ink.font='bold 27px monospace';ink.fillText(serial,x+51,y+134,423);
    ink.font='bold 19px monospace';ink.fillText('TDF / OFFSHORE SERVICES',x+51,y+179);
    for(let j=0;j<42;j++)ink.fillRect(x+53+j*7.2,y+199,j%3?2:4,18);
  });
  const labelMap=new THREE.CanvasTexture(labelSheet);
  labelMap.colorSpace=THREE.SRGBColorSpace;labelMap.anisotropy=4;
  const labels=new THREE.MeshStandardMaterial({map:labelMap,roughness:.74,metalness:.18});

  // Only moving assemblies need separate transforms. Batch casings and lamps independently.
  function part(shape, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const mat = color === aqua || color === ice || color === blue ? light : metal;
    const geo = shape.clone();
    if (!geo.index) geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
    transform.position.set(x, y, z);
    transform.rotation.set(rx, ry, rz, 'ZXY');
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    geo.applyMatrix4(transform.matrix);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    tint.set(color);
    const {uv,position,normal} = geo.attributes;
    for (let i=0; i<position.count; i++) {
      tint.toArray(colors,i*3);
      if (mat===metal) {
        const nx=Math.abs(normal.getX(i)), ny=Math.abs(normal.getY(i)), nz=Math.abs(normal.getZ(i));
        const u=nx>nz && nx>ny ? position.getZ(i) : position.getX(i);
        const v=ny>nx && ny>nz ? position.getZ(i) : position.getY(i);
        uv.setXY(i,u*1.41+x*.35,v*1.41+z*.42);
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geo);
  }
  const panel = part.bind(null, box);
  const plate = part.bind(null,casing);
  function drum(color, x, y, z, r, h, rx = 0, rz = 0) {
    part(tube, color, x, y, z, r, h, r, rx, 0, rz);
  }
  function hoop(color, x, y, z, r, t, rx = halfPi) {
    const rim = new THREE.TorusGeometry(r, t, 6, 32);
    part(rim, color, x, y, z, 1, 1, 1, rx);
    rim.dispose();
  }
  function hose(color,width,points) {
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const pipe=new THREE.TubeGeometry(path,points.length*2,width,6);
    part(pipe,color,0,0,0,1,1,1);
    pipe.dispose();
  }
  function turned(color,x,y,z,profile,rx=0) {
    const shape=new THREE.LatheGeometry(profile.map(pair=>new THREE.Vector2(...pair)),32);
    part(shape,color,x,y,z,1,1,1,rx);
    shape.dispose();
  }
  function bolt(x,y,z,r=.017,rx=0) {
    part(stud,dark,x,y,z,r,r*.91,r,rx);
  }
  function label(i,x,y,z,width,rx=0,ry=0) {
    const geo=new THREE.PlaneGeometry(width,width*.5);
    const uv=geo.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,(i%2+uv.getX(k))/2,(1-Math.floor(i/2)+uv.getY(k))/2);
    transform.position.set(x,y,z);transform.rotation.set(rx,ry,0);transform.scale.setScalar(1);transform.updateMatrix();
    geo.applyMatrix4(transform.matrix);
    if(!batches.has(labels))batches.set(labels,[]);
    batches.get(labels).push(geo);
  }
  function strut(color,a,b,r,round=false) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const axis=end.clone().sub(start),length=axis.length();
    const turn=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
    const euler=new THREE.Euler().setFromQuaternion(turn,'ZXY');
    const p=start.lerp(end,.5);
    part(round?tube:box,color,p.x,p.y,p.z,round?r:r*2,length,round?r:r*2,euler.x,euler.y,euler.z);
  }
  function finish() {
    const assembly = new THREE.Group();
    for (const [mat, pieces] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(pieces, false), mat);
      mesh.castShadow = mesh.receiveShadow = mat === metal;
      assembly.add(mesh);
      for (const geo of pieces) geo.dispose();
    }
    batches.clear();
    return assembly;
  }

  const zone = new THREE.Group();
  zone.name = 'Uplink zone';
  scene.add(zone);
  function pedestal() {
    turned(dark,0,0,0,[[.465,.003],[.55,.009],[.57,.05],[.544,.118],[.407,.159],[.386,.195],[0,.198]]);
    drum(steel,0,.16,0,.467,.061);
    drum(teal,0,.218,0,.356,.09);
    hoop(blue,0,.104,0,.541,.014);
    hoop(aqua,0,.196,0,.417,.013);
    hoop(brass,0,.247,0,.353,.012);
    for (let i=0; i<8; i++) {
      const a = i*tau/8, x=Math.sin(a),z=Math.cos(a);
      plate(i%4===0 ? orange : white,x*.487,.128,z*.487,.179,.143,.186,0,a);
      bolt(x*.488,.199,z*.488,.023);
      panel(dark,x*.584,.121,z*.584,.094,.039,.014,0,a);
      // Captive foot screws and shallow cable glands stay within the plinth.
      if(i%2===0) {
        drum(brass,x*.42,.186,z*.42,.032,.045);
        bolt(x*.42,.213,z*.42,.019);
      }
    }
  }
  pedestal();
  turned(steel,0,.264,0,[[.278,0],[.333,.012],[.322,.053],[.27,.064],[.224,.043]]);
  drum(blue,0,.297,0,.247,.052);
  hoop(ice,0,.326,0,.183,.009);
  drum(aqua,0,.331,0,.101,.02);
  for (const s of sides) {
    plate(graphite,s*.373,.446,0,.192,.562,.264,0,0,s*.219);
    plate(white,s*.387,.531,0,.138,.498,.276,0,0,s*.217);
    plate(orange,s*.32,.743,0,.137,.095,.279,0,0,s*.219);
    plate(aqua,s*.287,.811,0,.103,.063,.232);
    hose(brass,.024,[[s*.52,.154,.029],[s*.526,.314,.031],[s*.452,.587,.048],[s*.363,.773,.043]]);
    for(const face of sides) {
      plate(dark,s*.373,.496,face*.14,.096,.368,.024,0,0,s*.217);
      for(let i=0;i<5;i++) panel(i===4?ice:blue,s*(.399-.012*i),.385+i*.057,face*.159,.053,.034,.021,0,0,s*.217);
    }
    // A captured jaw pivots on a transverse pin and a spring-loaded catch.
    drum(dark,s*.395,.273,0,.082,.334,halfPi);
    drum(alloy,s*.395,.273,.178,.063,.039,halfPi);
    bolt(s*.395,.273,.205,.022,halfPi);
    for(let j=0;j<4;j++)panel(steel,s*.474,.32+j*.034,-.068,.027,.014,.118,0,0,s*.217);
    plate(graphite,0,.216,s*.403,.323,.133,.071);
    label(0,0,.215,s*.446,.267,0,s>0?0:Math.PI);
  }
  const hold = finish();
  const crystal = new THREE.OctahedronGeometry(.21);
  const glyph = new THREE.Mesh(crystal,new THREE.MeshBasicMaterial({color:blue,transparent:true,opacity:.42,
    depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
  glyph.add(new THREE.LineSegments(new THREE.EdgesGeometry(crystal),new THREE.LineBasicMaterial({color:ice,toneMapped:false})));
  const inner = new THREE.Mesh(crystal,new THREE.MeshBasicMaterial({color:aqua,toneMapped:false}));
  inner.scale.setScalar(.45);
  glyph.scale.y = 1.46;
  glyph.add(inner);
  hold.add(glyph);

  pedestal();
  turned(teal,0,0,0,[[.261,.238],[.303,.283],[.307,.426],[.281,.501],[.238,.553],[.199,.642],[.157,.694],[.082,.733]]);
  drum(graphite,0,.554,0,.272,.083);
  hoop(aqua,0,.528,0,.275,.016);
  hoop(white,0,.605,0,.244,.026);
  drum(steel,0,.399,0,.143,1.187,0,halfPi);
  for (const s of sides) {
    drum(dark,s*.483,.4,0,.211,.069,0,halfPi);
    drum(white,s*.541,.4,0,.195,.065,0,halfPi);
    drum(blue,s*.444,.4,0,.171,.03,0,halfPi);
    hose(teal,.124,[[s*.512,.4,0],[s*.646,.399,0],[s*.739,.296,0],[s*.739,.062,0]]);
    drum(graphite,s*.739,.084,0,.18,.127);
    hoop(brass,s*.739,.135,0,.164,.027);
    hose(brass,.021,[[s*.122,.599,.021],[s*.307,.716,.021],[s*.365,.445,.061],[s*.322,.245,.191]]);
    drum(dark,0,.402,s*.28,.128,.114,halfPi);
    drum(alloy,0,.402,s*.344,.112,.04,halfPi);
    drum(white,0,.402,s*.372,.094,.022,halfPi);
    for(let i=-3;i<=3;i++) panel(i===3?orange:dark,Math.sin(i*.57)*.069,.402+Math.cos(i*.57)*.069,s*.388,.011,.023,.013,0,0,-i*.57);
    panel(orange,.013,.425,s*.394,.013,.082,.014,0,0,-.52);
    bolt(0,.402,s*.408,.019,halfPi);
    // Bolted flange faces, valve stem packing and pressure take-off tubing.
    for(let j=0;j<6;j++) {
      const a=j*tau/6;
      part(stud,steel,s*.579,.4+Math.sin(a)*.158,Math.cos(a)*.158,.023,.044,.023,0,0,halfPi);
    }
    plate(white,s*.387,.577,s*.137,.208,.141,.053,0,0,-s*.23);
    label(1,s*.379,.579,s*.173,.173,0,s>0?0:Math.PI);
    hose(graphite,.014,[[s*.18,.324,s*.09],[s*.329,.27,s*.211],[s*.42,.276,s*.229],[s*.443,.493,s*.168]]);
  }
  drum(steel,0,.733,0,.073,.214);
  drum(brass,0,.712,0,.138,.071);
  hoop(dark,0,.771,0,.088,.023);
  for(let i=0;i<6;i++) {
    const a=i*tau/6;
    bolt(Math.sin(a)*.109,.753,Math.cos(a)*.109,.015);
  }
  const pump = finish();
  hoop(orange,0,0,0,.325,.039);
  for(let i=0;i<5;i++) {
    const a=i*tau/5;
    plate(orange,Math.sin(a)*.182,-.013,Math.cos(a)*.182,.056,.049,.288,-.112,a);
    drum(graphite,Math.sin(a)*.323,.011,Math.cos(a)*.323,.043,.072);
  }
  drum(dark,0,0,0,.081,.087);
  drum(ice,0,.049,0,.052,.013);
  const valve = finish();
  valve.position.y = .848;
  pump.add(valve);

  pedestal();
  turned(graphite,0,0,0,[[.352,.231],[.301,.312],[.207,.354],[.148,.598],[.119,.691]]);
  drum(teal,0,.438,0,.191,.13);
  drum(aqua,0,.52,0,.17,.038);
  drum(steel,0,.713,0,.108,.348);
  for (const s of sides) {
    plate(white,s*.176,.427,0,.11,.294,.156,0,0,s*.292);
    hose(orange,.023,[[s*.264,.268,.058],[s*.208,.521,.094],[s*.133,.561,.049],[s*.068,.709,.062]]);
    plate(graphite,s*.168,.617,0,.083,.128,.283);
    drum(alloy,s*.191,.645,0,.047,.074,0,halfPi);
    bolt(s*.236,.645,0,.022);
    plate(white,0,.377,s*.256,.271,.167,.055);
    label(2,0,.377,s*.288,.23,0,s>0?0:Math.PI);
  }
  const radar = finish();
  drum(graphite,0,0,-.079,.173,.247,halfPi);
  drum(orange,0,0,-.224,.114,.069,halfPi);
  turned(white,0,0,0,[[.112,-.082],[.242,-.034],[.349,.012],[.466,.094],[.479,.124],
    [.461,.149],[.315,.07],[.202,.034],[.078,.015],[0,.012]],halfPi);
  for (let i=0; i<12; i++) {
    const a = i*tau/12;
    const x=Math.sin(a),y=Math.cos(a);
    panel(steel,x*.292,y*.292,.078,.013,.367,.011,.381,0,-a);
    plate(i%3===0?orange:steel,x*.472,y*.472,.123,.077,.037,.064,.377,0,-a);
    hose(graphite,.012,[[x*.133,y*.133,-.107],[x*.311,y*.311,-.034],[x*.458,y*.458,.116]]);
    if(i%4===0) hose(brass,.008,[[x*.347,y*.347,.082],[x*.23,y*.23,.21],[x*.039,y*.039,.384]]);
  }
  hoop(aqua,0,0,.149,.459,.011,0);
  hoop(teal,0,0,.043,.217,.012,0);
  drum(graphite,0,0,.036,.111,.098,halfPi);
  drum(steel,0,0,.217,.024,.375,halfPi);
  drum(orange,0,0,.374,.067,.092,halfPi);
  drum(ice,0,0,.426,.051,.019,halfPi);
  // Back-shell screws, a drive casing and flexible loom move with the dish.
  plate(teal,0,-.09,-.196,.214,.151,.079);
  hose(dark,.016,[[.073,-.04,-.231],[.19,-.126,-.195],[.225,-.247,-.049],[.349,-.278,.083]]);
  for(let i=0;i<8;i++) {
    const a=i*tau/8;
    bolt(Math.sin(a)*.447,Math.cos(a)*.447,.137,.013,halfPi);
  }
  const dish = finish();
  dish.position.y = .964;
  dish.rotation.order = 'YXZ';
  dish.rotation.x = -.48;
  radar.add(dish);

  // The capsule sits in a suspended cradle between four ducted lift pods.
  plate(dark,0,.391,0,1.086,.242,1.696);
  plate(steel,0,.516,0,.99,.123,1.563);
  plate(graphite,0,.567,0,.787,.104,1.441);
  // Formed battery crown and cradle saddles protect the cell while leaving
  // the coolant gaps readable; the original cell and lift-pod envelope holds.
  plate(white,0,1.102,0,.288,.074,1.024);
  plate(graphite,0,1.139,0,.182,.019,.827);
  for(const s of sides) {
    plate(white,s*.19,1.048,0,.175,.066,.986,0,0,-s*.58);
    for(const z of [-.442,0,.442]) {
      plate(orange,s*.179,1.091,z,.11,.035,.074,0,0,-s*.58);
      bolt(s*.131,1.146,z,.013);
    }
    plate(graphite,s*.353,.702,0,.089,.054,1.115);
    plate(alloy,s*.357,.679,0,.091,.028,.91);
    for(const end of sides) {
      strut(dark,[s*.397,.436,end*.334],[s*.586,.311,end*.692],.035);
      strut(steel,[s*.423,.413,end*.386],[s*.562,.33,end*.649],.018,true);
      plate(steel,s*.34,.635,end*.466,.126,.055,.167);
      part(stud,dark,s*.342,.671,end*.47,.021,.016,.021);
    }
  }
  drum(blue,0,.81,0,.263,1.178,halfPi);
  for(let i=-3;i<=3;i++) {
    const z=i*.154;
    drum(i===0?orange:graphite,0,.81,z,.294,.078,halfPi);
    hoop(aqua,0,.81,z+.044,.268,.011,0);
  }
  for (const s of sides) {
    turned(white,0,.81,.548*s,[[.265,-.079],[.296,-.063],[.329,-.04],[.348,-.009],[.348,.094],
      [.328,.124],[.286,.139],[.267,.121],[.27,.046]],halfPi*s);
    drum(graphite,0,.81,s*.637,.292,.144,halfPi);
    hoop(blue,0,.81,s*.705,.257,.018,0);
    drum(steel,0,.81,s*.721,.217,.049,halfPi);
    drum(dark,0,.81,s*.755,.184,.038,halfPi);
    hoop(aqua,0,.81,s*.774,.161,.014,0);
    drum(blue,0,.81,s*.777,.132,.021,halfPi);
    drum(ice,0,.81,s*.79,.083,.018,halfPi);
    for(const t of sides) {
      // The lifting eye and locking dog belong to each removable cell cap.
      hoop(steel,t*.169,1.025,s*.644,.047,.011,0);
      plate(orange,t*.247,.716,s*.704,.111,.066,.036,0,0,t*.27);
      plate(steel,t*.257,.753,s*.727,.062,.042,.023);
      bolt(t*.25,.713,s*.735,.014,halfPi);
    }
    for(let i=0;i<12;i++) {
      const angle=i*tau/12;
      const x=Math.sin(angle), y=Math.cos(angle);
      panel(i%3===0?orange:graphite,x*.31,.81+y*.31,s*.676,.063,.081,.051,0,0,-angle);
      bolt(x*.31,.81+y*.31,s*.706,.014,halfPi);
    }
    plate(dark,0,.406,s*.843,.74,.203,.097);
    for (let i=-4;i<=4;i++) panel(i===0?ice:blue,i*.063,.402,s*.895,.041,.067,.014,0,0,-.27);
    plate(white,s*.534,.498,0,.277,.269,1.247);
    plate(teal,s*.591,.454,0,.21,.157,1.059);
    panel(aqua,s*.702,.441,0,.02,.034,1.026);
    label(3,s*.708,.548,0,.307,0,s*halfPi);
    plate(steel,s*.694,.547,.287,.04,.123,.117);
    for(let i=0;i<3;i++)panel(dark,s*.718,.518+i*.026,.287,.01,.009,.082);
    plate(graphite,s*.361,.637,0,.124,.183,1.387);
    drum(alloy,s*.362,.723,0,.041,1.258,halfPi);
    hose(brass,.024,[[s*.398,.724,-.537],[s*.46,.721,-.287],[s*.46,.721,.287],[s*.398,.724,.537]]);
    for (let i=-3;i<=3;i++) panel(dark,s*.578,.633,i*.084,.086,.023,.046,0,.19);
    for (const end of sides) {
      const x=s*.588,z=end*.73;
      plate(graphite,x,.45,z,.456,.354,.473);
      plate(orange,x,.55,z,.438,.234,.474);
      plate(white,x,.639,z,.352,.107,.38);
      plate(dark,x,.465,end*.972,.351,.173,.044);
      plate(blue,x,.464,end*.997,.276,.126,.023);
      plate(ice,x,.472,end*1.013,.227,.043,.018);
      for (const side of sides) bolt(x+side*.149,.546,end*.991,.016,halfPi);
      for(const side of sides) {
        plate(steel,x+side*.181,.447,z,.043,.19,.284);
        strut(dark,[x+side*.184,.371,z-.09],[x+side*.184,.507,z+.09],.014);
      }
      drum(dark,x,.701,z,.134,.036);
      drum(steel,x,.721,z,.109,.024);
      hoop(aqua,x,.73,z,.081,.008);
      for(let i=0;i<4;i++) panel(graphite,x,.733,z+(i-1.5)*.029,.127,.011,.017);
      turned(steel,x,.266,z,[[.138,-.073],[.196,-.069],[.206,-.045],[.223,.023],[.201,.112],[.152,.132]]);
      drum(dark,x,.238,z,.224,.064);
      hoop(aqua,x,.217,z,.221,.013);
      drum(blue,x,.189,z,.181,.031);
      drum(ice,x,.165,z,.139,.022);
      hose(dark,.028,[[s*.323,.852,end*.589],[s*.438,.825,end*.659],[s*.427,.692,end*.768],[x,.661,z]]);
      hose(brass,.016,[[s*.423,.576,end*.434],[s*.486,.488,end*.47],[s*.492,.378,end*.629],[x,.326,z]]);
    }
  }
  const escort = finish();
  const glowPixels = new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++) {
    const distance=Math.hypot((i%64)-31.5,(i>>6)-31.5)/32;
    const opacity=Math.max(0,1-distance*distance)**4;
    glowPixels.set([51,182+73*opacity,255,opacity*255],4*i);
  }
  const gradient=new THREE.DataTexture(glowPixels,64,64);
  gradient.magFilter=gradient.minFilter=THREE.LinearFilter;
  gradient.needsUpdate=true;
  const jetMaterial = new THREE.MeshBasicMaterial({map:gradient,color:0x55dcff,transparent:true,
    blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const radiance=[];
  for (const sx of sides) for (const sz of sides) {
    const x=sx*.588,z=sz*.73;
    radiance.push(new THREE.PlaneGeometry(1.08,1.26).rotateX(-halfPi).translate(x,.024,z));
    radiance.push(new THREE.PlaneGeometry(.721,.426).rotateY(sz>0?0:Math.PI).translate(x,.168,z+.121*sz));
    radiance.push(new THREE.PlaneGeometry(.721,.426).rotateY(halfPi*sx).translate(x+.133*sx,.168,z));
    radiance.push(new THREE.PlaneGeometry(.626,.296).rotateY(sz>0?0:Math.PI).translate(x,.468,sz*1.029));
  }
  for (const s of sides) radiance.push(new THREE.PlaneGeometry(1.14,1.14).rotateY(s>0?0:Math.PI).translate(0,.81,s*.812));
  const underglow = new THREE.Mesh(mergeGeometries(radiance,false),jetMaterial);
  escort.add(underglow);
  const jets=[];
  for (const sx of sides) for(const sz of sides) {
    jets.push(new THREE.CylinderGeometry(.144,.082,1,16,1,true).translate(sx*.588,-.5,sz*.73));
  }
  const exhaust = new THREE.Mesh(mergeGeometries(jets,false),new THREE.MeshBasicMaterial({
    color:blue,transparent:true,opacity:.65,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
  }));
  exhaust.position.y=.174;
  escort.add(exhaust);

  const models = {hold,pump,radar,escort};
  zone.add(...Object.values(models));

  plate(dark,0,0,0,.252,.159,.343);
  plate(white,0,.057,0,.24,.097,.317);
  plate(graphite,0,.103,-.022,.19,.018,.217);
  plate(white,0,.115,-.048,.164,.017,.109);
  for(const s of sides) {
    // Layered lid, four captive screws and recessed cooling slots.
    for(const end of sides)bolt(s*.082,.124,end*.107,.009);
    for(let j=0;j<4;j++)panel(dark,s*.089,.101,-.083+j*.031,.012,.011,.014);
    plate(orange,s*.098,.045,-.147,.026,.054,.031);
  }
  plate(teal,0,.096,0,.076,.036,.281);
  plate(ice,0,-.015,-.176,.146,.036,.018);
  drum(graphite,0,-.039,.156,.071,.097,halfPi);
  hoop(blue,0,-.039,.209,.058,.007,0);
  drum(aqua,0,-.039,.217,.035,.03,halfPi);
  drum(ice,0,-.039,.233,.016,.01,halfPi);
  plate(graphite,0,-.036,.196,.154,.091,.027);
  drum(steel,0,-.039,.207,.064,.019,halfPi);
  drum(aqua,0,-.039,.224,.043,.018,halfPi);
  drum(ice,0,-.039,.236,.018,.009,halfPi);
  for (const s of sides) {
    plate(steel,s*.166,.01,0,.148,.076,.113);
    for(const end of sides) {
      strut(graphite,[s*.099,.027,end*.071],[s*.191,.033,end*.052],.014);
      part(stud,alloy,s*.174,.058,end*.04,.011,.014,.011);
      strut(dark,[s*.085,-.057,end*.109],[s*.111,-.105,end*.122],.009);
    }
    turned(white,s*.256,.029,0,[[.102,-.061],[.124,-.056],[.141,-.004],[.134,.038],[.121,.054],[.101,.048],[.097,.021],[.102,-.061]]);
    hoop(dark,s*.256,.043,0,.113,.014);
    hoop(aqua,s*.256,.082,0,.116,.008);
    hoop(blue,s*.256,-.029,0,.114,.008);
    drum(teal,s*.256,.033,0,.036,.061);
    drum(orange,s*.256,.069,0,.028,.031);
    plate(orange,s*.089,.044,.159,.043,.076,.042);
    hose(graphite,.009,[[s*.064,-.074,.118],[s*.134,-.134,.107],[s*.132,-.131,-.128],[s*.088,-.044,-.139]]);
    for(let i=0;i<5;i++) {
      const angle=i*tau/5;
      panel(steel,s*.256+Math.sin(angle)*.064,.034,Math.cos(angle)*.064,.034,.011,.081,.28,angle+.19);
    }
    // Rotor guard stays above the blades and the resilient lower lip.
    for(let i=0;i<4;i++) {
      const a=i*halfPi;
      strut(steel,[s*.256+Math.sin(a)*.033,.074,Math.cos(a)*.033],
        [s*.256+Math.sin(a)*.108,.074,Math.cos(a)*.108],.006);
      bolt(s*.256+Math.sin(a)*.125,.086,Math.cos(a)*.125,.007);
    }
  }
  const wing = finish();
  wing.name = 'Arc relay';
  scene.add(wing);
  const dronePoint = wing.position;
  box.dispose();
  tube.dispose();
  casing.dispose();
  stud.dispose();

  function floorRing(inner, outer, color, y) {
    const geometry = new THREE.RingGeometry(inner, outer, 160, 1, halfPi);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color,transparent:true,depthWrite:false,side:THREE.DoubleSide
    }));
    mesh.position.y = y;
    mesh.rotation.x = -halfPi;
    zone.add(mesh);
    return mesh;
  }
  const edge = floorRing(3.73,3.81,aqua,.055);
  const track = floorRing(3.46,3.63,dark,.06);
  track.material.opacity = .72;
  const meter = floorRing(3.47,3.62,ice,.068);
  const pulse = floorRing(3.73,3.78,aqua,.045);
  const pillarGeo = new THREE.CylinderGeometry(.023,.108,3.7,16,1,true);
  const vertexColors = [];
  const vertices = pillarGeo.attributes.position;
  for (let i=0; i<vertices.count; i++) {
    const fade = .5 - vertices.getY(i)/3.7;
    vertexColors.push(.18*fade,fade,.88*fade);
  }
  pillarGeo.setAttribute('color',new THREE.Float32BufferAttribute(vertexColors,3));
  const pillar = new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false
  }));
  pillar.position.y = 2.16;
  zone.add(pillar);

  let active = 'off';
  let lastProgress = 0;
  function set(kind) {
    active = kind;
    zone.visible = kind === 'advance' || Boolean(models[kind]);
    for (const [name, model] of Object.entries(models)) model.visible = name === kind;
    lastProgress = 0;
    escort.rotation.y = 0;
  }
  set('off');
  wing.visible = false;

  function update(time, x, z, progress, inside, playerX, playerZ, yaw, drone) {
    wing.visible = Boolean(drone);
    if (drone) {
      const right = 1.58 + .18*Math.sin(time*1.16);
      const front = 1.18 + .4*Math.sin(time*.68);
      dronePoint.set(playerX+right*Math.cos(yaw)-front*Math.sin(yaw),
        2.28+.087*Math.sin(time*3.2),playerZ-right*Math.sin(yaw)-front*Math.cos(yaw));
      wing.rotation.set(.052*Math.sin(time*1.64),yaw,.068*Math.cos(time*2.1),'YXZ');
    }
    if (!zone.visible) return;
    const previous = zone.position;
    if (active === 'escort') {
      const dx = x-previous.x, dz = z-previous.z;
      if (lastProgress > 0 && Math.hypot(dx,dz) > .00001) escort.rotation.y = Math.atan2(dx,dz);
      escort.position.y = .041*Math.sin(time*2.9);
      exhaust.scale.y=.123+.017*Math.sin(time*22)+(inside ? .049 : 0)+escort.position.y;
      underglow.position.y=-escort.position.y;
      jetMaterial.opacity=.48+.062*Math.sin(time*19)+(inside ? .19 : 0);
    } else if (active === 'radar') dish.rotation.y = time*.78 + progress*tau*5;
    else if (active === 'pump') valve.rotation.y = progress*tau*4;
    else {
      glyph.position.y = .835+.062*Math.sin(time*3.4);
      glyph.rotation.y = time*1.46;
    }
    zone.position.set(x,0,z);
    lastProgress = progress;
    const amount = THREE.MathUtils.clamp(progress,0,1);
    meter.geometry.setDrawRange(0, Math.round(amount*160)*6);
    edge.material.opacity = (inside ? .91 : .68)+.09*Math.cos(time*4.5);
    const scan = (time*.68)%1;
    pulse.scale.setScalar(.68+.3*scan);
    pulse.material.opacity = .52*Math.sin(Math.PI*scan);
    pillar.material.opacity = inside ? 0 : .43*THREE.MathUtils.smoothstep(Math.hypot(playerX-x,playerZ-z),3.8,8);
    pillar.visible = pillar.material.opacity > .01;
  }
  return {set,update,dronePoint};
}
