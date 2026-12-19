export function createThreats(THREE, scene, nav, effects, sound) {
  const bolts = [], strikes = [], waves = [];
  const freeBolts = [], freeStrikes = [], freeWaves = [];
  const up = new THREE.Vector3(0, 1, 0);
  const transform = new THREE.Object3D();
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const material = (color, opacity = 1) => new THREE.MeshBasicMaterial({
    color, depthWrite: false, transparent: true, opacity, toneMapped: false, fog: false
  });
  const tailShape = new THREE.ConeGeometry(1, 1, 9).rotateX(Math.PI).translate(0, -.5, 0);
  const haloShape = new THREE.PlaneGeometry(2, 2);
  const ballShape = new THREE.IcosahedronGeometry(1, 1);
  const trail = material(0xff330a, .76);
  const core = material(0xffe0a2);
  const glow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 coords;
      void main() {
        coords = position.xy;
        vec4 p = modelViewMatrix * instanceMatrix[3];
        p.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 coords;
      void main() {
        float r = max(0., 1. - length(coords));
        gl_FragColor = vec4(1., .19, .03, min(1., 2.15 * r * r));
      }`
  });
  function batch(geometry, surface, capacity) {
    const mesh = new THREE.InstancedMesh(geometry, surface, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  }
  function makeBatch(capacity) {
    return [batch(tailShape, trail, capacity), batch(ballShape, core, capacity), batch(haloShape, glow, capacity)];
  }
  let meshes = makeBatch(64);
  function bolt(from, to, speed, damage, scale = 1) {
    if (speed <= 0 || from.distanceToSquared(to) < 1e-9) return;
    const b = freeBolts.pop() || { pos: new THREE.Vector3(), dir: new THREE.Vector3(), orientation: new THREE.Quaternion() };
    b.pos.copy(from);
    b.dir.subVectors(to, from).normalize();
    b.orientation.setFromUnitVectors(up, b.dir);
    b.radius = .12 * scale;
    b.speed = speed;
    b.damage = damage;
    b.travel = 0;
    // The deck and containers are fixed, so their first intersection only needs computing once.
    b.distance = nav.obstacle(b.pos, b.dir, 72);
    bolts.push(b);
  }
  function drawBolts() {
    if (bolts.length > meshes[0].instanceMatrix.count) {
      for (const mesh of meshes) {
        scene.remove(mesh);
        mesh.dispose();
      }
      meshes = makeBatch(bolts.length * 2);
    }
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      transform.position.copy(b.pos);
      transform.quaternion.copy(b.orientation);
      transform.scale.set(b.radius, Math.min(b.travel, b.radius * 10), b.radius);
      transform.updateMatrix();
      meshes[0].setMatrixAt(i, transform.matrix);
      transform.scale.setScalar(b.radius * .82);
      transform.updateMatrix();
      meshes[1].setMatrixAt(i, transform.matrix);
      transform.scale.setScalar(b.radius * 4.5);
      transform.updateMatrix();
      meshes[2].setMatrixAt(i, transform.matrix);
    }
    for (const mesh of meshes) {
      mesh.count = bolts.length;
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // The glyph uses signed distance in deck metres to keep the front of the wave thin as it grows.
  function floorGlyph(wave) {
    const glyph = new THREE.ShaderMaterial({
      depthWrite: false, transparent: true,
      uniforms: { radius: { value: 1 }, phase: { value: 0 } },
      defines: wave ? { WAVE: 1 } : {},
      vertexShader: `
        varying vec2 localPos;
        varying vec2 deckPos;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.);
          localPos = world.xz - modelMatrix[3].xz;
          deckPos = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform float radius, phase;
        varying vec2 localPos;
        varying vec2 deckPos;
        void main() {
          if (abs(deckPos.x) > 18. || abs(deckPos.y + 1.) > 23.) discard;
          float r = length(localPos);
          float edge = abs(radius - r);
          float pixel = max(.02, fwidth(r));
          #ifdef WAVE
            float front = 1. - smoothstep(.04, .11 + pixel, edge);
            float tail = max(0., 1. - edge * 1.6);
            float inner = 1. - smoothstep(.03, .06 + pixel, abs(edge - .3));
            float alpha = max(front, max(tail * .8, inner * .65));
            gl_FragColor = vec4(1., .15 + .58 * front, .024 + .23 * front, alpha);
          #else
            if (r > radius + .09) discard;
            float outer = 1. - smoothstep(.04, .08 + pixel, edge);
            float clock = 1. - smoothstep(.035, .06 + pixel, abs(radius * phase - r));
            float ticks = step(.22, sin(atan(localPos.y, localPos.x) * 24.)) * (1. - smoothstep(.02, .055 + pixel, abs(edge - .18)));
            float pattern = step(.82, fract((localPos.x + localPos.y) * 2.8));
            float fill = .14 + .14 * (1. - phase) + pattern * .085;
            gl_FragColor = vec4(1., .045 + .38 * clock, .05, max(fill, max(max(outer, ticks), clock * .9)));
          #endif
        }`
    });
    return new THREE.Mesh(flat, glyph);
  }
  function drawGlyph(mesh, radius, phase) {
    mesh.scale.setScalar(radius + 1);
    mesh.material.uniforms.radius.value = radius;
    mesh.material.uniforms.phase.value = phase;
  }
  const arcShape = new THREE.CylinderGeometry(.14, .27, 26, 7, 40, true).translate(0, 13, 0);
  const vertices = arcShape.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const y = vertices.getY(i);
    vertices.setX(i, vertices.getX(i) + .19 * Math.sin(y * 17) + .11 * Math.sin(y * 1.9));
    vertices.setZ(i, vertices.getZ(i) + .23 * Math.sin(y * 3.3));
  }
  function blast(x, z, radius, delay, damage) {
    const strike = freeStrikes.pop() || {
      glyph: floorGlyph(false),
      arc: new THREE.Mesh(arcShape, material(0xffd98a))
    };
    strike.radius = radius;
    strike.time = strike.duration = Math.max(.001, delay);
    strike.damage = damage;
    strike.glyph.position.set(x, .052, z);
    strike.arc.position.set(x, .08, z);
    strike.glyph.visible = true;
    strike.arc.visible = false;
    drawGlyph(strike.glyph, radius, 1);
    scene.add(strike.glyph, strike.arc);
    strikes.push(strike);
    sound.effect('warning');
  }
  function wave(x, z, speed, damage) {
    const pulse = freeWaves.pop() || { glyph: floorGlyph(true) };
    pulse.glyph.position.set(x, .11, z);
    pulse.radius = 0;
    pulse.speed = speed;
    pulse.damage = damage;
    pulse.passed = false;
    drawGlyph(pulse.glyph, 0, 0);
    scene.add(pulse.glyph);
    waves.push(pulse);
    sound.effect('warning');
  }

  const ray = new THREE.Ray();
  const head = new THREE.Vector3(), feet = new THREE.Vector3(), nearest = new THREE.Vector3();
  function updateBolts(dt, eye, hurt) {
    head.copy(eye);
    head.y -= .075;
    feet.copy(eye);
    feet.y -= 1.40;
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      const step = Math.min(b.distance - b.travel, dt * b.speed);
      // Sweep the whole frame segment against the player's vertical capsule.
      ray.set(b.pos, b.dir);
      let gap = ray.distanceSqToSegment(feet, head, nearest);
      if (nearest.distanceToSquared(b.pos) > step * step) {
        nearest.copy(b.pos).addScaledVector(b.dir, step);
        const dy = nearest.y - THREE.MathUtils.clamp(nearest.y, feet.y, head.y);
        gap = (nearest.x - eye.x) ** 2 + (nearest.z - eye.z) ** 2 + dy * dy;
      }
      const contact = gap <= (.33 + b.radius) ** 2;
      b.travel += step;
      b.pos.addScaledVector(b.dir, step);
      if (contact || b.travel >= b.distance - 1e-6) {
        bolts.splice(i, 1);
        freeBolts.push(b);
        if (contact) hurt(b.damage);
        else if (b.distance < 72) effects.impact(b.pos);
      }
    }
    drawBolts();
  }

  function recycle(active, index, pool) {
    const entry = active[index];
    scene.remove(entry.glyph);
    if (entry.arc) scene.remove(entry.arc);
    active.splice(index, 1);
    pool.push(entry);
  }
  function update(dt, player, hurt) {
    const eye = player.pos;
    updateBolts(dt, eye, hurt);
    let warning = '';
    for (let i = waves.length - 1; i >= 0; i--) {
      const pulse = waves[i];
      const origin = pulse.glyph.position;
      pulse.radius += pulse.speed * dt;
      drawGlyph(pulse.glyph, pulse.radius, 0);
      const remaining = Math.hypot(origin.x - eye.x, origin.z - eye.z) - pulse.radius;
      if (!pulse.passed && remaining <= .18) {
        pulse.passed = true;
        if (eye.y < 2.12) hurt(pulse.damage);
      } else if (!pulse.passed && remaining < pulse.speed * 1.2) {
        warning = remaining > pulse.speed * .48 ? '冲击波接近' : '立即跳跃';
      }
      if (pulse.radius >= 45) recycle(waves, i, freeWaves);
    }
    for (let i = strikes.length - 1; i >= 0; i--) {
      const s = strikes[i];
      const point = s.glyph.position;
      const inside = Math.hypot(eye.x - point.x, eye.z - point.z) <= s.radius;
      s.time -= dt;
      if (s.time > 1e-6) {
        drawGlyph(s.glyph, s.radius, s.time / s.duration);
        if (inside) warning = '离开红色区域';
        continue;
      }
      if (s.glyph.visible) {
        s.glyph.visible = false;
        s.arc.visible = true;
        effects.burst(s.arc.position, Math.min(2.5, .75 * s.radius));
        sound.effect('blast');
        if (inside) hurt(s.damage);
      }
      s.arc.material.opacity = Math.max(0, 1 + s.time / .24);
      s.arc.rotation.y += 23 * dt;
      if (s.time <= -.24) recycle(strikes, i, freeStrikes);
    }
    return warning;
  }
  function clear() {
    while (bolts.length) freeBolts.push(bolts.pop());
    drawBolts();
    while (waves.length) recycle(waves, waves.length - 1, freeWaves);
    while (strikes.length) recycle(strikes, strikes.length - 1, freeStrikes);
  }
  return { bolt, blast, wave, update, clear };
}
