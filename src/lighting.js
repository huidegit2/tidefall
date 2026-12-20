// The probe sees the same cloud break, structures and lamps as the player.
// Convolving a single capture keeps the moving metal highlights inexpensive.
function captureDock(THREE, renderer, scene, atmosphere, deck) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null;
  const probe = new THREE.Scene();
  const port = new THREE.Group();
  port.position.y = -2.6;
  probe.add(port);
  for (const node of scene.children) {
    if (node.isLight) probe.add(node.clone());
    else if (node === atmosphere.sky) probe.add(node.clone());
    else if (node.isMesh && node !== atmosphere.ocean && node !== deck) port.add(node.clone());
  }
  const ground = new THREE.Mesh(deck.geometry,new THREE.MeshBasicMaterial({map:deck.material.map,color:0xadafb0}));
  ground.rotation.copy(deck.rotation);
  ground.position.copy(deck.position);
  port.add(ground);
  // Soft light from gaps in the cloud cover and the dockside work lamps.
  const panel = new THREE.PlaneGeometry(1,1);
  const diffusers = [];
  for (const [x,y,z,w,h,c,e] of [[-16,26,-18,21,6,0xffebc9,4.8],[16,11,8,4,16,0xb1e5ff,2.5],[-17,6,16,10,1,0xff8945,2.4]]) {
    const diffuser = new THREE.MeshBasicMaterial({color:c});
    diffuser.color.multiplyScalar(e);
    diffusers.push(diffuser);
    const card = new THREE.Mesh(panel,diffuser);
    card.position.set(x,y,z);
    card.scale.set(w,h,1);
    card.lookAt(0,0,0);
    probe.add(card);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const filtered = generator.fromScene(probe,.018,.15,340);
  generator.dispose();
  panel.dispose();
  ground.material.dispose();
  for (const m of diffusers) m.dispose();
  return filtered.texture;
}

// One moving cloud mask for the deck, cranes, containers and sector equipment.
// The work-light footprint is baked once per bay, including on low quality.
function dockLighting(platform,atmosphere) {
  const controls={
    skyNoise:atmosphere.sky.material.uniforms.field,
    weatherTime:atmosphere.sky.material.uniforms.elapsed,
    windSpeed:atmosphere.sky.material.uniforms.wind,
    dockMap:{value:platform.markings.map},
    insignia:{value:platform.markings.insignia},
    indoors:{value:0},
  };
  const skyGLSL=`
    uniform sampler2D skyNoise, dockMap;
    uniform float weatherTime, windSpeed, indoors;
    float cloudBreak(vec2 point) {
      vec2 drift=vec2(.019,-.007)*weatherTime*windSpeed;
      vec2 cloud=texture2D(skyNoise,point/245.-drift*.39).rg;
      float edge=smoothstep(.32,.68,dot(cloud,vec2(.8,.2)));
      return mix(.58+.51*edge,1.,indoors);
    }
  `;
  for (const material of [platform.metal,platform.cargo]) {
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,controls);
      shader.vertexShader='varying vec3 steelPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        steelPoint=(modelMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>`);
      shader.fragmentShader='varying vec3 steelPoint;\n'+skyGLSL+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 uvDock=(steelPoint.xz*vec2(1.,-1.)+vec2(18.,22.))/vec2(36.,46.);
        // Keep the original deck light atlas away from repeated approach UVs.
        float legacyDock=step(-18.,steelPoint.x)*step(steelPoint.x,18.)*
          step(-24.,steelPoint.z)*step(steelPoint.z,22.);
        float attachment=1.-smoothstep(.02,.82,steelPoint.y);
        float lowWall=1.-smoothstep(1.4,4.7,steelPoint.y);
        vec2 glow=texture2D(dockMap,clamp(uvDock,0.,1.)).gb*legacyDock;
        vec3 spill=vec3(.12,.78,1.)*glow.r+vec3(1.,.39,.11)*glow.g;
        float distanceToEdge=max(abs(steelPoint.x)-18.,abs(steelPoint.z+1.)-23.);
        float nearDeck=(1.-smoothstep(1.,5.,distanceToEdge))*legacyDock;
        outgoingLight *= mix(.90,cloudBreak(steelPoint.xz-steelPoint.y*vec2(-.54,-.82)),.75);
        outgoingLight += nearDeck*lowWall*spill*(.016+diffuseColor.rgb*.32);
        outgoingLight *= 1.-.57*attachment*nearDeck;
        #include <opaque_fragment>`);
    };
    material.needsUpdate=true;
  }
  return {controls,skyGLSL};
}

function wetReflection(THREE,renderer,scene,camera,deck,atmosphere,light) {
  const mirror = new THREE.PerspectiveCamera();
  const clip = new THREE.Plane(), plane = new THREE.Vector4(), corner = new THREE.Vector4();
  const projection = new THREE.Matrix4();
  const target = new THREE.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter
  });
  // Four small analytic light pools on the wet surface. No extra scene lights,
  // textures or off-screen passes when a wave enters the landing zone.
  const pools=Array.from({length:4},()=>new THREE.Vector4());
  const uniforms = {
    corePools:{value:pools},
    poolMap:{value:target.texture}, poolProjection:{value:projection},
    poolAmount:{value:0}, rainTime:{value:0}, rainAmount:{value:0}
  };
  deck.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,uniforms,light.controls);
    shader.fragmentShader = light.skyGLSL+`
      uniform sampler2D insignia;
      uniform sampler2D poolMap;
      uniform mat4 poolProjection;
      uniform float poolAmount,rainTime,rainAmount;
      uniform vec4 corePools[4];
      vec2 rainRing(vec2 p) {
        vec2 cell = floor(p);
        vec3 hash = fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
        hash += dot(hash,hash.yzx+33.33);
        hash = fract((hash.xxy+hash.yzz)*hash.zyx);
        float age = fract(rainTime*1.54+hash.z);
        vec2 delta = fract(p)-.25-.5*hash.xy;
        float d = length(delta);
        float rim = d-.27*age;
        return delta/max(.01,d)*sin(rim*92.)*(1.-age)*exp(-abs(rim)*25.);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p = vec3(vMapUv.x*36.-18.,0.,22.-vMapUv.y*46.);
      float legacyDock=step(-18.,p.x)*step(p.x,18.)*step(-24.,p.z)*step(p.z,22.);
      vec2 stencilUv=(p.xz-vec2(0.,3.))*vec2(1.,-1.)/4.13+.5;
      float stencil=texture2D(insignia,clamp(stencilUv,0.,1.)).r*legacyDock;
      float scuffs=smoothstep(.012,.094,diffuseColor.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.67,.54),stencil*(.38+.47*scuffs));
    `).replace('#include <opaque_fragment>',`
      vec3 footprint=texture2D(dockMap,clamp(vMapUv,0.,1.)).rgb*legacyDock;
      float sunlight=cloudBreak(p.xz);
      outgoingLight *= sunlight;
      if (poolAmount > .0) {
        vec4 projected = poolProjection * vec4(p,1.);
        vec2 uv = projected.xy / max(projected.w,.001)*.5+.5;
        float bounds = min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
        vec3 sight = normalize(cameraPosition-p);
        float gloss = 1.-smoothstep(.14,.67,roughnessFactor);
        float incidence = .13+.74*pow(1.-abs(sight.y),3.2);
        vec2 slope = texture2D(normalMap,vMapUv).rg-.5;
        vec2 ripple = rainAmount*rainRing(p.xz*1.5)*(.25+.75*gloss);
        uv += (slope*vec2(.15,.44) + ripple*vec2(.022,.055));
        float blur = max(0.,(roughnessFactor-.115)*8.);
        vec3 reflected = textureLod(poolMap,uv,blur).rgb;
        float coverage = smoothstep(.0,.035,bounds)*poolAmount*gloss;
        outgoingLight -= reflectedLight.indirectSpecular*coverage*sunlight;
        outgoingLight = mix(outgoingLight,reflected,coverage*incidence);
        outgoingLight += vec3(.20,.27,.3)*coverage*length(ripple);
      }
      vec3 coolPool=mix(vec3(.03,.61,.83),vec3(.35,.68,.94),indoors);
      vec3 warmPool=mix(vec3(1.,.28,.055),vec3(.88,.70,.48),indoors);
      vec3 poolLight=coolPool*footprint.g+warmPool*footprint.b;
      outgoingLight+=poolLight*(diffuseColor.rgb*.83+.021);
      for(int k=0;k<4;k++) {
        vec4 light=corePools[k];
        vec2 offset=p.xz-light.xy;
        float reach=1./(1.+dot(offset,offset)*light.z);
        outgoingLight+=vec3(1.,.174,.024)*light.w*reach*reach*(.41+diffuseColor.r+roughnessFactor*.18);
      }
      outgoingLight*=1.-.72*footprint.r;
      #include <opaque_fragment>`);
  };
  let nextFrame = 0;
  let interval = 0;
  function size(quality,limited) {
    const high = quality==='high';
    const scale = high ? .54 : limited ? .28 : .39;
    const width = Math.max(32, Math.ceil(renderer.domElement.width * scale));
    const height = Math.max(32, Math.ceil(renderer.domElement.height * scale));
    target.setSize(width,height);
    interval = high ? 0 : limited ? .09 : .034;
    uniforms.poolAmount.value=quality==='low' ? 0 : 1;
    nextFrame=0;
  }
  function render(time,force,enemies) {
    for(const pool of pools) pool.w=0;
    let index=0;
    for(const e of enemies) {
      if(index>=pools.length) break;
      if(e.core.y>3.55 || e.hp<=0) continue;
      const h=Math.max(.6,e.core.y);
      pools[index++].set(e.core.x,e.core.z,1.48/h,(.22+e.power*.59+e.flash*.23)/(h*h+.44));
    }
    uniforms.rainTime.value=time;
    uniforms.rainAmount.value=atmosphere.rain.visible ? 1 : 0;
    if (!uniforms.poolAmount.value || camera.rotation.x>camera.fov*Math.PI/360+.02) return;
    if (!force && time<nextFrame && nextFrame-time<=interval) return;
    nextFrame = time + interval;
    mirror.position.copy(camera.position);
    mirror.position.y *= -1;
    mirror.rotation.set(-camera.rotation.x,camera.rotation.y,-camera.rotation.z,'YXZ');
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    // Replace the near plane by the deck in reflected view space. The underside
    // of the platform then cannot occlude equipment standing on the deck.
    clip.normal.set(0,1,0);
    clip.constant = -.004;
    clip.applyMatrix4(mirror.matrixWorldInverse);
    plane.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const m = mirror.projectionMatrix.elements;
    corner.set(Math.sign(plane.x)/m[0],Math.sign(plane.y)/m[5],-1,(1+m[10])/m[14]);
    plane.multiplyScalar(2/plane.dot(corner));
    m[2]=plane.x; m[6]=plane.y; m[10]=plane.z+1; m[14]=plane.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    const {sky,rain,dust,ocean}=atmosphere;
    const weather=rain.visible, motes=dust.visible;
    deck.visible=rain.visible=dust.visible=ocean.visible=false;
    sky.position.copy(mirror.position);
    renderer.setRenderTarget(target);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    sky.position.copy(camera.position);
    deck.visible=ocean.visible=true;
    rain.visible=weather;
    dust.visible=motes;
  }
  return {size,render};
}

export function createLighting(THREE,renderer,scene,camera,platform,atmosphere,weapon) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const {deck}=platform;
  scene.environment = weapon.scene.environment = captureDock(THREE,renderer,scene,atmosphere,deck);
  const light = dockLighting(platform,atmosphere);
  const reflection = wetReflection(THREE,renderer,scene,camera,deck,atmosphere,light);
  const key = scene.children.find(o=>o.isDirectionalLight);
  key.castShadow=true;
  const {shadow} = key;
  Object.assign(shadow.camera,{left:-32,right:32,top:29,bottom:-27,near:.5,far:112});
  shadow.camera.updateProjectionMatrix();
  shadow.bias=-.00012;
  shadow.normalBias=.024;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const coreLight = new THREE.PointLight(0xff621b,0,8,2);
  const pulseLight = new THREE.PointLight(0x6deaff,0,5,2);
  scene.add(coreLight,pulseLight,key.target);
  const shieldTint=new THREE.Color(0x4dceff);
  const emitterTint=new THREE.Color();
  let nextShadow=0, shadowInterval=0, lastZone=-1, lastSlot=-1;
  let keyZ=-38, lightAnchor=Infinity;
  function resize(quality,limited) {
    const size=quality==='high' ? 2048 : quality==='low' ? 768 : limited ? 1024 : 1536;
    if (shadow.mapSize.x!==size) {
      shadow.map?.dispose();
      shadow.map=null;
      shadow.mapSize.set(size,size);
      shadow.normalBias=48/size;
    }
    reflection.size(quality,limited);
    shadowInterval=quality==='high' ? 0 : quality==='low' ? .1 : limited ? .07 : .032;
    nextShadow=0;
  }
  function update(time,zone,player,enemies) {
    const force = lastZone!==zone || time===0;
    if (lastZone!==zone) {
      keyZ=key.position.z;
      platform.setSkyline(zone);
      platform.markings.set(zone);
      light.controls.indoors.value=zone===4 ? 1 : 0;
    }
    lastZone=zone;
    const anchor = zone < 5 ? Math.round(player.pos.z/4)*4 : 0;
    const moved = anchor!==lightAnchor || key.position.z!==keyZ+anchor;
    if (moved) {
      lightAnchor=anchor;
      key.target.position.z=anchor;
      key.target.updateMatrixWorld();
      key.position.z=keyZ+anchor;
    }
    let hero = null, best=Infinity;
    for(const e of enemies) {
      const d=e.core.distanceToSquared(player.pos)/(e.kind==='boss' ? 32 : e.kind==='brute' ? 3 : 1);
      if(d<best) {hero=e; best=d;}
    }
    if (hero) {
      const scale=hero.kind==='boss' ? 4 : hero.kind==='brute' ? 1.55 : 1;
      const angle=hero.model.root.rotation.y;
      coreLight.position.copy(hero.core);
      coreLight.position.x+=.35*scale*Math.sin(angle);
      coreLight.position.z+=.35*scale*Math.cos(angle);
      coreLight.intensity=(1.8+hero.power*3.4+hero.flash)*scale*scale;
      if (hero.kind==='boss' && hero.hp===0) {
        const age=time-hero.shutdownTime;
        coreLight.intensity=85*Math.exp(-2*age) + 210*Math.exp(-6*Math.abs(age-1.33));
        coreLight.position.y+=hero.pos.y;
      }
      coreLight.distance=4.5*scale;
    } else coreLight.intensity=0;
    if (lastSlot!==player.slot) {
      emitterTint.set(gear[player.slot].color);
      lastSlot=player.slot;
    }
    const shield=player.shield>0 ? 1.6 : 0;
    const sweep=player.swingTime>0 ? Math.sin(Math.PI*player.swingTime/player.swingDuration) : 0;
    pulseLight.position.set(.29,-.22,-1.28).applyQuaternion(camera.quaternion).add(camera.position);
    pulseLight.intensity=player.recoil**2*8.5 + 3.2*sweep + shield;
    pulseLight.color.copy(emitterTint).lerp(shieldTint,shield/Math.max(.001,pulseLight.intensity));
    if (force || moved || time>=nextShadow || nextShadow-time>shadowInterval) {
      renderer.shadowMap.needsUpdate=true;
      nextShadow=time+shadowInterval;
    }
    reflection.render(time,force,enemies);
  }
  return {resize,update};
}
