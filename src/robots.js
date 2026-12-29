export function buildRobotFactory(THREE, mergeGeometries) {
  const dark = 0x39434b, black = 0x141d23, steel = 0x778992, edge = 0xc5d1d1;
  const white = 0xf1ecdc, grey = 0xacbab8, orange = 0xff701c;
  const yellow = 0xffb42f, red = 0xea4232, brass = 0xb58053;
  const amber = 0xff600b, hot = 0xffad31, vent = 0x40231b;
  const lacquer = 0xa83b2d, petrol = 0x28646a, indigo = 0x39445e, violet = 0x737d9f;
  const seal = 0x20292d;
  const mint = 0x32ffd7, blue = 0x6398ff;
  const sides = [-1, 1], tau = Math.PI * 2;
  const templates = new Map();

  // Paint chips, rust and surface relief share the same periodic height field.
  function weatheredMetal() {
    const size = 512, count = size * size;
    const field = new Float32Array(count), scratches = new Float32Array(count), flows = new Float32Array(count);
    let seed = 7319;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const at = (x, y) => (y & (size-1)) * size + (x & (size-1));
    for (let period = 32; period >= 1; period /= 2) {
      const cells = size / period;
      const noise = Float32Array.from({length: cells * cells}, () => random() - .5);
      const sample = (x, y) => noise[(y % cells) * cells + x % cells];
      for (let y = 0; y < size; y++) {
        const v = y / period, row = Math.floor(v), fy = v - row;
        for (let x = 0; x < size; x++) {
          const u = x / period, col = Math.floor(u), fx = u - col;
          const a = sample(col, row) * (1 - fx) + sample(col + 1, row) * fx;
          const b = sample(col, row + 1) * (1 - fx) + sample(col + 1, row + 1) * fx;
          field[at(x,y)] += (a * (1 - fy) + b * fy) * (period > 4 ? .76 : .57);
        }
      }
    }
    for (let i = 0; i < 740; i++) {
      const x = random() * size, y = random() * size, angle = random() * tau;
      const length = 2 + random() ** 4 * 44;
      for (let j = 0; j < length; j++) {
        const index = at(x + Math.sin(angle)*j, y + Math.cos(angle)*j);
        scratches[index] = (.42 + .58 * random()) * Math.sin(Math.PI*j/length);
      }
    }
    // Fine salt and oil runs gather beneath fasteners and panel breaks. Keep
    // them in the shared atlas so animated armor gains vertical wear without
    // adding meshes, materials, or render calls.
    for (let i = 0; i < 368; i++) {
      const x = random() * size, y = random() * size;
      const length = 8 + random() ** 2.2 * 72;
      const width = .55 + random() * 1.25;
      const strength = .28 + random() * .48;
      for (let j = 0; j < length; j++) {
        const taper = Math.sin(Math.PI * (j + 1) / (length + 1)) ** .55;
        const cx = x + Math.sin((j + y) * .037) * (1 + j * .012);
        for (let dx = -2; dx <= 2; dx++) {
          const edge = Math.exp(-((dx / width) ** 2) * 1.4) * taper * strength;
          const index = at(cx + dx, y + j);
          flows[index] = Math.max(flows[index], edge * (dx === 0 ? 1 : .7));
        }
      }
    }
    // Fractures branch across the same tile as the enamel. Store the fault
    // lines in the unused finish channels so battle damage needs no new map.
    const faults = new Float32Array(count);
    for (let i = 0; i < 84; i++) {
      let x = random()*size, y = random()*size, angle = random()*tau;
      for (let step = 0; step < 10; step++) {
        angle += random()*1.6 - .8;
        const length = 2 + random()*6;
        for (let j = 0; j < length; j++) {
          x += Math.sin(angle);
          y += Math.cos(angle);
          faults[at(x,y)] = 1;
          faults[at(x+1,y)] = .48;
          faults[at(x,y-1)] = .36;
        }
      }
    }
    const paint = new Uint8ClampedArray(count*4), relief = new Uint8ClampedArray(count*4);
    const finish = new Uint8ClampedArray(count*4);
    for (let i = 0; i < count; i++) {
      const dirt = field[i], scratch = scratches[i], flow = flows[i];
      const rust = Math.min(1, Math.max(0, (dirt - .6) * 4.3 + flow * .31));
      const chip = Math.min(1, Math.max(0, (dirt + scratch*.45 - .79)*17));
      const tint = 235 - dirt * 48 - scratch * 101;
      paint.set([tint-rust*76-chip*68-flow*14, tint-rust*132-chip*17-flow*23, tint-rust*139-chip*4+flow*8, 255], 4*i);
      finish.set([107 + dirt*131 + faults[i]*145 + flow*28, 136 + dirt*44 + rust*76 - scratch*92 - flow*19,
        157 - rust*100 + scratch*98 + chip*152 + flow*18, faults[i]*255], 4*i);
      field[i] = dirt * .30 - rust * .56 - chip*.62 - scratch - flow*.16;
    }
    for (let i = 0; i < count; i++) {
      const x = i % size, y = i >> 9;
      const dx = field[at(x-1,y)] - field[at(x+1,y)];
      const dy = field[at(x,y-1)] - field[at(x,y+1)];
      const scale = 127 / Math.hypot(dx,dy,1);
      relief.set([128 + dx*scale, 128 + dy*scale, 128 + scale, 255], 4*i);
    }
    function tile(pixels) {
      const texture = new THREE.DataTexture(new Uint8Array(pixels.buffer), size, size);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return texture;
    }
    const map = tile(paint), finishMap = tile(finish);
    map.colorSpace = THREE.SRGBColorSpace;
    return {map, roughnessMap:finishMap, metalnessMap:finishMap, normalMap:tile(relief)};
  }
  const surface = weatheredMetal();

  // A single radial lens atlas for every energy source. Hot spots and fine
  // filaments fade into a continuous glow under mipmapping at combat range.
  function reactorLens() {
    const size = 512, data = new Uint8ClampedArray(size*size*4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x+.5)*2/size-1, v = (y+.5)*2/size-1;
        const d = Math.hypot(u,v), a = Math.atan2(v,u);
        // A small hot emitter sits behind a dark iris, a copper throat and
        // the front optical seal. The same atlas stays legible on a scout.
        const heat = Math.exp(-28*d*d);
        const turbulence = Math.sin(a*7+d*4)*.007 + Math.sin(a*19+d*13)*.003;
        const rotor = (.5+.5*Math.cos(a*24-7*d))**7 * Math.exp(-110*(d-.515)**2);
        const plasma = Math.exp(-2800*(d-.318-turbulence)**2);
        const arc = Math.exp(-4200*(d-.636)**2) * (Math.sin(a*6) > -.7 ? 1 : .12);
        const coil = Math.exp(-6800*(d-.761)**2) + .57*Math.exp(-9700*(d-.929)**2);
        const ticks = (.5+.5*Math.cos(a*48))**10 * Math.exp(-1400*(d-.832)**2);
        const spark = rotor*.42 + plasma*.51 + arc*.83 + .37*coil + ticks*.76;
        const cavity = 1 - .85*Math.exp(-1350*(d-.704)**2) - .73*Math.exp(-1600*(d-.963)**2);
        const flux = Math.exp(-6*d*d);
        const throat = Math.exp(-170*(d-.877)**2) * (.29+.71*Math.max(0,Math.cos(a-2.2)));
        const reflection = Math.exp(-1250*(d-.903)**2)*Math.max(0,Math.cos(a-2.18))**18;
        data.set([cavity*(25 + flux*152 + heat*179 + spark*187 + throat*53)+reflection*84,
          cavity*(9 + flux*37 + heat*163 + spark*69 + throat*21)+reflection*84,
          cavity*(5 + flux*10 + heat**2*81 + spark*12 + throat*8)+reflection*76,255],4*(y*size+x));
      }
    }
    const texture = new THREE.DataTexture(new Uint8Array(data.buffer),size,size);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
  const lens = reactorLens();
  const cube = new THREE.BoxGeometry();
  const tube = new THREE.CylinderGeometry(1, 1, 1, 16);
  const disc = new THREE.CylinderGeometry(1, 1, 1, 48);
  const bearing = new THREE.CylinderGeometry(1, 1, 1, 32);
  const rivet = new THREE.CylinderGeometry(1, 1, 1, 6);
  // Only the front faces of inset bearings and fasteners are exposed.
  const stud = rivet.clone();
  for (const part of [stud, disc, bearing]) {
    part.setIndex(new THREE.BufferAttribute(part.index.array.slice(0,part.groups[2].start),1));
    part.clearGroups();
  }
  const ring = new THREE.TorusGeometry(1, .073, 10, 64);
  const vec = THREE.Vector3;

  // Each rigid assembly uses one draw call. Project UVs once in its own space
  // so panel wear follows animated limbs without a triplanar fragment shader.
  function assembly(draw, texels = .36, shellSegments = 24) {
    const pieces = [];
    function paint(g, color, formed = false) {
      const pos = g.attributes.position, norm = g.attributes.normal;
      const tint = new THREE.Color(color);
      const rgb = g.attributes.color ? null : new Float32Array(pos.count * 3);
      const uv = formed ? null : new Float32Array(pos.count * 2);
      const finish = new Uint8Array(pos.count * 4);
      const machined = color===steel || color===edge || color===brass;
      const polished = machined || color===dark;
      const emission = color===amber || color===hot || color===mint || color===blue ? 255 : color===vent ? 128 : 0;
      const enamel = color===white || color===grey || color===yellow || color===orange || color===red
        || color===lacquer || color===petrol || color===indigo || color===violet;
      const start = pieces.length * .432;
      for (let i=0; i<pos.count; i++) {
        if (uv) {
          const nx = Math.abs(norm.getX(i)), ny = Math.abs(norm.getY(i)), nz = Math.abs(norm.getZ(i));
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          uv[i*2] = (nx > nz && nx > ny ? z : x) * texels + start;
          uv[i*2+1] = (ny > nx && ny > nz ? z : y) * texels + .31*start;
        }
        finish[4*i] = color===seal ? 255 : enamel ? 229 : polished ? 143 : 208;
        finish[4*i+1] = machined ? 254 : color===dark ? 216 : color===seal ? 12 : enamel ? 54 : 118;
        finish[4*i+2] = emission;
        finish[4*i+3] = enamel ? 255 : 0;
        if (rgb) tint.toArray(rgb, 3*i);
      }
      if (rgb) g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      g.setAttribute('finish', new THREE.BufferAttribute(finish, 4, true));
      if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (!g.index) g.setIndex(Array.from({length:pos.count},(_,i)=>i));
      pieces.push(g);
    }
    function add(shape, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      const g = shape.clone();
      g.scale(w, h, d).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
      g.translate(x,y,z);
      const round = shape!==cube && shape!==plateShape;
      if (round) scaleUV(g,w,h);
      paint(g, color, round);
    }
    function scaleUV(g,r,h) {
      const uv = g.attributes.uv, start = pieces.length*.432;
      for (let i=0; i<uv.count; i++) {
        uv.setXY(i,uv.getX(i)*r*tau*texels+start,uv.getY(i)*Math.max(r,h)*texels+start*.31);
      }
    }
    // Form a custom convex plate from its front silhouette. Each corner's
    // third coordinate can sweep back, wrapping the plate around the frame.
    function panel(color, points, back, front, bevel = .08, side = 1) {
      const path = points.map(([x,y,z=0]) => new vec(x*side,y,z));
      let area = 0;
      const centre = new vec();
      for (let i = 0; i < path.length; i++) {
        const p = path[i], q = path[(i+1)%path.length];
        area += p.x*q.y - p.y*q.x;
        centre.add(p);
      }
      if (area < 0) path.reverse();
      centre.multiplyScalar(1/path.length);
      const radius = Math.min(bevel, .32*(front-back));
      const shape = [], normals = [], colors = [];
      const base = new THREE.Color(color), trim = new THREE.Color(edge);
      const normal = new vec(), axis = new vec();
      function triangle(a,b,c, shade, wear = 0) {
        normal.subVectors(b,a).cross(axis.subVectors(c,a)).normalize();
        const ink = base.clone().lerp(trim,wear).multiplyScalar(shade);
        for (const point of [a,b,c]) {
          shape.push(point.x,point.y,point.z);
          normals.push(normal.x,normal.y,normal.z);
          colors.push(ink.r,ink.g,ink.b);
        }
      }
      const top = new vec(0,0,front), rim = new vec(0,0,front-radius), rear = new vec(0,0,back);
      const cap = path.map(p => p.clone().lerp(centre, Math.min(.35, radius*1.42/p.distanceTo(centre))).add(top));
      const outer = path.map(p => p.clone().add(rim));
      const bottom = path.map(p => p.clone().add(rear));
      const middle = centre.clone().add(top);
      for (let i = 0; i < path.length; i++) {
        const j = (i+1)%path.length;
        triangle(cap[i],cap[j],middle,1);
        triangle(outer[i],outer[j],cap[j],1.12,.21);
        triangle(outer[i],cap[j],cap[i],1.12,.21);
        triangle(bottom[i],bottom[j],outer[j],.69);
        triangle(bottom[i],outer[j],outer[i],.69);
        if (i > 0 && j > 0) triangle(bottom[0],bottom[j],bottom[i],.44);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(shape,3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      paint(g,color);
    }
    function rod(color, a, b, width, shape = tube) {
      const p = new vec(...a), q = new vec(...b);
      const axis = q.clone().sub(p), centre = q.add(p).multiplyScalar(.5);
      const length=axis.length();
      const g = shape.clone().scale(width,length,width);
      scaleUV(g,width,length);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new vec(0,1,0),axis.normalize()));
      g.translate(centre.x,centre.y,centre.z);
      paint(g, color, true);
    }
    // Horizontal service covers reuse the folded plate topology and finish
    // attributes. They remain part of the parent assembly, never a decal draw.
    function deck(color, points, back, front, bevel=.025, side=1) {
      panel(color,points.map(([x,z,y=0])=>[x,-z,y]),back,front,bevel,side);
      pieces[pieces.length-1].rotateX(-Math.PI/2);
    }
    function flank(color, points, back, front, bevel=.025, side=1) {
      panel(color,points.map(([z,y,x=0])=>[-z*side,y,x]),back,front,bevel);
      pieces[pieces.length-1].rotateY(side*Math.PI/2);
    }
    function hose(color, width, points, side = 1) {
      const path = new THREE.CatmullRomCurve3(points.map(([x,y,z]) => new vec(x*side,y,z)));
      const tube = new THREE.TubeGeometry(path, (points.length-1)*4, width, 8);
      scaleUV(tube,path.getLength()/tau,width*tau);
      paint(tube, color, true);
    }
    // Cross sections run from the lower rolled edge to the upper return.
    // The last two values cut the skirt on a bias at the sides and front.
    function shell(color, rows, side=1, segments=shellSegments) {
      segments=Math.max(segments,shellSegments);
      const positions=[], uv=[], colors=[], indices=[];
      const base = new THREE.Color(color), rim = new THREE.Color(edge);
      const stride = segments+1;
      const circumference = Math.PI*Math.max(...rows.map(row => row[3]+row[4]));
      const offset = pieces.length*.27;
      const curve = n => Math.sign(n)*Math.abs(n)**.81;
      for (let i=0; i<rows.length; i++) {
        const [x,y,z,w,d,bank=0,lift=0] = rows[i];
        const end = i===0 || i===rows.length-1;
        const lip = i===1 || i===rows.length-2;
        const tint = base.clone().lerp(rim,lip ? .2 : 0).multiplyScalar(end ? .43 : lip ? 1.07 : 1);
        for (let j=0; j<=segments; j++) {
          const a = tau*j/segments-Math.PI;
          const u = curve(Math.sin(a)), v = curve(Math.cos(a));
          positions.push(side*(x+w*u),y+bank*u+lift*v,z+d*v);
          uv.push(offset+j/segments*circumference*texels, y*texels+.3*offset);
          colors.push(tint.r,tint.g,tint.b);
          if (j<segments && i>0) {
            const p=i*stride+j, q=p-stride;
            if (side>0) indices.push(q,q+1,p, p,q+1,p+1);
            else indices.push(q,p,q+1, p,p+1,q+1);
          }
        }
      }
      const top = (rows.length-1)*stride;
      for (let j=1; j<segments-1; j++) {
        if (side>0) indices.push(0,j+1,j, top,top+j,top+j+1);
        else indices.push(0,j,j+1, top,top+j+1,top+j);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      g.setIndex(indices);
      g.computeVertexNormals();
      paint(g,color,true);
    }
    // Loft closed sections along the span of a fin or the arc of a bell.
    // Adjacent rows share vertices so the enamel catches a continuous highlight.
    function loft(color, rows, section) {
      const positions = [], indices = [], uvs = [];
      const origin = pieces.length * .432;
      const stride = section.length;
      let along = 0;
      for (let i=0; i<rows.length; i++) {
        const path = section.map(sample => rows[i](...sample));
        if (i) along += path[0].distanceTo(new vec().fromArray(positions, (i-1)*stride*3));
        let around = 0;
        for (let j=0; j<stride; j++) {
          if (j) around += path[j].distanceTo(path[j-1]);
          positions.push(...path[j]);
          uvs.push(origin + along*texels, origin*.31 + around*texels);
          const a = i*stride+j, b = a-stride;
          if (i && j) indices.push(b-1,b,a-1, a-1,b,a);
        }
      }
      const end = (rows.length-1)*stride;
      for (let j=1; j<stride-2; j++) indices.push(0,j+1,j, end,end+j,end+j+1);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
      g.setIndex(indices);
      g.computeVertexNormals();
      paint(g,color,true);
    }
    // Stations are x, spine height, leading z, trailing z, thickness and twist.
    function foil(color, rows) {
      loft(color,rows.map(([x,y,front,rear,h,tilt=0]) => (u,v) =>
        new vec(x,y+v*h+u*tilt,front+(rear-front)*u)), [
          [0,0],[.024,-.51],[.22,-.77],[.75,-.46],[.994,-.15],[1,0],
          [.994,.18],[.76,.52],[.39,1],[.16,.96],[.026,.51],[0,0]
        ]);
    }
    // Annular sheet with turned edges, bowed out on either side of the rib.
    function petal(color, rows, angle, width, narrow=false) {
      loft(color,rows.map(([y,r,d,scallop=0,aperture=1]) => (u,v) => {
        const a=angle+width*aperture*u, radius=r+d*v;
        return new vec(Math.sin(a)*radius,y+scallop*u*u,Math.cos(a)*radius);
      }), narrow ? [[-1,0],[-.66,.78],[0,1],[.66,.78],[1,0],[0,-.5],[-1,0]] : [
        [-1,.21],[-.93,.71],[-.64,.9],[0,1],[.64,.9],[.93,.71],[1,.21],
        [.985,-.5],[.62,-.56],[0,-.59],[-.62,-.56],[-.985,-.5],[-1,.21]
      ]);
    }
    const box = add.bind(null, cube);
    const axle = (c, x, y, z, r, h, tilt = 0, roll = 0) => add(tube, c, x, y, z, r, h, r, tilt, 0, roll);
    const hub = (c, x, y, z, r, depth) => add(r<.2 ? bearing : disc, c, x, y, z, r, depth, r, Math.PI / 2);
    const ringZ = (c, x, y, z, r) => add(ring, c, x, y, z, r, r, r);
    const joint = (c, x, y, z, r, width) => add(tube, c, x, y, z, r, width, r, 0, 0, Math.PI / 2);
    const bolt = (x,y,z,r=.06,c=dark) => add(stud,c,x,y,z,r,r*.63,r,Math.PI/2);
    const plate = (c,x,y,z,w,h,d,rx=0,ry=0,rz=0) => add(plateShape,c,x,y,z,w,h,d,rx,ry,rz);
    draw({box, plate, panel, deck, flank, rod, axle, hub, joint, bolt, ringZ, shell, hose, foil, petal});
    return mergeGeometries(pieces, false);
  }

  const outline = new THREE.Shape();
  outline.moveTo(-.5, -.30);
  for (const [x,y] of [[-.34,-.5],[.34,-.5],[.5,-.30],[.5,.34],[.38,.5],[-.38,.5],[-.5,.34]]) outline.lineTo(x,y);
  outline.closePath();
  const plateShape = new THREE.ExtrudeGeometry(outline, {
    depth:.88, bevelSegments:1, bevelSize:.045, bevelThickness:.06
  }).translate(0,0,-.44).scale(1/1.09,1/1.09,1);

  // Helmet, floating collar and ribbed spine use the titan as a common frame.
  function chassis({plate,panel,rod,axle,joint,box,bolt,hub,shell,hose}, brute, heavy, titan = false) {
    const armor = brute ? yellow : white;
    shell(dark,[[0,4.26,0,.82,.75],[0,4.39,0,1.28,1.06],[0,5.23,0,1.94,1.26],
      [0,6.27,0,2.02,1.44],[0,6.89,0,1.81,1.31],[0,7.2,0,1.24,.94],[0,7.25,0,.53,.46]]);
    axle(black,0,4.11,.08,.64,1.58);
    joint(black,0,3.6,0,.42,2.63);
    for (let i=0; i<6; i++) axle(i%2 ? dark : steel,0,3.74+i*.129,.47,.52,.073);
    panel(steel,[[-.72,3.8,-.16],[0,3.68],[.72,3.8,-.16],[.43,3.05],[.26,2.92],[-.26,2.92],[-.43,3.05]],-.5,1.13,.09);
    panel(dark,[[-.34,3.59],[.34,3.59],[.21,3.02],[-.21,3.02]],1.06,1.186,.04);
    box(brass,0,3.49,1.19,.33,.059,.04);
    for (let i=0; i<3; i++) box(black,0,3.37-i*.1,1.192,.33-.04*i,.042,.044);
    // The collar locks into a cast crossmember rather than floating above
    // the reactor. The lower cheek covers overlap their recessed gaskets.
    panel(steel,[[-.59,7.12],[-.35,7.39],[.35,7.39],[.59,7.12],[.42,6.998],[-.42,6.998]],.91,1.24,.045);
    box(seal,0,7.194,1.272,.55,.086,.052);
    box(brass,0,7.055,1.269,.28,.045,.049);
    for (const s of sides) {
      joint(steel,s*.78,3.6,0,.44,.21);
      rod(dark,[s*.49,3.54,.17],[s*1.49,4.97,.28],.21);
      rod(edge,[s*.68,3.68,.51],[s*1.24,4.72,.71],.126);
      rod(black,[s*.9,4.08,.59],[s*1.41,4.97,.756],.218);
      rod(brass,[s*.875,4.036,.581],[s*.98,4.22,.612],.226);
      hose(black,.084,[[.232,3.58,.88],[.363,3.83,1.058],[.763,4.118,1.372],[1.12,4.99,1.325]],s);
      hose(brass,.048,[[.287,3.59,1.027],[.47,3.87,1.169],[.912,4.22,1.391],[1.22,4.82,1.524]],s);
      // The stepped shoulder bearing remains exposed at both ends of the gait.
      joint(black,s*2.16,6.42,0,.586,1.41);
      for (let i=0; i<4; i++) joint(i===1?steel:dark,s*(2.08+i*.114),6.42,0,.684-i*.018,.067);
      hose(black,.085,[[1.57,6.94,.16],[2.083,7.139,.21],[2.52,6.893,.142],[2.77,6.55,.11]],s);
      plate(dark,s*1.43,6.31,-.95,1.01,2.32,1.19,-.14,0,-.16*s);
      if (brute) {
        panel(yellow,[[1.28,7.43],[1.5,8.78],[2.59,8.59],[2.9,7.08],[2.03,6.53]],-1.92,-.38,.12,s);
        for (let j=0; j<4; j++) {
          box(black,s*2.02,8.44-j*.17,-.32,.86,.13,.15,0,0,-s*.16);
          box(j===3 ? amber : steel,s*2.02,8.442-j*.17,-.229,.789,.029,.054,-.4,0,-s*.16);
        }
        for (let j=0; j<2; j++) {
          axle(dark,s*(1.78+j*.56),8.79-j*.08,-1.18,.24,.74);
          axle(steel,s*(1.78+j*.56),9.05-j*.08,-1.18,.25,.069);
        }
        hose(black,.113,[[2.46,8.09,-.79],[2.771,8.34,-.6],[2.97,7.65,-.39],[2.24,6.44,-.12]],s);
      } else {
        const h = heavy ? 9.32 : 8.48;
        const pipe = t => [s*(1.52+t*.55), 7.12+t*(h-7.12), -.88-t*.27];
        rod(black,pipe(0),pipe(1),.159);
        rod(steel,pipe(.06),pipe(.45),.232);
        rod(dark,pipe(.81),pipe(1),.21);
        rod(edge,pipe(.815),pipe(.85),.216);
        rod(black,pipe(.966),pipe(1.03),.19);
        if (heavy) {
          rod(steel,pipe(.57),pipe(.59),.175);
          rod(brass,pipe(.69),pipe(.72),.18);
          hose(dark,.092,[[1.07,7.02,-.34],[1.333,7.94,-.552],[1.761,7.98,-.94]],s);
        }
      }
      // Two nested shells leave a dark channel across the rib cage.
      shell(brute ? steel : grey, [
        [1.482,4.36,.195,.107,.675,-.07],[1.528,4.365,.197,.196,.93,-.07],
        [1.553,4.524,.21,.265,1.141,-.105],[1.575,4.985,.269,.473,1.296],
        [1.551,5.627,.322,.628,1.39],[1.451,6.058,.29,.744,1.454,.158],
        [1.46,6.122,.29,.72,1.411,.159],[1.456,6.088,.28,.667,1.26,.159]],s,titan ? 28 : 20);
      const shoulderRows = [
        [1.275,6.153,.251,.805,1.385,.226],[1.287,6.164,.258,.861,1.459,.225],
        [1.299,6.224,.265,.876,1.513,.224],[1.308,6.543,.267,.826,1.499,.121],
        [1.215,6.949,.248,.764,1.401,-.051],[1.142,7.273,.212,.612,1.126,-.13],
        [1.15,7.473,.166,.32,.723,-.087],[1.158,7.498,.145,.17,.458,-.041],
        [1.15,7.49,.15,.01,.015]];
      if (titan) shoulderRows.splice(4,0,[1.262,6.746,.258,.795,1.45,.035,.06]);
      shell(armor,shoulderRows,s,titan ? 28 : 20);
      panel(dark,[[1.025,6.992,-.026],[1.15,7.213,-.153],[1.486,7.164,-.12],[1.588,6.972,-.036],[1.378,6.85]],1.281,1.721,.036,s);
      for (let i=0; i<3; i++) box(steel,s*(1.192+i*.097),7.032-i*.018,1.693,.049,.166,.051,-.63,0,-s*.31);
      hose(dark,.022,[[1.32,6.138,1.704],[1.595,6.235,1.726],[1.945,6.322,1.334],[2.179,6.384,.463]],s);
      bolt(1.735*s,6.59,1.638,.056);
      bolt(1.623*s,4.867,1.533,.054);
      rod(brass,[s*1.496,5.029,1.59],[s*1.751,5.218,1.606],.044,rivet);
      panel(seal,[[1.322,5.034],[1.786,5.061,-.13],[2.006,4.79,-.36],[1.708,4.436,-.32],[1.367,4.502,-.18]],1.391,1.681,.035,s);
      panel(brute?dark:armor,[[1.393,4.997,-.025],[1.735,5.01,-.123],[1.937,4.79,-.305],[1.679,4.505,-.282],[1.416,4.55,-.165]],1.577,1.711,.027,s);
      rod(steel,[s*1.603,4.573,1.477],[s*1.805,4.792,1.502],.042,rivet);
      // A protected rear heat exchanger and its return pipe give the side
      // silhouette a working machinery layer behind the ceramic shell.
      box(seal,s*1.344,5.85,-1.331,.641,1.26,.237,-.11,0,-s*.12);
      for(let j=0;j<5;j++) box(steel,s*(1.351+.017*j),6.312-j*.211,-1.493,.533,.055,.117,-.22,0,-s*.12);
      rod(brass,[s*.83,5.047,-1.031],[s*1.026,6.455,-1.29],.086);
      if (heavy) {
        hose(dark,.015,[[1.791,6.401,1.622],[1.832,6.762,1.484],[1.586,7.168,1.326],[1.533,7.264,1.153]],s);
        hose(steel,.024,[[1.822,5.26,1.579],[1.97,5.548,1.493],[2.011,5.964,1.246]],s);
        panel(dark,[[1.49,5.94],[1.9,5.83,-.08],[2.004,5.34,-.22],[1.782,5.13,-.09],[1.53,5.23]],1.32,1.754,.04,s);
        for (let j=0; j<4; j++) box(brute?black:vent,s*(1.68+.033*j),5.773-.135*j,1.748-.022*j,.247,.068,.099,0,s*.392,-s*.26);
        panel(brute?black:yellow,[[1.426,6.72],[1.632,6.684,-.05],[1.692,6.32,-.037],[1.474,6.267]],1.56,1.792,.012,s);
        hub(black,s*1.746,6.579,1.626,.089,.043);
        bolt(s*1.746,6.579,1.667,.048,steel);
        hose(black,.083,[[.52,7.336,.371],[.964,7.701,.122],[1.09,7.316,-.205]],s);
      }
    }
    axle(black,0,7.05,.65,.81,.5);
    axle(steel,0,7.27,.65,.88,.095);
    axle(black,0,7.36,.65,.71,.17);
    for (let i=0;i<3;i++) axle(steel,0,7.36+i*.118,.78,.416,.056);
    shell(black,[[0,7.21,1.127,.26,.39],[0,7.24,1.153,.33,.548],[0,7.63,1.192,.538,.688],
      [0,7.865,1.179,.553,.754],[0,8.19,1.219,.379,.568]]);
    const brow = brute ? .83 : .63;
    shell(armor,[[0,7.738,1.128,brow*.85,.817,0,.036],[0,7.771,1.124,brow,.94,0,.03],
      [0,7.829,1.112,brow,.961,0,.033],[0,8.112,1.057,brow*.893,.881],
      [0,8.326,.996,brow*.66,.596],[0,8.405,.973,brow*.396,.322],[0,8.411,.971,.005,.007]]);
    panel(brute ? dark : grey,[[-.217,8.368,-.612],[.217,8.368,-.612],[.32,8.094,-.137],
      [.325,7.868],[-.325,7.868],[-.32,8.094,-.137]],1.475,2.119,.026);
    panel(armor,[[-.213,7.59],[.213,7.59],[.143,7.18,-.086],[-.143,7.18,-.086]],1.61,1.981,.033);
    panel(black,[[-.54,7.838],[.54,7.838],[.493,7.57],[.26,7.43],[-.26,7.43],[-.493,7.57]],1.75,2.068,.052);
    box(amber,0,7.718,2.075,.853,.055,.029);
    box(steel,0,7.529,2.069,.523,.035,.028);
    box(black,0,7.9,2.074,.27,.045,.04);
    for (const s of sides) {
      joint(steel,s*.534,7.65,1.19,.306,.232);
      joint(black,s*.673,7.65,1.19,.23,.067);
      panel(grey,[[.36,7.6],[.58,7.74,-.21],[.53,7.39,-.14],[.34,7.27,-.07]],1.39,1.93,.043,s);
      bolt(s*.441,7.51,1.883,.048);
      hose(steel,.043,[[.46,7.337,1.468],[.502,7.239,1.602],[.372,7.211,1.761],[.17,7.36,1.788]],s);
      box(black,s*.122,7.452,1.981,.031,.133,.016,-.18,0,-s*.136);
      if (heavy) {
        bolt(s*.111,7.286,1.945,.026);
        joint(brass,s*.705,7.65,1.19,.14,.068);
        hub(dark,s*.36,7.464,2.045,.115,.135);
        bolt(s*.36,7.464,2.12,.069,brass);
        box(yellow,s*.531,7.913,1.833,.179,.073,.042,-.16,.78*s);
      }
    }
    if (heavy && !brute) rod(steel,[-.64,7.49,.89],[-.78,8.67,.76],.019);
  }

  function airframe({shell,box,joint,panel,deck,rod,bolt,hose,hub},seeker) {
    if (seeker) {
      shell(black,[[0,-.246,-.021,.102,.178],[0,-.129,-.041,.271,.315],[0,.064,-.046,.302,.388],
        [0,.154,-.019,.213,.294],[0,.223,-.017,.132,.212]]);
      shell(red,[[0,.083,-.019,.253,.287],[0,.12,-.049,.309,.39],[0,.176,-.085,.263,.421],
        [0,.253,-.128,.185,.352],[0,.301,-.165,.107,.249],[0,.312,-.199,.026,.085]]);
      shell(dark,[[0,-.298,-.061,.048,.202],[0,-.271,-.059,.113,.282],[0,-.185,-.039,.18,.332],
        [0,-.133,-.034,.181,.324],[0,-.118,-.039,.116,.274]]);
      box(amber,0,-.259,.258,.115,.022,.028,.478);
      deck(seal,[[-.098,.106],[-.132,-.131],[-.063,-.366],[.063,-.366],[.132,-.131],[.098,.106]],.224,.255,.012);
      deck(lacquer,[[-.071,.084],[-.103,-.13],[-.047,-.323],[.047,-.323],[.103,-.13],[.071,.084]],.25,.274,.009);
      hub(steel,0,.019,-.476,.123,.052);
      hub(seal,0,.019,-.511,.096,.039);
      for (const s of sides) {
        rod(steel,[.19*s,.01,-.1],[.29*s,.08,-.51],.09);
        rod(amber,[.257*s,.058,-.375],[.266*s,.063,-.411],.095);
        joint(dark,s*.268,0,-.05,.113,.196);
        panel(red,[[.193,.102,-.023],[.285,.152,-.1],[.358,.003,-.16],[.298,-.124,-.068],[.129,-.217]],-.094,.291,.022,s);
        panel(steel,[[.203,-.082],[.291,-.112,-.054],[.186,-.244,-.047],[.139,-.206]],.181,.293,.013,s);
        bolt(s*.272,-.045,.211,.018);
        hose(black,.015,[[.152,-.2,.187],[.256,-.206,.11],[.339,-.058,-.034]],s);
        rod(brass,[s*.201,.127,.302],[s*.284,.081,.196],.014,rivet);
        panel(seal,[[.176,-.046],[.28,-.079,-.034],[.237,-.177,-.022],[.163,-.194]],.219,.307,.012,s);
        box(steel,s*.218,-.113,.306,.066,.032,.028,0,s*.21,-s*.41);
      }
    } else {
      shell(dark,[[0,-.273,-.066,.146,.282],[0,-.211,-.044,.342,.384],[0,-.061,-.031,.449,.462],
        [0,.146,-.042,.431,.439],[0,.292,-.073,.295,.349],[0,.317,-.048,.227,.32]]);
      shell(white,[[0,.114,-.038,.421,.415],[0,.139,-.069,.483,.503],[0,.237,-.084,.443,.53],
        [0,.351,-.124,.309,.464],[0,.408,-.132,.156,.309],[0,.415,-.128,.042,.15]],1,20);
      panel(orange,[[-.066,.246],[.066,.246],[.044,.405,-.194],[-.044,.405,-.194]],.313,.461,.012);
      shell(steel,[[0,-.332,-.065,.158,.197],[0,-.313,-.066,.242,.319],[0,-.262,-.066,.312,.437],
        [0,-.217,-.059,.364,.431],[0,-.154,-.046,.327,.356]]);
      // Split the crown into a sealed avionics lid and two load-bearing
      // intake cheeks; the body no longer reads as one inflated white pod.
      hose(seal,.017,[[0,.27,.354],[0,.397,.16],[0,.427,-.113],[0,.355,-.373]]);
      for (const s of sides) {
        joint(black,s*.465,.04,-.03,.18,.28);
        joint(steel,s*.443,.04,-.03,.196,.058);
        panel(grey,[[.243,.162],[.436,.132,-.125],[.401,-.16,-.074],[.231,-.281],[.191,-.117]],-.132,.386,.026,s);
        bolt(.346*s,-.074,.346,.027);
        hose(brass,.016,[[.249,-.187,.331],[.341,-.257,.212],[.449,-.14,.067],[.513,.008,.076]],s);
        rod(black,[s*.134,-.235,-.167],[s*.292,-.416,-.324],.065);
        rod(orange,[s*.238,-.35,-.268],[s*.305,-.425,-.335],.079);
        rod(amber,[s*.289,-.402,-.319],[s*.309,-.433,-.344],.049);
        hub(dark,s*.243,.26,.368,.042,.041);
        hub(hot,s*.243,.26,.393,.023,.017);
        panel(seal,[[.25,.269],[.359,.272,-.038],[.45,.147,-.08],[.415,.073,-.055],[.327,.166]],.298,.43,.013,s);
        panel(grey,[[.279,.251],[.35,.252,-.031],[.426,.147,-.064],[.408,.112,-.04],[.342,.18]],.354,.449,.012,s);
        rod(steel,[s*.3,-.197,-.302],[s*.421,-.06,-.35],.028);
      }
    }
  }

  // Keep the hot face of the lens separate from the shaded housing. Rolling
  // either the casing or the rotor must leave the centre of the target fixed.
  function lensWindow(r) {
    const lights = new THREE.RingGeometry(0,r,40,4);
    const {position,uv} = lights.attributes;
    for (let i=0; i<position.count; i++) {
      const dx = position.getX(i)/r, dy = position.getY(i)/r;
      uv.setXY(i,.5+dx*.5,.5+dy*.5);
      position.setZ(i,r*(.093+.099*(1-dx*dx-dy*dy)));
    }
    return lights;
  }

  // All four salvage units use the station's pressure-sealed power packs.
  function pressurePod(parts, y, z, r, trim, stops) {
    const {hub,ringZ,box,bolt} = parts;
    hub(black,0,y,z-.47*r,r*1.35,r*.84);
    hub(steel,0,y,z-.19*r,r*1.39,r*.19);
    hub(trim,0,y,z-.075*r,r*1.31,r*.16);
    hub(black,0,y,z+.001*r,r*1.18,r*.085);
    ringZ(brass,0,y,z+.039*r,r*1.067);
    hub(dark,0,y,z+.051*r,r*1.014,r*.038);
    for (let i=0; i<stops; i++) {
      const a = tau*i/stops;
      const x = Math.sin(a)*r*1.27, h = Math.cos(a)*r*1.27;
      box(trim===brass ? dark : steel,x,y+h,z+.027*r,r*.23,r*.274,r*.09,0,0,-a);
      bolt(x,y+h,z+.072*r,r*.069,black);
      const b = a+Math.PI/stops;
      box(i%2 ? amber : hot,Math.sin(b)*r*1.172,y+Math.cos(b)*r*1.172,z+.047*r,
        r*2.65/stops,r*.049,r*.043,0,0,-b);
    }
  }

  // The six walking legs are grouped into alternating tripods. The third
  // member of each tripod crosses under the chassis to the opposite side.
  function crabFrame() {
    const y=.82, z=.65, r=.264;
    const body = assembly(parts => {
      const {shell,box,panel,deck,flank,rod,hose,hub,joint,bolt} = parts;
      shell(black,[[0,.365,-.052,.266,.311],[0,.48,-.064,.515,.561],
        [0,.66,-.098,.658,.69],[0,.85,-.104,.681,.653],[0,1.21,-.132,.45,.517]],1,20);
      shell(steel,[[0,.398,-.036,.25,.284],[0,.444,-.031,.422,.51],[0,.489,-.052,.554,.575],
        [0,.553,-.086,.599,.582],[0,.59,-.122,.519,.535]],1,20);
      shell(lacquer,[[0,.935,-.151,.698,.677,-.022,.053],[0,.986,-.142,.742,.711,0,.073],
        [0,1.048,-.145,.741,.706,0,.074],[0,1.239,-.178,.606,.605,0,.049],
        [0,1.326,-.227,.384,.377],[0,1.369,-.253,.134,.22],[0,1.378,-.271,.004,.018]],1,24);
      panel(red,[[-.144,1.072],[.144,1.072],[.084,1.282,-.135],[-.084,1.282,-.135]],.328,.604,.016);
      panel(black,[[-.09,1.241],[.09,1.241],[.066,1.286,-.062],[-.066,1.286,-.062]],.384,.502,.008);
      // Bolted salvage hatch, folded rear return and a visible centre seam.
      // All stay below the periscope height and inside the walking envelope.
      deck(seal,[[-.235,-.08,-.018],[-.27,-.343,-.006],[-.162,-.619,-.092],
        [.162,-.619,-.092],[.27,-.343,-.006],[.235,-.08,-.018]],1.289,1.342,.014);
      deck(lacquer,[[-.191,-.106,-.016],[-.22,-.343],[-.136,-.576,-.071],
        [.136,-.576,-.071],[.22,-.343],[.191,-.106,-.016]],1.337,1.363,.011);
      hose(seal,.012,[[0,1.366,-.09],[0,1.387,-.279],[0,1.343,-.512],[0,1.267,-.64]]);
      for (const s of sides) {
        // Shell flanges, the raised periscopes and diving stripes read across the deck.
        shell(red,[[.446,.759,-.081,.124,.421,-.071],[.528,.831,-.115,.225,.608,-.049],
          [.526,.921,-.105,.26,.641,-.042],[.492,1.046,-.099,.241,.662,-.081],
          [.43,1.214,-.094,.163,.501,-.083],[.395,1.258,-.084,.078,.32,-.036]],s);
        hose(black,.019,[[.182,1.329,-.525],[.236,1.326,-.134],[.34,1.229,.324],[.394,1.007,.54]],s);
        hose(white,.021,[[.222,1.319,-.523],[.275,1.322,-.129],[.374,1.192,.342],[.428,1.001,.541]],s);
        joint(black,s*.554,.715,.265,.178,.315);
        panel(dark,[[.28,1.016],[.425,1.135,-.028],[.557,1.056,-.062],[.478,.821],[.341,.795]],.321,.57,.019,s);
        for (let i=0; i<3; i++) box(i===0?amber:steel,s*(.408+.018*i),.929+.054*i,.579-i*.012,.122,.026,.026,-.14,.21*s,.178*s);
        const eyeX=.433*s;
        rod(black,[.302*s,1.19,.21],[eyeX,1.386,.271],.055);
        rod(steel,[.351*s,1.262,.236],[.403*s,1.342,.268],.063);
        hub(dark,eyeX,1.385,.282,.098,.159);
        hub(brass,eyeX,1.385,.375,.084,.037);
        hub(black,eyeX,1.385,.4,.072,.026);
        hub(hot,eyeX,1.385,.417,.049,.026);
        bolt(.341*s,.583,.515,.022);
        rod(brass,[s*.249,.526,.421],[s*.226,.363,.547],.047);
        panel(steel,[[.141,.503],[.219,.519],[.251,.427],[.132,.282,.075],[.125,.413]],.491,.576,.019,s);
        hose(brass,.022,[[.386,.831,.411],[.433,.667,.512],[.582,.625,.387],[.605,.645,.243]],s);
        for (let i=0; i<3; i++) {
          const depth=-.44+i*.322;
          joint(steel,s*.59,.624,depth,.108,.201);
          joint(dark,s*.702,.624,depth,.084,.112);
          rod(dark,[s*.52,.535,depth-.095],[s*.719,.663,depth+.03],.045);
        }
        panel(seal,[[.398,.908],[.589,.888,-.124],[.618,.727,-.146],[.472,.645,-.068]],-.558,-.448,.016,s);
        for(let j=0;j<3;j++) box(steel,s*(.495+.018*j),.833-j*.055,-.563,.121,.021,.058,-.24,0,s*.16);
        flank(seal,[[-.361,1.025,-.059],[-.094,1.144,-.022],[.195,1.097,-.041],
          [.303,.988],[.171,.895,.023],[-.314,.899]],.738,.791,.012,s);
        for(let j=0;j<3;j++) box(steel,s*(.802-.015*j),.946+j*.048,-.153,.027,.019,.357,0,0,s*.24);
      }
      pressurePod(parts,y,z,r,lacquer,8);
    },1.52);
    const tripod = assembly(({rod,hub,bolt,shell,hose,panel}) => {
      for (const i of [-1,0,1]) {
        const s = i===0 ? -1 : 1;
        const x = i===0 ? 1.3 : 1.152;
        const toeZ = -.141+i*.664;
        const hipZ = -.12+i*.322, kneeZ = -.145+i*.517;
        const hip=[s*.597,.625,hipZ], knee=[s*(x-.146),.868,kneeZ];
        rod(black,hip,knee,.081);
        rod(steel,[s*.709,.609,hipZ],[s*(x-.14),.765,kneeZ],.043);
        hose(brass,.018,[[.611,.681,hipZ],[.785,.82,hipZ],[x-.204,.91,kneeZ],[x-.113,.801,kneeZ]],s);
        shell(red,[[x-.135,.719,kneeZ,.093,.081],[x-.145,.806,kneeZ,.172,.149],
          [x-.163,.939,kneeZ,.128,.126,.057],[x-.155,1.032,kneeZ,.034,.049,.038]],s,10);
        const shin=[s*(x-.013),.25,toeZ-.025*i];
        rod(black,knee,shin,.073);
        rod(steel,[s*(x-.23),.711,kneeZ],[s*(x-.114),.293,toeZ-.063*i],.03);
        shell(lacquer,[[x-.061,.353,toeZ,.049,.071],[x-.048,.394,toeZ,.091,.089],
          [x-.092,.649,kneeZ,.123,.117,.084],[x-.137,.736,kneeZ,.108,.103,.041]],s,10);
        rod(brass,[s*(x-.028),.302,toeZ],[s*(x-.011),.232,toeZ],.076);
        shell(dark,[[x+.031,0,toeZ,.023,.042],[x+.032,.056,toeZ,.047,.059],
          [x-.009,.206,toeZ,.068,.081],[x-.021,.258,toeZ,.064,.078]],s,8);
        hub(dark,s*(x-.145),.808,kneeZ+.121,.082,.049);
        bolt(s*(x-.145),.808,kneeZ+.159,.049,steel);
        panel(steel,[[x-.151,.72],[x-.075,.672,-.015],[x-.033,.423,-.038],
          [x-.095,.402,-.024],[x-.17,.663]],kneeZ+.083,kneeZ+.128,.013,s);
        rod(seal,[s*(x-.041),.142,toeZ+.054],[s*(x+.01),.027,toeZ+.035],.038,rivet);
      }
    },1.95);
    // The fixed thumb is part of the wrist. The toothed jaw rotates on the copper axle.
    const claw = assembly(({rod,shell,hub,bolt,panel,hose,box}) => {
      rod(steel,[0,0,0],[.376,-.063,.431],.091);
      rod(brass,[.026,.047,.032],[.192,.019,.221],.113);
      hose(black,.036,[[.033,-.053,.061],[.096,-.163,.315],[.239,-.15,.502],[.35,-.047,.445]]);
      shell(lacquer,[[.323,-.134,.419,.092,.122],[.362,-.123,.407,.172,.213],
        [.422,.012,.476,.228,.194],[.434,.121,.465,.206,.163],[.392,.153,.451,.091,.101]],1,14);
      panel(red,[[.312,-.049],[.552,-.054],[.647,.094],[.608,.289],[.437,.213],[.294,.087]],.421,.667,.029);
      panel(lacquer,[[.478,.12],[.646,.122],[.689,.368,.006],[.583,.527,.023],[.487,.338]],.46,.627,.024);
      panel(steel,[[.497,.298],[.587,.431],[.59,.535],[.372,.622,.047],[.422,.47]],.497,.631,.017);
      panel(black,[[.489,.318],[.529,.397],[.4,.453]],.487,.591,.009);
      hub(dark,.385,.09,.671,.13,.054);
      hub(brass,.385,.09,.708,.099,.025);
      hub(black,.385,.09,.726,.073,.019);
      bolt(.385,.09,.739,.042,steel);
      box(white,.579,.264,.634,.116,.046,.02,.063,-.23,-.259);
      box(amber,.591,.215,.647,.112,.016,.019,.063,-.23,-.259);
      panel(seal,[[.451,.167],[.485,.282],[.578,.4],[.604,.323],[.542,.153]],.602,.65,.015);
      panel(steel,[[.455,.193],[.484,.276],[.56,.368],[.575,.32],[.524,.191]],.639,.667,.008);
      // Broad replaceable grip teeth give the pincer a cutting face.
      for(let j=0;j<3;j++) panel(steel,[[.429-j*.021,.386+j*.057],
        [.481-j*.021,.397+j*.057],[.464-j*.021,.429+j*.057]],.51,.599,.006);
    },1.94);
    const jaw = assembly(({panel,bolt,rod,hub}) => {
      panel(red,[[-.05,-.088],[.029,.042],[-.058,.212],[-.195,.273,.027],[-.149,.031]],-.107,.103,.028);
      panel(brass,[[-.214,.309],[-.091,.226],[-.106,.164],[-.195,.205]],-.033,.111,.016);
      panel(steel,[[-.173,.211],[-.253,.347],[-.142,.474,.053],[-.099,.337],[-.096,.213]],-.025,.106,.012);
      rod(dark,[-.109,.014,.096],[-.153,.165,.11],.018);
      bolt(-.092,.071,.119,.029);
      panel(seal,[[-.152,.021],[-.086,.076],[-.126,.196],[-.184,.231]],.095,.12,.008);
      rod(steel,[-.12,.04,.131],[-.161,.176,.139],.016,rivet);
      hub(brass,-.035,-.004,.115,.029,.017);
    },1.94);
    function attach(body,rig,solid) {
      const legs=[], arms=[], jaws=[];
      for (const s of sides) {
        const feet=solid(tripod), arm=solid(claw), finger=solid(jaw);
        feet.scale.x=arm.scale.x=s;
        arm.position.set(.594*s,.745,.237);
        finger.position.set(.385,.09,.486);
        rig.add(feet);
        body.add(arm);
        arm.add(finger);
        legs.push(feet); arms.push(arm); jaws.push(finger);
      }
      return (wave,travel,speed,flash,charge) => {
        const hustle=Math.sin(travel)*speed;
        body.position.y=.016*wave+.042*Math.abs(hustle)-.048*charge;
        body.rotation.z=.047*hustle;
        body.position.x=y*Math.sin(body.rotation.z);
        body.position.z=-.061*flash;
        for (let i=0; i<2; i++) {
          const s=sides[i];
          legs[i].position.set(s*.059*hustle,Math.max(0,s*Math.cos(travel))*.147*speed,s*.138*hustle);
          legs[i].rotation.y=.094*hustle;
          arms[i].rotation.x=-.104*wave+.096*s*hustle-.37*charge+.173*flash;
          arms[i].rotation.y=s*(.069*wave-.255*charge);
          arms[i].rotation.z=s*(.026*wave+.038*hustle)*(1-.7*charge);
          jaws[i].rotation.z=.153*wave+.13*s*hustle+.372*charge-.311*flash;
        }
      };
    }
    return {body,lights:lensWindow(r),y,z,r,shadow:[3.58,2.63],pace:14.7,attach};
  }

  function medusaFrame() {
    const y=0, z=.45, r=.266;
    const body = assembly(parts => {
      const {shell,axle,rod,hub,bolt,panel,hose,box} = parts;
      shell(dark,[[0,-.467,-.071,.153,.177],[0,-.365,-.078,.348,.361],
        [0,-.118,-.089,.474,.473],[0,.139,-.088,.52,.474],[0,.312,-.077,.391,.311]],1,20);
      for (let i=0; i<3; i++) {
        const radius=.36-i*.072;
        axle(steel,0,-.311-.101*i,-.097,radius+.018,.057);
        axle(mint,0,-.341-.101*i,-.097,radius,.026);
        axle(black,0,-.377-.101*i,-.097,radius-.032,.052);
      }
      axle(mint,0,-.569,-.097,.134,.047);
      for (const s of sides) {
        panel(white,[[.222,.284],[.49,.264,-.142],[.515,-.028,-.167],[.393,-.284,-.096],[.287,-.204]],.046,.388,.024,s);
        hub(steel,.393*s,.074,.308,.058,.058);
        bolt(.393*s,.074,.34,.034,black);
        hose(mint,.019,[[.285,-.263,.212],[.395,-.202,.154],[.511,-.104,.061],[.568,.107,-.038]],s);
        rod(brass,[.426*s,.161,-.063],[.588*s,.082,-.089],.048);
        panel(seal,[[.304,.173],[.414,.218,-.026],[.478,.044,-.055],[.399,-.135],[.334,-.092]],.234,.365,.017,s);
        for(let j=0;j<3;j++) box(steel,s*(.369+.018*j),.143-j*.073,.374-j*.009,.068,.023,.028,-.14,0,-s*.24);
      }
      pressurePod(parts,y,z,r,indigo,8);
    },1.81);
    // A notched front pair lets the lens see past the bell as it contracts.
    const bell = assembly(({petal,shell,axle,hose,rod}) => {
      const count=10, gap=tau/count;
      for (let i=0; i<count; i++) {
        const a=(i+.5)*gap, front=Math.max(0,Math.cos(a))**4;
        const rise=front*.43;
        const point=(radius,height)=>[Math.sin(a)*radius,height,Math.cos(a)*radius];
        petal(i===0 || i===9 ? white : violet,[
          [-.13+rise,.879,.042,.051],[-.089+rise,.907,.044,.04],
          [.082+rise*.83,.881,.051,.018],[.329+rise*.43,.792,.057],
          [.505+rise*.179,.609,.066],[.633,.382,.068],[.68,.173,.053],
          [.679,.109,.025]
        ],a,gap*.473);
        petal(indigo,[[-.236+rise,.922,.022,.063],[-.202+rise,.93,.039,.062],
          [-.166+rise,.929,.037,.056],[-.125+rise,.895,.041,.05]],a,gap*.472);
        petal(mint,[[-.233+rise,.895,.023,.06],[-.202+rise,.908,.032,.062]],a,gap*.412);
        petal(black,[[-.165+rise,.883,.033,.055],[-.136+rise,.892,.035,.05],[-.11+rise,.89,.021,.047]],a,gap*.468);
        const rim=[point(.945,.068+rise*.84),point(.869,.323+rise*.45),point(.683,.523+rise*.179),point(.458,.638),point(.242,.713)];
        hose(dark,.029,rim);
        hose(steel,.017,rim.map(([x,h,z])=>[x*1.017,h+.017,z*1.017]));
        // Pressed radial battens and a short rolled cuff carry the bell's
        // suspension load. Their open seams reveal a separate inner lining.
        petal(dark,[[.098+rise*.79,.875,.023],[.326+rise*.43,.797,.027],
          [.501+rise*.179,.619,.029],[.628,.397,.028]],a,gap*.117,true);
        petal(steel,[[.116+rise*.76,.884,.019],[.329+rise*.43,.809,.023],
          [.506+rise*.179,.63,.024],[.633,.405,.021]],a,gap*.072,true);
        petal(i%2?indigo:steel,[[-.102+rise,.925,.012,.043],
          [-.065+rise,.928,.019,.04],[-.046+rise*.97,.923,.014,.034]],a,gap*.425,true);
        rod(brass,point(.956,.039+rise*.87),point(.935,.142+rise*.763),.039);
        // Underside vanes enclose the suspension coils.
        const inner=point(.417,.115+rise*.434), outer=point(.861,-.12+rise);
        rod(black,inner,outer,.043);
        rod(steel,inner,point(.69,-.04+rise*.901),.068);
        rod(mint,point(.694,-.04+rise*.901),point(.73,-.058+rise*.969),.056);
      }
      shell(indigo,[[0,.385,0,.269,.269],[0,.608,0,.304,.293],[0,.699,0,.214,.214],[0,.742,0,.112,.112]],1,20);
      axle(black,0,.718,0,.187,.049);
      axle(mint,0,.747,0,.152,.028);
      axle(steel,0,.769,0,.117,.024);
    },1.46);
    // The short outer tendrils and the longer return cables travel with a
    // phase lag. Their anchors are hidden in the rotating collector ring.
    const outer = assembly(({hose,rod,axle}) => {
      for (let i=0; i<4; i++) {
        const a=i*Math.PI/2+Math.PI/4;
        const point=(radius,height,twist=0)=>[Math.sin(a+twist)*radius,height,Math.cos(a+twist)*radius];
        const h= i%2 ? 1.54 : 1.32;
        const cable=[point(.363,0),point(.633,-.284,.037),point(.538,-.63,.168),
          point(.56,-.913,.262),point(.762,-h+.196,.317),point(.826,-h,.283)];
        hose(seal,.053,cable);
        hose(mint,.014,cable.map(([x,y,z])=>[x*1.072,y,z*1.072]));
        rod(steel,cable[0],cable[1],.087);
        rod(white,point(.63,-.279,.037),point(.58,-.511,.121),.089);
        rod(black,point(.58,-.5,.121),point(.543,-.599,.155),.077);
        rod(mint,point(.551,-.566,.145),point(.541,-.607,.162),.081);
        rod(violet,cable[4],cable[5],.074);
        rod(dark,point(.548,-.7,.19),point(.554,-.772,.215),.068);
        rod(steel,point(.548,-.706,.193),point(.554,-.735,.201),.071);
        const [x,y,z]=cable[5];
        axle(dark,x,y,z,.062,.125);
        axle(mint,x,y-.069,z,.052,.04);
      }
    },1.9);
    const inner = assembly(({hose,rod,axle}) => {
      for (let i=0; i<5; i++) {
        const a=i*tau/5;
        const point=(radius,height,twist=0)=>[Math.sin(a-twist)*radius,height,Math.cos(a-twist)*radius];
        const h=1.364+.235*Math.cos(3*a);
        const cable=[point(.218,0),point(.314,-.302,.159),point(.248,-.643,.49),
          point(.196,-.95,1.16),point(.241,-h+.222,1.464),point(.397,-h,1.62)];
        hose(dark,.038,cable);
        hose(mint,.014,cable.map(([x,y,z])=>[x*1.136,y,z*1.136]));
        rod(brass,cable[0],cable[1],.049);
        rod(steel,cable[4],cable[5],.046);
        const [x,y,z]=cable[5];
        axle(mint,x,y-.05,z,.034,.094);
      }
    },2.31);
    function attach(body,rig,solid) {
      const cap=solid(bell), outside=solid(outer), inside=solid(inner);
      cap.position.z=outside.position.z=inside.position.z=-.092;
      body.add(cap,outside,inside);
      return (wave,travel,speed,flash,charge) => {
        const breath=Math.sin(travel);
        body.rotation.z=.082*wave;
        body.rotation.x=.12*speed-.107*flash;
        body.position.y=z*Math.sin(body.rotation.x);
        body.position.z=z*(1-Math.cos(body.rotation.x));
        const width=1+breath*.047+charge*.082;
        cap.scale.set(width,1-breath*.058+charge*.052,width);
        cap.position.y=charge*.069+flash*.057;
        outside.position.y=-.201;
        outside.rotation.y=.151*breath;
        outside.rotation.z=.096*Math.sin(travel-.65);
        outside.scale.set(1+.092*breath+charge*.076,.951-breath*.061,1+.091*breath);
        inside.position.y=-.335;
        inside.rotation.z=-.146*Math.cos(travel);
        inside.rotation.y=-travel*.44;
        inside.scale.y=.896-.056*Math.sin(travel-1.31)-charge*.137;
      };
    }
    return {body,lights:lensWindow(r),y,z,r,air:true,pace:5.18,attach};
  }

  // A broad two-joint foil with a scalloped trailing edge. Two small forward
  // fins curl back beneath the intake, distinct from the compact skimmers.
  function mantaFrame() {
    const y=0, z=.75, r=.312;
    const body=assembly(parts => {
      const {shell,panel,deck,rod,hub,bolt,hose,joint,box} = parts;
      shell(black,[[0,-.451,-.075,.087,.24],[0,-.367,-.052,.352,.601],[0,-.096,-.042,.563,.81],
        [0,.068,-.065,.569,.801],[0,.281,-.043,.328,.589],[0,.344,-.026,.206,.391]],1,24);
      shell(petrol,[[0,.106,-.12,.529,.748],[0,.139,-.129,.579,.794],
        [0,.212,-.148,.514,.837],[0,.356,-.099,.418,.721],
        [0,.462,-.166,.219,.478],[0,.487,-.227,.041,.305]],1,24);
      shell(white,[[0,-.456,-.094,.071,.201],[0,-.406,-.112,.236,.489],
        [0,-.33,-.149,.406,.668],[0,-.188,-.108,.525,.749],[0,-.172,-.097,.414,.661]],1,20);
      panel(steel,[[-.112,.345],[.112,.345],[.079,.471,-.327],[-.079,.471,-.327]],.223,.651,.021);
      deck(seal,[[-.176,-.211],[-.222,-.445,-.031],[-.1,-.682,-.124],
        [.1,-.682,-.124],[.222,-.445,-.031],[.176,-.211]],.448,.482,.014);
      deck(petrol,[[-.129,-.234],[-.173,-.444,-.03],[-.079,-.623,-.098],
        [.079,-.623,-.098],[.173,-.444,-.03],[.129,-.234]],.478,.497,.011);
      for (const s of sides) {
        joint(steel,s*.488,.019,-.043,.184,.251);
        joint(black,s*.529,.019,-.043,.229,.051);
        panel(dark,[[.294,.168],[.399,.277,-.027],[.577,.153,-.141],[.522,-.197,-.077],[.351,-.223]],.165,.609,.024,s);
        hub(steel,.451*s,.134,.572,.074,.087);
        hub(black,.451*s,.134,.621,.062,.046);
        hub(blue,.451*s,.134,.659,.037,.049);
        // Rolled cephalic vanes and two separate sensors on the lip.
        shell(petrol,[[.535,-.469,.822,.037,.103],[.559,-.408,.776,.089,.174,.021,.063],
          [.589,-.298,.735,.097,.284,.031,.092],[.57,-.188,.584,.079,.335,.031,.067],
          [.511,-.081,.348,.109,.356,.01,.099],[.492,.031,.25,.076,.192]],s,14);
        hose(white,.034,[[.467,-.099,.43],[.507,-.211,.771],[.481,-.323,.845],[.504,-.389,.893]],s);
        hose(blue,.014,[[.594,-.073,.617],[.663,-.102,.867],[.631,-.229,1.018],[.575,-.362,.962]],s);
        rod(steel,[.496*s,-.372,.889],[.537*s,-.484,.922],.07);
        rod(brass,[.522*s,-.442,.909],[.533*s,-.481,.921],.078);
        bolt(s*.413,-.077,.613,.033,steel);
        for (let j=0; j<4; j++) {
          box(black,s*(.177+.026*j),-.387+j*.022,.261-.132*j,.241,.019,.066,0,s*.27,s*.31);
          box(j===0 ? blue : steel,s*(.191+.026*j),-.399+j*.022,.278-.132*j,.214,.019,.018,0,s*.27,s*.31);
        }
        rod(dark,[s*.263,.028,-.251],[.149*s,.126,-1.019],.161);
        rod(steel,[s*.172,.105,-.875],[s*.128,.137,-1.063],.173);
        rod(blue,[s*.143,.125,-1.012],[s*.137,.131,-1.058],.183);
        rod(black,[s*.137,.131,-1.058],[s*.116,.141,-1.161],.142);
      }
      pressurePod(parts,y,z,r,petrol,10);
    },1.51);
    const fin=assembly(({foil,deck,rod,hub,bolt,hose,box})=>{
      // Curved structural skin, separate painted leading edge and belly slats.
      foil(dark,[[0,.018,.412,-.918,.234,.041],[.287,.093,.469,-.872,.263,-.021],
        [.578,.166,.398,-.657,.211,-.127],[.957,.218,.239,-.456,.144,-.101],
        [1.132,.202,.115,-.366,.109,-.072]]);
      foil(petrol,[[.029,.061,.446,-.267,.249,-.008],[.316,.122,.516,-.29,.273,-.068],
        [.563,.207,.411,-.301,.209,-.069],[.851,.232,.312,-.269,.178,-.051],
        [1.116,.22,.146,-.244,.109,-.069]]);
      foil(white,[[.098,-.041,.359,-.246,.191,.003],[.336,-.037,.397,-.237,.221,.017],
        [.537,.032,.368,-.211,.141,-.023],[.769,.071,.309,-.183,.111,-.058],
        [1.035,.126,.087,-.128,.041,-.067]]);
      // A separate torsion box sits over the foil skin. Recessed gasket
      // channels and the trailing radiator make its thickness readable.
      deck(seal,[[.118,.209,-.058],[.329,.316,-.008],[.637,.198,.032],
        [.786,.046,.015],[.646,-.174],[.327,-.192,-.051],[.129,-.093,-.09]],.34,.384,.014);
      deck(petrol,[[.169,.183,-.055],[.338,.268],[.603,.164,.027],
        [.713,.038,.015],[.612,-.121],[.343,-.148,-.047],[.179,-.067,-.078]],.38,.403,.012);
      rod(steel,[.146,.079,.414],[.397,.173,.425],.038);
      rod(brass,[.142,.078,.413],[.233,.111,.419],.05);
      for(let j=0;j<4;j++) box(dark,.306+.105*j,.221+.02*j,-.454+.102*j,
        .034,.086,.183,0,-.4,-.1);
      for (let i=0; i<4; i++) {
        const x=.164+.213*i, a=.041*i;
        foil(i===0?grey:petrol,[[x,.143+a,-.186,-.997+.167*i,.118,-.159],
          [x+.143,.156+a,-.204,-.931+.166*i,.101,-.118],[x+.198,.141+a,-.21,-.719+.131*i,.076,-.066]]);
        rod(steel,[x,-.14+.066*i,.335-.049*i],[x+.059,-.211+.076*i,-.261],.032);
        rod(black,[x+.043,-.148+.066*i,.313-.049*i],[x+.092,-.214+.079*i,-.143],.028);
      }
      const spine=[[.136,.13,.49],[.348,.139,.507],[.56,.221,.411],[.841,.247,.317],[1.078,.239,.163]];
      hose(black,.039,spine);
      hose(steel,.021,spine.map(([x,y,z])=>[x,y+.005,z+.032]));
      hub(dark,.286,.108,.514,.089,.045);
      hub(steel,.286,.108,.553,.068,.048);
      bolt(.286,.108,.585,.043,black);
      rod(orange,[.789,.227,.348],[.903,.231,.302],.047);
      rod(white,[.923,.23,.278],[.946,.231,.255],.039);
      rod(dark,[1.08,.209,.097],[1.077,.183,-.318],.136);
      hub(steel,1.08,.21,.104,.107,.052);
      bolt(1.08,.21,.146,.061,brass);
    },1.63);
    const tip=assembly(({foil,hose,rod})=>{
      foil(petrol,[[0,0,.091,-.411,.114,-.092],[.237,.027,-.026,-.519,.115,-.084],
        [.428,.107,-.193,-.571,.079,-.064],[.596,.269,-.391,-.581,.048,-.071],
        [.709,.431,-.573,-.601,.01,-.012]]);
      foil(white,[[.362,.091,-.096,-.578,.086,-.069],[.456,.159,-.212,-.581,.074,-.071],
        [.552,.244,-.327,-.576,.065,-.063]]);
      foil(dark,[[.065,-.031,-.081,-.383,.079,-.087],[.292,-.025,-.098,-.54,.099,-.09],
        [.488,.131,-.251,-.567,.065,-.091],[.631,.262,-.456,-.565,.041,-.061]]);
      hose(steel,.017,[[.041,.02,.079],[.22,.061,.004],[.422,.154,-.147],[.599,.288,-.383],[.693,.41,-.539]]);
      foil(seal,[[.069,.052,-.041,-.139,.072,-.055],[.239,.081,-.096,-.22,.073,-.058],
        [.424,.16,-.265,-.342,.048,-.04],[.569,.294,-.428,-.478,.026,-.02]]);
      rod(orange,[.574,.26,-.339],[.644,.349,-.457],.023);
    },1.82);
    const tail=assembly(({rod,hose,foil})=>{
      hose(dark,.081,[[0,0,0],[0,.071,-.331],[0,.128,-.544],[0,.104,-.742]]);
      rod(brass,[0,.058,-.254],[0,.084,-.368],.088);
      foil(petrol,[[-.126,.17,-.653,-.699,.019],[0,.137,-.438,-.806,.083,-.038],[.126,.17,-.653,-.699,.019]]);
      rod(blue,[0,.112,-.712],[0,.095,-.789],.039);
    },1.8);
    function attach(body,rig,solid) {
      const wings=[],tips=[];
      for (const s of sides) {
        const wing=solid(fin),end=solid(tip);
        wing.scale.x=s;
        wing.position.set(s*.469,.011,0);
        end.position.set(1.08,.21,0);
        wing.add(end);
        body.add(wing);
        wings.push(wing); tips.push(end);
      }
      const rudder=solid(tail);
      rudder.position.set(0,.102,-.931);
      body.add(rudder);
      return (wave,travel,speed,flash,charge,bank) => {
        body.rotation.z=.074*wave*(.48+.52*speed)-bank*.34;
        body.rotation.x=.073*speed-.113*flash+.21*charge;
        body.position.y=z*Math.sin(body.rotation.x);
        body.position.z=z*(1-Math.cos(body.rotation.x));
        rudder.rotation.x=.208*Math.sin(travel-1.384);
        rudder.rotation.y=.303*wave+.32*bank;
        rudder.rotation.z=-.057*bank;
        for (let i=0; i<2; i++) {
          wings[i].rotation.z=sides[i]*(.193*Math.sin(travel)-.193*charge)+.075*bank;
          wings[i].rotation.y=sides[i]*(.078*speed+.158*charge);
          wings[i].rotation.x=sides[i]*bank*.041+.022*Math.sin(travel-.55)*speed;
          tips[i].rotation.z=.276*Math.sin(travel-.94)+.496*charge;
          tips[i].rotation.y=.045*Math.sin(travel-1.25)*(1-.65*charge);
        }
      };
    }
    return {body,lights:lensWindow(r),y,z,r,air:true,pace:4.12,attach};
  }

  // A compact interceptor assembled around a layered thorax. The swept foils,
  // twin antennae and segmented sting keep this drone readable at distance
  // while the inset panels and exposed wiring reward close inspection.
  // Keep animated meshes centred on the luminous core used for hit tests.
  function corePivot(body,y,z) {
    const center=new vec(0,y,z),offset=center.clone().multiply(body.scale),rotated=new vec();
    return (pitch,roll) => {
      body.rotation.set(pitch,0,roll);
      body.position.copy(center).sub(rotated.copy(offset).applyQuaternion(body.quaternion));
    };
  }

  function waspFrame() {
    const y = .52, z = .25, r = .25;
    const body = assembly(parts => {
      const {shell,panel,rod,hub,bolt,hose,box,axle,joint} = parts;
      shell(black,[[0,-.32,-.07,.11,.16],[0,-.24,-.05,.25,.29],
        [0,-.04,-.035,.38,.43],[0,.18,-.042,.35,.4],
      [0,.31,-.053,.23,.29],[0,.36,-.061,.08,.12]],1,24);
      shell(petrol,[[0,-.2,-.062,.18,.22],[0,-.08,-.052,.31,.35],
        [0,.12,-.061,.31,.37],[0,.29,-.074,.2,.27]],1,24);
      shell(yellow,[[0,-.04,-.078,.27,.3],[0,.02,-.076,.34,.39],
        [0,.14,-.082,.31,.37],[0,.26,-.093,.2,.28]],1,20);
      panel(black,[[-.17,-.02],[.17,-.02],[.135,.225,-.07],[-.135,.225,-.07]],.3,.47,.018);
      panel(orange,[[-.105,.035],[.105,.035],[.081,.186,-.049],[-.081,.186,-.049]],.454,.54,.012);
      pressurePod(parts,y,z,r,brass,6);
      axle(black,0,-.265,-.075,.19,.09);
      axle(steel,0,-.275,-.075,.15,.034);
      axle(mint,0,-.287,-.075,.102,.026);
      hub(black,0,.31,.18,.079,.09);
      hub(steel,0,.31,.22,.057,.035);
      hub(amber,0,.31,.245,.036,.022);
      for (const s of sides) {
        joint(black,s*.27,.05,-.01,.13,.28);
        panel(steel,[[.19,.13],[.39,.12,-.03],[.46,-.05,-.055],[.29,-.17]],.18,.39,.016,s);
        panel(lacquer,[[.25,.07],[.37,.06,-.025],[.402,-.035,-.044],[.285,-.1]],.395,.45,.01,s);
        rod(brass,[s*.29,.09,.2],[s*.46,.18,.25],.018,rivet);
        hose(black,.018,[[.19,.03,.28],[.31,.12,.31],[.45,.12,.21],[.51,.02,.1]],s);
        bolt(s*.354,.045,.429,.024,steel);
        rod(steel,[s*.12,.28,.08],[s*.3,.34,.15],.023);
        rod(amber,[s*.27,.33,.14],[s*.38,.385,.18],.016,rivet);
        box(blue,s*.39,.386,.182,.045,.025,.029,0,s*.18);
        rod(dark,[s*.13,-.12,-.18],[s*.2,-.23,-.32],.04);
      }
    }, 1.64);
    const wing = assembly(({foil,rod,box,hose,bolt}) => {
      foil(dark,[[0,.02,.12,-.42,.11,.02],[.2,.04,.17,-.4,.13,.01],
        [.46,.08,.14,-.33,.11,-.03],[.69,.1,.08,-.23,.075,-.04],[.81,.1,.035,-.17,.04,-.04]]);
      foil(yellow,[[.02,.045,.15,-.3,.11,.01],[.21,.063,.18,-.28,.12,0],
        [.45,.095,.14,-.22,.09,-.04],[.68,.11,.075,-.16,.06,-.04],[.82,.1,.025,-.13,.03,-.03]]);
      foil(white,[[.09,.023,.11,-.22,.07,0],[.29,.05,.12,-.19,.08,-.02],
        [.5,.083,.085,-.15,.06,-.04],[.7,.095,.035,-.115,.03,-.03]]);
      hose(steel,.017,[[.04,.05,.16],[.25,.07,.15],[.48,.093,.12],[.7,.1,.07],[.8,.1,.035]]);
      rod(brass,[.08,.056,.17],[.28,.071,.145],.02,rivet);
      for (let i = 0; i < 4; i++) {
        const x = .23 + i*.12;
        box(i===3 ? mint : steel,x,.078,-.27+i*.045,.02,.032,.085,0,-.3,-.1);
      }
      bolt(.34,.113,.286,.027,black);
    }, 1.38);
    const sting = assembly(({shell,rod,hub,bolt,box,hose}) => {
      shell(black,[[0,-.01,0,.085,.09],[0,.045,0,.11,.12],[0,.12,0,.115,.12],
        [0,.19,-.01,.075,.08],[0,.24,-.01,.015,.015]],1,12);
      shell(lacquer,[[0,.035,-.012,.07,.075],[0,.085,-.016,.09,.095],
        [0,.145,-.018,.078,.085],[0,.2,-.02,.04,.045]],1,12);
      rod(steel,[0,.045,.07],[0,.18,.09],.016,rivet);
      hub(amber,0,.016,.09,.033,.019);
      box(hot,0,.2,.02,.028,.012,.012);
      hose(black,.01,[[0,.045,-.07],[0,.115,-.075],[0,.18,-.05]]);
      bolt(0,.1,.086,.014,steel);
    }, 1.48);
    function attach(body,rig,solid) {
      const pose=corePivot(body,y,z);
      body.scale.setScalar(.4);
      const wings = [], stingMesh = solid(sting);
      for (const s of sides) {
        const mesh = solid(wing);
        mesh.scale.set(s*.4,.82,.82);
        mesh.position.set(s*.205,.035,.035);
        body.add(mesh);
        wings.push(mesh);
      }
      stingMesh.scale.set(1,.7,1);
      stingMesh.position.set(0,.02,-.34);
      body.add(stingMesh);
      return (wave,travel,speed,flash,charge,bank) => {
        pose(.055*speed-.065*flash+.08*charge,.027*wave-.073*bank);
        stingMesh.rotation.set(-Math.PI/2+.12*charge,.12*Math.sin(travel-.7),0);
        for (let i = 0; i < 2; i++) {
          const s = sides[i];
          wings[i].rotation.set(.025*Math.cos(travel)-.04*flash,
            s*(.07*speed+.14*charge),s*(-.13+.16*Math.sin(travel)+.06*speed+.2*charge));
        }
      };
    }
    return {body,lights:lensWindow(r),y,z,r,air:true,pace:7.4,attach};
  }

  // A four-legged harbor warden. Its broad central casting carries a sensor
  // mast, replaceable shoulder armor and exposed piston legs for a heavier
  // silhouette than the existing humanoid chassis.
  function wardenFrame() {
    const y = .56, z = .3, r = .3;
    const body = assembly(parts => {
      const {shell,panel,rod,hub,bolt,hose,box,axle,joint,deck} = parts;
      shell(black,[[0,.36,-.02,.28,.3],[0,.46,-.03,.47,.49],
        [0,.68,-.035,.6,.62],[0,.93,-.04,.58,.61],
        [0,1.15,-.045,.43,.48],[0,1.3,-.05,.24,.3]],1,24);
      shell(petrol,[[0,.5,-.075,.39,.43],[0,.67,-.08,.52,.56],
        [0,.88,-.087,.49,.55],[0,1.08,-.091,.32,.39]],1,24);
      shell(steel,[[0,.62,-.11,.28,.31],[0,.77,-.115,.37,.42],
        [0,.97,-.12,.32,.37],[0,1.12,-.123,.2,.25]],1,20);
      panel(seal,[[-.3,.59],[.3,.59],[.38,.91,-.08],[.23,1.11,-.11],[-.23,1.11,-.11],[-.38,.91,-.08]],.23,.43,.03);
      panel(yellow,[[-.22,.7],[.22,.7],[.17,.96,-.09],[-.17,.96,-.09]],.42,.53,.018);
      pressurePod(parts,y,z,r,steel,8);
      axle(black,0,1.23,-.09,.25,.13);
      axle(steel,0,1.27,-.09,.2,.034);
      axle(mint,0,1.288,-.09,.14,.022);
      rod(black,[0,1.2,-.02],[0,1.36,-.02],.052);
      rod(steel,[0,1.25,.02],[0,1.36,.04],.026,rivet);
      hub(dark,0,1.37,.02,.078,.08);
      hub(amber,0,1.39,.02,.044,.022);
      box(hot,0,1.435,.024,.04,.016,.016);
      for (const s of sides) {
        for (const f of sides) joint(black,s*.44,.76,f*.31,.125,.26);
        panel(yellow,[[.31,.95],[.59,.9,-.07],[.66,.62,-.1],[.43,.46]],.18,.49,.024,s);
        panel(steel,[[.38,.84],[.58,.78,-.06],[.58,.6,-.08],[.43,.55]],.5,.57,.012,s);
        axle(black,s*.58,.75,.01,.16,.34,0,Math.PI/2);
        axle(brass,s*.6,.75,.01,.1,.038,0,Math.PI/2);
        hose(black,.026,[[.33,.67,.22],[.49,.72,.31],[.65,.91,.29],[.73,1.1,.16]],s);
        rod(steel,[s*.39,.98,.08],[s*.64,1.23,.15],.034);
        bolt(s*.49,.86,.5,.032,black);
        bolt(s*.6,.68,.44,.029,steel);
        deck(seal,[[.25,.04,.12],[.46,.02,.08],[.5,-.17,-.02],[.31,-.23,-.06]],.57,.62,.012,s);
      }
      for (let i = 0; i < 3; i++) {
        const x = -.2 + i*.2;
        box(i===1 ? mint : steel,x,.42,-.43,.075,.08,.04,0,0,.18);
      }
    }, 1.34);
    const leg = assembly(({rod,joint,shell,panel,bolt,box,hose,axle}) => {
      joint(black,0,0,0,.17,.36);
      rod(black,[0,0,0],[.2,-.28,.04],.13);
      rod(steel,[.03,-.04,.08],[.21,-.25,.11],.045);
      joint(steel,.21,-.29,.04,.16,.33);
      shell(petrol,[[.21,-.36,.04,.12,.14],[.23,-.48,.02,.17,.18],
        [.3,-.64,-.01,.16,.19],[.35,-.74,-.02,.1,.12]],1,12);
      panel(steel,[[.18,-.42],[.38,-.48,-.03],[.41,-.67,-.05],[.27,-.72]],.14,.24,.015);
      rod(black,[.32,-.69,.02],[.4,-.98,-.04],.1);
      shell(yellow,[[.38,-.86,-.04,.1,.11],[.42,-.95,-.05,.13,.14],
        [.43,-1.07,-.06,.09,.1]],1,10);
      axle(steel,.43,-1.08,-.06,.12,.05);
      panel(dark,[[.31,-.96,-.08],[.52,-.95,-.08],[.53,-1.12,-.08],[.35,-1.15,-.08]],.16,.22,.012);
      rod(brass,[.42,-.83,.09],[.43,-1.02,.1],.024,rivet);
      hose(black,.014,[[.08,-.1,.19],[.17,-.36,.21],[.27,-.59,.18],[.35,-.88,.12]]);
      bolt(.29,-.57,.2,.027,steel);
      box(amber,.37,-.78,.19,.12,.025,.025,0,0,.2);
      box(dark,.43,-1.164,.04,.264,.076,.35);
    }, 1.16);
    function attach(body,root,solid) {
      const pose=corePivot(body,y,z);
      body.scale.set(.55,.55,.55);
      const legRig=new THREE.Group();
      root.add(legRig);
      const legs = [];
      for (const s of sides) {
        for (const front of sides) {
          const mesh = solid(leg);
          mesh.scale.set(s*.8,.79,front*.66);
          mesh.position.set(s*.44,.76,front*.31);
          legRig.add(mesh);
          legs.push({mesh,s,front,phase:(front>0?0:Math.PI)+ (s>0?.3:-.3)});
        }
      }
      return (wave,travel,speed,flash,charge,bank) => {
        pose(-.027*speed+.038*charge-.025*flash,.021*wave-.024*bank);
        const center=new vec(0,y,z).multiply(body.scale).applyQuaternion(body.quaternion);
        legRig.position.copy(body.position).add(center);
        legRig.quaternion.copy(body.quaternion);
        legRig.scale.copy(body.scale);
        for (const item of legs) {
          const gait=Math.sin(travel*1.18+item.phase)*speed;
          item.mesh.rotation.set(item.front*.035*gait,0,item.s*.035*gait);
          item.mesh.position.y=.76+.012*Math.max(0,Math.cos(travel*1.18+item.phase))*speed;
        }
      };
    }
    return {body,lights:lensWindow(r),y,z,r,pace:6.1,shadow:[1.82,1.96],attach};
  }

  // A segmented eel automaton uses nested rings and a flexible tail. Its
  // reused body segment is placed several times so the entire silhouette
  // ripples without making a separate model for every enemy instance.
  function eelFrame() {
    const y = .44, z = .22, r = .22;
    const body = assembly(parts => {
      const {shell,panel,rod,bolt,hose,box,axle,joint} = parts;
      shell(black,[[0,-.3,-.06,.12,.15],[0,-.22,-.05,.26,.29],
        [0,-.02,-.03,.35,.38],[0,.2,-.04,.32,.35],
        [0,.38,-.06,.21,.26],[0,.48,-.08,.08,.11]],1,22);
      shell(indigo,[[0,-.12,-.075,.18,.2],[0,.01,-.08,.28,.31],
        [0,.18,-.09,.27,.31],[0,.34,-.1,.16,.22]],1,22);
      panel(seal,[[-.16,-.08],[.16,-.08],[.22,.2,-.08],[.11,.4,-.1],[-.11,.4,-.1],[-.22,.2,-.08]],.23,.41,.026);
      panel(violet,[[-.1,-.015],[.1,-.015],[.14,.2,-.07],[-.14,.2,-.07]],.42,.51,.014);
      pressurePod(parts,y,z,r,steel,6);
      axle(black,0,-.26,-.08,.17,.08);
      axle(steel,0,-.28,-.08,.13,.028);
      for (const s of sides) {
        joint(black,s*.24,.07,-.02,.11,.24);
        panel(petrol,[[.17,.1],[.33,.12,-.03],[.38,-.08,-.06],[.24,-.18]],.18,.36,.014,s);
        hose(mint,.014,[[.17,.03,.2],[.28,.11,.24],[.39,.07,.18],[.45,-.05,.08]],s);
        rod(steel,[s*.28,.29,.12],[s*.43,.48,.22],.021);
        rod(amber,[s*.4,.46,.21],[s*.5,.55,.25],.013,rivet);
        box(hot,s*.5,.56,.255,.03,.016,.016);
        bolt(s*.31,.08,.36,.021,steel);
      }
    }, 1.54);
    const segmentScale=new vec(.4,.5,.38);
    const segment = assembly(({shell,axle,box,rod,panel,bolt}) => {
      shell(black,[[0,-.21,0,.09,.081],[0,-.16,0,.144,.127],
        [0,-.078,0,.161,.135],[0,.013,0,.128,.112],[0,.041,0,.092,.079]],1,16);
      axle(steel,0,-.148,0,.141,.023);
      axle(mint,0,-.125,0,.144,.017);
      axle(black,0,-.012,0,.139,.032);
      for (const s of sides) {
        panel(violet,[[.11,-.022],[.205,-.075,-.024],[.218,-.167,-.044],[.11,-.155]],.021,.106,.01,s);
        rod(steel,[s*.078,-.043,.1],[s*.163,-.127,.097],.015);
        box(blue,s*.166,-.136,.101,.028,.031,.02);
      }
      bolt(0,-.073,.14,.014,indigo);
    }, 1.43);
    const tail = assembly(({shell,rod,box}) => {
      shell(black,[[0,-.18,0,.018,.02],[0,-.135,0,.055,.048],[0,-.071,0,.11,.085],
        [0,-.014,0,.12,.095],[0,.03,0,.074,.062]],1,14);
      rod(mint,[0,-.025,.09],[0,-.154,.035],.017,rivet);
      box(hot,0,-.163,.023,.032,.017,.02);
    }, 1.5);
    function attach(body,rig,solid) {
      const pose=corePivot(body,y,z);
      body.scale.set(.75,.8,.65);
      const rest=[[.18,-.16],[.12,-.215],[.06,-.27],[0,-.325],[-.06,-.38],[-.12,-.435]];
      const joints=rest.map(()=>new vec());
      const segments=Array.from({length:5},()=>solid(segment));
      const tailMesh=solid(tail);
      for(const mesh of [...segments,tailMesh]) body.add(mesh);
      const down=new vec(0,-1,0),direction=new vec();
      return (wave,travel,speed,flash,charge,bank) => {
        pose(.036*speed-.042*flash+.044*charge,.034*wave-.037*bank);
        for(let i=0;i<joints.length;i++){
          const [height,depth]=rest[i], sway=Math.sin(travel-i*.64);
          joints[i].set(sway*i*(.006+.008*speed-.004*charge),height,depth+i*.0015*Math.cos(travel-i*.48));
        }
        for(let i=0;i<segments.length;i++){
          const mesh=segments[i],length=direction.subVectors(joints[i+1],joints[i]).length();
          mesh.position.copy(joints[i]);
          mesh.quaternion.setFromUnitVectors(down,direction.multiplyScalar(1/length));
          const taper=1-.09*i;
          mesh.scale.set(.72*taper,length/.25,.72*taper).multiply(segmentScale);
        }
        const tailLength=direction.subVectors(joints[5],joints[4]).length();
        tailMesh.position.copy(joints[4]);
        tailMesh.quaternion.setFromUnitVectors(down,direction.multiplyScalar(1/tailLength));
        tailMesh.scale.set(.7,tailLength/.21,.7).multiply(segmentScale);
      };
    }
    return {body,lights:lensWindow(r),y,z,r,air:true,pace:5.7,attach};
  }

  function build(kind) {
    if (kind==='crab') return crabFrame();
    if (kind==='medusa') return medusaFrame();
    if (kind==='manta') return mantaFrame();
    if (kind==='wasp') return waspFrame();
    if (kind==='warden') return wardenFrame();
    if (kind==='eel') return eelFrame();
    const brute = kind === 'brute', seeker = kind === 'seeker';
    const heavy = kind === 'boss' || brute, air = kind === 'flyer' || seeker;
    const armor = brute ? yellow : white;
    const y = heavy ? 5.55 : air ? 0 : 1.62;
    const z = heavy ? 2.05 : seeker ? .34 : air ? .44 : .43;
    const r = heavy ? 1.1 : seeker ? .17 : air ? .22 : .215;
    const scale = heavy ? 1 : .195;
    const shellSegments = kind === 'boss' ? 36 : 24;
    const hip = y - 1.95 * scale;
    const shoulder = y + .87 * scale;
    const body = assembly(parts => {
      if (air) airframe(parts,seeker);
      else chassis(parts,brute,heavy,kind==='boss');
      const {box,hub,ringZ,bolt} = parts;
      const cy = air ? 0 : 5.55, cz = air ? z : 2.05, cr = air ? r : 1.1;
      hub(black,0,cy,cz-.514*cr,1.37*cr,.89*cr);
      hub(steel,0,cy,cz-.17*cr,1.304*cr,.241*cr);
      hub(black,0,cy,cz-.041*cr,1.254*cr,.197*cr);
      hub(dark,0,cy,cz+.055*cr,1.119*cr,.038*cr);
      ringZ(brass,0,cy,cz+.066*cr,1.05*cr);
      if (!air) {
        const count = heavy ? 16 : 12;
        for (let i=0; i<count; i++) {
          const a = tau*i/count;
          const x = Math.sin(a)*1.376, h = cy+Math.cos(a)*1.376;
          const anchor = i%(count/4)===0;
          box(anchor ? brass : dark,x,h,cz-.032,anchor ? .292 : .183,.247,.248,0,0,-a);
          bolt(x,h,cz+.101,.054,anchor?black:steel);
          const b = a + Math.PI/count;
          box(i%2===0?hot:amber,Math.sin(b)*1.286,cy+Math.cos(b)*1.286,cz+.064,.242,.043,.034,0,0,-b);
        }
      } else {
        for (let i=0; i<8; i++) {
          const a = tau*i/8;
          box(i%2===0?steel:amber, Math.sin(a)*cr*1.228,cy+Math.cos(a)*cr*1.228,cz+.071*cr,
            cr*.313,cr*.123,cr*.083,0,0,-a);
        }
      }
    }, air ? 1.92 : .41, shellSegments);
    if (!air && !heavy) body.scale(scale,scale,scale).translate(0,y-5.55*scale,z-2.05*scale);
    const lights = lensWindow(r);
    const limb = assembly(({panel,flank,plate,box,joint,axle,rod,hub,bolt,shell,hose}) => {
      if (seeker) {
        joint(steel,.061,-.021,-.012,.107,.132);
        rod(black,[0,.041,-.059],[.327,.173,-.222],.064);
        hose(brass,.017,[[.027,.066,-.025],[.111,.163,-.047],[.267,.234,-.187],[.384,.265,-.288]]);
        panel(dark,[[.031,.119],[.331,.242,-.184],[.394,.123,-.247],[.143,-.021,-.061]],-.178,.092,.019);
        panel(red,[[.026,.099],[.223,.211,-.092],[.507,.441,-.393],[.416,.182,-.219],[.293,.094,-.137],[.105,.011]],-.037,.149,.022);
        panel(steel,[[.152,.067],[.312,.102,-.107],[.432,.195,-.215],[.324,.057,-.121]],-.014,.132,.013);
        rod(brass,[.118,.081,.147],[.336,.198,-.029],.016,rivet);
        box(white,.322,.239,-.041,.137,.034,.056,.25,.69,-.603);
        box(yellow,.365,.288,-.107,.134,.06,.067,.25,.69,-.603);
        bolt(.137,.112,.142,.014);
        rod(steel,[.03,-.063,-.046],[.243,-.172,-.079],.036);
        panel(dark,[[.048,-.047],[.314,-.127,-.084],[.367,-.292,-.192],[.109,-.167]],-.151,.097,.019);
        panel(red,[[.131,-.096],[.342,-.121,-.069],[.447,-.392,-.224],[.282,-.309,-.139]],.006,.137,.019);
        panel(steel,[[.197,-.153],[.281,-.156,-.02],[.37,-.301,-.114],[.283,-.252,-.064]],.05,.127,.008);
        rod(steel,[.279,-.163,.088],[.349,-.276,.007],.014,rivet);
        hub(dark,.128,-.033,.107,.067,.071);
        hub(brass,.128,-.033,.152,.046,.029);
        bolt(.128,-.033,.17,.027,black);
        // Reinforced root, a folded wing fence and an inset trailing edge.
        panel(seal,[[.172,.143],[.296,.19,-.079],[.423,.328,-.261],
          [.362,.18,-.177],[.259,.116,-.092]],.097,.151,.009);
        rod(steel,[.203,.156,.108],[.35,.248,-.064],.022,rivet);
        rod(black,[.281,-.192,.062],[.367,-.319,-.077],.022,rivet);
        return;
      }
      if (air) {
        joint(dark,.12,.062,-.043,.147,.271);
        axle(black,.304,-.135,-.048,.224,.369,.112);
        axle(steel,.304,-.218,-.055,.256,.086,.112);
        axle(amber,.304,-.263,-.061,.236,.034,.112);
        axle(dark,.304,-.311,-.067,.219,.072,.112);
        axle(hot,.304,-.358,-.074,.176,.036,.112);
        axle(brass,.304,-.367,-.076,.143,.036,.112);
        axle(amber,.304,-.388,-.078,.105,.031,.112);
        shell(white,[[.318,-.145,-.046,.234,.277,-.038],[.316,-.118,-.045,.281,.366,-.047],
          [.302,.011,-.056,.323,.419,.018],[.299,.192,-.058,.306,.402,.019],
          [.274,.313,-.083,.269,.338,-.031],[.269,.372,-.108,.195,.235,-.027],
          [.268,.381,-.116,.097,.162,-.016]]);
        panel(dark,[[.086,.15],[.167,.244,-.02],[.451,.211,-.006],[.506,.045,-.024],[.421,-.084],[.156,-.046]],.202,.366,.022);
        for (let i=0; i<4; i++) box(steel,.176+i*.068,.072-i*.011,.378,.028,.149,.042,.19,0,-.293);
        box(amber,.289,.178,.366,.203,.018,.023,0,0,-.115);
        panel(orange,[[.416,.281],[.527,.248,-.054],[.618,.056,-.119],[.539,-.061,-.048]],.177,.322,.015);
        box(yellow,.529,.146,.283,.082,.315,.064,-.225,.512,.359);
        for(let i=0;i<3;i++) box(black,.48+i*.036,.239-i*.088,.318-i*.023,.073,.035,.043,0,.411,.37);
        panel(grey,[[.335,.205],[.504,.478,-.153],[.584,.512,-.179],[.53,.086]],-.319,-.231,.017);
        hose(black,.023,[[.086,.072,.087],[.043,.224,.116],[.138,.331,.062],[.238,.328,.017]]);
        bolt(.152,.255,.292,.023);
        rod(brass,[.477,-.121,.133],[.46,-.256,.141],.021,rivet);
        panel(seal,[[.193,.27],[.323,.319,-.021],[.475,.213,-.051],
          [.45,.151,-.021],[.309,.229]],.276,.363,.012);
        panel(grey,[[.222,.264],[.325,.297,-.016],[.441,.216,-.034],
          [.422,.184,-.012],[.311,.249]],.347,.379,.009);
        flank(seal,[[-.256,.233,-.061],[-.018,.289,-.053],[.189,.174,-.044],
          [.172,.027,-.017],[.019,-.043],[-.247,.031,-.021]],.587,.617,.01);
        flank(grey,[[-.216,.208,-.047],[-.026,.245,-.047],[.147,.157,-.027],
          [.133,.061,-.015],[.016,-.003],[-.21,.054,-.011]],.606,.622,.007);
        box(dark,.622,.128,-.045,.016,.056,.154,0,0,.1);
        // The pressure ring has a solid throat and three inlet stators.
        axle(seal,.304,-.341,-.072,.166,.065,.112);
        for(let j=0;j<3;j++) {
          const a=j*tau/3;
          rod(steel,[.304,-.383,-.078],
            [.304+Math.sin(a)*.159,-.37,-.078+Math.cos(a)*.159],.016,rivet);
        }
        return;
      }
      // The crown projects out over the upper arm. A floating secondary
      // plate protects the elbow piston without hiding its axle.
      joint(dark,.296,0,0,.651,1.149);
      rod(black,[.173,.098,0],[.44,-1.92,-.335],.403);
      rod(edge,[.097,-.456,.38],[.22,-1.776,-.031],.133);
      rod(steel,[.616,-.44,.318],[.648,-1.754,.092],.161);
      shell(grey,[[.414,-1.586,-.234,.326,.427,-.112],[.417,-1.543,-.229,.415,.519,-.102],
        [.403,-1.262,-.178,.486,.566,-.078],[.356,-.665,-.054,.566,.622],
        [.298,-.221,.009,.548,.649],[.291,-.154,.019,.441,.495]]);
      hose(black,.056,[[.577,-1.13,.288],[.739,-1.528,.275],[.818,-1.921,.264],[.77,-2.323,.379]]);
      rod(brass,[.669,-1.26,.298],[.683,-1.421,.301],.083,rivet);
      shell(dark,[[.473,-.526,0,.685,.721,-.323,.061],[.469,-.477,0,.808,.858,-.298,.058],
        [.43,-.144,0,.811,.882,-.279],[.386,.554,0,.636,.713,-.174]]);
      shell(armor,[[.538,-.39,0,.739,.792,-.317,.095],[.538,-.34,0,.858,.957,-.317,.095],
        [.537,-.254,0,.844,1.025,-.309,.086],[.486,.245,-.039,.796,1.054,-.261,.048],
        [.444,.617,-.077,.708,1.01,-.167],[.329,.886,-.082,.561,.817,-.091],
        [.188,1.006,-.089,.379,.54,-.053],[.14,1.034,-.109,.15,.218,-.033],
        [.132,1.029,-.113,.015,.013]],1,20);
      shell(brute?steel:grey,[[1.055,-.572,-.11,.222,.431,-.112],[1.069,-.53,-.127,.322,.583,-.129],
        [1.008,-.132,-.128,.328,.681,-.095],[.821,.492,-.13,.356,.721,-.146],[.688,.751,-.136,.254,.542,-.172]]);
      // Recessed side hatch, bordered by the outer shoulder casting. Its
      // sweep follows the crown rather than attaching a flat box to it.
      const casing = heavy&&!brute ? .37 : 0;
      flank(seal,[[-.449,.19,-.072],[-.123,.377,-.122],[.339,.251,-.051],
        [.571,-.063,-.025],[.333,-.318,.035],[-.369,-.351,.036]],1.249+casing,1.319+casing,.025);
      flank(armor,[[-.382,.175,-.07],[-.113,.318,-.114],[.309,.213,-.048],
        [.49,-.064,-.02],[.304,-.265,.032],[-.329,-.294,.03]],1.307+casing,1.345+casing,.018);
      box(brute?black:grey,1.366+casing,-.098,-.06,.026,.093,.337,0,0,-.09);
      box(steel,1.364+casing,.036,-.092,.027,.035,.275,0,0,-.09);
      hose(dark,.02,[[.028,.969,.281],[.025,.752,.715],[.002,.361,.86],[-.057,-.105,.805]]);
      hose(dark,.021,[[.441,.896,.695],[.625,.645,.872],[.771,.325,.93],[.936,-.32,.878]]);
      panel(brute?black:yellow,[[.086,-.56],[.75,-.648,-.091],[.698,-.889,-.139],[.139,-.799,-.084]],.272,.612,.021);
      for (let i=0;i<3;i++) box(brute?yellow:black,.23+i*.15,-.684-i*.021,.589-i*.018,.072,.173,.059,-.25,.12,-.49);
      if (brute) {
        for (let i=0; i<3; i++) box(black,.19+i*.199,.428-i*.06,.974,.117,.522,.118,-.271,0,-.34);
        panel(yellow,[[-.037,-.498],[.804,-.529],[.687,-1.324,-.139],[.121,-1.203]],.352,.638,.059);
      } else {
        hub(dark,.166,.154,.959,.239,.151);
        hub(brass,.166,.154,1.042,.189,.049);
        hub(amber,.166,.154,1.071,.131,.056);
        hub(hot,.166,.154,1.096,.077,.032);
        box(orange,.817,.389,.927,.296,.114,.069,-.34,.376,-.436);
        bolt(.604,-.121,1.022,.052);
        bolt(.123,.64,.907,.045);
        for (let i=0; i<3; i++) box(black,.806+.072*i,.263-i*.037,.958-i*.018,.043,.104,.046,-.23,.28,-.043);
        if (heavy) {
          hose(brass,.03,[[.116,.877,.689],[.304,.848,.749],[.385,.769,.83]]);
          // Layered overhanging shoulder cap with a return lip and lifting eye.
          shell(dark,[[1.115,-.74,-.09,.382,.498,-.16],[1.124,-.67,-.09,.587,.786,-.21],
            [1.032,.034,-.076,.568,.811,-.23],[.74,.741,-.11,.388,.674,-.137]],1,12);
          shell(white,[[1.144,-.571,-.087,.486,.724,-.214],[1.161,-.52,-.086,.613,.868,-.217],
            [1.01,.156,-.072,.65,.994,-.231],[.822,.684,-.07,.626,.916,-.236],
            [.629,1.03,-.086,.551,.772,-.156],[.41,1.144,-.079,.376,.46,-.12],[.367,1.16,-.08,.083,.128]],1,16);
          hose(dark,.064,[[.165,1.031,.131],[.246,1.306,.142],[.673,1.268,.136],[.768,.951,.127]]);
          rod(yellow,[.279,1.305,.14],[.594,1.289,.138],.071);
          panel(yellow,[[.477,.974,-.235],[.732,.92,-.239],[1.257,-.46,-.181],[.963,-.358,-.101],[.718,.42]],.585,1.027,.026);
          panel(dark,[[1.038,.527],[1.333,.398,-.068],[1.612,-.343,-.213],[1.332,-.404,-.074]],.37,.887,.029);
          for(let j=0;j<4;j++) box(vent,1.226+j*.066,.314-j*.169,.886-j*.025,.207,.081,.089,0,.362,-.342);
          bolt(.76,.498,1.027,.069);
          bolt(1.069,-.209,.949,.069);
        }
      }
      joint(black,.489,-1.884,-.24,.441,1.249);
      joint(steel,.015,-1.884,-.24,.419,.083);
      joint(steel,.931,-1.884,-.24,.41,.095);
      for (let i=0; i<4; i++) joint(steel,.195+i*.187,-1.884,-.24,.46,.047);
      joint(steel,1.101,-1.884,-.24,.284,.133);
      joint(dark,1.19,-1.884,-.24,.151,.062);
      // The elbow's rear fork and paired piston sleeves explain how the
      // armored forearm transmits a hit back into its transverse bearing.
      panel(dark,[[.787,-1.546],[1.098,-1.691,-.121],[1.045,-2.113,-.159],
        [.775,-2.313,-.031],[.691,-2.039]],-.604,-.358,.033);
      rod(black,[.033,-1.409,.246],[.239,-2.307,.679],.119);
      rod(edge,[.089,-1.658,.382],[.271,-2.427,.737],.071);
      rod(brass,[.063,-1.537,.322],[.092,-1.666,.384],.137);
      const wrist = [.79,-3.603,.741];
      rod(black,[.44,-1.912,-.24],wrist,.428);
      rod(steel,[.44,-2.485,.131],wrist,.521);
      shell(armor,[[.762,-3.537,.732,.43,.426,-.043],[.764,-3.492,.72,.546,.548,-.043],
        [.743,-3.375,.667,.566,.559,-.041],[.69,-3.143,.561,.539,.593,-.044],
        [.625,-2.755,.358,.609,.729,.038],[.581,-2.435,.218,.651,.74,.103],
        [.522,-2.179,.089,.58,.593,.133],[.503,-2.135,.079,.498,.461,.142]]);
      shell(brute?steel:grey,[[1.044,-2.978,.463,.115,.251],[1.122,-2.909,.469,.158,.412],
        [1.135,-2.556,.282,.215,.668],[1.084,-2.118,.087,.231,.591,.096],[.988,-1.976,.019,.127,.38,.082]]);
      panel(dark,[[.266,-2.491,-.248],[.56,-2.537,-.109],[.834,-3.329,.085],[.522,-3.263,.026]],.86,1.149,.041);
      rod(steel,[.473,-2.719,1.064],[.647,-3.184,1.218],.079);
      box(brute ? black : orange,.67,-3.319,1.24,.344,.095,.055,-.265,0,-.164);
      hose(dark,.018,[[.91,-2.209,.691],[.946,-2.546,.94],[.981,-2.907,1.05],[1.098,-3.429,1.109]]);
      rod(edge,[.8,-3.36,.72],[.826,-3.891,.85],.324);
      rod(black,[.8,-3.461,.732],[.818,-3.603,.771],.414);
      rod(brass,[.81,-3.6,.77],[.819,-3.665,.782],.366);
      joint(black,.796,-3.895,.887,.357,.715);
      if (brute) {
        plate(dark,.809,-3.786,.873,1.246,1.023,1.318,-.164);
        plate(yellow,.867,-3.801,1.356,1.139,.637,.46,-.164);
        // Replaceable knuckle wear bars sit proud of the yellow glove.
        for(let j=0;j<3;j++) plate(steel,.542+.319*j,-3.797,1.596,.124,.47,.115,-.164);
      }
      // Three curled fingers and an opposing thumb.
      for (let i=0; i<3; i++) {
        const z = .621+i*.289;
        rod(dark,[1.024,-3.963,z],[.967,-4.399,z+.068],.135,rivet);
        rod(steel,[.985,-4.356,z+.068],[.707,-4.602,z+.104],.128,rivet);
        rod(black,[.749,-4.593,z+.104],[.409,-4.501,z+.125],.107,rivet);
      }
      bolt(.995,-4.344,1.373,.085,brass);
      bolt(.695,-4.555,1.414,.066,steel);
      rod(dark,[.612,-3.835,1.094],[.299,-3.997,1.358],.14);
      rod(steel,[.299,-3.997,1.358],[.22,-4.22,1.304],.117);
      rod(black,[.226,-4.173,1.31],[.278,-4.344,1.196],.109,rivet);
      if (heavy) {
        bolt(.833,-2.601,1.015,.054);
        bolt(.367,-2.426,.943,.051);
        hose(brass,.035,[[.361,-2.559,.973],[.342,-2.735,1.07],[.479,-3.119,1.164]]);
        hose(black,.048,[[.576,-3.346,1.056],[.559,-3.729,1.146],[.461,-3.951,1.322]]);
        plate(steel,1.058,-3.975,.934,.232,.489,.782,-.07,0,.109);
        panel(dark,[[.848,-2.324,-.098],[1.297,-2.029,-.254],[1.561,-2.557,-.16],[1.427,-3.362,.041],[1.103,-3.418,.134]],-.11,.953,.062);
        panel(brute?yellow:white,[[.971,-2.384,-.108],[1.366,-2.14,-.249],[1.583,-2.494,-.143],[1.43,-3.227,.027],[1.134,-3.268,.106]],.47,1.04,.059);
        box(brute?black:yellow,1.331,-3.089,1.086,.36,.177,.086,-.23,.225,-.149);
        bolt(1.26,-2.503,.989,.078);
      }
    },air ? 1.92 : .41, shellSegments);
    const leg = air ? null : assembly(({panel,box,rod,joint,bolt,shell,hose}) => {
      joint(black,.028,-.054,0,.442,1.01);
      rod(dark,[.032,-.113,0],[.245,-1.524,.226],.487);
      shell(armor,[[.212,-1.181,.183,.464,.519,-.062,.1],[.206,-1.16,.18,.581,.604,-.068,.096],
        [.189,-1.102,.17,.595,.629,-.068,.102],[.152,-.774,.118,.65,.681,-.071,.086],
        [.082,-.325,.057,.66,.692],[.053,.026,.039,.571,.616,.073],
        [.019,.236,.002,.417,.462,.057],[.018,.279,.001,.266,.342,.048],[.017,.284,0,.031,.041]]);
      panel(dark,[[-.309,.209,-.204],[.034,.261,-.201],[.228,-.289],[-.135,-.338]],.3,.821,.034);
      for (let j=0; j<3; j++) box(steel,.026-j*.035,-.223+j*.092,.809-j*.033,.196,.039,.056,-.33,0,.086);
      hose(dark,.014,[[.513,-1.082,.759],[.479,-.786,.747],[.391,-.618,.749],[.296,-.14,.687]]);
      bolt(.342,-.851,.785,.053);
      bolt(-.214,-.718,.705,.039);
      box(brute?black:yellow,.198,-.969,.801,.521,.121,.049,.085,0,-.066);
      if(heavy){
        panel(dark,[[.398,.011,-.131],[.803,-.122,-.2],[.989,-.822,-.237],[.731,-1.122,-.212],[.558,-.934]],-.358,.744,.054);
        panel(armor,[[.487,-.036,-.115],[.787,-.129,-.229],[.996,-.758,-.2],[.756,-.965,-.19],[.621,-.761]],.246,.794,.045);
        bolt(.747,-.594,.675,.057);
      }
      joint(black,.224,-1.433,.261,.47,1.341);
      joint(steel,.921,-1.433,.261,.348,.137);
      joint(dark,1.011,-1.433,.261,.264,.084);
      joint(brass,1.064,-1.433,.261,.151,.044);
      joint(black,1.089,-1.433,.261,.092,.027);
      rod(dark,[.228,-1.626,.241],[.161,-3.129,-.168],.401);
      for (const s of sides) {
        joint(steel,.224+s*.501,-1.433,.261,.469,.071);
        rod(steel,[.199+s*.464,-1.622,.196],[.145+s*.354,-2.947,-.169],.106);
        rod(edge,[.19+s*.429,-2.013,.411],[.143+s*.29,-2.896,.124],.088);
        rod(black,[.188+s*.417,-2.16,.365],[.143+s*.379,-2.416,.269],.112);
        hose(black,.056,[[.226+s*.546,-1.038,.024],[.205+s*.575,-1.613,-.196],
          [.159+s*.375,-2.368,-.48],[.148+s*.396,-3.02,-.272]]);
      }
      shell(brute ? yellow : grey,[[.121,-2.981,-.084,.408,.404,.03],[.122,-2.926,-.084,.462,.503,.03],
        [.127,-2.732,-.051,.456,.546,.043],[.149,-2.393,-.028,.547,.638,.079],
        [.169,-2.063,.036,.693,.683,.078],[.17,-1.793,.092,.626,.618,.033],
        [.183,-1.719,.109,.486,.542,.032],[.182,-1.735,.105,.382,.456,.029]]);
      panel(dark,[[.026,-2.138],[.317,-2.138],[.258,-2.814,-.201],[.072,-2.803,-.194]],.321,.72,.04);
      rod(steel,[.167,-2.254,.701],[.163,-2.728,.578],.067,rivet);
      shell(steel,[[.203,-1.972,.604,.199,.246],[.204,-1.936,.63,.251,.309],
        [.216,-1.728,.661,.349,.414],[.223,-1.43,.629,.404,.482],[.212,-1.182,.581,.34,.442],
        [.214,-1.078,.558,.268,.339],[.221,-1.06,.531,.194,.154]]);
      panel(dark,[[.038,-1.249,-.052],[.386,-1.249,-.052],[.474,-1.561],[.338,-1.841,-.072],[.074,-1.841,-.072],[-.043,-1.561]],.827,1.134,.041);
      box(amber,.205,-1.878,1.004,.24,.039,.062,.19);
      for (let i=0; i<2; i++) box(black,.214,-1.436-i*.107,1.141,.312,.041,.034);
      joint(black,.119,-2.994,-.132,.342,1.197);
      joint(steel,.717,-2.994,-.132,.281,.111);
      joint(dark,.792,-2.994,-.132,.194,.084);
      joint(brass,.842,-2.994,-.132,.089,.027);
      panel(seal,[[.434,-2.181],[.601,-2.127,-.131],[.532,-2.595,-.217],
        [.35,-2.834,-.174],[.313,-2.633,-.063]],.401,.639,.027);
      panel(armor,[[.463,-2.219],[.565,-2.211,-.098],[.497,-2.577,-.172],
        [.375,-2.749,-.143],[.359,-2.621,-.049]],.571,.666,.022);
      panel(black,[[-.618,-3.6],[.865,-3.6],[.834,-3.396],[.551,-3.282],[-.343,-3.282],[-.576,-3.376]],-.83,1.17,.061);
      shell(steel,[[.122,-3.392,-.419,.54,.381],[.127,-3.319,-.426,.566,.36],
        [.123,-3.021,-.436,.489,.295],[.126,-2.921,-.414,.359,.261]]);
      shell(dark,[[.121,-3.396,.179,.64,.812],[.115,-3.31,.162,.631,.826],[.109,-3.128,.076,.514,.672],
        [.117,-2.981,.023,.398,.455],[.118,-2.919,-.025,.303,.392]]);
      for (const s of sides) {
        const x = .126+s*.35;
        panel(steel,[[x-.331,-3.451],[x-.309,-3.318,-.027],[x-.209,-3.136,-.358],[x+.191,-3.136,-.358],
          [x+.305,-3.318,-.027],[x+.334,-3.451]],.408,1.216,.051);
        box(dark,x,-3.52,1.167,.567,.074,.068);
        box(seal,x,-3.578,.894,.561,.041,.476);
        box(steel,x,-3.509,.543,.448,.049,.13,-.12);
        rod(dark,[x-s*.148,-3.177,.273],[x-s*.087,-2.973,-.049],.074);
        if (heavy) {
          bolt(x,-3.353,1.184,.039);
          rod(brass,[x-.181,-3.241,1.054],[x-.104,-3.173,.929],.033,rivet);
          for (let i=0; i<3; i++) box(black,x-.136+i*.136,-3.529,1.202,.038,.063,.023,0,0,-.14);
        }
      }
    }, .36, shellSegments);
    if (!air) {
      limb.scale(scale,heavy ? 1 : .218,scale);
      leg.scale(scale,hip/3.6,scale);
    }
    return {body, lights, limb, leg, y, z, r, hip, shoulder, heavy, air, brute, seeker};
  }

  // Keep each additive glow parallel to its lens so the edges stay in front
  // of the metal bezel from oblique angles and when looking up at the titan.
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const distance = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - distance * distance) ** 3], i * 4);
  }
  const gradient = new THREE.DataTexture(pixels, 64, 64);
  gradient.magFilter = gradient.minFilter = THREE.LinearFilter;
  gradient.needsUpdate = true;
  const glow = new THREE.PlaneGeometry(1,1);
  const contact = glow.clone().rotateX(-Math.PI / 2);
  const shade = new THREE.MeshBasicMaterial({map: gradient, color: 0x000611, transparent: true, opacity: .77, depthWrite: false});

  // One projection per pooled crab, pointing along its locked local +Z axis.
  const strip = new THREE.PlaneGeometry(2.46,1).rotateX(-Math.PI/2).translate(0,.065,.5);
  function chargeLane() {
    const material=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{progress:{value:0},span:{value:1}},
      vertexShader:`varying vec2 lane;
        void main(){lane=vec2(position.x,position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 lane;
        uniform float progress,span;
        void main(){
          float x=abs(lane.x),d=lane.y*span;
          float edge=smoothstep(1.12,1.19,x);
          float chevron=abs(fract((d+x*.71-progress*2.25)/1.33)-.5);
          float band=(1.-smoothstep(.034,.047+fwidth(d),chevron))*(1.-smoothstep(.62,.74,x));
          float front=1.-smoothstep(.03,.18,abs(progress-lane.y)*span);
          float hot=max(edge,max(band,front));
          gl_FragColor=vec4(1.,.067+.41*hot,.035,.12+progress*.13+.64*hot);
        }`
    });
    const mesh=new THREE.Mesh(strip,material);
    mesh.visible=false;
    return mesh;
  }

  // Machined rims, painted shells and inset lamps share the same material.
  // Per-vertex finish values avoid separate material groups on every limb.
  function applyFinish(shader) {
    shader.uniforms.drive = this.userData.drive;
    shader.uniforms.damage = this.userData.damage;
    shader.vertexShader = `attribute vec4 finish; varying vec4 vFinish;\n` + shader.vertexShader.replace(
      '#include <color_vertex>', '#include <color_vertex>\n vFinish = finish;');
    shader.fragmentShader = `uniform float drive; uniform vec3 damage; varying vec4 vFinish;\n` + shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * vFinish.r, .22, .92);
        roughnessFactor = mix(roughnessFactor, .44 + roughnessFactor*.42, vFinish.a);
        metalnessFactor = min(.96, metalnessFactor * vFinish.g * 1.5);
        metalnessFactor = mix(metalnessFactor, .82, smoothstep(.82,.98,texelMetalness.b)*vFinish.a);
        totalEmissiveRadiance += vColor.rgb * drive * step(.9,vFinish.b);
        #ifdef TITAN
          float scorch = smoothstep(.86, 1.16, texelRoughness.r + damage.x*.54) * vFinish.a;
          diffuseColor.rgb *= mix(vec3(1.), vec3(.11,.059,.041), scorch);
          roughnessFactor = mix(roughnessFactor, .8, scorch);
          float cracks = texelRoughness.a * scorch * damage.y;
          float louvers = 1. - step(.02, abs(vFinish.b-.5));
          totalEmissiveRadiance += vec3(1.,.077,.008) * (cracks + louvers * damage.z);
        #endif`).replace('#include <opaque_fragment>',`
        vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
        float viewCos=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float rim=pow(1.-viewCos,3.)*(1.-.72*roughnessFactor);
        vec3 rimTint=mix(vec3(.37,.102,.037),vec3(.17,.56,.87),smoothstep(-.47,.52,nWorld.y));
        outgoingLight+=rimTint*rim*(.42+.28*metalnessFactor);
        #include <opaque_fragment>`);
  }

  return function createRobot(kind) {
    const robotKind = typeof kind === 'string' && kind.length ? kind : 'grunt';
    if (!templates.has(robotKind)) templates.set(robotKind, build(robotKind));
    const model = templates.get(robotKind);
    const {heavy, air, brute, seeker} = model;
    const titan = robotKind === 'boss';
    const root = new THREE.Group();
    root.name = robotKind;
    const rig = brute ? new THREE.Group() : root;
    if (brute) {
      rig.scale.setScalar(.4);
      root.add(rig);
    }
    const metal = new THREE.MeshStandardMaterial({
      ...surface, vertexColors:true, roughness:1, metalness:1,
      normalScale:new THREE.Vector2(.38,.38), emissive:0xff9862
    });
    metal.userData.drive = {value:1.65};
    metal.userData.damage = {value:new THREE.Vector3()};
    if (titan) metal.defines.TITAN = 1;
    metal.onBeforeCompile = applyFinish;
    metal.emissiveIntensity = 0;
    const lamp = new THREE.MeshBasicMaterial({map:lens, toneMapped:false});
    function solid(geometry) {
      const mesh = new THREE.Mesh(geometry,metal);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    }
    const body = solid(model.body);
    const light = new THREE.Mesh(model.lights, lamp);
    light.position.set(0, model.y, model.z);
    body.add(light);
    rig.add(body);
    const halo = new THREE.Mesh(glow,new THREE.MeshBasicMaterial({
      map: gradient, color: 0xff4a0c, blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true, opacity: .55, toneMapped: false
    }));
    halo.position.set(0, model.y, model.z + model.r * .21);
    halo.scale.setScalar(model.r * 5);
    body.add(halo);
    if (!air) {
      const shadow = new THREE.Mesh(contact, shade);
      const [w,d]=model.shadow ?? (heavy ? [10,6.6] : [1.92,1.47]);
      shadow.scale.set(w, 1, d);
      shadow.position.y = .025;
      rig.add(shadow);
    }
    const animate=model.attach?.(body,rig,solid);
    const lane=(robotKind==='crab'||robotKind==='eel') ? chargeLane() : null;
    if(lane) root.add(lane);
    const arms = [], legs = [];
    const indicator = air || animate ? null : new THREE.MeshBasicMaterial({
      map:gradient, color:0xff610d, transparent:true, depthWrite:false,
      blending:THREE.AdditiveBlending, toneMapped:false
    });
    if (indicator) {
      const visor = new THREE.Mesh(glow,indicator);
      visor.scale.set(model.r*1.61,model.r*.37,1);
      visor.position.set(0,model.y+model.r*1.94,model.z-.025*model.r);
      body.add(visor);
    }
    if (!animate) for (const s of sides) {
      const arm = solid(model.limb);
      arm.scale.x = s;
      arm.position.set(s * (heavy ? 2.67 : seeker ? .28 : air ? .45 : .52), air ? .035 : model.shoulder, 0);
      body.add(arm);
      arms.push(arm);
      if (!brute && !air) {
        const marker = new THREE.Mesh(glow,indicator);
        marker.position.set(.15*model.r,.147*model.r,1.012*model.r);
        marker.scale.setScalar(.892*model.r);
        arm.add(marker);
      }
      if (air) continue;
      const leg = solid(model.leg);
      leg.scale.x = s;
      leg.position.set(s * (heavy ? 1.23 : .232), model.hip, 0);
      rig.add(leg);
      legs.push(leg);
    }
    let phase = Math.random() * tau;
    const offset = phase;
    const pace = model.pace ?? (brute ? 5.55 : heavy ? 3.45 : 8.8);
    light.rotation.z = offset;
    function update(time, dt, speed = 0, flash = 0, charge = 0, stage = 1, healthFraction = 1, state) {
      phase += dt * pace * (.55 + .45 * speed);
      const stride = Math.sin(phase) * speed;
      const idle = Math.sin(time * 2.65 + offset);
      const stress = titan ? THREE.MathUtils.clamp(stage - 1,0,2) * .5 : 0;
      light.rotation.z += dt * ((heavy ? .32 : .62) + 3.7 * charge + stress * 1.1);
      const pulse = Math.sin(time * 3.2 + light.rotation.z * 3);
      if (titan) {
        const loss = THREE.MathUtils.clamp(1 - healthFraction,0,1);
        const heat = stress*(1.14 + pulse*.36 + charge*1.4);
        metal.userData.damage.value.set(loss*.77 + stress*.23,heat,heat*1.77 + charge*.64);
      }
      metal.emissiveIntensity = flash * .36 + charge * .016;
      metal.userData.drive.value = 1.09 + pulse * .16 + charge * 1.63;
      lamp.color.setRGB(1.04 + charge*.39, .92 + pulse*.08 + charge*.91 - stress*.36, .81 + charge*1.4);
      if (indicator) indicator.opacity = .48 + .09*pulse + charge*.35;
      halo.scale.setScalar(model.r * (4.22 + 1.7 * charge + pulse * .13));
      halo.material.opacity = .181 + .024 * pulse + .163 * charge + stress*.05;
      if (titan && healthFraction<=0) {
        lamp.color.multiplyScalar(.035 + flash);
        indicator.opacity=.05;
        halo.material.opacity*=flash;
      }
      if (animate) {
        if(lane) {
          lane.position.y=-root.position.y;
          lane.visible=!!state?.rush && state.attack>0;
          if(lane.visible) {
            lane.scale.z=lane.material.uniforms.span.value=state.rush.length;
            lane.material.uniforms.progress.value=charge;
          }
        }
        animate(idle,phase,speed,flash,charge,state?.bank||0);
        return;
      }
      if (air) {
        body.rotation.z = seeker ? Math.sin(time * 4.3 + offset) * (.08 + .2 * speed) : idle * (.055 + speed * .075);
        body.rotation.x = seeker ? .15 * speed - .18 * flash : speed * .12 - flash * .1;
        // Pitch the nacelles around the lens instead of translating the target.
        body.position.y = model.z * Math.sin(body.rotation.x);
        body.position.z = model.z * (1-Math.cos(body.rotation.x));
        for (let i = 0; i < 2; i++) {
          if (seeker) arms[i].rotation.y = sides[i] * (.15 * speed + .51 * charge);
          arms[i].rotation.z = sides[i] * (seeker ? .105 * idle + .17 * charge : .08 * idle + .36 * charge);
          // Small nacelle trim follows acceleration while the optical
          // centre stays on its existing compensated body pivot.
          arms[i].rotation.x = (seeker ? .023*Math.sin(phase-.4) : -.052*speed+.022*idle) - .027*flash;
        }
        return;
      }
      body.rotation.z = stride * (heavy ? .013 : .04) + stress * (.027 + .009*idle);
      body.position.x = model.y * Math.sin(body.rotation.z);
      body.position.y = model.y * (1 - Math.cos(body.rotation.z))
        + (idle * .012 + Math.abs(stride) * .04 - charge * .045) * (heavy ? 3 : 1);
      body.position.z = -flash * (heavy ? .07 : .045);
      for (let i = 0; i < 2; i++) {
        const s = sides[i];
        const lift = Math.max(0, Math.cos(phase) * s) * speed;
        const swing = s * stride * (heavy ? .126 : .263);
        const contactZ = (swing > 0 ? 1.17 : -.83) * (heavy ? 1 : .195);
        // Solve height at the planted heel or toe as the ankle rolls over it.
        legs[i].rotation.x = swing;
        legs[i].position.y = model.hip*Math.cos(swing) + contactZ*Math.sin(swing) + lift*(heavy ? .27 : .091);
        const armStride = Math.sin(phase-.19)*speed;
        arms[i].rotation.x = -charge * (heavy ? .7 : 1.02) - s * armStride * (heavy ? .095 : .38) + idle * .04 - stress * (.15 + .12*s) + flash*.036;
        arms[i].rotation.y = s*(.018*idle+.026*Math.sin(phase-.43)*speed)*(1-.72*charge);
        arms[i].rotation.z = s * (.04 + .17 * charge + .022 * idle + stress * (.081 + .052*s));
      }
    }
    return {root, update};
  };
}
