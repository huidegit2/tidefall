export function createEffects(THREE, scene) {
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3(1, 0, 0);
  const direction = new THREE.Vector3();
  const side = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const center = new THREE.Vector3();
  const dimensions = new THREE.Vector3();
  const angle = new THREE.Quaternion();
  const flat = new THREE.Quaternion().setFromAxisAngle(right, Math.PI / 2);
  const identity = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  const layers = [];
  const pools = [];
  const additive = {
    transparent: true, depthWrite: false, fog: false, toneMapped: false,
    blending: THREE.AdditiveBlending
  };

  // Two independent channels of seamless turbulence. Fire and exhaust sample
  // the same tile, so overlapping explosions don't need individual textures.
  function makeVapor() {
    const n = 128;
    const field = new Float32Array(n * n * 2);
    let seed = 749;
    for (const size of [4, 8, 16, 32, 64]) {
      const grain = new Float32Array(size * size * 2);
      for (let i = 0; i < grain.length; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        grain[i] = seed / 4294967296 - .5;
      }
      const weight = .68 * Math.pow(4 / size, .74);
      for (let y = 0; y < n; y++) {
        const v = y * size / n, a = Math.floor(v), b = (a + 1) % size;
        const t = THREE.MathUtils.smoothstep(v - a, 0, 1);
        for (let x = 0; x < n; x++) {
          const u = x * size / n, i = Math.floor(u), j = (i + 1) % size;
          const s = THREE.MathUtils.smoothstep(u - i, 0, 1);
          for (let c = 0; c < 2; c++) {
            const top = (1 - s) * grain[2 * (a * size + i) + c] + s * grain[2 * (a * size + j) + c];
            const bottom = (1 - s) * grain[2 * (b * size + i) + c] + s * grain[2 * (b * size + j) + c];
            field[2 * (y * n + x) + c] += weight * ((1 - t) * top + t * bottom);
          }
        }
      }
    }
    const data = Uint8Array.from(field, v => THREE.MathUtils.clamp(128 + v * 325, 0, 255));
    const map = new THREE.DataTexture(data, n, n, THREE.RGFormat);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }
  const vapor = makeVapor();

  // Reuse a fixed set of meshes. Only live entries are submitted to WebGL.
  function layer(shape, capacity, material = new THREE.MeshBasicMaterial(additive)) {
    const mesh = new THREE.InstancedMesh(shape, material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, tint);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    mesh.renderOrder = material.blending === THREE.AdditiveBlending ? 5 : 4;
    scene.add(mesh);
    layers.push(mesh);
    return mesh;
  }

  function place(mesh, index, point, rotation, radius, height, r, g, b) {
    matrix.compose(point, rotation, dimensions.set(radius, height, radius));
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, tint.setRGB(r, g, b));
    mesh.count = Math.max(mesh.count, index + 1);
    mesh.visible = true;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  function pool(capacity, make, draw, ...meshes) {
    const slots = Array.from({ length: capacity }, make);
    let count = 0;
    let next = 0;
    function add(lifetime) {
      const index = count < capacity ? count++ : next;
      next = (index + 1) % capacity;
      const entry = slots[index];
      entry.index = index;
      entry.life = lifetime;
      entry.age = 0;
      return entry;
    }
    function update(dt) {
      if (!count) return;
      for (const mesh of meshes) mesh.count = 0;
      let i = 0;
      while (i < count) {
        const entry = slots[i];
        entry.age += dt;
        if (entry.age >= entry.life) {
          // The last live slot takes the expired slot's position in the draw list.
          slots[i] = slots[--count];
          slots[count] = entry;
          continue;
        }
        entry.index = i++;
        draw(entry, entry.age / entry.life);
      }
      if (!count) for (const mesh of meshes) mesh.visible = false;
    }
    pools.push({ update, reset() { count = next = 0; } });
    return add;
  }

  // A narrow near end keeps the player's sight line visible at the muzzle.
  const cone = new THREE.CylinderGeometry(1, .27, 1, 6, 1, true);
  const beamGlow = layer(cone, 6);
  const beamCore = layer(cone, 6);
  const addBeam = pool(6, () => ({
    center: new THREE.Vector3(), rotation: new THREE.Quaternion()
  }), drawBeam, beamGlow, beamCore);
  const beamStyles = [
    {color:new THREE.Color(0x3bd6ff), life:.082, width:1},
    {color:new THREE.Color(0xff731d), life:.168, width:3.3},
    {color:new THREE.Color(0xb65aff), life:.192, width:1.9},
    {color:new THREE.Color(0x499fff), life:.11, width:1.04},
    null, // The energy blade has its own sweep effect.
    {color:new THREE.Color(0x63ffc5), life:.11, width:1.25}
  ];

  function drawBeam(entry, t) {
    const fade = (1 - t) ** 3;
    const width = entry.width * (1 - t * .52);
    const {color} = entry.style;
    place(beamGlow, entry.index, entry.center, entry.rotation, .032 * width, entry.length,
      color.r*.22*fade, color.g*.22*fade, color.b*.22*fade);
    place(beamCore, entry.index, entry.center, entry.rotation, .011 * width, entry.length,
      (.31+color.r)*fade, (.31+color.g)*fade, (.31+color.b)*fade);
  }

  function beam(start, end,slot=0) {
    const length = direction.subVectors(end, start).length();
    if (length < .01) return;
    const style = beamStyles[slot];
    if (!style) return;
    const entry = addBeam(style.life);
    entry.style=style;
    entry.width=style.width;
    entry.center.addVectors(start, end).multiplyScalar(.5);
    entry.rotation.setFromUnitVectors(up, direction.multiplyScalar(1 / length));
    entry.length = length;
    drawBeam(entry, 0);
  }

  const segments = 10;
  const lightning = layer(new THREE.CylinderGeometry(1, 1, 1, 4), 8 * segments);
  const addArc = pool(8, () => ({
    points: Array.from({ length: segments + 1 }, () => new THREE.Vector3())
  }), drawArc, lightning);

  function drawArc(entry, t) {
    const fade = (1 - t) ** 2 * (.84 + .16 * Math.cos(17 * t));
    for (let i = 0; i < segments; i++) {
      const fork = i === segments - 1;
      const from = entry.points[fork ? 4 : i];
      const to = entry.points[i + 1];
      const length = direction.subVectors(to, from).length();
      center.addVectors(from, to).multiplyScalar(.5);
      angle.setFromUnitVectors(up, direction.normalize());
      const width = (fork ? .012 : .024) * (1 - .55 * t);
      place(lightning, entry.index * segments + i, center, angle, width, length,
        .18 * fade, .71 * fade, 1.25 * fade);
    }
  }

  function arc(start, end) {
    const length = direction.subVectors(end, start).length();
    if (length < .025) return;
    direction.multiplyScalar(1 / length);
    side.crossVectors(direction, Math.abs(direction.y) > .9 ? right : up).normalize();
    cross.crossVectors(direction, side);
    const entry = addArc(.16);
    const points = entry.points;
    const jitter = Math.min(.68, length * .15);
    points[0].copy(start);
    points[segments - 1].copy(end);
    for (let i = 1; i < segments - 1; i++) {
      points[i].lerpVectors(start, end, i / (segments - 1))
        .addScaledVector(side, (Math.random() - .5) * jitter)
        .addScaledVector(cross, (Math.random() - .5) * jitter);
    }
    points[segments].copy(points[4]).addScaledVector(side, jitter)
      .addScaledVector(direction, .55 * jitter);
    drawArc(entry, 0);
  }

  // The blast expands quickly and the slower, curled plume takes over as it
  // cools. Instance colours carry the age and texture offset of each puff.
  const plane = new THREE.PlaneGeometry(2, 2);
  function billboard(capacity, mode) {
    const material = new THREE.ShaderMaterial({
      ...additive,
      defines: { [mode]: 1 },
      uniforms: { vapor: { value: vapor } },
      blending: mode === 'SMOKE' ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 coord;
        varying vec3 shade;
        void main() {
          coord = position.xy;
          shade = instanceColor;
          vec4 point = modelViewMatrix * instanceMatrix[3];
          point.xy += coord * vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
          gl_Position = projectionMatrix * point;
        }`,
      fragmentShader: `
        uniform sampler2D vapor;
        varying vec2 coord;
        varying vec3 shade;
        void main() {
          float d = length(coord);
          if (d >= 1.) discard;
          #ifdef HALO
            float streak = exp(-abs(coord.y)*42.) * (1. - d);
            float glow = pow(1.-d,2.8) + .26*streak;
            gl_FragColor = vec4(shade,glow);
          #else
            float age = shade.x;
            vec2 uv = coord * .44 + vec2(shade.y,shade.y*.62);
            vec2 cloud = texture2D(vapor,uv + vec2(.02,-.19)*age).rg - .5;
            vec2 curls = texture2D(vapor,1.97*uv + .29*cloud + vec2(age*.12,.13)).rg - .5;
            float density = 1. - d + dot(cloud,vec2(.57,.31)) + dot(curls,vec2(.28,.14));
            float edge = 1.-smoothstep(.64,1.,d);
            #ifdef SMOKE
              float soot = smoothstep(.02,.81,density);
              vec3 smoke = mix(vec3(.014,.022,.032),vec3(.32,.37,.41),
                               clamp(.31+.32*coord.y+cloud.g+curls.r*.41,0.,1.));
              smoke += vec3(1.,.24,.04)*pow(1.-age,5.)*max(.0,density);
              gl_FragColor = vec4(smoke,soot*edge*shade.z);
            #else
              float heat = density + .31*(1.-age) - .32*age;
              vec3 flame = mix(vec3(.55,.025,.003),vec3(1.45,.26,.008),smoothstep(.04,.47,heat));
              flame += smoothstep(.48,.87,heat)*vec3(1.,.62,.17);
              flame += smoothstep(.79,1.16,heat)*vec3(.4,.57,.89);
              float alpha = edge*smoothstep(.04,.43,heat)*(1.-age*age);
              gl_FragColor = vec4(flame,alpha);
            #endif
          #endif
          #include <colorspace_fragment>
        }`
    });
    const mesh = layer(plane, capacity, material);
    if (mode === 'SMOKE') mesh.renderOrder = 3;
    return mesh;
  }

  // A sliver of sheared enamel with exposed silver edges and a charred underside.
  const flake = new THREE.BoxGeometry(1.25, 1.75, .27).toNonIndexed();
  const fragment = flake.attributes.position;
  const coat = [];
  for (let i = 0; i < fragment.count; i++) {
    const x = fragment.getX(i), y = fragment.getY(i), z = fragment.getZ(i);
    fragment.setXYZ(i, y > 0 ? x * .59 + .13 : x, y + .31 * x, z + x * y * .23);
    const nz = flake.attributes.normal.getZ(i);
    const value = nz > .5 ? .8 : nz < -.5 ? .16 : 1.36;
    coat.push(value, value, value);
  }
  flake.computeVertexNormals();
  flake.setAttribute('color', new THREE.Float32BufferAttribute(coat, 3));
  const sparks = layer(new THREE.CylinderGeometry(1, .14, 1, 4), 384);
  const flecks = layer(flake, 80,
    new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .52, roughness: .38 }));
  const smoke = billboard(48, 'SMOKE');
  const particle = () => ({ position: new THREE.Vector3(), velocity: new THREE.Vector3() });
  const addSpark = pool(384, particle, drawSpark, sparks);
  const addFleck = pool(80, () => ({ ...particle(), axis: new THREE.Vector3() }), drawFleck, flecks);
  const addSmoke = pool(48, particle, drawSmoke, smoke);

  // Solve the first contact once. Subsequent frames evaluate an absolute pose
  // so both a fast simulation and a slow render see the same deck bounce.
  const gravity = 12.8;
  function deckTime(entry) {
    const speed = entry.velocity.y;
    return (speed + Math.sqrt(speed * speed + 2 * gravity * Math.max(0, entry.position.y))) / gravity;
  }
  function ballistic(entry, t) {
    const elapsed = entry.age;
    const after = Math.max(0, elapsed - entry.contact);
    const before = elapsed - after;
    center.copy(entry.position).addScaledVector(entry.velocity, (before + .54 * after) * (1 - .13 * t));
    direction.copy(entry.velocity);
    if (after > 0) {
      const rebound = .34 * (gravity * entry.contact - entry.velocity.y);
      center.y = Math.max(0, after * (rebound - .5 * gravity * after));
      direction.y = rebound - gravity * after;
    } else {
      center.y = entry.position.y + elapsed * (entry.velocity.y - .5 * gravity * elapsed);
      direction.y -= gravity * elapsed;
    }
  }

  function drawSpark(entry, t) {
    ballistic(entry, t);
    angle.setFromUnitVectors(up, direction.normalize());
    const fade = (1 - t) ** 1.5;
    const trail = Math.min(entry.trail * (1 - t), .013 + .46 * Math.max(0, center.y));
    place(sparks, entry.index, center, angle, entry.size * (1 - t * .56), trail,
      1.95 * fade, entry.heat * fade * fade, .23 * fade ** 4);
  }

  function drawFleck(entry, t) {
    ballistic(entry, t);
    angle.setFromAxisAngle(entry.axis, t * entry.spin);
    const size = entry.size * (1 - t ** 5);
    center.y += .39 * size;
    const hot = Math.max(0, 1 - t * 2.35);
    const c = entry.color;
    place(flecks, entry.index, center, angle, size, size * entry.length,
      c.r + hot, c.g + hot * .21, c.b + hot * .02);
  }

  function drawSmoke(entry, t) {
    center.copy(entry.position).addScaledVector(entry.velocity, entry.age);
    const radius = entry.size * (.44 + Math.sqrt(t));
    const alpha = .58 * Math.sin(Math.PI * Math.sqrt(t)) * (1 - t);
    place(smoke, entry.index, center, identity, radius, radius * .85, t, entry.offset, alpha);
  }

  const fireball = billboard(16, 'FLAME');
  const bloom = billboard(16, 'HALO');
  const rings = layer(new THREE.TorusGeometry(1, .006, 4, 48), 12);
  const origin = () => ({ position: new THREE.Vector3() });
  const addFlash = pool(16, origin, drawFlash, fireball, bloom);
  const addRing = pool(12, origin, drawRing, rings);

  function drawFlash(entry, t) {
    const size = entry.size * (.75 + .68 * Math.sin(Math.PI * Math.sqrt(t)));
    const fade = (1 - t) ** 3;
    place(fireball, entry.index, entry.position, identity, size, size * .93, t, entry.offset, 0);
    place(bloom, entry.index, entry.position, identity, 2.34 * size, 1.81 * size, .97 * fade, .19 * fade, .018 * fade);
  }

  function drawRing(entry, t) {
    const radius = entry.size * (1 - .86 * (1 - t) ** 2);
    const fade = (1 - t) ** 5;
    place(rings, entry.index, entry.position, flat, radius, radius, 1.26 * fade, .4 * fade, .09 * fade);
  }

  function scatter(point, size, count, duration) {
    const entry = addFlash(duration);
    entry.position.copy(point);
    entry.size = size;
    entry.offset = Math.random() * 2;
    drawFlash(entry, 0);
    for (let i = 0; i < count; i++) {
      const spark = addSpark(duration * (1.35 + Math.random() * 1.75));
      spark.position.copy(point);
      spark.velocity.randomDirection().multiplyScalar((.55 + Math.random()) * (2.75 + size * 5.3));
      spark.contact = deckTime(spark);
      spark.trail = (.084 + size * .32) * (.38 + Math.random());
      spark.size = (.012 + .012 * size) * (.76 + Math.random() * .6);
      spark.heat = .39 + Math.random() * .79;
      drawSpark(spark, 0);
    }
  }

  function impact(point, crit = false) {
    if (crit) scatter(point, .22, 15, .135);
    else scatter(point, .12, 8, .097);
  }

  const debrisPaint = [0x526674,0xd35b28,0xa1b9c4,0x273642,0x426272].map(hex => new THREE.Color(hex));
  function burst(point, scale = 1) {
    scale = THREE.MathUtils.clamp(scale, .7, 2.6);
    scatter(point, .69 * scale, Math.round(26 + 11 * scale), .269);
    const ring = addRing(.42);
    ring.size = 1.8 * scale;
    ring.position.copy(point);
    drawRing(ring, 0);
    for (let i = 0; i < 10; i++) {
      const fleck = addFleck(.66 + Math.random() * .52);
      fleck.axis.randomDirection();
      fleck.position.copy(point);
      fleck.velocity.randomDirection().multiplyScalar((2.5 + 2.1 * Math.random()) * Math.sqrt(scale));
      fleck.velocity.y += 1.3;
      fleck.contact = deckTime(fleck);
      fleck.size = (.038 + Math.random() * .065) * scale;
      fleck.length = .76 + .84 * Math.random();
      fleck.spin = 13 + 9 * Math.random();
      fleck.color = debrisPaint[i % debrisPaint.length];
      drawFleck(fleck, 0);
    }
    for (let i = 0; i < 5; i++) {
      const puff = addSmoke(.94 + Math.random() * .34);
      puff.position.copy(point).addScaledVector(direction.randomDirection(), .25 * scale);
      puff.velocity.randomDirection().multiplyScalar(.84 * scale);
      puff.velocity.y = .44 + .88 * Math.random();
      puff.offset = Math.random() * 3;
      puff.size = (.47 + .5 * Math.random()) * scale;
      drawSmoke(puff, 0);
    }
  }

  function update(dt) {
    for (const effects of pools) effects.update(dt);
  }

  function clear() {
    for (const effects of pools) effects.reset();
    for (const mesh of layers) {
      mesh.visible = false;
      mesh.count = 0;
    }
  }

  return { beam, arc, impact, burst, update, clear };
}
