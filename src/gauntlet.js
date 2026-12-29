export function createGauntlet(THREE, mergeGeometries) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(67, 16 / 9, 0.05, 12);
  const mount = new THREE.Group();
  const housing = new THREE.Group();
  const cassette = new THREE.Group();
  const sleeve = new THREE.Group();
  const instrument = new THREE.Group();
  const hand = new THREE.Group();
  const bodies = Array.from({length:6}, () => new THREE.Group());
  const [tide, nova, aurora, arc, blade, carbine] = bodies;
  const capacities = [36,8,18,12,0,24];
  const hues = [0x29e8ff,0xff5823,0xb45cff,0x258dff,0x0cecff,0x42ffbd];
  const highlights = ['#99fcff','#ffca75','#e6c2ff','#9adfff','#9effff','#9bffdd'];
  scene.add(mount);
  mount.add(housing);
  housing.add(cassette, sleeve, instrument, hand, ...bodies);

  // Keep the sky and its highlights in world space as the camera turns.
  const daylight = new THREE.Group();
  const skylight = new THREE.HemisphereLight(0xc5e1f3, 0x77614f, .88);
  const sun = new THREE.DirectionalLight(0xffebcd, 2.1);
  sun.position.set(-3, 5, -4);
  const rim = new THREE.DirectionalLight(0xaddfff, 1.4);
  rim.position.set(4, 2, -1);
  daylight.add(skylight, sun, rim);
  scene.add(daylight);
  const climates = [
    [0xffebcd, 0xaddfff, 1], [0xffcc91, 0xc3eeff, 1.12],
    [0xb7fff4, 0x93d1ea, .86], [0x91bbff, 0x978aff, .6],
    [0x9bd8ed, 0xff9e63, .64], [0xff8c50, 0xffc484, .94],
  ];
  function lighting(yaw, pitch, zone, lightning, preview) {
    const [key, edge, level] = climates[zone] || climates[0];
    // The exhibit is Z-up. Light both flanks as the player turns it by hand.
    daylight.rotation.set(preview ? Math.PI/2 : -pitch,-yaw,0,'XYZ');
    scene.environmentRotation.copy(daylight.rotation);
    scene.environmentIntensity = preview ? 2.26 : 1.62*level + lightning*.66;
    sun.position.z = preview ? 3.1 : -4;
    rim.position.z = preview ? -4.3 : -1;
    sun.color.setHex(preview ? 0xffefda : key);
    rim.color.setHex(preview ? 0xaddefb : edge);
    sun.intensity = preview ? 3.92 : 2.1*level;
    rim.intensity = preview ? 4.4 : 1.4*level + lightning*3.1;
    skylight.intensity = preview ? 1.85 : 1.03*level + lightning;
  }

  // One tiled finish shared by all plates. The same scratches interrupt the
  // specular reflection, colour and surface normal, even at oblique angles.
  let state = 1709;
  function random() {
    state = (Math.imul(1664525,state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function surfaceMaps() {
    const n = 512;
    const tile = document.createElement('canvas');
    tile.width = tile.height = n;
    const paint = tile.getContext('2d');
    paint.fillStyle = '#a5a5a5';
    paint.fillRect(0,0,n,n);
    for (let i = 0; i < 470; i++) {
      const x = random()*n, y = random()*n;
      const r = 4 + random()**3*86;
      const stain = paint.createRadialGradient(x,y,0,x,y,r);
      stain.addColorStop(0, i%3 ? '#331d0c32' : '#fffced44');
      stain.addColorStop(1, 'transparent');
      paint.fillStyle = stain;
      paint.fillRect(x-r,y-r,2*r,2*r);
    }
    for (let i = 0; i < 1200; i++) {
      const x = random()*n, y = random()*n;
      const length = 1 + random()**5*79;
      const angle = Math.PI*(i%2 ? random() : .49+random()*.04);
      paint.lineWidth = .4+random()**4*2.2;
      paint.strokeStyle = i%4 ? '#ffefdbc5' : '#221613b3';
      paint.beginPath();
      paint.moveTo(x,y);
      paint.lineTo(x+Math.cos(angle)*length,y+Math.sin(angle)*length);
      paint.stroke();
    }
    const pixels = paint.getImageData(0,0,n,n).data;
    const normals = new Uint8ClampedArray(pixels.length);
    const grain = new Uint8ClampedArray(pixels.length);
    for (let i=0; i<pixels.length; i+=4) {
      const speck = random()**32;
      const noise = (random()-.5)*49 - speck*89;
      grain[i] = pixels[i]+noise;
      grain[i+1] = pixels[i+1]+noise;
      grain[i+2] = pixels[i+2]+noise;
      grain[i+3] = 255;
    }
    // Small beads of spray catch the sky in the normal and gloss maps.
    // A separate micro-normal breaks up the woven glove and wrist seals.
    const beads = new Float32Array(n*n);
    for (let bead=0;bead<450;bead++) {
      const cx=random()*n, cy=random()*n, r=1.25+random()**4*4.1;
      for(let y=Math.floor(cy-r);y<=cy+r;y++) {
        for(let x=Math.floor(cx-r);x<=cx+r;x++) {
          const h=1-((x-cx)**2+(y-cy)**2)/(r*r);
          if(h>0) beads[(y&(n-1))*n+(x&(n-1))]=Math.sqrt(h)*r;
        }
      }
    }
    const rough = new Uint8ClampedArray(pixels.length);
    const fabric = new Uint8ClampedArray(pixels.length);
    const mask = grain.length-1;
    for (let i=0; i<grain.length; i+=4) {
      const j=i/4, x=j%n, y=Math.floor(j/n);
      const sprayX=beads[(j-1)&(n*n-1)]-beads[(j+1)&(n*n-1)];
      const sprayY=beads[(j-n)&(n*n-1)]-beads[(j+n)&(n*n-1)];
      normals[i] = 128 + (grain[(i-4)&mask]-grain[(i+4)&mask])*.59 + sprayX*67;
      normals[i+1] = 128 + (grain[(i-4*n)&mask]-grain[(i+4*n)&mask])*.59 + sprayY*67;
      normals[i+2] = normals[i+3] = 255;
      rough[i+1] = beads[j]>0 ? 47 : 350-grain[i]*1.08;
      const turn = ((x+y)>>3) & 1;
      const thread = Math.PI/4*(turn ? x-y : x+y);
      fabric[i]=128+Math.sin(thread)*72;
      fabric[i+1]=128+Math.cos(thread)*72;
      fabric[i+2]=fabric[i+3]=255;
    }
    function texture(data) {
      const tex = new THREE.DataTexture(new Uint8Array(data.buffer), n, n);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    }
    return {map:texture(grain), roughnessMap:texture(rough), normalMap:texture(normals), fabric:texture(fabric)};
  }
  const {fabric,...finishMaps} = surfaceMaps();
  function surface(metalness, roughness, scale) {
    return new THREE.MeshStandardMaterial({vertexColors:true, metalness, roughness,
      normalScale:new THREE.Vector2(scale,scale), ...finishMaps});
  }
  const steel = surface(.73, .55, .31);
  const enamel = surface(.24, .63, .29);
  const rubber = surface(.08, .92, .16);
  rubber.normalMap=fabric;
  const current = {time:{value:0}, pulse:{value:0}, tint:{value:new THREE.Color()}, vertical:{value:false}};
  // All luminous inlays share one draw per moving group. Their travelling wave
  // runs along the equipment's own axis rather than in screen space.
  const energy = new THREE.ShaderMaterial({
    uniforms:current, vertexColors:true, toneMapped:false,
    vertexShader:`
      uniform vec3 tint;
      attribute float adaptive;
      varying vec3 lightColor, localPos, vNormal, toEye;
      void main(){
        lightColor = mix(color, tint, adaptive);
        localPos = position;
        vNormal = normalMatrix*normal;
        vec4 p = modelViewMatrix*vec4(position,1.);
        toEye = -p.xyz;
        gl_Position = projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float time, pulse;
      uniform bool vertical;
      varying vec3 lightColor, localPos, vNormal, toEye;
      void main(){
        float axis = vertical ? localPos.z : localPos.y;
        float face = abs(dot(normalize(vNormal), normalize(toEye)));
        float drift = axis*9. - time*4.2;
        float band = pow(max(0.,cos(drift*.58)),10.);
        float wave = .5+.5*sin(drift+localPos.x*5.3);
        float heat = .46+.32*face+.17*wave+.45*band+pulse*.46;
        vec3 light = lightColor*heat;
        if (vertical) {
          float thread = sin(localPos.x*324.+sin(drift*1.2)*3.+axis*43.-time*8.);
          light *= .90+.12*thread+.20*wave;
          light += vec3(.21,.6,.66)*band*max(0.,thread);
        }
        light += (.055*wave+.19*band+.10*pulse)*lightColor.gbr;
        gl_FragColor = vec4(light,1.);
        #include <colorspace_fragment>
      }`
  });
  const ink = 0x202932, glove = 0x42474a, gunmetal = 0x54626d, graphite = 0x818e93;
  const alloy = 0xb4c2c5, bone = 0xbdb8a3, orange = 0xf16a2b, copper = 0xce8951;
  const ice = 0xc2faff, teal = 0x12cbe8, amber = 0xffac50;
  const rust = 0xb33822, ivory = 0xd5d8d2, cobalt = 0x205fb8, indigo = 0x353451;
  const ember = 0xff5017, gold = 0xffda76, violet = 0xae5cff, lilac = 0xf9e5ff, blue = 0x149cff;
  const lens = 0x0b2730, seal = 0x283336;
  // Opaque, coated inspection glass keeps the PBR sky reflection without a
  // transmission render pass. Light is confined to the instruments behind it.
  const optical = new THREE.MeshPhysicalMaterial({vertexColors:true,metalness:.14,
    roughness:.13,clearcoat:1,clearcoatRoughness:.09,envMapIntensity:.55});
  const materials = new Map([[ice,energy], [teal,energy], [amber,energy], [bone,enamel], [orange,enamel], [glove,rubber], [ink,enamel],
    [rust,enamel], [ivory,enamel], [cobalt,enamel], [indigo,enamel], [ember,energy], [gold,energy], [violet,energy], [lilac,energy], [blue,energy], [lens,optical], [seal,rubber]]);
  const cube = new THREE.BoxGeometry();
  const spindle = new THREE.CylinderGeometry(1, 1, 1, 32);
  const button = new THREE.CylinderGeometry(1, 1, 1, 12);
  const hex = new THREE.CylinderGeometry(1, 1, 1, 6);
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  const batches = new Map();

  // Local +Y is the forward axis. Bevelled sections expose the top, sides and rear lip.
  function add(shape, color, x, y, z, w=1, h=1, d=1, rx=0, ry=0, rz=0) {
    transform.position.set(x, y, z);
    transform.rotation.set(rx, ry, rz);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    const geo = shape.index ? shape.toNonIndexed() : shape.clone();
    geo.applyMatrix4(transform.matrix);
    const {position,normal,uv} = geo.attributes;
    const mat = materials.get(color) || steel;
    const rgb = new Float32Array(position.count * 3);
    tint.setHex(color);
    const rimWear = shape.type==='ExtrudeGeometry' && (mat===steel || mat===enamel);
    for (let face=0; face<position.count; face+=3) {
      const nx = Math.abs(normal.getX(face)), ny = Math.abs(normal.getY(face)), nz = Math.abs(normal.getZ(face));
      const side = nx > nz && nx > ny;
      const end = ny > nz && ny >= nx;
      // The exposed bevel is scuffed to bare alloy more often than a flat panel.
      const slope = rimWear ? Math.abs(shape.attributes.normal.getZ(face)) : 0;
      const edge = slope>.15 && slope<.98;
      for (let i=face; i<face+3; i++) {
        const u = side ? position.getZ(i) : position.getX(i);
        const v = end ? position.getZ(i) : position.getY(i);
        uv.setXY(i,u*1.56,v*1.56);
        tint.toArray(rgb,i*3);
        if(edge) {
          const wear=.022+.099*(.5+.5*Math.sin(59*u+31*v+Math.sin(147*v)))**5;
          for(let c=0;c<3;c++) rgb[i*3+c]+=wear;
        }
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    if(mat===energy) {
      const adaptive=new Uint8Array(position.count);
      if(color===teal) adaptive.fill(1);
      geo.setAttribute('adaptive',new THREE.BufferAttribute(adaptive,1));
    }
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geo);
  }
  function finish(group) {
    for (const [mat, parts] of batches) {
      group.add(new THREE.Mesh(mergeGeometries(parts, false), mat));
      for (const geo of parts) geo.dispose();
    }
    batches.clear();
  }
  const box = add.bind(null, cube);
  function plate(color, x,y,z, w,h,d, cut, bevel, angle=0, yaw=0) {
    const b = Math.min(bevel, w*.18, h*.18, d*.32);
    const a = w/2-b, c=h/2-b, k=Math.min(cut, a*.96, c*.96);
    const outline = new THREE.Shape();
    outline.moveTo(-a+k,-c);
    outline.lineTo(a-k,-c);
    outline.quadraticCurveTo(a,-c,a,-c+k);
    outline.lineTo(a,c-k);
    outline.quadraticCurveTo(a,c,a-k,c);
    outline.lineTo(-a+k,c);
    outline.quadraticCurveTo(-a,c,-a,c-k);
    outline.lineTo(-a,-c+k);
    outline.quadraticCurveTo(-a,-c,-a+k,-c);
    outline.closePath();
    const section = new THREE.ExtrudeGeometry(outline, {curveSegments:k<.06 ? 2 : 4, depth:d-2*b, bevelThickness:b, bevelSize:b, bevelSegments:b<.012 ? 1 : 2});
    section.translate(0,0,b-d/2);
    add(section,color,x,y,z,1,1,1,angle,yaw);
    section.dispose();
  }
  function shell(color, x, y, z, w, h, d, cut=.055, bevel=.012) {
    plate(color,x,y,z,w,d,h,cut,bevel,-Math.PI/2);
  }
  function flank(color,side,x,y,z, length,height,depth) {
    plate(color,side*x,y,z,height,length,depth,.048,.009,0,Math.PI/2);
  }
  function rod(color, x, y, z, r, length) {
    add(spindle, color, x,y,z, r,length,r);
  }
  function ring(color, x,y,z, r,t, angle=Math.PI/2) {
    const section = new THREE.TorusGeometry(r,t,r<.03?4:6,r>.1?36:r<.03?12:20);
    add(section,color,x,y,z,1,1,1,angle);
    section.dispose();
  }
  function rivet(x,y,z,r=.019, angle=0) {
    const offset = angle+Math.PI/2;
    add(button, ink, x,y,z, r,.006,r, offset);
    add(button, graphite, x,y-.003*Math.sin(angle),z+.003*Math.cos(angle), r*.81,.006,r*.81, offset);
    ring(alloy,x,y-.005*Math.sin(angle),z+.005*Math.cos(angle),r*.71,.0016,angle);
    add(hex, ink, x,y-.006*Math.sin(angle),z+.006*Math.cos(angle), r*.42,.003,r*.42, offset);
  }
  function cord(color,r,points) {
    const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const jacket = new THREE.TubeGeometry(path,16,r,8,false);
    add(jacket,color,0,0,0);
    jacket.dispose();
  }
  // Machined tracks have a recessed bed, a pair of lips and actual end stops.
  // All their parts remain in the receiving body's existing material batches.
  function track(side,x,y,z,length,height) {
    flank(ink,side,x,y,z,length,height,.016);
    for(const edge of [-1,1]) {
      box(graphite,side*(x+.012),y,z+edge*height*.42,.014,length*.91,.009);
      box(gunmetal,side*(x+.013),y+edge*length*.44,z,.021,.026,height*.79);
    }
  }
  function inspection(side,x,y,z,length,height,accent) {
    flank(gunmetal,side,x,y,z,length+.036,height+.033,.018);
    flank(ink,side,x+.011,y,z,length+.013,height+.012,.013);
    flank(lens,side,x+.02,y,z,length,height,.008);
    // A small reticle and calibration marks sit on the protected outer face.
    box(accent,side*(x+.025),y-length*.29,z,.005,.017,height*.52);
    for(let i=0;i<3;i++) box(alloy,side*(x+.025),y+length*(.02+i*.19),z-height*.29,.005,.012,height*.12);
  }
  // The small, faceted light wells are visible when the exhibit turns around.
  function lightWell(x,y,z,r,shade) {
    const rimDepth=r*.09;
    rod(ink,x,y,z,r,rimDepth);
    ring(graphite,x,y+rimDepth,z,r*.91,r*.064);
    ring(shade,x,y+rimDepth,z,r*.74,r*.042);
    add(hex,copper,x,y+rimDepth*.72,z,r*.63,rimDepth,r*.63);
    add(hex,ink,x,y+rimDepth,z,r*.54,rimDepth,r*.54);
    add(hex,shade,x,y+rimDepth*1.19,z,r*.41,rimDepth,r*.41);
    add(hex,ice,x,y+rimDepth*1.36,z,r*.24,rimDepth,r*.24);
    for(let i=0;i<6;i++) {
      const angle=i*Math.PI/3;
      box(alloy,x+Math.sin(angle)*r*.79,y+rimDepth*1.34,z+Math.cos(angle)*r*.79,r*.099,rimDepth,r*.24,0,angle);
    }
  }
  function mantle(color,y,z,r) {
    shell(ink,0,y,z,r*2.14,.066,r*1.96,r*.72,.013);
    ring(graphite,0,y-.037,z,r*.77,r*.081);
    ring(copper,0,y-.051,z,r*.62,r*.031);
    ring(color,0,y-.046,z,r*.51,r*.027);
    add(hex,gunmetal,0,y-.035,z,r*.44,.027,r*.44);
    for(let i=-1;i<=1;i++) box(color,i*.284*r,y-.051,z,r*.109,.009,r*.46,0,.24);
    for(const s of [-1,1]) {
      for(const t of [-1,1]) rivet(s*r*.786,y-.034,z+t*r*.695,r*.079,Math.PI/2);
    }
  }

  // A soft halo behind bright details, with depth testing against the casing.
  const bloom = document.createElement('canvas');
  bloom.width = bloom.height = 128;
  const lightPaint = bloom.getContext('2d');
  const falloff = lightPaint.createRadialGradient(64,64,0,64,64,64);
  falloff.addColorStop(0,'#fff');
  falloff.addColorStop(.23,'#ffffff91');
  falloff.addColorStop(.55,'#ffffff26');
  falloff.addColorStop(1,'#ffffff00');
  lightPaint.fillStyle = falloff;
  lightPaint.fillRect(0,0,128,128);
  const glowMap = new THREE.CanvasTexture(bloom);
  function glow(group,color,x,y,z,size,opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color,opacity,
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
    sprite.position.set(x,y,z);
    sprite.scale.set(size,size,1);
    group.add(sprite);
    return sprite;
  }

  // A luminous core suspended in a nest of brushed, rolled collars.
  rod(ink,0,1.02,.058,.238,1.016);
  rod(gunmetal,0,1.436,.058,.259,.178);
  lightWell(0,1.532,.058,.225,teal);
  ring(graphite,0,1.476,.058,.246,.033);
  ring(orange,0,1.398,.058,.251,.019);
  ring(ink,0,1.342,.058,.257,.026);
  ring(teal,0,1.31,.058,.261,.012);
  ring(alloy,0,1.284,.058,.25,.017);
  rod(gunmetal,0,1.213,.058,.269,.11);
  ring(graphite,0,1.16,.058,.262,.021);
  rod(teal,0,.91,.058,.236,.471);
  for (let i=0;i<5;i++) {
    const y=.762+i*.083;
    rod(ink,0,y,.058,.262,.063);
    ring(i===4 ? copper : graphite,0,y,.058,.266,.016);
  }
  ring(gunmetal,0,.678,.058,.255,.052);
  for (const s of [-1,1]) {
    const x=s*.268;
    shell(ink,x,.817,.017,.16,.917,.335,.078);
    shell(gunmetal,x,1.01,.049,.149,.527,.344,.07);
    shell(orange,x,1.172,.049,.154,.067,.35,.072);
    shell(alloy,x,1.121,.049,.153,.012,.346,.073);
    shell(graphite,x,.807,.04,.143,.208,.355,.06);
    flank(ink,s,.347,.911,.053,.425,.212,.014);
    flank(orange,s,.355,.883,-.057,.36,.017,.009);
    for (let i=0;i<5;i++) {
      box(teal,s*.355,.779+.064*i,.053,.005,.014,.137,.24);
      box(graphite,s*.361,.757+.064*i,.053,.016,.025,.148,.24);
    }
    rivet(x,1.024,.222);
    cord(copper,.024,[[s*.25,.4,.216],[s*.248,.672,.254],[s*.21,.878,.261],[s*.172,1.11,.232]]);
    cord(glove,.017,[[s*.29,.4,.223],[s*.292,.677,.242],[s*.253,.884,.242],[s*.218,1.07,.201]]);
    for(const y of [.71,.754]) {
      shell(gunmetal,s*.26,y,.247,.104,.021,.084,.017,.004);
      box(alloy,s*.26,y,.291,.058,.024,.005);
    }
    shell(ink,s*.115,1.395,.313,.051,.175,.099,.024);
    plate(graphite,s*.115,1.395,.346,.054,.182,.052,.022,.009);
    plate(ice,s*.115,1.376,.373,.019,.079,.004,.009,.001);
  }
  shell(ink,0,.231,.006,.675,.804,.628,.25);
  shell(gunmetal,0,.469,.015,.722,.252,.645,.194,.028);
  shell(graphite,0,.482,.014,.739,.116,.659,.212);
  shell(ink,0,.391,.012,.732,.038,.654,.208);
  shell(orange,0,.406,.012,.739,.026,.665,.202,.005);
  shell(gunmetal,0,.096,.018,.715,.501,.649,.227,.026);
  plate(ink,0,.36,.336,.34,.65,.089,.122,.017);
  plate(graphite,0,.35,.373,.304,.604,.036,.091,.01);
  plate(gunmetal,0,.35,.388,.293,.59,.037,.085,.01);
  plate(ink,0,.377,.406,.17,.476,.017,.08,.005);
  plate(teal,0,.377,.415,.094,.435,.012,.044,.003);
  plate(ice,0,.376,.422,.027,.413,.006,.01,.002);
  for (let i=0;i<5;i++) {
    const y=.239+i*.069;
    shell(gunmetal,0,y,.415,.181,.029,.035,.017,.004);
    box(graphite,0,y-.008,.433,.139,.005,.002);
  }
  for (const s of [-1,1]) {
    const x=s*.335;
    shell(ink,x,.106,.048,.164,.5,.481,.08);
    shell(graphite,x,.138,.06,.17,.381,.45,.081);
    shell(orange,x,.296,.06,.176,.031,.453,.082,.004);
    shell(gunmetal,x,.102,.061,.18,.299,.457,.087);
    plate(ink,x,.132,.29,.094,.208,.02,.04,.004);
    for (let i=0;i<3;i++) box(i===0 ? amber : teal,x,.082+i*.05,.302,.058,.022,.006);
    plate(bone,s*.218,.248,.328,.136,.388,.046,.052,.009);
    rivet(s*.216,.362,.351);
    rivet(s*.216,.14,.351);
    cord(ink,.028,[[s*.332,.203,.162],[s*.436,.196,.174],[s*.448,-.023,.166],[s*.343,-.154,.125]]);
    ring(copper,s*.457,.095,.178,.027,.007);
    flank(graphite,s,.425,.077,.003,.335,.208,.016);
    flank(gunmetal,s,.434,.077,.003,.295,.173,.013);
    for(let i=0;i<4;i++) box(i===0 ? orange : ink,s*.442,-.013+i*.053,.004,.006,.029,.096,-.48);
    shell(orange,s*.46,.036,.173,.073,.038,.079,.037,.004);
    shell(alloy,s*.46,.066,.173,.077,.014,.081,.037,.003);
  }
  // The core is serviced through a captive breech slide. The pull stays inside
  // the wide wrist silhouette, with its front stop tied into the barrel yoke.
  for(const s of [-1,1]) {
    track(s,.365,.526,.031,.292,.092);
    flank(gunmetal,s,.386,.462,.032,.082,.084,.029);
    shell(ink,s*.424,.451,.058,.102,.105,.09,.025,.007);
    shell(graphite,s*.436,.451,.058,.091,.073,.085,.023,.006);
    box(orange,s*.484,.448,.058,.005,.034,.039);
    inspection(s,.358,1.064,.052,.13,.107,teal);
    // Broad cast webs carry the pressure collar back into the chamber.
    flank(gunmetal,s,.332,.624,-.043,.21,.189,.029);
    box(alloy,s*.351,.629,-.076,.012,.147,.018,.27);
    shell(ink,s*.225,.695,.287,.108,.141,.062,.029,.008);
    shell(graphite,s*.225,.695,.32,.092,.12,.021,.026,.004);
    for(let i=0;i<3;i++) box(ink,s*.225,.663+i*.032,.333,.061,.011,.007);
  }
  plate(ink,0,.626,.233,.229,.118,.03,.032,.006);
  plate(lens,0,.626,.251,.177,.077,.009,.025,.002);
  box(teal,-.055,.626,.258,.017,.027,.004);
  mantle(teal,-.167,-.026,.248);
  finish(tide);
  const ventLight = glow(tide,teal,0,1.29,.334,.43,.23);

  // A low ceramic bridge spans the two exposed induction rails. The light
  // travels along the rails using the same local-space shader as the cuff.
  const marine=0x13635f;
  materials.set(marine,enamel);
  shell(ink,0,.28,.014,.69,.94,.594,.155,.023);
  shell(marine,0,.08,.034,.75,.415,.622,.15,.026);
  shell(ivory,0,.451,.04,.787,.356,.633,.126,.024);
  shell(ink,0,.633,.04,.774,.039,.612,.115);
  shell(orange,0,.656,.04,.75,.016,.598,.11,.004);
  mantle(teal,-.164,-.018,.254);
  rod(ink,0,1.116,.108,.169,.999);
  rod(teal,0,1.044,.108,.172,.736);
  for(let i=0;i<7;i++) {
    const y=.748+.102*i;
    rod(i%3 ? graphite : marine,0,y,.108,.194,.043);
    ring(ink,0,y+.021,.108,.19,.012);
  }
  rod(marine,0,1.511,.108,.212,.22);
  ring(copper,0,1.453,.108,.207,.014);
  ring(ivory,0,1.564,.108,.212,.026);
  lightWell(0,1.622,.108,.194,teal);
  for(const side of [-1,1]) {
    const x=side*.262;
    shell(ink,x,1.008,.068,.168,.864,.338,.044);
    shell(ivory,x,1.02,.106,.178,.798,.328,.057,.014);
    shell(marine,x,1.36,.105,.19,.181,.351,.052);
    track(side,.35,.955,.115,.512,.176);
    for(let i=0;i<5;i++) {
      box(teal,side*.362,.805+i*.072,.111,.009,.033,.092,-.32);
      box(graphite,side*.37,.827+i*.072,.117,.012,.019,.121,-.32);
    }
    plate(ink,x,.975,.276,.119,.558,.024,.032,.007);
    plate(teal,x,.975,.29,.042,.476,.008,.02,.002);
    for(const y of [.74,1.209,1.373]) rivet(x,y,.292,.016);
    flank(marine,side,.381,.21,.035,.507,.39,.071);
    inspection(side,.421,.257,.067,.301,.144,teal);
    for(let i=0;i<3;i++) box(i===0 ? orange : alloy,side*.424,.08+i*.052,-.109,.019,.03,.074,-.41);
    cord(copper,.019,[[side*.278,.144,.281],[side*.333,.226,.33],[side*.306,.428,.368],[side*.291,.549,.343]]);
  }
  plate(marine,0,.354,.348,.45,.635,.071,.08,.014);
  plate(ink,0,.353,.393,.39,.523,.036,.07,.009);
  plate(lens,0,.353,.413,.335,.464,.014,.056,.004);
  for(let i=0;i<5;i++) box(i===4 ? amber : teal,0,.202+i*.074,.423,.198-.026*i,.027,.008);
  for(const side of [-1,1]) {
    shell(gunmetal,side*.113,1.471,.343,.055,.128,.135,.019,.007);
    box(teal,side*.113,1.406,.379,.024,.006,.042);
  }
  finish(carbine);
  const induction = glow(carbine,0x50ffbf,0,1.09,.29,.396,.24);

  // The star floats inside a split pair of ceramic shoulders. The inner and
  // outer orbits precess on different axes, independently of the carrier.
  shell(ink,0,.361,-.002,1.08,1.033,.73,.27,.032);
  shell(rust,0,.152,.042,1.175,.479,.68,.264,.03);
  shell(gunmetal,0,.193,.038,1.185,.36,.69,.24,.022);
  shell(orange,0,.435,.027,1.105,.046,.72,.24,.008);
  shell(graphite,0,.494,.025,1.094,.042,.704,.229,.008);
  rod(ink,0,1.003,-.061,.346,1.245);
  rod(graphite,0,1.46,-.061,.322,.43);
  ring(orange,0,1.548,-.061,.33,.037);
  ring(ember,0,1.616,-.061,.333,.019);
  ring(gunmetal,0,1.664,-.061,.322,.032);
  lightWell(0,1.675,-.061,.285,ember);
  mantle(ember,-.16,-.044,.257);
  for (let i=0;i<5;i++) {
    const y=.454+i*.063;
    plate(ink,0,y,.36,.387,.056,.064,.023,.009);
    box(ember,0,y,.393,.257,.016,.006);
  }
  for (const s of [-1,1]) {
    const x=s*.505;
    shell(ink,x,.718,.06,.414,1.39,.68,.17,.032);
    shell(orange,x,.963,.058,.448,.688,.707,.182,.028);
    shell(rust,x,.859,.064,.467,.449,.716,.177,.028);
    shell(gunmetal,x,1.304,.06,.423,.101,.72,.177,.016);
    shell(alloy,x,1.375,.06,.367,.034,.661,.155,.006);
    shell(gunmetal,x,1.447,.056,.341,.134,.605,.142,.022);
    // Raised side shields step down in three layers around the thermal lattice.
    flank(ink,s,.735,.87,.053,.468,.474,.05);
    flank(rust,s,.763,.87,.053,.43,.446,.041);
    flank(gunmetal,s,.781,.87,.067,.378,.339,.023);
    flank(ember,s,.793,.874,.057,.293,.247,.008);
    for(let i=0;i<6;i++) {
      const z=-.069+i*.051;
      box(ink,s*.801,.87,z,.028,.322,.027,0,0,.015);
      box(copper,s*.817,.87,z+.011,.007,.282,.005);
    }
    for(const edge of [-1,1]) {
      flank(alloy,s,.721,.88+edge*.276,.044,.035,.42,.036);
      flank(gunmetal,s,.748,.88+edge*.246,.044,.059,.396,.047);
    }
    flank(graphite,s,.737,.342,.051,.375,.376,.025);
    flank(ink,s,.752,.342,.051,.352,.36,.019);
    flank(rust,s,.767,.34,.05,.258,.283,.025);
    for(let i=0;i<3;i++) box(i===1 ? bone : orange,s*.783,.269+i*.066,.051,.011,.04,.211,.37);
    shell(ink,x,1.51,.056,.263,.029,.399,.076,.007);
    for(let i=0;i<4;i++) {
      const z=-.05+i*.073;
      box(ember,x,1.527,z,.181,.011,.018);
      box(graphite,x,1.532,z-.026,.201,.021,.026);
    }
    plate(ink,x,.931,.425,.232,.536,.039,.065,.01);
    plate(ember,x,.943,.446,.182,.466,.013,.055,.003);
    for (let i=0;i<6;i++) {
      const y=.75+i*.074;
      plate(gunmetal,x,y,.455,.218,.054,.039,.011,.008,-.22);
      box(alloy,x,y-.017,.474,.178,.005,.003);
    }
    shell(gunmetal,x,.354,.069,.47,.51,.715,.169,.03);
    shell(graphite,x,.119,.069,.468,.068,.712,.187,.01);
    shell(rust,x,.041,.076,.452,.101,.702,.174,.02);
    plate(orange,x,.362,.419,.351,.451,.055,.064,.016);
    plate(ink,x,.373,.448,.215,.297,.035,.053,.009);
    plate(gunmetal,x,.373,.466,.202,.283,.025,.046,.008);
    for (let i=0;i<3;i++) {
      const y=.299+i*.077;
      plate(ink,x,y,.481,.148,.061,.013,.018,.003);
      plate(i===2 ? gold : ember,x,y,.489,.118,.031,.01,.009,.002);
    }
    for (const side of [-1,1]) rivet(x+.116*side,.182,.45,.021);
    cord(copper,.039,[[s*.3,-.19,.14],[s*.401,-.156,.291],[s*.41,-.04,.362],[s*.41,.132,.354]]);
    cord(glove,.055,[[s*.284,-.2,.095],[s*.56,-.176,.166],[s*.613,-.03,.196],[s*.605,.181,.226]]);
    for (let i=0;i<3;i++) ring(i===1 ? orange : graphite,s*.605,-.048+i*.047,.192+i*.009,.059,.017);
    plate(copper,s*.365,.954,.393,.066,.788,.045,.026,.012);
    plate(ember,s*.34,.974,.411,.021,.749,.014,.008,.003);
    for(let i=0;i<4;i++) box(i===0 ? gold : copper,s*.664,.834+i*.074,.427,.036,.023,.011,0,0,.45);
  }
  // Sealed coolant couplings feed a twin-wall thermal jacket. The rear release
  // and the small pressure sight glass remain clear of the precessing star.
  for(const s of [-1,1]) {
    inspection(s,.788,.386,.119,.158,.115,amber);
    track(s,.786,.379,-.143,.245,.065);
    flank(graphite,s,.805,.337,-.143,.082,.078,.019);
    box(orange,s*.82,.337,-.143,.009,.032,.045);
    shell(ink,s*.502,.605,.458,.277,.135,.081,.033,.009);
    plate(gunmetal,s*.502,.607,.504,.243,.103,.024,.031,.006);
    plate(lens,s*.502,.607,.52,.179,.057,.009,.019,.002);
    box(amber,s*.443,.607,.526,.021,.024,.004);
    // A non-luminous heat shield breaks the shoulders into a cast frame and a
    // replaceable ceramic skin; the ribs continue around the rear fold.
    for(const y of [.579,1.19]) {
      flank(gunmetal,s,.731,y,.045,.079,.492,.034);
      flank(alloy,s,.752,y,.045,.027,.39,.012);
    }
    cord(ink,.022,[[s*.693,.094,-.091],[s*.753,.156,-.092],[s*.751,.238,-.092]]);
    flank(copper,s,.777,.168,-.09,.071,.059,.025);
    shell(gunmetal,s*.334,.699,.093,.073,.118,.425,.027,.008);
    box(copper,s*.335,.687,.312,.055,.046,.014);
  }
  finish(nova);
  const orbit = new THREE.Group();
  nova.add(orbit);
  orbit.position.set(0,1.208,.481);
  const core = new THREE.Mesh(new THREE.SphereGeometry(.224,36,26),new THREE.ShaderMaterial({
    toneMapped:false,
    uniforms:{phase:{value:0}},
    vertexShader:`
      varying vec3 loc;
      varying vec3 viewNormal;
      varying vec3 eye;
      void main(){
        loc = normalize(position);
        viewNormal = normalMatrix*normal;
        vec4 p = modelViewMatrix*vec4(position,1.);
        eye = -p.xyz;
        gl_Position = projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float phase;
      varying vec3 loc;
      varying vec3 viewNormal;
      varying vec3 eye;
      void main(){
        vec3 p = 3.2*loc;
        for (int i=0;i<4;i++) {
          p += .59*cos(p.zxy*1.78 + phase*vec3(1.,-.73,.32));
        }
        float rays = pow(abs(cos(p.x-p.z+phase)),6.);
        float wisps = sin(7.*p.x-3.*phase)*sin(5.*p.y+phase)*sin(6.*p.z);
        float rim = 1.-max(0.,dot(normalize(viewNormal),normalize(eye)));
        float heat = .37+.23*cos(2.3*p.y)+.43*rays+.64*rim+.19*wisps;
        vec3 hot = mix(vec3(1.,.027,.004),vec3(1.,.119,.006),heat);
        hot += smoothstep(.4,.98,heat)*vec3(.23,.59,.076);
        hot += smoothstep(.93,1.13,heat)*vec3(.42,.47,.85);
        gl_FragColor = vec4(hot,1.);
        #include <colorspace_fragment>
      }`
  }));
  orbit.add(core);
  const corona = glow(orbit,ember,0,-.08,0,1.26,.74);
  const orbits = [];
  for (let j=0;j<2;j++) {
    const band = new THREE.Group();
    orbits.push(band);
    orbit.add(band);
    const radius = .315+.07*j;
    ring(j ? ember : gold,0,0,0,radius,.007);
    for (let i=0;i<3;i++) {
      const start = 2*Math.PI*i/3;
      for (const [color,dr,r,arcLength] of [[gunmetal,.002,.026,1.15],[copper,.007,.03,.16],[gold,.033,.006,.76]]) {
        const part = new THREE.TorusGeometry(radius+dr,r,7,18,arcLength);
        add(part,color,0,0,0,1,1,1,Math.PI/2,0,start);
        part.dispose();
      }
    }
    finish(band);
  }

  // Two faceted light guides and a counter-wound stream suspended in their gap.
  shell(indigo,0,.236,.024,.674,.765,.605,.19,.021);
  shell(ink,0,.424,.01,.719,.328,.639,.21,.02);
  shell(ivory,0,.474,.007,.731,.173,.633,.2,.019);
  shell(copper,0,.401,.007,.734,.026,.642,.204,.006);
  mantle(violet,-.145,-.009,.233);
  shell(gunmetal,0,.819,-.044,.418,1.123,.394,.095,.017);
  plate(indigo,0,1.307,.083,.359,1.628,.142,.092,.021);
  plate(ink,0,1.307,.145,.23,1.699,.097,.075,.016);
  plate(violet,0,1.325,.196,.075,1.575,.01,.034,.003);
  for (const s of [-1,1]) {
    const x = s*.307;
    shell(gunmetal,x,1.123,.123,.22,1.862,.376,.102,.017);
    shell(indigo,x,1.342,.143,.233,1.192,.368,.104,.017);
    shell(ivory,x,1.952,.19,.229,.389,.406,.1,.021);
    shell(ink,x,2.177,.204,.195,.16,.399,.092,.014);
    lightWell(x,2.259,.229,.088,violet);
    shell(violet,x,2.124,.201,.215,.029,.415,.092,.004);
    plate(alloy,x,1.921,.404,.144,.306,.036,.033,.009);
    plate(ink,x,1.944,.424,.057,.22,.014,.02,.003);
    plate(lilac,x,1.944,.432,.018,.184,.004,.007,.001);
    shell(indigo,x,.339,.198,.246,.903,.404,.099,.016);
    plate(ink,x,.313,.386,.262,.854,.092,.091,.015);
    plate(ivory,x,.282,.446,.241,.761,.072,.092,.013);
    plate(indigo,x,.285,.482,.176,.594,.023,.083,.006);
    plate(violet,x,.285,.495,.081,.487,.009,.04,.002);
    plate(lilac,x,.285,.502,.027,.42,.005,.012,.001);
    for(let i=0;i<5;i++) {
      const y=.127+i*.077;
      box(i===2 ? copper : graphite,x,y,.507,.143,.024,.013,0,0,-.33*s);
      box(alloy,x,y-.009,.514,.12,.004,.003,0,0,-.33*s);
    }
    for (const y of [-.033,.598]) rivet(x,y,.485,.022);
    for (let i=0;i<3;i++) shell(i===1 ? copper : graphite,x,.696+i*.048,.219,.251,.031,.441,.123,.006);
    add(hex,violet,x,1.271,.358,.104,1.069,.122);
    add(hex,indigo,x,1.267,.362,.108,.733,.116,0,Math.PI/6);
    for (let i=0;i<7;i++) {
      const y=.878+i*.134;
      ring(i%3 ? copper : graphite,x,y,.358,.119,.018);
      ring(lilac,x,y+.027,.358,.116,.006);
      box(indigo,x+s*.122,y,.135,.016,.048,.233,.235);
      box(violet,x+s*.132,y,.135,.006,.019,.16,.235);
      box(copper,x+s*.15,y,.274,.008,.045,.025,.22);
    }
    cord(copper,.018,[[s*.366,-.167,.146],[s*.442,-.039,.273],[s*.454,.416,.248],[s*.38,.726,.26]]);
    cord(ink,.027,[[s*.36,-.172,.123],[s*.457,-.024,.185],[s*.462,.419,.192],[s*.381,.738,.217]]);
    plate(ivory,x+s*.124,1.298,.243,.062,1.26,.079,.028,.01);
    flank(indigo,s,.437,.323,.166,.71,.227,.034);
    for(const y of [.103,.46]) {
      flank(ink,s,.46,y,.213,.087,.193,.103);
      flank(ivory,s,.508,y,.213,.059,.16,.019);
      flank(copper,s,.52,y,.213,.021,.142,.006);
    }
    shell(copper,s*.37,-.134,.123,.119,.085,.149,.04,.011);
    shell(gunmetal,s*.376,-.183,.123,.135,.046,.163,.039,.009);
    glow(aurora,violet,x,1.239,.486,.53,.43);
  }
  // Coil packs have individual dielectric saddles and a continuous structural
  // return rail below them. Nothing bridges the animated field in the gap.
  for(const s of [-1,1]) {
    track(s,.454,.44,.004,.35,.088);
    flank(copper,s,.474,.347,.004,.071,.061,.021);
    inspection(s,.454,.23,.208,.168,.112,violet);
    for(const y of [.907,1.309,1.711]) {
      shell(ink,s*.307,y,.018,.245,.058,.317,.05,.009);
      flank(ivory,s,.438,y,.026,.052,.211,.027);
      box(copper,s*.458,y,.026,.009,.026,.132);
    }
    flank(gunmetal,s,.425,1.355,-.084,1.3,.082,.031);
    flank(alloy,s,.443,1.356,-.107,1.19,.014,.012);
    shell(ink,s*.307,1.788,.453,.143,.129,.028,.032,.006);
    plate(lens,s*.307,1.788,.471,.102,.083,.01,.023,.002);
    box(violet,s*.307,1.788,.478,.028,.017,.004);
    cord(ink,.015,[[s*.45,.561,-.014],[s*.465,.675,.01],[s*.443,.816,.05]]);
  }
  finish(aurora);
  const helix = new THREE.Group();
  helix.position.set(0,.65,.336);
  aurora.add(helix);
  for (let strand=0;strand<2;strand++) {
    const path = [];
    for(let i=0;i<=42;i++) {
      const t=i/42;
      const angle=18.8*t+Math.PI*strand;
      const radius=.138*Math.sin(t*Math.PI)**.58;
      path.push(new THREE.Vector3(radius*Math.cos(angle),1.56*t,radius*Math.sin(angle)));
    }
    const tube=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),84,.017,6,false);
    add(tube,strand ? lilac : violet,0,0,0);
    tube.dispose();
  }
  rod(violet,0,.788,0,.032,1.6);
  finish(helix);
  const surge = glow(aurora,violet,0,1,.401,.64,.78);

  // Short, single-hand form with a cobalt porcelain cap and an exposed arc cell.
  shell(ink,0,-.028,-.048,.331,.278,.495,.1,.018);
  shell(cobalt,0,.433,.181,.378,1.145,.407,.12,.025);
  shell(ivory,0,.611,.199,.402,.806,.397,.124,.018);
  shell(ink,0,.854,.195,.419,.167,.431,.128,.013);
  shell(blue,0,.893,.195,.424,.037,.434,.131,.008);
  shell(gunmetal,0,1.04,.196,.37,.208,.404,.113,.016);
  lightWell(0,1.147,.194,.16,blue);
  shell(copper,0,-.018,-.273,.35,.297,.036,.025,.007);
  shell(gunmetal,0,-.021,-.305,.366,.309,.047,.033,.009);
  shell(cobalt,0,-.023,-.331,.309,.277,.035,.028,.007);
  plate(ink,0,.523,.382,.242,.736,.082,.092,.017);
  plate(graphite,0,.502,.426,.209,.738,.049,.098,.012);
  plate(blue,0,.51,.449,.131,.635,.025,.063,.006);
  plate(ice,0,.53,.464,.059,.557,.012,.029,.003);
  for (let i=0;i<4;i++) {
    const y=.185+.121*i;
    shell(cobalt,0,y,.448,.204,.056,.079,.031,.008);
    box(i===3 ? copper : graphite,0,y-.025,.487,.159,.021,.009);
    box(ice,0,y-.029,.493,.078,.006,.004);
  }
  plate(ink,0,.049,.383,.166,.164,.023,.061,.006);
  plate(graphite,0,.049,.397,.141,.151,.017,.057,.004);
  for(let i=0;i<3;i++) box(i===2?ice:blue,0,.021+i*.032,.408,.074,.012,.006);
  for (const s of [-1,1]) {
    const x=s*.184;
    plate(ink,x,.46,.326,.079,.74,.1,.029,.017);
    plate(cobalt,x,.511,.37,.091,.615,.083,.034,.011);
    plate(blue,x,.581,.414,.042,.359,.014,.019,.002);
    for(let i=0;i<5;i++) {
      const y=.359+i*.08;
      box(ink,s*.206,y,.179,.013,.045,.159,.29);
      box(blue,s*.214,y,.179,.008,.012,.117,.29);
    }
    flank(graphite,s,.166,-.031,-.153,.249,.192,.017);
    flank(cobalt,s,.177,-.031,-.153,.222,.161,.015);
    for(let i=0;i<4;i++) box(ink,s*.187,-.1+i*.045,-.153,.011,.019,.115,-.45);
    flank(cobalt,s,.249,.008,.183,.17,.229,.017);
    flank(ink,s,.26,.008,.183,.112,.164,.011);
    for(const z of [.144,.183,.222]) box(blue,s*.266,.008,z,.006,.081,.015);
    shell(gunmetal,s*.136,1.036,.417,.108,.191,.113,.042,.01);
    plate(ice,s*.136,1.016,.475,.039,.081,.008,.011,.002);
    rivet(x,.261,.414,.022);
    shell(gunmetal,s*.187,.008,.181,.113,.245,.345,.051,.014);
    shell(copper,s*.187,.072,.183,.12,.052,.343,.053,.009);
    ring(copper,s*.136,.937,.417,.04,.009);
    rod(blue,s*.136,.935,.417,.031,.02);
  }
  // A separate trigger guard exposes the grip's undercut. It is one continuous
  // forged loop, with its rear root buried in the palm web and front in the rail.
  const triggerGuard=new THREE.TorusGeometry(.124,.021,6,24);
  add(triggerGuard,gunmetal,0,.232,-.145,.92,1.16,1,0,Math.PI/2);
  triggerGuard.dispose();
  const triggerCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,.205,-.021),new THREE.Vector3(0,.212,-.084),new THREE.Vector3(0,.191,-.133)]);
  const triggerShape=new THREE.TubeGeometry(triggerCurve,7,.013,6,false);
  add(triggerShape,ink,0,0,0);triggerShape.dispose();
  shell(gunmetal,0,.329,-.035,.132,.087,.106,.031,.009);
  shell(ink,0,.383,-.058,.161,.094,.069,.025,.007);
  for(let i=0;i<3;i++) box(graphite,0,.351+i*.031,-.097,.142,.013,.012);
  for(const s of [-1,1]) {
    track(s,.205,.748,.212,.232,.071);
    flank(gunmetal,s,.223,.687,.211,.069,.081,.019);
    for(let i=0;i<3;i++) box(ink,s*.236,.665+i*.022,.211,.005,.008,.052);
    inspection(s,.216,.277,.266,.117,.068,blue);
    flank(ink,s,.209,.125,.01,.094,.054,.019);
    box(copper,s*.223,.125,.01,.011,.047,.026);
    flank(gunmetal,s,.207,-.062,-.265,.083,.028,.013);
    box(orange,s*.219,-.064,-.264,.005,.032,.016);
  }
  finish(arc);
  const cell = glow(arc,blue,0,.675,.482,.457,.5);

  // Each grip gets its own anatomy: the sidearm's index enters the guard, while
  // all four fingers curl around the narrower, cylindrical rescue-blade handle.
  // Rounded phalanges overlap only at their joints and terminate on the grip.
  const pistolHand=new THREE.Group(),bladeHand=new THREE.Group();
  hand.add(pistolHand,bladeHand);
  const pad = new THREE.SphereGeometry(1,16,10);
  const fingerAxis=new THREE.Vector3(0,1,0);
  function phalanx(color,a,b,r) {
    const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b);
    const direction=to.clone().sub(from),length=direction.length();
    const turn=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(fingerAxis,direction.normalize()));
    const shape=new THREE.CapsuleGeometry(r,length,3,10);
    const middle=from.add(to).multiplyScalar(.5);
    add(shape,color,middle.x,middle.y,middle.z,1,1,1,turn.x,turn.y,turn.z);
    shape.dispose();
  }
  function makeHand(group,bladeGrip) {
    const palmY=bladeGrip ? -.158 : -.174;
    add(pad,seal,.035,palmY,-.142,.188,.117,.213,.08,-.07,.12);
    add(pad,glove,.031,palmY-.018,-.132,.176,.108,.201,.08,-.07,.12);
    // The heel tapers into a soft wrist gasket rather than another round knuckle.
    shell(seal,.018,-.285,-.176,.347,.16,.303,.13,.013);
    shell(glove,.018,-.324,-.176,.355,.029,.311,.13,.006);
    for(let i=0;i<4;i++) {
      const z=.017-i*.095,small=1-i*.055;
      const points=bladeGrip
        ? [[-.127,-.112,z],[-.181,-.014,z],[-.143,.097,z-.006],[-.046,.139,z-.009],[.057,.127,z-.014]]
        : i===0
          ? [[-.151,-.129,.025],[-.213,-.011,.021],[-.192,.131,-.002],[-.115,.222,-.042],[-.016,.224,-.08]]
          : [[-.151,-.128,z],[-.218,-.021,z],[-.198,.101,z-.003],[-.109,.152,z-.008],[.019,.15,z-.012]];
      for(let j=0;j<points.length-1;j++) phalanx(glove,points[j],points[j+1],(.046-j*.003)*small);
      const knuckleX=bladeGrip ? -.211 : -.247;
      flank(gunmetal,-1,-knuckleX,-.018,z,.077*small,.067*small,.023);
      flank(ink,-1,-knuckleX+.014,-.015,z,.049*small,.047*small,.009);
      if(i===0) box(orange,knuckleX-.02,-.027,z,.004,.019,.025);
      for(const y of [-.043,.014]) box(seal,knuckleX-.019,y,z,.005,.009,.055*small);
    }
    const thumb=bladeGrip
      ? [[.138,-.176,-.052],[.187,-.082,.023],[.155,.045,.065],[.079,.123,.06]]
      : [[.143,-.18,-.127],[.211,-.081,-.081],[.215,.043,-.077],[.172,.116,-.091]];
    for(let i=0;i<thumb.length-1;i++) phalanx(glove,thumb[i],thumb[i+1],.053-i*.006);
    // A split metacarpal shell sits on the back of the hand; the thumb has a
    // separate saddle so its web can close without clipping the receiver.
    for(const s of [-1,1]) {
      plate(ink,.025+s*.074,palmY-.109,-.12,.129,.233,.037,.04,.008,Math.PI/2);
      plate(s===1 ? gunmetal : bone,.025+s*.074,palmY-.13,-.12,.111,.206,.015,.034,.004,Math.PI/2);
      box(graphite,.025+s*.074,palmY-.14,-.18,.076,.005,.018);
    }
    plate(orange,.025,palmY-.133,-.031,.032,.029,.013,.009,.003,Math.PI/2);
    flank(gunmetal,1,bladeGrip ? .208 : .245,-.061,bladeGrip ? .02 : -.079,.099,.071,.018);
    for(let i=0;i<3;i++) box(seal,.018,-.366,-.085-i*.073,.25,.013,.017);
    box(teal,.027,palmY-.145,-.181,.037,.004,.008);
    finish(group);
  }
  makeHand(pistolHand,false);
  makeHand(bladeHand,true);
  pad.dispose();

  // The blade follows a curved spine with a separate cutting light and metallic back.
  function edgeX(t) { return .114*t-.409*t*t; }
  function widthAt(t) { return .208*(1-.45*t)*(1-t**6); }
  function ribbon(color,left,right,lift,depth) {
    const outline = new THREE.Shape();
    for(let i=0;i<=40;i++) {
      const t=i/40;
      const x=edgeX(t)+left*widthAt(t);
      if(i===0) outline.moveTo(x,.262);
      else outline.lineTo(x,.262+1.804*t);
    }
    for(let i=39;i>=0;i--) {
      const t=i/40;
      outline.lineTo(edgeX(t)+right*widthAt(t),.262+1.804*t);
    }
    outline.closePath();
    const shape = new THREE.ExtrudeGeometry(outline,{bevelEnabled:false,depth});
    add(shape,color,0,lift+depth*.5,0,1,1,1,Math.PI/2);
    shape.dispose();
  }
  ribbon(gunmetal,-.59,.51,0,.076);
  ribbon(graphite,-.66,-.31,0,.08);
  ribbon(blue,-.72,.12,0,.085);
  ribbon(teal,-.692,-.24,0,.09);
  ribbon(ice,-.65,-.42,0,.095);
  ribbon(gunmetal,-.226,.398,0,.094);
  ribbon(ink,-.036,.28,0,.096);
  ribbon(teal,-.152,-.071,0,.095);
  ribbon(alloy,.369,.519,0,.095);
  for(let i=0;i<16;i++) {
    const t=.08+.045*i;
    const w=widthAt(t), x=edgeX(t), z=.262+1.804*t;
    for(const side of [-1,1]) {
      box(i%4===0 ? copper : alloy,x+.159*w,side*.051,z,w*.304,.009,.013,0,-.42+.34*t);
      box(i%4===0 ? ice : teal,x+.059*w,side*.05,z+.023,w*.096,.006,.024,0,.087-.423*t);
    }
  }
  add(spindle,glove,0,0,-.046,.105,.809,.105,Math.PI/2);
  for(let i=0;i<5;i++) ring(i===4 ? copper : ink,0,0,-.352+i*.119,.108,.015,0);
  for(let i=0;i<8;i++) {
    const theta=i*Math.PI/4;
    box(i%2 ? gunmetal : ink,.104*Math.cos(theta),.104*Math.sin(theta),-.108,.013,.034,.538,0,0,theta);
  }
  add(spindle,graphite,0,0,-.426,.12,.083,.12,Math.PI/2);
  ring(copper,0,0,-.399,.119,.007,0);
  ring(teal,0,0,-.439,.12,.008,0);
  add(hex,ink,0,0,-.477,.099,.026,.099,Math.PI/2);
  add(hex,teal,0,0,-.493,.062,.007,.062,Math.PI/2);
  plate(gunmetal,0,0,.207,.423,.292,.141,.084,.019);
  plate(teal,0,0,.296,.448,.276,.045,.089,.009);
  plate(graphite,0,0,.347,.475,.296,.078,.086,.016);
  plate(ink,0,0,.395,.378,.227,.056,.075,.011);
  for(const s of [-1,1]) {
    shell(gunmetal,s*.185,0,.377,.12,.274,.236,.051,.017);
    shell(orange,s*.188,0,.409,.122,.193,.247,.056,.015);
    plate(alloy,s*.188,0,.538,.094,.181,.024,.041,.006);
    rivet(s*.184,0,.553,.022);
    shell(graphite,s*.188,-.134,.391,.106,.044,.188,.036,.009);
    shell(ink,s*.188,-.154,.391,.082,.019,.154,.028,.005);
    for(let i=0;i<3;i++) box(i===1 ? ice : teal,s*.188,-.165,.357+i*.036,.041,.009,.015);
    rivet(s*.188,-.158,.451,.013,Math.PI/2);
  }
  lightWell(0,.147,.308,.115,teal);
  rod(ink,0,-.143,.301,.127,.073);
  ring(copper,0,-.182,.301,.104,.014);
  ring(teal,0,-.196,.301,.085,.009);
  rod(gunmetal,0,-.178,.301,.071,.026);
  for(let i=0;i<14;i++) {
    const angle=i*Math.PI/7;
    box(i%2===0 ? graphite : alloy,Math.sin(angle)*.112,-.191,.301+Math.cos(angle)*.112,.018,.009,.035,0,angle);
  }
  for(let i=-1;i<=1;i++) box(i===0 ? ice : teal,i*.031,-.194,.301,.011,.009,.077);
  // The hilt is a pressure-sealed rescue tool: an insulated root socket,
  // short lateral guards, a thumb interlock and a removable pommel cell.
  const guardOutline=new THREE.Shape();
  for(const [i,p] of [[-.344,.183],[-.28,.147],[-.15,.163],[-.14,.207],[.14,.207],[.15,.163],[.28,.147],[.344,.183],[.326,.24],[.23,.233],[.16,.248],[-.16,.248],[-.23,.233],[-.326,.24]].entries()) {
    if(i)guardOutline.lineTo(...p);else guardOutline.moveTo(...p);
  }
  guardOutline.closePath();
  const forgedGuard=new THREE.ExtrudeGeometry(guardOutline,{depth:.09,bevelSize:.006,bevelThickness:.006,bevelSegments:1,curveSegments:1});
  forgedGuard.translate(0,0,-.045);
  add(forgedGuard,gunmetal,0,0,0,1,1,1,Math.PI/2);forgedGuard.dispose();
  for(const s of [-1,1]) {
    box(orange,s*.297,-.056,.201,.043,.012,.025);
    box(alloy,s*.317,-.059,.203,.009,.01,.021);
  }
  shell(gunmetal,.07,0,.542,.058,.127,.086,.022,.007);
  shell(ink,.07,0,.565,.045,.132,.021,.018,.004);
  plate(ink,.116,-.087,.128,.099,.105,.029,.031,.007);
  plate(orange,.116,-.092,.147,.071,.07,.019,.023,.005);
  box(alloy,.116,-.103,.159,.039,.009,.004);
  plate(ink,0,-.115,-.382,.132,.07,.015,.021,.004,Math.PI/2);
  plate(lens,0,-.125,-.382,.099,.044,.006,.014,.001,Math.PI/2);
  box(teal,-.028,-.13,-.382,.012,.003,.016);
  const rescueEye=new THREE.TorusGeometry(.047,.012,6,16);
  add(rescueEye,gunmetal,0,0,-.535,1,.86,1,Math.PI/2);
  rescueEye.dispose();
  finish(blade);
  const edgeGleam = glow(blade,teal,-.108,-.072,.474,.629,.56);
  glow(blade,teal,-.295,-.021,2.036,.221,.66);

  // Raised, raked instrument with a recessed glass cover and orange retaining clips.
  const rake = .89;
  const glassCenter = new THREE.Vector3(0,-.264,.432);
  function bezel(color, x, up, inset, w,h,d) {
    const y = glassCenter.y + Math.cos(rake)*up - Math.sin(rake)*inset;
    const z = glassCenter.z + Math.sin(rake)*up + Math.cos(rake)*inset;
    plate(color,x,y,z,w,h,d,Math.min(.038,w*.34,h*.32),.012,rake);
  }
  shell(ink,0,-.076,.297,.564,.236,.263,.049);
  bezel(ink,0,0,-.096,.593,.293,.134);
  bezel(graphite,0,0,-.057,.598,.291,.042);
  bezel(gunmetal,0,0,-.035,.588,.286,.046);
  bezel(alloy,0,0,-.015,.499,.235,.015);
  bezel(ink,0,0,-.007,.493,.23,.013);
  bezel(graphite,0,.134,-.003,.415,.016,.022);
  bezel(ink,0,-.13,-.012,.402,.025,.024);
  for (const s of [-1,1]) {
    bezel(ink,.275*s,0,-.055,.065,.204,.104);
    bezel(orange,.28*s,0,-.046,.056,.166,.1);
    bezel(ink,.28*s,0,.005,.023,.116,.009);
    bezel(ice,.28*s,.014,.011,.009,.067,.006);
    bezel(amber,.28*s,-.032,.011,.009,.017,.006);
    for (const up of [-.106,.106]) {
      rivet(.264*s,glassCenter.y+Math.cos(rake)*up+.008,glassCenter.z+Math.sin(rake)*up-.006,.016,rake);
    }
  }
  const panel = document.createElement('canvas');
  panel.width = 576;
  panel.height = 240;
  const ctx = panel.getContext('2d');
  const readout = new THREE.CanvasTexture(panel);
  readout.colorSpace = THREE.SRGBColorSpace;
  readout.anisotropy = 4;
  ctx.scale(2,2);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.455,.19),new THREE.MeshBasicMaterial({map:readout,toneMapped:false}));
  screen.rotation.x = rake;
  screen.position.copy(glassCenter);
  instrument.add(screen);
  // A recessed status strip and ribbed edge are visible on every gun
  // when the pilot lifts the display to inspect the housing.
  for (const side of [-1,1]) {
    bezel(ink,side*.198,-.139,-.008,.085,.022,.024);
    for (let i=0;i<3;i++) bezel(i===0 ? teal : alloy,side*(.175+i*.022),-.139,.006,.013,.012,.006);
    for (let i=0;i<4;i++) bezel(gunmetal,side*.312,-.072+i*.047,-.058,.02,.022,.078);
  }
  finish(instrument);
  let previousAmmo = -1, previousCapacity = 0, previousSlot = -1;
  function updatePanel(ammo,capacity,slot) {
    const value = THREE.MathUtils.clamp(Math.floor(ammo),0,capacity);
    if (previousAmmo === value && previousCapacity === capacity && previousSlot === slot) return;
    previousAmmo = value;
    previousCapacity = capacity;
    previousSlot = slot;
    const glass = ctx.createLinearGradient(0,0,25,110);
    glass.addColorStop(0,'#25434a');
    glass.addColorStop(.26,'#0f2731');
    glass.addColorStop(.62,'#051017');
    glass.addColorStop(1,'#132831');
    ctx.fillStyle = glass;
    ctx.fillRect(0,0,288,120);
    ctx.fillStyle = '#77b9c720';
    for (let y=0;y<120;y+=4) ctx.fillRect(0,y,288,.65);
    ctx.fillStyle = '#c2ffff70';
    ctx.fillRect(7,3,272,1.4);
    const low = value <= Math.ceil(capacity/6);
    const color = low ? '#ff794e' : highlights[slot];
    ctx.font = 'bold 92px monospace';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.shadowBlur = 15;
    ctx.shadowColor = low ? '#fa4812' : '#'+hues[slot].toString(16).padStart(6,'0');
    ctx.fillText(String(value).padStart(2,'0'),14,56);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 32px monospace';
    ctx.fillStyle = '#9fc3c7';
    ctx.fillText('/'+capacity,145,41);
    const bars = capacity <= 12 ? capacity : 9;
    const spacing = 126/bars;
    for (let i=0;i<bars;i++) {
      ctx.fillStyle = i*capacity < value*bars ? color : '#173d49';
      ctx.fillRect(145+i*spacing,68,spacing-3,19);
    }
    ctx.fillStyle = '#87c7d44a';
    ctx.fillRect(145,94,122,2);
    ctx.fillStyle = '#ccefff0e';
    ctx.beginPath();
    ctx.moveTo(159,0);
    ctx.lineTo(288,0);
    ctx.lineTo(288,120);
    ctx.lineTo(238,120);
    ctx.fill();
    readout.needsUpdate = true;
  }

  // Flexible wrist and segmented cuff continue all the way past the lower screen edge.
  shell(glove,0,-.64,-.033,.733,1.23,.617,.283);
  for (let i=0;i<7;i++) shell(seal,0,-.272-i*.061,-.048,.772,.041,.659,.278,.011);
  shell(graphite,0,-.71,-.011,.824,.157,.694,.269,.029);
  shell(orange,0,-.735,-.011,.831,.042,.704,.261,.006);
  shell(ink,0,-1.164,-.019,.807,.742,.68,.276);
  shell(gunmetal,0,-1.126,-.018,.854,.599,.688,.299,.031);
  shell(graphite,0,-.878,.019,.847,.119,.645,.279,.022);
  for (const s of [-1,1]) {
    plate(ink,s*.259,-.482,.223,.222,.442,.177,.084,.024);
    plate(graphite,s*.259,-.488,.272,.207,.43,.092,.068,.016);
    plate(s===1 ? gunmetal : bone,s*.259,-.485,.313,.186,.369,.055,.049,.009);
    plate(gunmetal,s*.259,-.359,.331,.17,.101,.038,.041,.008);
    rivet(s*.26,-.359,.351,.024);
    rivet(s*.26,-.619,.341,.019);
    cord(copper,.013,[[s*.318,-.28,.18],[s*.396,-.365,.196],[s*.388,-.57,.2],[s*.3,-.7,.144]]);
    cord(glove,.018,[[s*.318,-.28,.17],[s*.396,-.365,.16],[s*.388,-.57,.16],[s*.3,-.7,.094]]);
    shell(graphite,s*.318,-1.096,.066,.186,.525,.493,.057);
    rod(copper,s*.349,-.714,.169,.038,.302);
    for (let i=0;i<4;i++) box(ink,s*.32,-.985-i*.06,.312,.091,.028,.021);
  }
  plate(ink,0,-.525,.28,.282,.273,.061,.049,.013);
  for(let i=0;i<5;i++) {
    const y=-.449-.041*i;
    plate(gunmetal,0,y,.314,.204,.023,.029,.011,.005);
    if (i===1 || i===3) box(teal,0,y-.017,.313,.146,.006,.004);
  }
  plate(ink,0,-.932,.321,.421,.425,.063,.103,.016);
  plate(graphite,0,-.933,.351,.38,.396,.04,.085,.01);
  plate(gunmetal,0,-.933,.36,.359,.374,.036,.086,.01);
  ring(ink,0,-.927,.381,.128,.017,0);
  ring(alloy,0,-.927,.384,.113,.008,0);
  ring(teal,0,-.927,.383,.098,.006,0);
  add(spindle,ink,0,-.927,.382,.088,.018,.088,Math.PI/2);
  for (let i=-1;i<=1;i++) box(i===0 ? ice : teal,i*.036,-.927,.394,.012,.082,.006);
  // The hard cuff bears on two radial hinge pins and floating tendons. The
  // clasp lies on the forearm instead of being suspended above the fabric.
  for(const s of [-1,1]) {
    add(button,ink,s*.411,-.728,.012,.079,.021,.079,0,0,Math.PI/2);
    add(button,graphite,s*.424,-.728,.012,.061,.015,.061,0,0,Math.PI/2);
    add(hex,gunmetal,s*.433,-.728,.012,.039,.009,.039,0,0,Math.PI/2);
    flank(orange,s,.44,-.728,.013,.036,.021,.004);
    for(const y of [-.827,-1.182]) {
      shell(ink,s*.322,y,.067,.178,.051,.454,.059,.008);
      plate(graphite,s*.323,y,.302,.104,.037,.017,.013,.004);
    }
    plate(ink,s*.129,-1.199,.32,.176,.077,.027,.022,.005);
    plate(gunmetal,s*.129,-1.199,.337,.138,.056,.017,.018,.004);
    for(let i=0;i<3;i++) box(ink,s*.129+(.031*i-.031),-1.199,.348,.012,.034,.005);
  }
  flank(gunmetal,-1,.381,-.134,.076,.121,.137,.066);
  add(button,graphite,-.419,-.134,.076,.046,.024,.046,0,0,Math.PI/2);

  // Worn factory stencil on the wrist plate, with its own alpha cutouts.
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 256;
  const inkPad = stamp.getContext('2d');
  inkPad.fillStyle = '#11191b';
  inkPad.font = '900 159px Arial';
  inkPad.fillText('07',18,138,220);
  inkPad.fillRect(19,154,217,7);
  for (let i=0; i<7; i++) {
    inkPad.beginPath();
    inkPad.moveTo(i*28+18,227);
    inkPad.lineTo(i*28+33,227);
    inkPad.lineTo(i*28+59,179);
    inkPad.lineTo(i*28+44,179);
    inkPad.fill();
  }
  for (let i=0; i<850; i++) inkPad.clearRect(random()*256,random()*256,random()*9,random()*4);
  const label = new THREE.CanvasTexture(stamp);
  label.colorSpace = THREE.SRGBColorSpace;
  label.anisotropy = 4;
  const serial = new THREE.Mesh(new THREE.PlaneGeometry(.142,.185),new THREE.MeshStandardMaterial({map:label,alphaTest:.38,metalness:.25,roughness:.66}));
  serial.position.set(-.259,-.498,.341);
  sleeve.add(serial);
  finish(sleeve);

  // Hinged power cassette moves independently, keeping the display legible.
  shell(ink,-.082,-.205,0,.219,.481,.297,.101,.026);
  shell(graphite,-.082,-.211,.022,.232,.401,.281,.111,.018);
  shell(gunmetal,-.082,-.204,.025,.238,.354,.284,.109,.019);
  shell(orange,-.082,-.308,.03,.243,.058,.281,.112,.007);
  shell(ink,-.082,-.352,.03,.243,.017,.281,.112,.004);
  plate(graphite,-.082,-.136,.148,.147,.236,.072,.047,.012);
  plate(ink,-.082,-.137,.185,.105,.191,.016,.037,.004);
  for(let i=0;i<3;i++) {
    const y=-.086-.049*i;
    plate(teal,-.082,y,.193,.079,.028,.008,.013,.002);
    box(ice,-.082,y,.198,.059,.01,.004);
  }
  rivet(-.082,-.312,.171,.021);
  add(spindle,gunmetal,-.082,-.439,.004,.084,.025,.084);
  ring(graphite,-.082,-.452,.004,.066,.011);
  ring(copper,-.082,-.454,.004,.052,.006);
  rod(ink,-.082,-.453,.004,.046,.009);
  ring(teal,-.082,-.46,.004,.035,.004);
  for (let i=0;i<4;i++) box(ink,-.202,-.125-.035*i,.04,.005,.012,.114,-.32);
  // Dovetail keel, cell latch and keyed power contacts explain the independent
  // battery motion. They travel with the cassette's existing reload pivot.
  shell(ink,.027,-.202,.011,.059,.361,.192,.026,.008);
  shell(alloy,.055,-.204,.011,.022,.303,.119,.01,.004);
  shell(ink,-.084,-.014,.014,.174,.047,.184,.052,.008);
  for(let i=0;i<3;i++) {
    shell(copper,-.135+i*.052,.013,.014,.027,.017,.092,.009,.003);
    box(alloy,-.135+i*.052,.023,.014,.017,.004,.06);
  }
  plate(ink,-.082,-.254,.167,.125,.049,.028,.014,.005);
  plate(orange,-.082,-.254,.185,.086,.028,.012,.009,.003);
  for(const x of [-.103,-.061]) box(gunmetal,x,-.254,.193,.006,.02,.006);
  shell(ink,-.01,-.002,.006,.115,.073,.12,.035,.008);
  add(button,gunmetal,0,-.003,.006,.049,.127,.049,0,0,Math.PI/2);
  finish(cassette);
  const batteryLink=new THREE.Group();
  housing.add(batteryLink);
  rod(gunmetal,0,-.125,0,.035,.75);
  rod(alloy,0,.26,0,.021,.48);
  ring(copper,0,.239,0,.035,.006);
  finish(batteryLink);
  const batteryAnchor=new THREE.Vector3(-.38,-.134,.076);
  const batteryDirection=new THREE.Vector3();

  const pulse = new THREE.Group();
  housing.add(pulse);
  const plasma = new THREE.MeshBasicMaterial({color:0xe4ffff,toneMapped:false});
  const flare = new THREE.Mesh(new THREE.SphereGeometry(.13,12,8),plasma);
  flare.scale.set(.72,2.7,.72);
  flare.position.y = .23;
  pulse.add(flare);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(.281,.013,6,32),new THREE.MeshBasicMaterial({color:0x31e9ff,toneMapped:false}));
  hoop.rotation.x = Math.PI/2;
  hoop.position.y = .065;
  pulse.add(hoop);
  const flash = new THREE.PointLight(0x4df5ff,0,2.1,1.6);
  const panelLight = new THREE.PointLight(0x4befff,.014,.6,1.55);
  housing.add(flash,panelLight);
  const burst = glow(pulse,teal,0,.02,.06,1.18,.83);
  const tips = [new THREE.Vector3(0,1.537,.042), new THREE.Vector3(0,1.748,.374),
    new THREE.Vector3(0,2.235,.336),new THREE.Vector3(0,1.163,.197),new THREE.Vector3(edgeX(1),0,2.066),
    new THREE.Vector3(0,1.647,.108)];
  const muzzle = new THREE.Vector2();
  const projected = new THREE.Vector3();
  const {clamp,lerp,smoothstep} = THREE.MathUtils;
  let swayX = 0, swayY = 0;

  // The trail samples the same pose curve as the hand. Even a very slow frame
  // produces a continuous arc, and pausing never leaves a stale pose behind.
  const trailSteps = 14;
  const trailRows = [0,.55,.89,.98,1];
  const trailGeometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(3*trailRows.length*(trailSteps+1)),3);
  const alphas = [0,.22,.43,.98,.04];
  const colors = [];
  const faces = [];
  for (let i=0;i<=trailSteps;i++) {
    for (let j=0;j<trailRows.length;j++) {
      const index=i*trailRows.length+j;
      const next=index+trailRows.length;
      colors.push(.043,.67,1,alphas[j]*(1-i/trailSteps)**1.5);
      if (j && i<trailSteps) faces.push(index-1,index,next-1,index,next,next-1);
    }
  }
  trailGeometry.setAttribute('position',positions.setUsage(THREE.DynamicDrawUsage));
  trailGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  trailGeometry.setIndex(faces);
  const trail = new THREE.Mesh(trailGeometry,new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
  }));
  trail.material.forceSinglePass = true;
  trail.frustumCulled = false;
  mount.add(trail);
  const bladePivotBefore=new THREE.Vector3(),bladePivotAfter=new THREE.Vector3();
  function bladePose(target,t,combo,bank=0) {
    const wind = smoothstep(t,0,.155)*(1-smoothstep(t,.155,.33));
    const cut = smoothstep(t,.14,.485)*(1-smoothstep(t,.51,1));
    const reach = Math.sin(Math.PI*smoothstep(t,.13,.54));
    target.position.set(.122*wind-1.16*cut,.24*reach+.131*cut,(combo ? -.25 : .21)*wind+(combo ? .28 : -.183)*cut+.173*reach);
    target.rotation.set(-.248+.126*wind-.342*reach,(combo ? -.864 : -1.59)*cut-.32+.46*wind,.115*wind-.22*cut,'YXZ');
    if(bank) {
      // On portrait windows rotate about the existing tip, preserving its
      // screen position and the slash path while clearing the resting reticle.
      bladePivotBefore.copy(tips[4]).applyQuaternion(target.quaternion);
      target.rotation.y+=bank;
      bladePivotAfter.copy(tips[4]).applyQuaternion(target.quaternion);
      target.position.add(bladePivotBefore.sub(bladePivotAfter));
    }
  }
  function slash(t,combo,bank=0) {
    bladePose(housing,t,combo,bank);
    const extension = smoothstep(t,.14,.43)*(1-smoothstep(t,.51,1));
    // Keep the forearm connected to a shoulder below the camera as the hand turns.
    sleeve.rotation.set(.24+.26*extension,-.17+bank,.27+.64*extension,'YXZ');
    sleeve.position.set(0,-.115,-.156).applyQuaternion(sleeve.quaternion).add(housing.position);
    trail.visible = t>.153 && t<.686;
    if (trail.visible) {
      trail.material.opacity = smoothstep(t,.153,.244)*(1-smoothstep(t,.446,.686));
      for (let i=0;i<=trailSteps;i++) {
        bladePose(transform,Math.max(.14,t-i*.205/trailSteps),combo,bank);
        transform.scale.setScalar(1);
        transform.updateMatrix();
        for (let j=0;j<trailRows.length;j++) {
          const f=.116+.884*trailRows[j];
          projected.set(edgeX(f)-.48*widthAt(f),0,.262+1.804*f).applyMatrix4(transform.matrix);
          positions.setXYZ(i*trailRows.length+j,projected.x,projected.y,projected.z);
        }
      }
      positions.needsUpdate=true;
    }
  }
  let activeSlot = -1;
  function equip(slot) {
    if (activeSlot === slot) return;
    activeSlot=slot;
    for (let i=0;i<bodies.length;i++) bodies[i].visible = i===slot;
    pistolHand.visible=slot===3;
    bladeHand.visible=slot===4;
    instrument.visible = slot!==4;
    const compact = slot === 3;
    (slot===4 ? mount : housing).add(sleeve);
    sleeve.rotation.set(0,0,0);
    const handheld = compact || slot===4;
    sleeve.scale.setScalar(handheld ? .626 : 1);
    sleeve.position.set(0,handheld ? -.106 : 0,handheld ? -.169 : 0);
    (compact ? arc : housing).add(instrument);
    instrument.scale.setScalar(compact ? .755 : 1);
    instrument.position.set(0,compact ? -.029 : 0,compact ? .034 : 0);
    pulse.position.copy(tips[slot]);
    flash.position.copy(pulse.position);
    flash.position.z+=.351;
    flash.color.setHex(hues[slot]);
    panelLight.color.setHex(hues[slot]);
    panelLight.position.set(0,compact ? -.316 : -.424,slot===4 ? .301 : .416);
    hoop.material.color.setHex(hues[slot]);
    burst.material.color.setHex(hues[slot]);
    current.tint.value.setHex(hues[slot]);
    current.vertical.value=slot===4;
  }

  function pose({time=0, dt=1/60, aspect=16/9, moving=0, sprinting=0, aim=0, reload=0, recoil=0, slot=0,
    capacity=capacities[slot], ammo=capacity, draw=0, swing=0, combo=0, inspect=0, ultimate=0, ultimateCharge=0, lookX=0, lookY=0,
    yaw=0, pitch=0, zone=0, lightning=0, preview=false}) {
    equip(slot);
    sleeve.visible=!preview;
    hand.visible=(slot===3 || slot===4) && !preview;
    cassette.visible=!hand.visible && !preview;
    batteryLink.visible=cassette.visible;
    lighting(yaw,pitch,zone,lightning,preview);
    const ratio = Math.max(.28,aspect);
    const focus = slot===4 ? 0 : clamp(aim,0,1);
    const kick = clamp(recoil,0,1);
    current.time.value=time;
    const overdrive=clamp(ultimate/2.8,0,1);
    current.pulse.value=(slot===4 ? Math.sin(Math.PI*swing) : kick)+overdrive*.9;
    const run = clamp(Number(sprinting),0,1);
    const lower = clamp(draw,0,1);
    const narrow = 1-smoothstep(ratio,.65,1.67);
    const zoom = Math.min(1, .60 + ratio*.281);
    if (camera.aspect !== ratio) {
      camera.aspect = ratio;
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    const turn = smoothstep(reload,0,.34)*(1-smoothstep(reload,.69,1));
    const shift = Math.sin(Math.PI*clamp((reload-.25)/.5,0,1));
    const sway = 1-Math.exp(-15*clamp(dt,0,.08));
    swayX = lerp(swayX,clamp(lookX,-45,45)*.001,sway);
    swayY = lerp(swayY,clamp(lookY,-45,45)*.0009,sway);
    const amplitude = (.024*clamp(moving,0,1)+.04*run)*(1-.82*focus);
    const step = Math.sin(time*8.5)*amplitude;
    const breath = Math.sin(time*1.9)*.007;
    const right = .967*(ratio/(16/9))/zoom;
    const height = .9 + .28*narrow + .1*focus + (slot===1 ? .107 : slot===4 ? -.09 : 0);
    mount.visible = lower<.99;
    mount.position.set(
      right*(1-focus) + step - swayX + .102*turn+.15*lower,
      -height - Math.abs(step)*.58 - .076*run - .117*turn + breath + swayY + .016*kick - (slot===4 ? 3.65 : 1.8)*lower,
      -1.91 - .21*narrow + .105*kick + .038*focus + .088*lower
    );
    // Use absolute poses so repeated simulation and render calls never accumulate kick.
    mount.rotation.set(-Math.PI/2 + .056 + .035*kick - .072*run - .151*turn - .326*lower,
      .073*(1-focus)*Math.min(1,ratio) - .11*turn - .033*run + .083*lower,0,'YXZ');
    trail.visible = false;
    housing.position.set(0,0,0);
    housing.rotation.set(0,.062*(1-focus) + .012*kick + .27*turn + step*.39 + .23*lower,0,'YXZ');
    cassette.position.set(-.356-.227*shift,-.114-.147*turn,.085+.11*turn);
    cassette.rotation.set(.27*turn,0,-1.15*turn);
    batteryDirection.copy(cassette.position).sub(batteryAnchor);
    const batteryLength=batteryDirection.length();
    batteryLink.position.copy(batteryAnchor).add(cassette.position).multiplyScalar(.5);
    batteryLink.quaternion.setFromUnitVectors(fingerAxis,batteryDirection.normalize());
    batteryLink.scale.set(1,batteryLength,1);
    pulse.visible = kick > .54 && slot!==4;
    pulse.scale.setScalar((.55+.71*kick)*(slot===1 ? 1.41 : slot===3 ? .631 : 1));
    flash.intensity = 1.9*kick*kick + .033;
    panelLight.intensity = .034+overdrive*.16;
    if (slot!==4) updatePanel(ammo,capacity,slot);
    if (slot===0) {
      ventLight.material.opacity = .27+.093*Math.sin(time*3.3)+.37*kick;
    } else if (slot===1) {
      core.material.uniforms.phase.value=time*1.59;
      core.scale.setScalar(1+.027*Math.sin(4.4*time)-.24*kick-.27*shift);
      orbit.position.z=.473+.029*Math.sin(time*3.15);
      orbits[0].rotation.set(.66,.72*time,-.46);
      orbits[1].rotation.set(-.48,-.968*time,.57);
      corona.material.opacity=.693+.094*Math.sin(5*time)+.37*kick;
      flash.position.set(0,1.05,.641);
      flash.intensity+=.716+.13*Math.sin(time*7.61);
    } else if (slot===2) {
      helix.rotation.y=4.8*time;
      surge.position.y=.61+(time*1.17%1)*1.59;
      surge.material.opacity=.42+.24*Math.sin(time*4.53)+kick*.412;
      flash.position.set(0,surge.position.y,.596);
      flash.intensity+=.36;
    } else if (slot===3) {
      arc.position.set(0,-.057*kick-.084*shift,.022*kick+.058*shift);
      arc.rotation.x=.085*kick+.156*shift;
      pistolHand.position.copy(arc.position);
      pistolHand.rotation.copy(arc.rotation);
      pulse.position.copy(tips[slot]).applyQuaternion(arc.quaternion).add(arc.position);
      flash.position.copy(pulse.position);
      flash.position.z+=.344;
      cell.material.opacity=.38+.08*Math.sin(time*5.6)+kick*.57;
    } else if (slot===5) {
      induction.position.y=.76+.6*(.5+.5*Math.sin(time*3.1));
      induction.material.opacity=.20+.07*Math.sin(time*6.2)+.48*kick+overdrive*.36;
    } else {
      if (!preview) slash(swing,combo,-(.29+.14*run)*narrow);
      edgeGleam.material.opacity=.47+.12*Math.sin(time*4.77)+.46*Math.sin(Math.PI*swing);
      panelLight.intensity=.064;
    }
    if (preview) {
      mount.position.set(0,0,0);
      mount.rotation.set(0,0,0);
      housing.rotation.set(0,0,0);
      return;
    }
    if (inspect>0 && slot!==4) {
      // Pose the whole arm in camera space. Keep the barrel inside the frame
      // on portrait screens and ease through two distinct viewing angles.
      const lift=smoothstep(inspect,0,.29)*(1-smoothstep(inspect,.69,1));
      const turnOver=smoothstep(inspect,.27,.68);
      const reach=slot===2 ? 1.17 : slot===3 ? .65 : .89;
      mount.position.x=lerp(mount.position.x,Math.min(right*.56,reach*.62),lift);
      mount.position.y=lerp(mount.position.y,-.36+.055*turnOver,lift);
      mount.position.z-=lift*(.36+.57*narrow);
      mount.rotation.y+=lift*(.96-.28*turnOver)*Math.min(1,.22+ratio*.72);
      mount.rotation.x+=lift*(.17-.11*turnOver);
      housing.rotation.y+=lift*(.68-1.16*turnOver);
      panelLight.intensity+=.06*lift;
    }
    housing.updateWorldMatrix(true,false);
    projected.copy(pulse.position).applyMatrix4(housing.matrixWorld).project(camera);
    muzzle.set(.5+.5*projected.x, .5-.5*projected.y);
  }
  let lastPose;
  function update(options={}) {
    lastPose=options;
    pose(options);
  }
  function gallery(slot,time=0) {
    pose({slot,time,dt:0,preview:true});
  }
  function restore() {
    pose({...lastPose,dt:0});
  }
  update();
  return {scene,camera,update,muzzle,gallery,restore};
}
