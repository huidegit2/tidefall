// The deck and its collision geometry stay in platform.js. Solid scenery
// sits beyond the deck rim or clear of its ten-metre flight lane.
export function createSectors(THREE, mergeGeometries, scene, metal, weather) {
  const tau = Math.PI * 2;
  const halfPi = Math.PI / 2;
  const sides = [-1, 1];
  const dark = '#1b2834', iron = '#374b59', steel = '#82959d', ivory = '#deded0';
  const orange = '#ea6322', yellow = '#f3a83d', teal = '#237a80';
  const ice = '#88f5ff', amber = '#ff8032', white = '#fff3cf', red = '#ff3e18';
  const luminous = new Set([ice, amber, white, red]);
  const lamps = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  const cube = new THREE.BoxGeometry();
  const shaft = new THREE.CylinderGeometry(1, 1, 1, 20);
  const fineShaft = new THREE.CylinderGeometry(1, 1, 1, 32);
  const fastener = new THREE.CylinderGeometry(1,1,1,6);
  const direction = new THREE.Vector3(0, 1, 0);
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  const batches = new Map();
  const cache = new Map();
  const stage = new THREE.Group();
  stage.name = 'Offshore sectors';
  scene.add(stage);

  // Merge each rigid part independently so animated equipment can pivot on its axle.
  function add(shape, color, point, scale, rotation = [0, 0, 0]) {
    const mat = luminous.has(color) ? lamps : metal;
    const geo = shape.clone();
    transform.position.set(...point);
    transform.scale.set(...scale);
    if (rotation.isQuaternion) transform.quaternion.copy(rotation);
    else transform.rotation.set(...rotation);
    transform.updateMatrix();
    tint.set(color);
    const {position, normal, uv} = geo.attributes;
    const [w, h, d] = scale;
    const array = new Float32Array(position.count * 3);
    for (let i=0; i<position.count; i++) {
      tint.toArray(array, i*3);
      if (mat !== metal) continue;
      // Match the deck machinery's 2.56 m paint repeat before rotating a part.
      let u = w, v = h;
      if (shape === shaft && Math.abs(normal.getY(i)) < .9) u = tau*w;
      else if (shape === shaft) u = v = 2*w;
      else if (shape.type === 'TorusGeometry') {
        u = shape.parameters.arc * shape.parameters.radius;
        v = tau * shape.parameters.tube;
      } else if (shape.type === 'RingGeometry') {
        u = v = shape.parameters.outerRadius*2;
      } else if (shape === cube) {
        if (Math.abs(normal.getX(i)) > .9) u = d;
        if (Math.abs(normal.getY(i)) > .9) v = d;
      }
      uv.setXY(i, uv.getX(i)*u*.39 + point[0]*.13, uv.getY(i)*v*.39 + point[2]*.17);
    }
    geo.applyMatrix4(transform.matrix);
    geo.setAttribute('color', new THREE.BufferAttribute(array, 3));
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geo);
  }
  function finish(group) {
    for (const [mat, parts] of batches) {
      const merged = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      const mesh = new THREE.Mesh(merged,mat);
      mesh.castShadow = mesh.receiveShadow = mat === metal;
      group.add(mesh);
    }
    batches.clear();
  }
  function box(color, x, y, z, w, h, d, rotation) {
    add(cube, color, [x,y,z], [w,h,d], rotation);
  }
  function drum(color, x, y, z, radius, length, rotation) {
    add(shaft, color, [x,y,z], [radius,length,radius], rotation);
  }
  function fineDrum(color, x, y, z, radius, length, rotation) {
    add(fineShaft, color, [x,y,z], [radius,length,radius], rotation);
  }
  function link(color, start, end, radius, round = false) {
    const first = new THREE.Vector3(...start);
    const last = new THREE.Vector3(...end);
    const axis = last.clone().sub(first);
    const length = axis.length();
    const angle = new THREE.Quaternion().setFromUnitVectors(direction, axis.normalize());
    const diameter = round ? radius : radius * 2;
    add(round ? shaft : cube, color, first.lerp(last,.5).toArray(), [diameter,length,diameter], angle);
  }
  function ring(color, x, y, z, radius, width, rotation = [0,0,0], arc = tau, tubeSegments = 6) {
    const geo = new THREE.TorusGeometry(radius, width, tubeSegments, Math.max(10, Math.round(56 * arc / tau)), arc);
    add(geo, color, [x,y,z], [1,1,1], rotation);
    geo.dispose();
  }

  // Insulated conduit between gantries. The middle hangs below its end
  // anchors; the square cross-section keeps distant lines inexpensive.
  function cable(start,end,sag,radius=.052,color=dark) {
    let last=start;
    for(let i=1;i<=9;i++) {
      const f=i/9;
      const endPoint=start.map((v,k)=>v+(end[k]-v)*f);
      endPoint[1]-=sag*4*f*(1-f);
      link(color,last,endPoint,radius);
      last=endPoint;
    }
  }

  function catwalk(x,y,z,length,paint=yellow) {
    const steps=Math.ceil(length/1.9);
    box(dark,x,y-.11,z-.52,length,.22,1.17);
    box(steel,x,y,z+.01,length,.08,.13);
    for (let i=0;i<=steps;i++) {
      const px=x+length*(i/steps-.5);
      box(iron,px,y+.5,z,.07,1.06,.08);
      if(i%2===0) link(iron,[px,y-.1,z],[px,y-.97,z-1.21],.09);
    }
    for(const h of [.53,1.04]) box(paint,x,y+h,z,length,.069,.07);
  }

  function ladder(x,y,z,length) {
    for (const side of sides) box(iron,x+side*.32,y,z,.075,length,.11);
    const steps=Math.floor(length/.38);
    for(let j=0;j<=steps;j++) box(steel,x,y+length*(j/steps-.5),z,.68,.063,.08);
  }

  // Flanged pipe joints use the existing steel batch. Choose the axis once
  // so studs, gasket and shoulders always agree, even on horizontal runs.
  function flange(color,x,y,z,r,axis='z',bolts=8) {
    const rotation=axis==='x'?[0,0,halfPi]:axis==='z'?[halfPi,0,0]:[0,0,0];
    const at=(u,v,t)=>axis==='x'?[x+t,y+u,z+v]:axis==='z'?[x+u,y+v,z+t]:[x+u,y+t,z+v];
    for(const [offset,radius,depth,paint]of [[-.095,r+.16,.12,color],[0,r+.17,.055,dark],[.095,r+.16,.12,steel]]) {
      drum(paint,...at(0,0,offset),radius,depth,rotation);
    }
    for(let i=0;i<bolts;i++) {
      const a=i*tau/bolts;
      add(fastener,iron,at(Math.sin(a)*(r+.085),Math.cos(a)*(r+.085),.181),[.031,.063,.031],rotation);
    }
  }
  function tray(start,end,width=.36) {
    const a=new THREE.Vector3(...start),b=new THREE.Vector3(...end);
    const tangent=b.clone().sub(a),length=tangent.length();
    const side=new THREE.Vector3(-tangent.z,0,tangent.x);
    if(side.lengthSq()<.00001)side.set(1,0,0);
    side.normalize().multiplyScalar(width/2);
    for(const s of sides)link(iron,a.clone().addScaledVector(side,s).toArray(),b.clone().addScaledVector(side,s).toArray(),.041);
    for(let i=0;i<=Math.ceil(length/.65);i++){
      const p=a.clone().lerp(b,i/Math.ceil(length/.65));
      link(steel,p.clone().sub(side).toArray(),p.clone().add(side).toArray(),.025);
    }
    link(dark,start,end,.053);
  }
  function cagedLadder(x,y,z,length) {
    ladder(x,y,z,length);
    const guard=new THREE.TorusGeometry(.48,.025,4,18,Math.PI*1.84);
    for(let i=0;i<=Math.floor(length/1.1);i++) {
      const h=y-length/2+i*1.1;
      add(guard,iron,[x,h,z+.2],[1,1,1],[halfPi,0,0]);
    }
    guard.dispose();
    for(const dx of [-.42,0,.42])box(steel,x+dx,y,z+.53,.024,length,.024);
  }

  // Sector name, north rail position, panel height and paint.
  const wayfinding = [
    ['LANDING',-7.2,4.05,'#ecc27e'],
    ['FREIGHT',7.2,4.15,'#f4a652'],
    ['COOLANT',-8.2,5.55,'#79d6c8'],
    ['ARRAY',8.2,4.7,'#99bcf5'],
    ['TURBINE',0,4.22,'#f4c96b'],
    ['REACTOR',-9.6,4.35,'#f69967'],
  ];

  // A common stencilling sheet keeps all painted identifiers in a single
  // draw, including the small inspection plates on the moving cargo hook.
  const decals = ['02','03','04','05','06','08','12','20','31','45','59','67',
    'COOLANT','400 V','AIR','ISOLATE','SAFE LOAD','RESCUE','KEEP CLEAR','HV',
    '01','NORTH_ARROW',...wayfinding.map(([name])=>'BAY '+name)];
  const rows = Math.ceil(decals.length/4);
  const sheet = document.createElement('canvas');
  sheet.width = 1024;
  sheet.height = 128*rows;
  const ink = sheet.getContext('2d');
  ink.textAlign = 'center';
  ink.fillStyle = '#fff';
  decals.forEach((id,i)=>{
    const x=256*(i%4), y=128*Math.floor(i/4);
    if (id==='NORTH_ARROW') {
      for (const h of [25,59]) {
        ink.beginPath();
        ink.moveTo(x+46,y+h+29);
        ink.lineTo(x+128,y+h);
        ink.lineTo(x+210,y+h+29);
        ink.lineTo(x+210,y+h+45);
        ink.lineTo(x+128,y+h+16);
        ink.lineTo(x+46,y+h+45);
        ink.closePath();
        ink.fill();
      }
      return;
    }
    if (id.startsWith('BAY ')) {
      ink.font='900 66px Arial';
      ink.fillText(id.slice(4),x+128,y+87,232);
      return;
    }
    ink.font=id.length>3?'900 32px Arial':id.length>2?'900 58px Arial':'900 102px Arial';
    ink.fillText(id,x+128,y+(id.length>3?77:102),id.length>3?236:189);
    if(id.length<=2)for (const offset of [19,219]) for (let j=0;j<3;j++) ink.fillRect(x+offset,y+43+16*j,18,9);
    ink.font='bold 10px monospace';
    ink.fillText(id.length<=2?'TDF / OFFSHORE SERVICES':'TDF / AUTHORIZED PERSONNEL',x+128,y+121);
  });
  ink.globalCompositeOperation='destination-out';
  for (let k=0;k<1300*rows;k++) ink.fillRect((k*31.147)%sheet.width,(k*k*.29767)%sheet.height,1+k%4,1);
  const labels = new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(sheet),alphaTest:.33,vertexColors:true,roughness:.74});
  function stencil(id,paint,x,y,z,width,rotation=0,flat=false) {
    const i=decals.indexOf(id);
    const rect=new THREE.PlaneGeometry(width,flat ? width : width*.5);
    const uv=rect.attributes.uv;
    for(let k=0;k<4;k++) uv.setXY(k,(i%4+uv.getX(k))/4,(rows-1-Math.floor(i/4)+uv.getY(k))/rows);
    if(flat) rect.rotateX(-halfPi);
    rect.rotateY(rotation).translate(x,y,z);
    const colors=new Float32Array(12);
    tint.set(paint);
    for(let k=0;k<4;k++) tint.toArray(colors,k*3);
    rect.setAttribute('color',new THREE.BufferAttribute(colors,3));
    if(!batches.has(labels)) batches.set(labels,[]);
    batches.get(labels).push(rect);
  }

  // Fixed north bearings. All solid parts stay beyond the rail, and the
  // paint shares the first static batch with the local superstructure.
  function addWayfinding(index) {
    const [name,x,y,paint]=wayfinding[index];
    const z=-24.35;
    for (const s of sides) {
      const post=x+s*2.45;
      box(iron,post,y*.5,z-.11,.19,y,.23);
      box(steel,post,.13,z-.11,.38,.42,.38);
      link(steel,[post,y-1.72,z-.1],[post-s*.92,y-.67,z-.1],.078);
      box(paint,post,y-1.43,z-.11,.21,.35,.25);
      for (const depth of [7.1,-9.2]) {
        stencil('NORTH_ARROW',paint,s*4.25,.009,depth,1.85,0,true);
      }
    }
    box(dark,x,y,z,5.92,1.64,.23);
    box(steel,x,y+.85,z,6.04,.1,.49);
    box(paint,x-2.12,y,z+.13,1.43,1.41,.05);
    box(paint,x+.77,y-.59,z+.13,4.02,.1,.05);
    stencil('0'+(index+1),dark,x-2.12,y,z+.17,1.73);
    stencil('BAY '+name,ivory,x+.77,y+.06,z+.14,4.16);
  }

  function landing(root) {
    // A striped windsock over the western post breaks up the crane skyline.
    const [,cx,y]=wayfinding[0];
    const x=cx-2.45, h=y+3.1, z=-24.9;
    drum(steel,x,y+1.55,z,.091,3.6);
    box(iron,x,y+.84,z+.26,.42,.2,.76);
    drum(orange,x,h,z,.16,.49);
    for (const s of sides) link(iron,[x,h,z],[x-.81,h+s*.49,z],.034);
    const tilt=.18;
    for(let i=0;i<5;i++) {
      const r=.53-.061*i, t=(i+.5)*.77;
      const band=new THREE.CylinderGeometry(r-.061,r,.77,16,1,true);
      add(band,i%2?ivory:orange,[x-.81-t*Math.cos(tilt),h-t*Math.sin(tilt),z],[1,1,1],[0,0,halfPi+tilt]);
      band.dispose();
    }
    finish(root);
  }

  function freighter() {
    // A rescue carrier sits behind the loading gantry, offset from the
    // centreline so the opening to the low western sun stays visible.
    const x=14, z=-44;
    box(iron,0,2,z,67,9,11);
    box(orange,0,5.46,z+5.56,67,.93,.34);
    box(ivory,x,11.8,z,11,12.2,8.1);
    for(const y of [9.2,12.85,16.45]) {
      box(iron,x,y,z,11.94,.43,8.92);
      catwalk(x,y+.15,z+5.05,11.87,orange);
      for(let i=-4;i<=4;i++) {
        box(dark,x+i*1.14,y-1.47,z+4.1,.83,1.07,.19);
        if((i+Math.floor(y))%3===0) box(white,x+i*1.14,y-1.48,z+4.22,.66,.4,.09);
      }
    }
    box(ivory,x,17.46,z,16.94,1.59,8.78);
    box(dark,x,19.22,z,16.84,2,8.87);
    box(ivory,x,20.36,z,17.56,.36,9.45);
    for(let i=-6;i<=6;i++) {
      box(i%3 ? '#386177' : '#234757',x+1.26*i,19.18,z+4.52,1.12,1.61,.33,[-.18,0,0]);
      box(amber,x+1.26*i,18.43,z+4.84,.98,.063,.1);
    }
    for (const s of sides) {
      const px=x+s*4.22;
      box(steel,px,24.2,z,.25,7.64,.25);
      for(const h of [21.3,23.6,25.36]) box(iron,px,h,z,3.3,.14,.14);
      box(red,px,28.1,z,.18,.31,.18);
      cable([px,27,z],[x,31.12,z],.7);
      link(steel,[x+s*2.64,20.41,z],[x,30,z],.17);
    }
    box(iron,x,26.12,z,.51,11.82,.59);
    box(white,x,29,z,4.3,.72,.44);
    box(red,x,32,z,.25,.43,.25);
    for(let k=0;k<3;k++) {
      const px=-21+k*7.4;
      const top=13+3.3*Math.cos(k*1.5);
      box(iron,px,(top+1)*.5,z,1.35,top+1,1.32);
      box(yellow,px,top-1,z,1.44,1.27,1.42);
      link(yellow,[px,top-2,z], [px+6.3,top+4,z],.33);
      link(iron,[px,top+1,z], [px+6.3,top+4,z],.088);
      link(iron,[px+6.3,top+4,z],[px+6.3,top-.81,z],.052);
    }
  }

  function terminal(root) {
    const finishes = ['#286679','#9e422a','#ce7220','#425769','#abafa2','#296863'];
    freighter();
    function container(x, y, z, color, sideways) {
      const serviceable=y<3 || y===11.62;
      const panel = (paint, offset, rise, edge, w, h, d) => {
        if (sideways) box(paint, x+edge, y+rise, z+offset, d,h,w);
        else box(paint, x+offset, y+rise, z+edge, w,h,d);
      };
      panel(color, 0,0,0, 7.79,2.73,3.07);
      for (const s of sides) {
        panel(dark, 0,s*1.32,0, 7.94,.18,3.23);
        panel(color, 0,s*1.22,0, 7.97,.12,3.24);
        panel(iron, s*3.81,0,0, .21,2.72,3.21);
        for (const n of sides) {
          panel(steel, s*3.91,0,n*.76, .082,2.46,.086);
          panel(white, s*3.81,1.07,n*1.62, .24,.13,.05);
        }
      }
      const face = sideways ? -Math.sign(x) : 1;
      for (let i = -7; i <= 7; i++) {
        panel(color,i*.47,0,face*1.555,.18,2.35,.12);
        panel('#0c1923',i*.47-.112,0,face*1.54,.034,2.29,.025);
      }
      const id=decals[Math.abs(Math.floor(x*3+y*9+z))%12];
      if (color!==finishes[3] && color!==finishes[1] || y===11.62) {
        const ink=color===finishes[4] ? iron : '#acac9a';
        if(sideways) stencil(id,ink,x+1.626*face,y-.36,z+2.57,1.86,face*halfPi);
        else stencil(id,ink,x+2.57,y-.36,z+1.626,1.86);
      }
      panel(ivory,-2.93,.57,face*1.625,.98,.72,.021);
      panel(dark,-2.93,.63,face*1.64,.62,.11,.02);
      panel(dark,-3.02,.45,face*1.64,.46,.07,.02);
      // ISO corner castings, end doors and locking rods belong to the box,
      // including the suspended one; none becomes a separate scene object.
      for(const end of sides) {
        panel(dark,end*3.993,0,0,.032,2.44,2.94);
        for(const side of sides) {
          panel(color,end*4.018,0,side*.755,.04,2.35,1.39);
          panel(steel,end*4.049,0,side*.61,.052,2.14,.049);
          if(serviceable) {
            for(const h of [-.78,.71]) {
              panel(iron,end*4.053,h,side*1.37,.087,.13,.3);
              panel(steel,end*4.101,h,side*1.34,.045,.085,.15);
              panel(iron,end*4.089,h,side*.61,.06,.11,.24);
            }
            panel(steel,end*4.113,-.16,side*.69,.056,.055,.31);
            panel(dark,end*4.145,-.16,side*.79,.041,.077,.09);
          }
          for(const h of [-1.22,1.22]) {
            panel(iron,end*3.87,h,side*1.51,.28,.23,.26);
            panel(dark,end*4.02,h,side*1.51,.027,.089,.125);
          }
        }
        panel(dark,end*4.071,0,0,.019,2.36,.029);
      }
      for(const offset of [-2.4,2.4])panel(dark,offset,-1.245,face*1.622,.65,.18,.025);
    }
    box(iron,0,-1.1,-29.15,43,2.35,10);
    for (let col = -2; col <= 2; col++) {
      const count = [3,2,1,3,2][col + 2];
      for (let i = 0; i < count; i++) container(col * 8.1,1.54+i*2.83,-26.8,finishes[(col+2+i*2)%6],false);
    }
    for (const s of sides) {
      box(iron,21*s,-.88,-1,5.9,2.44,46);
      for (let col = 0; col < 5; col++) {
        const count = 1 + (col + (s > 0 ? 1 : 2)) % 3;
        for (let i = 0; i < count; i++) container(20.4*s,1.95+2.83*i,-17+col*8.2,finishes[(col*2+i+3+s)%6],true);
      }
      for (const z of [-21,12]) {
        box(dark,18.9*s,.64,z,1.52,1.55,4.7);
        box(yellow,18.9*s,8.68,z,1.26,15.78,1.76);
        box(orange,18.9*s,4,z,1.29,1.94,1.86);
        link(yellow,[18.9*s,10.5,z],[14.6*s,15.4,z],.45);
        link(iron,[18.9*s,7,z-2.95],[18.9*s,12,z],.21);
        box(dark,18.9*s,15.73,z,2.4,2.33,2.85);
        box(red,18.9*s,17.39,z,.31,1.15,.31);
        for(const side of sides) box(iron,18.9*s+.54*side,8.6,z+.91,.17,14.81,.15);
        for (let j=0;j<8;j++) box(dark,18.9*s,2.8+j*.32,z+.96,1.04,.12,.12,[0,0,-.43*s]);
        box(steel,18.9*s,8.9,z,1.81,.62,2.12);
        cagedLadder(18.91*s,12.1,z+1.23,6.2);
        box(iron,18.9*s,1.01,z,2.51,.42,2.82);
        for(const t of sides) {
          box(iron,18.9*s+t*.85,15.1,z,1.1,1.18,3.36);
          for(const u of sides)drum(steel,18.9*s+t*.85,14.76,z+u*1.34,.34,.31,[halfPi,0,0]);
          link(steel,[18.9*s,11.02,z+t*.79],[16.28*s,14.63,z+t*.79],.12);
        }
        box(iron,18.9*s,6.18,z+1.17,.81,1.16,.23);
        box(steel,18.9*s,6.18,z+1.31,.64,.97,.07);
        stencil('400 V',yellow,18.9*s,6.18,z+1.355,.58);
        box(orange,18.9*s,18.47,z,.39,4.92,.52);
        box(red,18.9*s,20.92,z,.28,.34,.22);
        link(iron,[18.9*s,20.7,z],[8.83*s,16.63,z],.072);
        link(iron,[18.9*s,20.7,z],[13.41*s,16.63,z],.058);
      }
    }
    for (const z of [-21,12]) {
      box(yellow,0,15.06,z,40.9,.81,2.38);
      box(iron,0,14.52,z,40,.24,1.42);
      box(yellow,0,16.65,z,40.9,.3,2.25);
      catwalk(0,16.81,z+1.08,37.1,orange);
      tray([-18.4,16.81,z-.95],[18.4,16.81,z-.95],.45);
      box(iron,0,15.77,z+1.23,6.4,.79,.071);
      stencil('SAFE LOAD',ivory,0,15.77,z+1.275,5.8);
      for(const x of [-14,14]) {
        box(dark,x,13.25,z,2.96,2.84,2.03);
        box(yellow,x,12.31,z,3.09,1.04,2.19);
        for(let i=-1;i<=1;i++) box('#4d7d89',x+.86*i,13.62,z+1.05,.75,1.17,.19,[-.16,0,0]);
        box(white,x,12.61,z+1.13,1.84,.09,.096);
      }
      for (let i = -10; i < 10; i++) {
        const firstY = i%2 ? 15.44 : 16.55;
        link(orange,[i*2,firstY,z+1.04],[i*2+2,32-firstY,z+1.04],.12);
        if (i%2) box(white,i*2,14.36,z,1.7,.12,.59);
      }
    }
    finish(root);
    const hoist = new THREE.Group();
    box(iron,0,14.53,0,5.21,1.25,2.55);
    box(amber,0,13.93,1.26,4.5,.1,.12);
    for (const s of sides) {
      for(const t of sides) link(dark,[s*2,14.06,t],[s*3.24,13.33,t*1.27],.054);
      drum(steel,2.04*s,14.43,1.24,.36,.34,[halfPi,0,0]);
      box(white,3.31*s,13.18,1.32,.55,.12,.19);
      drum(steel,s*1.29,14.53,0,.41,1.58,[halfPi,0,0]);
      for(let i=0;i<6;i++)drum(dark,s*1.29,14.53,-.63+i*.25,.432,.036,[halfPi,0,0]);
      drum(orange,s*1.29,14.53,-1.02,.33,.44,[halfPi,0,0]);
      for(const t of sides) {
        drum(iron,s*1.29,14.53,t*.88,.49,.12,[halfPi,0,0]);
        box(iron,s*3.63,13.02,t*1.17,.38,.21,.41);
        box(steel,s*3.63,12.84,t*1.17,.17,.24,.18);
      }
    }
    box(yellow,0,13.17,0,7.71,.34,2.51);
    for (let i=-8;i<=8;i++) {
      box(dark,i*.41,13.17,1.26,.21,.34,.057,[0,0,.51]);
      box(iron,i*.41,10.16,0,.16,.18,3.23);
    }
    container(0,11.62,0,finishes[1],false);
    stencil('KEEP CLEAR',ivory,0,13.17,1.305,3.6);
    finish(hoist);
    hoist.position.z = -21;
    root.add(hoist);
    return time => { hoist.position.x = Math.sin(time*.145) * 10.8; };
  }

  function steam(root, vents) {
    const positions = [];
    const offsets = [];
    vents.forEach(([x,y,z],i) => {
      for (let j = 0; j < 21; j++) {
        positions.push(x,y,z);
        offsets.push((j + i*.32)/21);
      }
    });
    const particles = new THREE.BufferGeometry();
    particles.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    particles.setAttribute('phase',new THREE.Float32BufferAttribute(offsets,1));
    const elapsed = {value: 0};
    const vapor = new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, uniforms:{elapsed,field:weather},
      vertexShader: `
        attribute float phase;
        uniform float elapsed;
        varying float age;
        void main(){
          age = fract(phase + .135 * elapsed);
          vec3 p = position;
          p.y += 9.5 * age;
          p.x += age * (1.95 + .63 * sin(phase * 86. + elapsed * .55));
          p.z += age * cos(phase * 107. + elapsed * .4);
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = min(270.,(900. + 4350. * age) / max(1.,-view.z));
        }`,
      fragmentShader: `
        varying float age;
        uniform float elapsed;
        uniform sampler2D field;
        void main(){
          vec2 p=gl_PointCoord-.5;
          vec3 f=texture2D(field,p*.23+vec2(-.028*elapsed,.17*age)).rgb;
          float noise=dot(f,vec3(.54,.28,.18));
          float d=length(p)+.24*(noise-.5);
          float a=(1.-smoothstep(.012,.48,d))*(1.-age)*(.16+.25*noise);
          gl_FragColor=vec4(mix(vec3(.23,.45,.51),vec3(.86,.99,1.),noise-p.x*.65),a);
          #include <colorspace_fragment>
        }`,
    });
    const steamCloud = new THREE.Points(particles,vapor);
    steamCloud.frustumCulled = false;
    root.add(steamCloud);
    return time => { elapsed.value = time; };
  }

  function cooling(root) {
    const vents = [];
    // A dial above the return-line sign reads against the pipe bridge.
    const [,gx,signY]=wayfinding[2], gy=signY+2.22;
    drum(teal,gx,signY+1,-24.6,.33,1.18);
    fineDrum(iron,gx,gy,-24.58,1.38,.56,[halfPi,0,0]);
    fineDrum(ivory,gx,gy,-24.29,1.21,.08,[halfPi,0,0]);
    ring(steel,gx,gy,-24.27,1.29,.095,[0,0,0],tau,10);
    for(let i=-5;i<=5;i++) {
      const a=i*.42;
      box(i>3?orange:iron,gx+.99*Math.sin(a),gy+.99*Math.cos(a),-24.23,.091,.24,.05,[0,0,-a]);
    }
    link(dark,[gx-.16,gy-.23,-24.17],[gx+.53,gy+.74,-24.17],.066);
    drum(teal,gx,gy,-24.16,.16,.13,[halfPi,0,0]);
    function tank(x,z,h,r) {
      drum(iron,x,-.45,z,r+1.23,2.5);
      fineDrum(ivory,x,h/2,z,r,h);
      for (const y of [1.1,h*.34,h*.73,h-.48]) drum(iron,x,y,z,r+.1,.24);
      drum(teal,x,h*.69,z,r+.085,h*.18);
      drum(ice,x,h*.78,z,r+.13,.11);
      fineDrum(steel,x,h,z,r+.27,.51);
      const crown=new THREE.LatheGeometry([
        new THREE.Vector2(r-.1,0),new THREE.Vector2(r-.12,.2),
        new THREE.Vector2(r*.91,.44),new THREE.Vector2(r*.71,.66),
        new THREE.Vector2(r*.45,.8),new THREE.Vector2(r*.24,.86),
      ],32);
      add(crown,ivory,[x,h+.08,z],[1,1,1]);crown.dispose();
      drum(iron,x,h+.59,z,r*.69,1.16);
      drum(steel,x,h+1.34,z,r*.34,1.34);
      drum(dark,x,h+2.06,z,r*.38,.25);
      vents.push([x,h+2.22,z]);
      const facing=z<0 ? 0 : -Math.sign(x)*halfPi;
      const rim=r+.22;
      for(let k=0;k<18;k++) {
        const a=k*tau/18, dx=Math.sin(a), dz=Math.cos(a);
        const sx=x+rim*dx, sz=z+rim*dz;
        box(iron,sx,h*.305,sz,.17,h*.595,.2,[0,a,0]);
        box(steel,sx,h*.895,sz,.15,h*.19,.21,[0,a,0]);
        box(iron,sx,h+.88,sz,.066,1.34,.066);
        if(k%3===0) {
          box(dark,sx,h*.56,sz,.69,.35,.29,[0,a,0]);
          box(amber,sx+.16*dx,h*.56,sz+.16*dz,.47,.14,.08,[0,a,0]);
        }
      }
      for(const y of [h+.87,h+1.5]) ring(y>h+1?yellow:iron,x,y,z,rim,.054,[halfPi,0,0]);
      stencil(z>0?'03':x<0?'08':'12',ivory,x+Math.sin(facing)*rim,h*.69,z+Math.cos(facing)*rim,r*.68,facing);
      if(z<0) {
        catwalk(x,h*.42,z+r+1.5,r*1.9);
        cagedLadder(x+.71*r,h*.72,z+r+1.57,h*.56);
        const ladderX=x+.71*r;
        for(const y of [h*.45,h*.69,h-.16]) {
          for(const t of sides)link(iron,[ladderX+t*.31,y,z+r+1.57],[ladderX+t*.31,y,z+r*.69],.054);
        }
        box(iron,ladderX,h+.04,z+r*.87,1.27,.14,3.09);
        box(steel,ladderX,h+.14,z+r*.87,1.29,.061,3.13);
        for(const t of sides) {
          for(const rise of [.66,1.16])box(iron,ladderX+t*.59,h+rise,z+r*.87,.063,.063,3.01);
          for(const dz of [-1.44,1.44])box(steel,ladderX+t*.59,h+.65,z+r*.87+dz,.063,1.09,.063);
          link(iron,[ladderX+t*.49,h-.14,z+r+1.27],[ladderX+t*.49,h-1.29,z+r*.69],.083);
        }
        for(const side of sides) {
          const px=x+side*.62*r;
          drum(steel,px,h*.19,z+r+.58,.17,h*.45);
          for(const f of [.12,.27,.38]) drum(iron,px,h*f,z+r+.58,.24,.13);
        }
      }
      ring(steel,x,h+1.27,z,r-.15,.06,[halfPi,0,0]);
      for (let i=0;i<12;i++) {
        const a=i*tau/12;
        drum(steel,x+(r-.15)*Math.sin(a),h+.67,z+(r-.15)*Math.cos(a),.04,1.1);
      }
      // A bolted manway and reinforced nozzle land on the shell's front.
      const face=z+r+.14;
      drum(teal,x,2.33,face,.77,.47,[halfPi,0,0]);
      flange(ivory,x,2.33,face+.21,.65,'z',10);
      drum(ivory,x,2.33,face+.43,.61,.15,[halfPi,0,0]);
      for(const t of sides) {
        link(steel,[x+t*.36,2.1,face+.53],[x+t*.36,2.54,face+.53],.034,true);
        box(iron,x+t*.75,2.33,face+.18,.17,.51,.21);
      }
      box(teal,x,h*.47,face-.09,r*.89,.71,.13);
      stencil('COOLANT',ivory,x,h*.47,face+.005,r*.79);
      drum(teal,x+r*.62,1.18,z+r*.78,.24,1.93);
      flange(steel,x+r*.62,.37,z+r*.78,.24,'y',6);
    }
    for (const s of sides) {
      tank(11.3*s,-32,s>0?14.3:17.5,4.91);
      tank(24.4*s,5,11,4.19);
      tank(24.4*s,15,8.3,3.73);
      for (let i=0;i<3;i++) {
        const x=(18.98+i*1.05)*s;
        const y=3.5+i*1.36;
        const color = [teal,orange,steel][i];
        drum(color,x,y,-3,.42,42,[halfPi,0,0]);
        drum(color,x,(y-1)/2,-24,.42,y+1);
        drum(color,x,(y-1)/2,18,.42,y+1);
        for (let z=-23;z<=17;z+=4) drum(dark,x,y,z,.52,.31,[halfPi,0,0]);
        for(const z of [-15,9])flange(color,x,y,z,.42,'z',6);
      }
      for (let z=-23;z<=17;z+=8) {
        box(iron,s*19.76,2.1,z,3.26,7.4,.31);
        box(ice,s*18.105,4.3,z,.086,2.25,.39);
        for(const y of [3.5,4.86,6.22]) {
          box(steel,s*19.76,y-.59,z,3.15,.17,.56);
          link(iron,[s*20.62,y-1.42,z],[s*20.62,y-.5,z-.59],.063);
        }
      }
      tray([s*21.6,7.02,-23],[s*21.6,7.02,18],.47);
      drum(steel,s*6.45,4.52,-27,1.13,10.75);
      drum(teal,s*6.45,5.65,-27,1.145,3.5);
      box(iron,s*6.45,.72,-27,4,2.31,4);
      for (let i=0;i<2;i++) {
        const x = s*(3.12+i*1.48);
        drum(i===0?orange:steel,x,4.88,-27,.57,11.8);
        for (const y of [2,5,8.89]) drum(iron,x,y,-27,.68,.39);
      }
    }
    for (let i=0;i<3;i++) {
      const y=9.74+i*.99;
      drum([teal,iron,orange][i],0,y,-27,.47,23.5,[0,0,halfPi]);
      for (const x of [-9,-6,-3,0,3,6,9]) drum(steel,x,y,-27,.55,.22,[0,0,halfPi]);
    }
    catwalk(0,3.53,-24.32,26.12,orange);
    for (const s of sides) {
      ladder(s*1.58,1.9,-24.17,3.55);
      link(iron,[s*2.6,3.48,-26],[s*2.6,8.85,-26],.12);
      link(steel,[s*2.6,8.85,-26],[s*5.94,8.85,-26],.12);
      for(const x of [3.12,4.6]) for(const h of [4.7,7.31]) {
        drum(dark,s*x,h,-26.46,.3,.52,[halfPi,0,0]);
        ring(orange,s*x,h,-26.15,.41,.053);
        for(let i=0;i<3;i++)box(steel,s*x,h,-26.15,.81,.045,.04,[0,0,i*Math.PI/3]);
      }
    }
    box(iron,0,1.29,-28,27,3.9,5.7);
    box(steel,0,3.34,-28,27,.35,5.96);
    for(const s of sides) {
      box(iron,s*9.1,1.64,-24.99,3.03,2.47,.18);
      box(teal,s*9.1,1.64,-24.86,2.73,2.16,.11);
      stencil('ISOLATE',ivory,s*9.1,2.2,-24.792,2.15);
      for(let i=0;i<6;i++)box(dark,s*9.1,1.11+i*.13,-24.784,2.11,.047,.026);
    }
    for (let x=-9;x<=9;x+=2) box(ice,x,2.6,-25.09,1.34,.091,.19);
    finish(root);
    return steam(root, vents);
  }
  function radar(root) {
    const mounts = [
      [-12, -32, 13, .44], [11.6, -33, 16.2, -.49],
      [-28, 6, 11.8, 1.13], [27, 6, 12.6, -1.09],
    ];
    for (const [x,z,h] of mounts) {
      drum(dark,x,-.24,z,5.26,3.93);
      drum(steel,x,2.1,z,4.31,1.71);
      drum(iron,x,3.01,z,3.46,.17);
      for(let i=0;i<12;i++) {
        const a=i*tau/12;
        drum(iron,x+3.79*Math.sin(a),3.01,z+3.79*Math.cos(a),.085,.12);
      }
      drum(iron,x,h*.5,z,.82,h);
      for (let i=0;i<4;i++) {
        const a=i*halfPi+Math.PI/4;
        const dx=Math.cos(a), dz=Math.sin(a);
        link(ivory,[x+dx*3.8,1.48,z+dz*3.8],[x+dx*1.4,h-.84,z+dz*1.4],.18);
        for (let j=0;j<3;j++) {
          const r=3.8-j*.8;
          const next=3.8-(j+1)*.8;
          const rise=(h-2.32)/3;
          link(steel,[x+dx*r,1.48+rise*j,z+dz*r],[x-dz*next,1.48+rise*(j+1),z+dx*next],.095);
        }
      }
      drum(iron,x,h-1,z,2.16,.78);
      drum(ice,x,h-.63,z,2.03,.13);
      drum(steel,x,h-.27,z,1.55,.61);
      drum(dark,x,h+.75,z,.84,1.71);
      for(const y of [h*.42,h*.73]) {
        drum(iron,x,y,z,2.28,.26);
        ring(steel,x,y+.92,z,2.16,.057,[halfPi,0,0]);
        for(let i=0;i<12;i++) {
          const a=tau*i/12;
          box(steel,x+2.16*Math.cos(a),y+.49,z+2.16*Math.sin(a),.082,.88,.082);
        }
      }
      ladder(x,h*.63,z+1.06,h*.67);
      tray([x-.95,2.4,z+.79],[x-.95,h-.35,z+.79],.31);
      for(const t of sides) {
        box(iron,x+t*2.77,1.26,z+3.31,1.16,2.53,.69);
        box(ivory,x+t*2.77,1.31,z+3.69,.96,2.14,.13);
        box(dark,x+t*2.77,1.77,z+3.78,.72,.37,.04);
        for(let j=0;j<4;j++)box(steel,x+t*2.77,.64+j*.16,z+3.78,.73,.045,.067);
        stencil('HV',orange,x+t*2.77,1.2,z+3.78,.57);
        cable([x+t*.77,3.21,z+.68],[x+t*2.77,2.49,z+3.27],.48,.07);
      }
      // Slew teeth and a fixed motor sit below the scan/elevation joint.
      for(let i=0;i<20;i++) {
        const a=i*tau/20;
        box(steel,x+1.99*Math.sin(a),h-.48,z+1.99*Math.cos(a),.21,.16,.19,[0,a,0]);
      }
      drum(orange,x+1.69,h+.08,z+.77,.31,.91);
      drum(steel,x+1.69,h+.63,z+.77,.38,.23);
      for(const s of sides) {
        cable([x+.55*s,h-.26,z],[x+4.2*s,2.72,z],1.12,.048);
        box(amber,x+1.99*s,h-.94,z+.83,.22,.11,.15);
      }
    }
    for (const s of sides) {
      const x = s*20;
      box(iron,x,1.36,4,3.45,5.1,21);
      for (let i=0;i<5;i++) {
        const z = -4+i*4;
        box(steel,x,4.23,z,2.81,1.05,3.3);
        box(ice,x-s*1.47,4.21,z,.15,.24,2.3);
        drum(steel,x,7.7,z,.12,6.3);
        drum(red,x,10.97,z,.16,.36);
        for (let j=0;j<3;j++) box(ivory,x,9.85-j*.81,z,.23,.09,1.28+j*.26);
      }
    }
    finish(root);
    const antenna = new THREE.Group();
    const bowl = new THREE.RingGeometry(.10,5.14,48,7);
    const pos = bowl.attributes.position;
    for (let i=0; i<pos.count; i++) pos.setZ(i, (pos.getX(i)**2+pos.getY(i)**2)*.076);
    bowl.computeVertexNormals();
    add(bowl,ivory,[0,0,0],[1,1,1]);
    const indices = bowl.index.array;
    for (let i=0; i<indices.length; i+=3) {
      const first = indices[i];
      indices[i] = indices[i+1];
      indices[i+1] = first;
    }
    bowl.computeVertexNormals();
    add(bowl,iron,[0,0,-.08],[1,1,1]);
    bowl.dispose();
    ring(steel,0,0,2.01,5.14,.12);
    ring(ice,0,0,2.12,5.12,.042);
    ring(steel,0,0,.92,3.47,.064);
    drum(iron,0,0,.09,.79,.69,[halfPi,0,0]);
    drum(dark,0,0,4.55,.48,1.03,[halfPi,0,0]);
    drum(red,0,0,5.21,.26,.46,[halfPi,0,0]);
    drum(steel,0,0,-.64,.91,.48,[halfPi,0,0]);
    flange(iron,0,0,-.96,.67,'z',8);
    for(const s of sides) {
      box(iron,s*.91,0,-.56,.26,1.47,.57);
      drum(steel,s*1.1,0,-.56,.31,.39,[0,0,halfPi]);
      cable([s*.47,-.13,-.87],[s*1.03,-.63,-.51],.18,.064);
    }
    for (let i=0;i<16;i++) {
      const a=i*tau/16;
      const x=Math.cos(a), y=Math.sin(a);
      link(steel,[0,0,-.2],[x*3.5,y*3.5,.76],.049);
      link(steel,[x*3.5,y*3.5,.76],[x*5.14,y*5.14,2],.049);
      if (i%4 === 0) link(dark,[x*4.67,y*4.67,1.62],[0,0,4.68],.063);
      if(i%2===0) {
        box(steel,x*4.68,y*4.68,1.7,.18,.41,.087,[0,0,a]);
        drum(iron,x*4.68,y*4.68,1.77,.063,.047,[halfPi,0,0]);
      }
    }
    for(const r of [1.4,2.45,4.39]) ring('#738592',0,0,.076*r*r+.017,r,.023);
    for(let i=0;i<8;i++) {
      const a=i*tau/8;
      box(iron,5.14*Math.cos(a),5.14*Math.sin(a),2.05,.29,.82,.24,[0,0,a]);
      box(i%2 ? red : ice,5.14*Math.cos(a),5.14*Math.sin(a),2.19,.132,.51,.07,[0,0,a]);
    }
    finish(antenna);
    const scanners = mounts.map(([x,z,h])=>{
      const dish = antenna.clone();
      dish.position.set(x,h+1.48,z);
      dish.rotation.order = 'YXZ';
      root.add(dish);
      return dish;
    });
    return time => {
      scanners.forEach((dish,i)=>{
        dish.rotation.y = mounts[i][3] + .78*Math.sin(time*.23+i*1.34);
        dish.rotation.x = -.46-.19*Math.sin(time*.31+i*1.6);
      });
    };
  }

  // Each bay has a double flange truss and a recessed strip of work lights.
  function roofBay(side,z) {
    box(iron,9.4*side,15.04,z,18.8,.24,1.03);
    box(steel,9.4*side,14.04,z,18.8,.15,.78);
    box(dark,9.4*side,13.92,z,18.8,.12,.68);
    for (let i=0;i<14;i++) {
      const a = i%2 ? 14.05 : 15;
      link(iron,[1.33*i*side,a,z],[1.33*(i+1)*side,29.05-a,z],.082);
    }
    for (const offset of [1.33,6.65,11.97,15.96]) {
      box(steel,offset*side,14.51,z,.11,1.03,.54);
      box(iron,offset*side,14.1,z,.41,.25,.82);
      for(const t of sides)box(steel,offset*side,14.61,z+t*.33,.38,.57,.057);
    }
    const x=6.84*side;
    box(iron,x,13.81,z,7.96,.17,.85);
    for (const t of sides) {
      box(steel,x,13.72,z+t*.34,7.94,.12,.12);
      box(white,x+t*1.92,13.69,z,3.71,.13,.53);
    }
  }

  function hangarMist(root) {
    // Soft falloff under the strip lights, drawn together without extra shadow maps.
    const strips=[];
    for (const side of sides) {
      for (let j=0;j<7;j++) {
        const plane=new THREE.PlaneGeometry(14,12);
        plane.translate(6.84*side,8.19,-23.8+j*7.64);
        strips.push(plane);
      }
    }
    const mist = new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      vertexShader:`
        varying vec2 sheet;
        void main(){
          sheet = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 sheet;
        void main(){
          float t = .956-sheet.y;
          float d = abs(sheet.x-.5);
          float halo = exp(-abs(t)*36.)*(1.-smoothstep(.21,.37,d));
          float haze = (1.-smoothstep(.04,.34+t*.16,d))*smoothstep(.0,1.,sheet.y);
          float glow = .25*halo + .059*haze*smoothstep(-.02,.04,t);
          gl_FragColor = vec4(mix(vec3(.52,.74,.89),vec3(1.,.93,.73),halo),glow);
          #include <colorspace_fragment>
        }`,
    });
    mist.forceSinglePass=true;
    root.add(new THREE.Mesh(mergeGeometries(strips,false),mist));
    for (const strip of strips) strip.dispose();
  }

  function hangar(root) {
    box(iron,0,7.1,-27,42,17.4,2.26);
    box(dark,0,7.1,-25.78,12,15.8,.4);
    box(steel,0,4.92,-25.45,9.74,10.3,.46);
    for (let y=.46;y<10.05;y+=.49) box(iron,0,y,-25.17,9.64,.41,.14);
    box(dark,0,10.68,-25.23,11.31,1.27,1.36);
    box(amber,0,10.62,-24.52,10.26,.15,.11);
    box(steel,0,11.34,-25.03,11.68,.18,1.92);
    box(iron,0,10.71,-25.01,2.13,.89,.39);
    stencil('KEEP CLEAR',ivory,0,10.71,-24.797,1.98);
    for (const y of [11.94,12.52]) box(orange,0,y,-24.12,11.51,.063,.067);
    for (let i=-4;i<=4;i++) {
      const x=i*1.43;
      box(steel,x,11.96,-24.12,.069,1.21,.07);
      box(iron,x,10.6,-24.49,.13,1.24,.23);
      box(iron,x,12.92,-25.65,1.28,3.1,.32);
      for (let k=0;k<4;k++) box(steel,x,12.31+k*.36,-25.4,.94,.1,.21,[.25,0,0]);
    }
    box(dark,0,15.66,-1,42,1.04,51);
    box(iron,0,14.85,-1,1.44,.72,49.9);
    for (const side of sides) {
      box(iron,20.22*side,6.66,-1,1.83,18.1,50);
      box(dark,14.83*side,14.86,-1,1.04,.97,49.97);
      box(orange,18.8*side,4.6,-1,.91,1.02,49.87);
      drum(steel,side*1.17,14.65,-1,.2,49.9,[halfPi,0,0]);
      drum('#a06742',side*1.65,14.76,-1,.12,49.9,[halfPi,0,0]);
      // The crane blocks shared with the open deck sit at the ends of these rails.
      const railX=11.5*side, hookZ=side>0 ? -19 : -25;
      box(iron,railX,15.02,-1,.33,.33,49.81);
      box(orange,railX,14.89,-1,.64,.1,49.8);
      box(dark,railX,14.97,hookZ,1.2,.41,1.52);
      for (const t of sides) {
        box(iron,railX+t*.47,14.71,hookZ,.21,.48,.9);
        drum(steel,railX+t*.46,14.68,hookZ+.48,.17,.12,[halfPi,0,0]);
      }
      // Cable festoons and the bridge drive stay above the entire flight lane.
      tray([side*17.6,13.18,-23],[side*17.6,13.18,21],.38);
      for(let j=0;j<6;j++)cable([railX,14.55,-22+j*1.31],[railX,14.55,-20.69+j*1.31],.72,.031);
      drum(steel,railX,14.4,hookZ,.31,1.49,[halfPi,0,0]);
      drum(orange,railX,14.4,hookZ+.92,.26,.34,[halfPi,0,0]);
      for (const [x,y,r,col] of [[18.85,5.57,.25,iron],[18.83,6.17,.16,steel],[18.85,12.37,.28,orange]]) {
        drum(col,side*x,y,-1,r,49.7,[halfPi,0,0]);
      }
      for (let j=0;j<7;j++) {
        const z=-23.8+j*7.64;
        box(dark,19*side,6.96,z,1.47,16.3,1.03);
        box(steel,18.35*side,9.57,z,.34,10.13,.41);
        box(yellow,18.31*side,2.61,z,.34,3.6,.59);
        box(steel,18.82*side,.22,z,1.44,.34,1.57);
        for(const t of sides) {
          box(iron,18.32*side+t*.23,.45,z+.46,.16,.16,.18);
          box(iron,18.32*side+t*.23,.45,z-.46,.16,.16,.18);
        }
        link(iron,[19.06*side,10.69,z],[12.34*side,14.63,z],.53);
        box(ice,18.15*side,7.02,z,.09,3.66,.19);
        link(steel,[18.55*side,10.12,z],[12.19*side,13.89,z],.096);
        roofBay(side,z);
        for (const y of [1.12,4.54,9.8,11.09]) box(iron,18.58*side,y,z,1.06,.3,1.35);
        if (j===6) continue;
        box(dark,19.14*side,8.96,z+3.82,.43,4.62,6.78);
        for (let k=0;k<6;k++) box(iron,18.88*side,7.09+k*.74,z+3.82,.75,.18,6.64,[0,0,-side*.38]);
        for (const dx of [-2.2,0,2.2]) {
          box(iron,19.13*side,2.28,z+3.82+dx,.5,3.26,2.08);
          box(dark,18.83*side,2.95,z+3.82+dx,.16,.8,1.36);
          for (let k=0;k<3;k++) box(steel,18.73*side,2.72+k*.23,z+3.82+dx,.08,.065,1.19);
          box(steel,18.81*side,2.28,z+4.46+dx,.13,2.81,.044);
          box(orange,18.71*side,2.13,z+4.46+dx,.09,.26,.18);
        }
        for (const y of [5.57,6.17,12.37]) drum(dark,18.84*side,y,z+3.82,y===6.17 ? .22 : .35,.23,[halfPi,0,0]);
      }
      const x=11.5*side, y=7.12;
      box(dark,x,y,-25.82,12.93,13.26,.31);
      drum(dark,x,y,-25.84,5.92,.81,[halfPi,0,0]);
      ring(iron,x,y,-25.35,5.88,.54);
      ring(steel,x,y,-25.03,6.18,.14);
      ring(orange,x,y,-25.05,5.43,.21);
      ring(amber,x,y,-24.90,5.39,.072);
      ring(dark,x,y,-24.54,5.02,.16);
      stencil('AIR',ivory,x,y+6.62,-25.23,2.5);
      for(const t of sides) {
        box(iron,x+t*5.7,1.28,-25.13,.62,1.97,1.71);
        box(yellow,x+t*5.7,2.38,-24.27,.67,.28,.08);
        // Divided access leaf, hinge pin and latch for the turbine guard.
        box(steel,x+t*5.24,y,-24.47,.13,5.38,.14);
        for(const h of [y-2.18,y+2.18])drum(iron,x+t*5.24,h,-24.4,.11,.31);
        box(orange,x+t*4.96,y-.51,-24.38,.14,.69,.16);
      }
      for (const r of [2.1,3.65,4.86]) ring(iron,x,y,-24.54,r,.041);
      for (let i=0;i<16;i++) {
        const a=i*tau/16, dx=Math.cos(a), dy=Math.sin(a);
        box(i%2 ? iron : steel,x+5.86*dx,y+5.86*dy,-24.92,.86,.42,.52,[0,0,a]);
        drum(dark,x+5.91*dx,y+5.91*dy,-24.62,.133,.14,[halfPi,0,0]);
        if (i%2===0) {
          link(iron,[x,y,-24.43],[x+5.78*dx,y+5.78*dy,-24.59],.068);
          drum(steel,x+.88*dx,y+.88*dy,-24.29,.072,.14,[halfPi,0,0]);
        }
      }
      drum(iron,x,y,-24.7,1.08,.76,[halfPi,0,0]);
      ring(steel,x,y,-24.32,1.04,.075);
      drum(orange,x,y,-24.29,.72,.33,[halfPi,0,0]);
      drum(dark,x,y,-24.13,.5,.1,[halfPi,0,0]);
      drum(steel,x,y,-24.07,.31,.09,[halfPi,0,0]);
      box(iron,x,.45,-25.13,12.94,.91,1.92);
      box(orange,side*5.31,5.17,-25.11,.65,10.4,.92);
      box(ice,side*5.32,5.77,-24.61,.11,7.38,.12);
      for (let j=0;j<7;j++) box(dark,side*5.31,.23+j*.28,-24.62,.6,.107,.08,[0,0,-side*.43]);
    }
    finish(root);
    hangarMist(root);
    const rotor = new THREE.Group();
    const blade = new THREE.BoxGeometry(1,1,1,1,6,1);
    const positions=blade.attributes.position;
    for(let i=0;i<positions.count;i++) {
      const f=positions.getY(i)+.5;
      const chord=positions.getX(i)*(.45+1.64*f-.7*f*f);
      positions.setX(i,chord+1.18*f*f-.63*f);
      positions.setY(i,.7+4*f);
      positions.setZ(i,positions.getZ(i)*.1+chord*(.5-.21*f));
      blade.attributes.uv.setXY(i,positions.getX(i),positions.getY(i));
    }
    blade.computeVertexNormals();
    for (let i=0;i<10;i++) {
      const a=i*tau/10;
      add(blade,steel,[0,0,0],[1,1,1],[0,0,a]);
      const tipRotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-.28,a,'ZXY'));
      box(yellow,-4.71*Math.sin(a)+.55*Math.cos(a),4.71*Math.cos(a)+.55*Math.sin(a),0,1.39,.16,.12,tipRotation);
    }
    blade.dispose();
    finish(rotor);
    const fans = sides.map(s=>{
      const fan=rotor.clone();
      fan.position.set(11.5*s,7.12,-25.04);
      root.add(fan);
      return fan;
    });
    return time=>{
      fans[0].rotation.z=time*1.14;
      fans[1].rotation.z=-time*1.52;
    };
  }

  function manifold(s) {
    const x=15.2*s, riser=19.55*s;
    // Service platform with louvers and guardrail below the paired feed pipes.
    box(dark,x,1.08,-30,5.2,6.16,5.83);
    box(iron,x,4.16,-30,5.65,.48,6.14);
    box(steel,x,4.43,-30,5.67,.084,6.18);
    for (let i=-1;i<=1;i++) {
      const panel=x+i*1.56;
      box(iron,panel,1.75,-27.05,1.41,4.18,.31);
      box(dark,panel,2,-26.84,1.13,2.71,.17);
      for (let j=0;j<8;j++) box(steel,panel,.94+j*.31,-26.69,1.03,.086,.19,[.4,0,0]);
      box(amber,panel,3.66,-26.87,.73,.079,.12);
    }
    for (let i=-2;i<=2;i++) box(steel,x+1.34*i,4.99,-27.05,.058,1.12,.077);
    for (const y of [5,5.52]) box(orange,x,y,-27.05,5.43,.071,.071);
    box(iron,x,8.04,-30,2.12,8.08,2.12);
    box(dark,x,8.17,-28.89,.66,6.49,.18);
    box(amber,x,8.17,-28.78,.192,5.95,.097);
    for (const y of [4.75,6.18,10.44,11.74]) {
      box(dark,x,y,-30,2.47,.58,2.55);
      box(y>11 ? orange : steel,x,y+.17,-30,2.52,.14,2.57);
      for (const t of sides) drum(iron,x+.87*t,y-.071,-28.69,.083,.13,[halfPi,0,0]);
    }
    for (const t of sides) {
      box(steel,x+t*.89,8.35,-28.92,.18,7.62,.2);
      link(iron,[x+t*2.14,4.4,-29.6],[x+t*.95,6.08,-29.6],.21);
      drum(steel,x+t*.6,12.63,-30,.21,1.59);
      drum(dark,x+t*.6,13.39,-30,.26,.28);
    }
    tray([x-1.13,4.65,-29.08],[x-1.13,11.51,-29.08],.3);
    cagedLadder(x+1.49,7.68,-28.68,6.42);
    box(iron,x,3.88,-26.72,2.23,.46,.12);
    stencil('HV',ivory,x,3.88,-26.643,1.56);
    // The load path runs from each bend through a saddle and braced column to the waterline.
    box(iron,riser,2.51,-28.85,1.17,9.36,1.24);
    box(dark,riser,.49,-28.85,2.21,4.8,2.31);
    box(orange,riser,3.07,-28.85,1.45,.39,1.49);
    box(dark,riser,6.47,-28.85,1.59,.49,1.68);
    for (const z of [-27.12,-23.81]) {
      link(iron,[riser,3.71,-28.85],[riser,6.57,z],.18);
      box(orange,riser,6.61,z,1.22,.18,.56);
    }
    box(iron,riser,6.45,-25.11,.59,.33,7.8);
    for (const [height,radius,paint] of [[7.11,.317,'#be693d'],[8.15,.451,steel]]) {
      drum(paint,s*16.8,height,-30,radius,3.2,[0,0,halfPi]);
      ring(paint,s*18.4,height,-28.85,1.15,radius,[halfPi,0,s>0 ? -halfPi : Math.PI],halfPi);
      drum(paint,riser,height,-24.425,radius,8.85,[halfPi,0,0]);
      for (const z of [-28.6,-27.12,-23.81,-21.47]) {
        drum(dark,riser,height,z,radius+.12,.26,[halfPi,0,0]);
        drum(iron,riser,height,z+.14,radius+.14,.06,[halfPi,0,0]);
      }
      for (const dx of [16.47,18.24]) drum(iron,s*dx,height,-30,radius+.16,.34,[0,0,halfPi]);
      flange(paint,riser,height,-25.84,radius,'z',8);
    }
    // Isolation valve, actuator and handwheel connect to the upper feed.
    drum(iron,riser,8.15,-22.42,.65,.83,[halfPi,0,0]);
    flange(steel,riser,8.15,-22.94,.45,'z',8);
    flange(steel,riser,8.15,-21.9,.45,'z',8);
    drum(steel,riser,8.81,-22.42,.18,.89);
    box(orange,riser,9.43,-22.42,.83,.64,.87);
    ring(iron,riser,9.85,-22.42,.53,.055,[halfPi,0,0]);
    for(let j=0;j<4;j++)link(steel,[riser,9.85,-22.42],[riser+.51*Math.cos(j*halfPi),9.85,-22.42+.51*Math.sin(j*halfPi)],.026);
  }

  function reactor(root) {
    for (const s of sides) {
      for (let i=0;i<4;i++) {
        const x = (19.55 + (i%2)*.53)*s;
        const z = -20+i*12;
        const h= i%2 ? 7.5 : 10.5;
        drum(iron,x,(h-2)*.5,z,1.33,h+2);
        drum(orange,x,h*.79,z,1.35,h*.31);
        for (let j=0;j<4;j++) drum(amber,x,h-1.14-j*.54,z,1.383,.16);
        drum(dark,x,h,z,1.47,.82);
        drum(white,x,h+.43,z,.95,.14);
        drum(steel,x,h+1,z,.36,1.31);
        drum(iron,x,h+1.57,z,.46,.25);
        drum(dark,x,1.14,z,1.51,1.37);
        for (const y of [2.08,h*.61]) drum(steel,x,y,z,1.4,.19);
        for (let j=0;j<8;j++) {
          const a=j*tau/8;
          box(iron,x+1.33*Math.cos(a),h*.31+1,z+1.33*Math.sin(a),.14,h*.62-2,.18,[0,-a,0]);
        }
        drum(steel,x,-.31,z,1.77,.31);
        // The luminous coil band is protected by a segmented ceramic shroud.
        for(let j=0;j<8;j++) {
          const a=j*tau/8;
          box(j%2?iron:ivory,x+1.39*Math.cos(a),h-.99,z+1.39*Math.sin(a),.15,2.2,.31,[0,-a,0]);
          if(j%2===0)drum(iron,x+1.6*Math.cos(a),-.11,z+1.6*Math.sin(a),.071,.14);
        }
        const face=x-s*1.38;
        box(iron,face,h*.44,z,.15,1.58,.86);
        box(steel,face-s*.094,h*.44,z,.066,1.29,.67);
        stencil('HV',yellow,face-s*.137,h*.44,z,.65,-s*halfPi);
        drum(steel,x,1.71,z+1.2,.19,1.43,[halfPi,0,0]);
        flange(iron,x,1.71,z+1.85,.19,'z',6);
      }
      manifold(s);
    }
    finish(root);
    const wheels=[];
    for (const [radius,count,depth] of [[12.38,12,-41.57],[10.83,8,-42.55]]) {
      const rotor = new THREE.Group();
      for(let i=0;i<count;i++) {
        const a = i*tau/count;
        ring(i%3?amber:white,0,0,0,radius,.125,[0,0,a],tau/count*.84);
        ring(orange,0,0,-.12,radius-.33,.056,[0,0,a],tau/count*.53);
        box(i%2?amber:white,Math.cos(a)*radius,Math.sin(a)*radius,0,.72,.13,.25,[0,0,a]);
      }
      finish(rotor);
      rotor.position.set(0,13,depth);
      root.add(rotor);
      wheels.push(rotor);
    }
    const elapsed={value:0};
    const field = new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{elapsed},
      vertexShader:`
        varying vec2 disc;
        void main(){
          disc = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 disc;
        uniform float elapsed;
        void main(){
          float radius = length(disc);
          float angle = atan(disc.y,disc.x);
          float flow = .21 * sin(angle * 8. - elapsed * 2.3 + radius * 2.)
                     + .09 * sin(angle * 17. + elapsed * 5.);
          float band = exp(-.62 * abs(radius - 12.3));
          float flare = exp(-6. * abs(radius - 11.76 - flow));
          float glow = .14 * exp(-.28 * radius) + .77 * band + .89 * flare;
          float pulse = .72 + .22 * cos(angle * 3. + elapsed * 1.82);
          gl_FragColor = vec4(1.,.165 + flare * .12,.016,glow * pulse);
          #include <colorspace_fragment>
        }`,
    });
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(40,40),field);
    aura.position.set(0,13,-41.18);
    root.add(aura);
    return time=>{
      elapsed.value = time;
      wheels[0].rotation.z=time*.31;
      wheels[1].rotation.z=-time*.51;
    };
  }

  const hemi = scene.children.find(object=>object.isHemisphereLight);
  const [key,fill] = scene.children.filter(object=>object.isDirectionalLight);
  const climates = [
    {sky:'#d3e8f5',ground:'#394452',ambient:.62,sun:'#fff1d6',power:3.55,rim:'#afd4ec',bounce:.48,near:9,far:104,env:.68},
    {sky:'#e2f5ff',ground:'#785949',ambient:.70,sun:'#ffca91',power:4.42,rim:'#cae6ff',bounce:.56,near:12,far:115,env:.63},
    {sky:'#b9eff2',ground:'#335263',ambient:.66,sun:'#d7fcff',power:2.54,rim:'#82dbf7',bounce:.51,near:8,far:82,env:.60},
    {sky:'#a5c7ff',ground:'#485784',ambient:.54,sun:'#ccc9fe',power:2.21,rim:'#98baff',bounce:.50,near:11,far:98,env:.36},
    {sky:'#c2d3e1',ground:'#425062',ambient:.63,sun:'#d0efff',power:2.75,rim:'#ffbd91',bounce:.45,near:6,far:71,env:.38},
    {sky:'#ffd7b9',ground:'#66444a',ambient:.65,sun:'#ff985d',power:4.32,rim:'#a7d3ff',bounce:.68,near:10,far:111,env:.52},
  ];
  const builders = [landing,terminal,cooling,radar,hangar,reactor];
  let active;
  function set(index) {
    if (!Number.isInteger(index) || index<0 || index>=builders.length) return;
    let next=cache.get(index);
    if (!next) {
      const group = new THREE.Group();
      addWayfinding(index);
      const animate=builders[index](group);
      next = {group,animate};
      cache.set(index,next);
    }
    if (active !== next) {
      if (active) stage.remove(active.group);
      stage.add(next.group);
      active=next;
    }
    const c=climates[index];
    scene.environmentIntensity=c.env;
    if (hemi) {
      hemi.color.set(c.sky);
      hemi.groundColor.set(c.ground);
      hemi.intensity=c.ambient;
    }
    if (key) {
      key.color.set(c.sun);
      key.intensity=c.power;
      if (index===4) key.position.set(-9,13,-5);
      else key.position.set(-32,38,-38);
    }
    if (fill) {
      fill.color.set(c.rim);
      fill.intensity=c.bounce;
    }
    if (scene.fog?.isFog) {
      scene.fog.near=c.near;
      scene.fog.far=c.far;
    }
  }
  set(0);
  return {
    set,
    update(time,dt) { active.animate?.(time); },
  };
}
