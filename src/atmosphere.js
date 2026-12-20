// One seamless field drives breaking wavelets, spray and drifting vapour.
// Each channel has a different frequency, sampled at its own wind velocity.
function weatherField(THREE) {
  const size = 256;
  const pixels = new Uint8Array(size*size*4);
  let seed = 87241;
  for (const [channel, cells] of [16,32,64,128].entries()) {
    const values = new Uint8Array(cells*cells);
    for (let i=0; i<values.length; i++) {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      values[i] = seed>>>24;
    }
    for (let y=0; y<size; y++) {
      const v = y*cells/size, row = Math.floor(v);
      const next = (row+1)%cells;
      const fy = v-row;
      const dy = fy*fy*(3-2*fy);
      for (let x=0; x<size; x++) {
        const u = x*cells/size, col = Math.floor(u);
        const right = (col+1)%cells;
        const fx = u-col;
        const dx = fx*fx*(3-2*fx);
        const a = values[row*cells+col]*(1-dx) + values[row*cells+right]*dx;
        const b = values[next*cells+col]*(1-dx) + values[next*cells+right]*dx;
        pixels[(y*size+x)*4+channel] = a*(1-dy)+b*dy;
      }
    }
  }
  const map = new THREE.DataTexture(pixels,size,size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

// The footprint map is sampled at the water surface and again at the
// reflected lamp elevation. R, G and B store surf, light and occlusion.
function pierMap(THREE,coast) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0,0,768,768);
  ctx.setTransform(3,0,0,3,384,384);
  ctx.globalCompositeOperation = 'screen';
  function imprint(x,z,radius,color) {
    const spot = ctx.createRadialGradient(x,z,0,x,z,radius);
    spot.addColorStop(0,color);
    spot.addColorStop(1,'#000');
    ctx.fillStyle = spot;
    ctx.fillRect(x-radius,z-radius,radius*2,radius*2);
  }
  for (const [x,,z] of coast.piers || []) {
    imprint(x,z,4.4,'#fa0000');
    imprint(x,z,10,'#0000ce');
  }
  for (const {point:[x,y,z],color} of coast.beacons || []) {
    if (y>3 && y<14 && color==='#ff8a36') imprint(x,z,3.87,'#00ff00');
  }
  const map = new THREE.CanvasTexture(canvas);
  map.flipY = false;
  return map;
}

function stormWater(THREE, uniforms,coast) {
  return new THREE.ShaderMaterial({
    uniforms:{...uniforms,pierMap:{value:pierMap(THREE,coast)}},
    vertexShader:`
      uniform float elapsed, wind;
      varying vec3 seaPoint;
      varying vec2 gradient;
      void main() {
        float t = elapsed * (.46 + .54*wind);
        vec2 front = position.xz + vec2(1.36,.84)*sin(position.xz*vec2(.21,.37)-.67*t);
        vec3 phase = vec3(dot(front,vec2(.39,.23))-1.87*t,
                          dot(position.xz,vec2(.24,-.63))-2.23*t,
                          dot(front,vec2(.75,.56))-2.67*t);
        vec3 amplitude = vec3(.58,.32,.15) * min(1.28,.68+.34*wind);
        vec3 swell = sin(phase);
        vec3 slope = amplitude*cos(phase)*(1.+.38*swell);
        gradient = vec2(dot(slope,vec3(.39,.24,.75)),dot(slope,vec3(.23,-.63,.56)));
        vec3 p = position;
        p.y += dot(amplitude,swell+.19*(swell*swell-.5))+.13*sin(dot(front,vec2(.18,-.06))-1.2*t);
        p.xz += vec2(.34,.16)*cos(phase.x) + vec2(.08,-.19)*cos(phase.y);
        seaPoint = (modelMatrix*vec4(p,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(seaPoint,1.);
      }`,
    fragmentShader:`
      uniform sampler2D skyMap, field, pierMap;
      uniform float elapsed, wind, drift, lightning, warmth, reactorOn, cranesOn;
      uniform vec3 skyTint, mist;
      varying vec3 seaPoint;
      varying vec2 gradient;
      float pier(vec2 p, vec2 size) {
        vec2 d = abs(p)-size;
        return length(max(d,0.)) + min(max(d.x,d.y),0.);
      }
      void main() {
        vec2 p = seaPoint.xz;
        float t = elapsed * (.46 + .54*wind);
        vec2 advect = p - t*vec2(1.49,.54);
        vec4 chop = texture2D(field, advect*vec2(.029,.049))-.5;
        vec4 fine = texture2D(field, vec2(-p.y,p.x)*vec2(.147,.065)-t*vec2(.031,.087)+.008*chop.rg)-.5;
        vec4 crossSea = texture2D(field, p*vec2(.046,.088)+t*vec2(.019,-.072)+.004*chop.ba)-.5;
        vec2 slope = gradient + .3*chop.rb + .22*crossSea.gr + .18*fine.ba;
        vec3 normal = normalize(vec3(-slope.x,1.,-slope.y));
        vec3 eye = cameraPosition-seaPoint;
        float distanceToEye = length(eye);
        vec3 view = normalize(eye);
        vec3 ray = reflect(-view,normal);
        vec2 skyUV = vec2(.5+atan(ray.x,-ray.z)*.159155-drift,.225+.79*max(0.,ray.y));
        vec3 cloud = textureLod(skyMap,skyUV,2.9).rgb * skyTint;
        cloud = mix(mist,cloud,smoothstep(0.,.24,ray.y));
        float fresnel = .048+.76*pow(1.-clamp(dot(view,normal),.0,1.),4.5);
        float height = seaPoint.y+1.78;
        float cap = height+.78*chop.r+.33*crossSea.g+.24*fine.g;
        float light = pow(max(0.,dot(ray,vec3(-.38,.18,-.907))),96.);
        vec3 deep = vec3(.004,.014,.022) + vec3(.003,.037,.046)*smoothstep(-.5,1.,cap);
        vec3 color = mix(deep*skyTint,cloud*.82,fresnel*smoothstep(-.24,.34,ray.y));
        color += vec3(1.,.85,.62)*(.48+warmth)*light*(.46+fine.a);
        color += vec3(.21,.48,.76)*lightning*(.11+.33*max(0.,ray.y));
        float wall = pier(p+vec2(0.,1.),vec2(18.65,23.));
        float crane = pier(vec2(abs(p.x)-24.,p.y+(p.x>0.?11.:17.)),vec2(5.,5.5));
        float ring = pier(vec2(abs(p.x)-18.7,p.y+44.),vec2(4.5,6.));
        vec3 base = texture2D(pierMap,p/256.+.5).rgb;
        float shore = min(min(wall,min(crane+50.*(1.-cranesOn),ring+50.*(1.-reactorOn))),3.74-4.52*base.r);
        color *= 1.-.53*base.b;
        vec2 reflection = p+ray.xz*(9./max(.075,view.y+.27*slope.x+.34*slope.y));
        vec3 rig = texture2D(pierMap,reflection/256.+.5).rgb;
        color *= 1.-.62*rig.b;
        color += vec3(.97,.37,.072)*rig.g*(.32+.41*fine.r)*(1.-.5*base.r);
        float wash = 1.-smoothstep(-.6,2.7,shore+chop.r+.56*crossSea.r);
        float froth = smoothstep(.60,1.12,cap+.42*chop.a+.42*fine.a);
        froth *= smoothstep(-.41,.14,fine.b+.55*crossSea.a);
        froth += .26*smoothstep(.29,.92,cap)*smoothstep(.09,.45,fine.a);
        froth += wash*smoothstep(-.17,.32,crossSea.g+chop.a+.45*fine.b+.23*height);
        vec3 spindrift = mix(mist,vec3(.61,.83,.9),.66)*(.90+fine.a*.55);
        color = mix(color,spindrift,min(.94,froth)*min(1.,.44+.55*wind));
        // The two sides of the orange aperture ripple in the same wave normals.
        float ringDepth = (-42.-p.y)/min(-.05,ray.z);
        float band = length(seaPoint.xy + ray.xy*ringDepth - vec2(0.,13.));
        float glow = exp(-.78*abs(band-13.7))*step(-42.,p.y)*step(ray.z,-.08);
        color += vec3(.86,.21,.024)*glow*(.42+fine.g)*reactorOn;
        color = mix(color,mist,smoothstep(26.,170.,distanceToEye));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// A strip of view-facing quads per effect keeps the lights and vapour at
// their actual 3D positions, including when seen in wet floor reflections.
function harbourWeather(THREE,scene,uniforms,coast) {
  const harbour = new THREE.Group();
  harbour.name = 'Navigation lights and sea spray';
  scene.add(harbour);
  function layer(name,items,vertexShader,fragmentShader,additive) {
    const positions = [], coords = [], params = [], indices = [];
    for (const {point,data} of items) {
      const base = positions.length/3;
      for (const corner of [[-1,0],[1,0],[1,1],[-1,1]]) {
        positions.push(...point);
        coords.push(...corner);
        params.push(...data);
      }
      indices.push(base,base+1,base+2,base,base+2,base+3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
    geometry.setAttribute('info',new THREE.Float32BufferAttribute(params,4));
    geometry.setIndex(indices);
    const material = new THREE.ShaderMaterial({
      uniforms, transparent:true, depthWrite:false,
      side:THREE.DoubleSide, forceSinglePass:true,
      blending:additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader:'attribute vec4 info;\nuniform float elapsed, wind;\n'+vertexShader,
      fragmentShader:'uniform float elapsed, wind, lightning;\nuniform sampler2D field;\nuniform vec3 mist;\n'+fragmentShader,
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = name;
    mesh.renderOrder = additive ? 2 : 1;
    mesh.frustumCulled = false;
    harbour.add(mesh);
    return mesh;
  }

  const lamps = coast.beacons.map(({point,size,color,pulse})=>({
    point,data:[...new THREE.Color(color).toArray(),pulse ? -size : size],
  }));
  const glow = layer('Lamp halation',lamps,`
    uniform float reactorOn, cranesOn;
    attribute float bank;
    varying vec2 local;
    varying vec3 tint;
    varying float alpha;
    void main() {
      local = vec2(uv.x,uv.y*2.-1.);
      tint = info.rgb;
      vec4 p = modelViewMatrix*vec4(position,1.);
      float d = -p.z;
      float blink = max(0.,cos(elapsed*2.42+position.x));
      alpha = info.w<0. ? .28+.72*blink*blink : 1.;
      if (bank>0.) alpha *= bank<1.5 ? reactorOn : cranesOn;
      alpha *= smoothstep(.25,2.45,d)*(1.-smoothstep(58.,124.,d)*.64);
      p.xyz *= 1.-min(.53,abs(info.w)*.094)/max(d,1.);
      p.xy += local*vec2(.78,.52)*min(abs(info.w),d*.34);
      gl_Position = projectionMatrix*p;
    }`, `
    varying vec2 local;
    varying vec3 tint;
    varying float alpha;
    void main() {
      float radius = length(local*vec2(1.48,1.));
      float glow = .62*exp(-radius*6.4)+.19*exp(-radius*3.5);
      float streak = exp(-abs(local.y)*75.-abs(local.x)*3.9);
      float core = 1.-smoothstep(.014,.078,radius);
      vec3 shade = mix(tint,vec3(1.,.91,.66),.81*core);
      gl_FragColor = vec4(shade,alpha*(glow+.36*streak+.84*core)*(1.-smoothstep(.68,1.,length(local))));
      #include <colorspace_fragment>
    }`, true);
  const banks = coast.beacons.flatMap(({bank})=>[bank,bank,bank,bank]);
  glow.geometry.setAttribute('bank',new THREE.Float32BufferAttribute(banks,1));

  const beams = coast.searchlights.map(({point,direction},i)=>({point,data:[...direction,i*3.73]}));
  layer('Sweeping harbour lights',beams,`
    varying vec2 local;
    varying float fade;
    void main() {
      local = uv;
      float angle = .48*sin(.26*elapsed+info.w);
      float c = cos(angle), s = sin(angle);
      vec3 ray = info.xyz;
      ray.xz = mat2(c,s,-s,c)*ray.xz;
      ray.y += .16*cos(.38*elapsed+info.w);
      vec3 dir = normalize((viewMatrix*vec4(ray,0.)).xyz);
      vec4 origin = modelViewMatrix*vec4(position,1.);
      vec3 axis = cross(normalize(-origin.xyz),dir);
      fade = smoothstep(.03,.36,length(axis))*(1.-smoothstep(57.,124.,-origin.z));
      vec3 p = origin.xyz+dir*uv.y*37.;
      p += axis/max(length(axis),.001)*uv.x*(.62+uv.y*5.92);
      gl_Position = projectionMatrix*vec4(p,1.);
    }`, `
    varying vec2 local;
    varying float fade;
    void main() {
      float vapour = texture2D(field,local*vec2(.041,.49)-elapsed*.007).r;
      float intensity = exp(-4.9*local.x*local.x)*(1.-smoothstep(.12,1.,local.y));
      intensity *= fade*(.36+.19*vapour)/(1.+3.55*local.y);
      gl_FragColor = vec4(.54,.84,1.,intensity);
      #include <colorspace_fragment>
    }`,true);

  const patches = [];
  for (const [radius,count,width,height] of [[33,13,24,4.25],[52,15,38,6.1],[79,16,55,10.2]]) {
    for (let i=0; i<count; i++) {
      const a = (i+.15*radius)*Math.PI*2/count;
      const r = radius+Math.cos(5*a)*2.4;
      const point = [r*Math.cos(a),-.64+.53*Math.sin(3*a),r*Math.sin(a)];
      patches.push({point,data:[width,height,1.65*i+radius,.22+radius*.003]});
    }
  }
  for (const [i,point] of coast.spray.entries()) {
    patches.push({point,data:[5.66,5.26,i*4.31,-.75]});
  }
  layer('Drifting sea fog and splash',patches,`
    varying vec2 local, fieldUV;
    varying float opacity, splash;
    void main() {
      local = uv;
      vec3 p = position;
      vec3 right = vec3(viewMatrix[0].x,0.,viewMatrix[2].x);
      p += normalize(right)*uv.x*.5*info.x;
      float t = elapsed*(.42+.58*wind);
      float life = fract(t*.25+info.z);
      float burst = max(0.,1.-pow(abs(2.*life-1.),2.));
      splash = step(info.w,0.);
      opacity = abs(info.w);
      if (splash>.5) {
        p.x += life*wind*1.21;
        p.y += uv.y*info.y*(.24+burst*.76);
        opacity *= burst*(1.-smoothstep(.5,.98,life))*min(1.,wind);
        fieldUV = vec2(uv.x*.37,uv.y*.31-life*.31)+info.z;
      } else {
        p.x += 3.8*sin(t*.14+info.z);
        p.y += (uv.y-.27)*info.y;
        fieldUV = vec2(uv.x*.24-t*.011,uv.y*.12-t*.002)+info.z;
      }
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
    }`, `
    varying vec2 local, fieldUV;
    varying float opacity, splash;
    void main() {
      vec4 noise = texture2D(field,fieldUV);
      float n = dot(noise,vec4(.48,.26,.16,.1));
      float density = smoothstep(.23,.76,n);
      float edge = 1.-smoothstep(.22,1.,abs(local.x));
      float falloff = 1.-smoothstep(.07,.92,local.y);
      vec3 color = mix(mist,vec3(.59,.83,.85),.29);
      if (splash>.5) {
        vec4 spray = texture2D(field,fieldUV*4.7+elapsed*.021);
        float foam = .72*spray.b+.28*spray.a;
        density = smoothstep(.37,.86,n+.56*foam-.58*local.y-.28*abs(local.x));
        color = vec3(.58,.81,.88);
      }
      float amount = edge*density*falloff*smoothstep(.01,.23,local.y)*opacity;
      gl_FragColor = vec4(color+lightning*vec3(.18,.32,.48),amount);
      #include <colorspace_fragment>
    }`,false);

  // Thousands of sub-pixel flecks can share one point batch. Each crest has
  // a ballistic spray envelope synchronized to the larger splash behind it.
  const positions = [], phases = [];
  for (const [i,point] of coast.spray.entries()) {
    for (let j=0; j<88; j++) {
      positions.push(...point);
      phases.push(i*4.31,(j*.75488)%1,(j*.56984)%1,(j*.3731)%1);
    }
  }
  const droplets = new THREE.BufferGeometry();
  droplets.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  droplets.setAttribute('phase',new THREE.Float32BufferAttribute(phases,4));
  const foam = new THREE.Points(droplets,new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float elapsed, wind;
      attribute vec4 phase;
      varying float alpha;
      void main() {
        float t = elapsed*(.42+.58*wind);
        float age = fract(t*.25+phase.x)-.08-.17*phase.z;
        vec3 p = position;
        p.xz += (phase.yw-.5)*(2.3+age*3.4)+vec2(1.34*wind*age,0.);
        p.y += age*(27.+17.*phase.w-89.*age);
        vec4 v = modelViewMatrix*vec4(p,1.);
        float d = -v.z;
        alpha = smoothstep(.02,.1,age)*(1.-smoothstep(.28,.45,age))*min(wind,1.)*.71;
        alpha *= smoothstep(1.8,4.,d)*(1.-smoothstep(13.,28.,d));
        gl_Position = projectionMatrix*v;
        gl_PointSize = clamp((8.+18.*phase.z)/max(1.,d),.65,3.5);
      }`,
    fragmentShader:`
      varying float alpha;
      void main() {
        gl_FragColor = vec4(.75,.93,1.,alpha*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));
        #include <colorspace_fragment>
      }`,
  }));
  foam.frustumCulled = false;
  harbour.add(foam);
  return harbour;
}

function stormFlash(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0,0,768,768);
  let seed = 46381;
  const random = ()=>{
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  function branch(x,y,dx,steps,depth) {
    const path = new Path2D();
    path.moveTo(x,y);
    for (let i=0; i<steps; i++) {
      x += dx+(random()-.5)*19;
      y += 2+random()*9;
      path.lineTo(x,y);
      if (depth>0 && random()<.083) branch(x,y,(random()-.5)*12,8+random()*21,depth-1);
    }
    ctx.strokeStyle = ['#454545','#838383','#fff'][depth];
    ctx.lineWidth = .81+.64*depth;
    ctx.shadowColor = '#a1a1a1';
    ctx.shadowBlur = 3+depth*3;
    ctx.stroke(path);
  }
  branch(405,30,-.38,117,2);
  return new THREE.CanvasTexture(canvas);
}

export function createAtmosphere(THREE, scene, camera, skyImage) {
  // Wrap the dark bank of clouds behind the player, with the bright opening
  // left of the reactor. Both edges now meet at the same point in that bank.
  const panorama = document.createElement('canvas');
  panorama.width = 3328;
  panorama.height = 1024;
  const ctx = panorama.getContext('2d');
  ctx.drawImage(skyImage, 640, 0, 2048, 1024);
  const feather = ctx.createLinearGradient(640, 0, 2688, 0);
  feather.addColorStop(0, 'transparent');
  feather.addColorStop(.145, 'black');
  feather.addColorStop(.86, 'black');
  feather.addColorStop(1, 'transparent');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = feather;
  ctx.fillRect(0, 0, panorama.width, panorama.height);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.scale(-1, 1);
  for (const x of [0, panorama.width]) ctx.drawImage(skyImage, 1120, 0, 784, 1024, -x - 1024, 0, 2048, 1024);
  const clouds = new THREE.CanvasTexture(panorama);
  clouds.colorSpace = THREE.SRGBColorSpace;
  clouds.wrapS = THREE.RepeatWrapping;

  // The lighting follows the sector palettes, in linear RGB.
  const climates = [
    {tint: [.58,.81,.82], mist: '#667f87', warm: .03, wind: 1, rain: 1920, dust: 0, storm: .64},
    {tint: [1.28,.83,.52], mist: '#d2b59b', warm: .47, wind: .75, rain: 0, dust: 320, storm: 0},
    {tint: [.38,.86,.81], mist: '#65989c', warm: .0, wind: 1.4, rain: 2550, dust: 0, storm: .48},
    {tint: [.29,.32,.64], mist: '#6879ab', warm: .0, wind: 1.9, rain: 1920, dust: 0, storm: .93},
    {tint: [.31,.37,.42], mist: '#576d7a', warm: .0, wind: .12, rain: 0, dust: 660, storm: 0},
    {tint: [1.07,.36,.23], mist: '#d48260', warm: .76, wind: 1.5, rain: 0, dust: 780, storm: 0},
  ];
  const uniforms = {
    skyMap: {value: clouds}, field: {value: weatherField(THREE)}, elapsed: {value: 0}, drift: {value: 0},
    flashMap: {value:stormFlash(THREE)},
    skyTint: {value: new THREE.Color()}, mist: {value: new THREE.Color()},
    reactorOn:{value:1}, cranesOn:{value:1},
    warmth: {value: 0}, lightning: {value: 0}, wind: {value: 1}, fire: {value: 0},
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 96, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `
      varying vec2 dome;
      varying vec3 ray;
      void main() {
        dome = vec2(1.25 - uv.x, (uv.y - .5) * 3.141593);
        ray = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform sampler2D skyMap, flashMap, field;
      uniform vec3 skyTint, mist;
      uniform float drift, lightning, warmth;
      varying vec2 dome;
      varying vec3 ray;
      void main() {
        float h = max(0.,dome.y);
        float v = .225 + .79 * h;
        vec3 cloud = texture2D(skyMap, vec2(dome.x - drift, v)).rgb;
        vec3 high = texture2D(skyMap, vec2(.28 - dome.x - drift * 2.3, .37 + h * .5)).rgb;
        cloud = cloud * (.86 + .43 * high.g) + .048 * high;
        vec3 color = skyTint * pow(max(cloud,vec3(.001)), vec3(1.18));
        float glow = pow(max(0., dot(ray, vec3(-.38,.18,-.907))), 6.);
        color += warmth * vec3(.88,.24,.035) * (.35 + glow) * exp(-3.3 * h);
        color += vec3(.30,.25,.16) * pow(glow,8.) * smoothstep(.12,.7,cloud.g);
        // A backlit opening in the clouds casts broken shafts through rain.
        float shaft = (dome.x-.444)/max(.085,.41-h);
        vec2 scatterUV = vec2(shaft+.34*drift,.17*h-drift);
        vec3 breaks = texture2D(field,scatterUV).rgb;
        float sun = pow(max(0.,dot(ray,vec3(-.34,.209,-.916))),29.);
        float shafts = dot(breaks,vec3(.38,.26,.20))+.16;
        color += sun*vec3(.31,.26,.16)*shafts*(1.-smoothstep(.21,.37,h));
        if (lightning>.007) {
          float bolt = pow(max(0.,dot(ray,vec3(.61,.36,-.706))),16.);
          vec2 uv = vec2((dome.x-.616)*10.+.5,(h-.044)*1.41);
          float line = texture2D(flashMap,uv).r*smoothstep(.08,.21,h)*(1.-smoothstep(.5,.73,h));
          color += vec3(.41,.67,1.)*lightning*((bolt+.05)*(.37+cloud.g)+line*3.4);
        }
        // Project a plane above the crown of the panorama to avoid a pinched pole.
        if (h > .73) {
          vec2 topUV = vec2(.62 - drift*.35,.755) + ray.xz*vec2(.19,.28);
          vec3 crown = texture2D(skyMap, topUV).rgb * .77;
          color = mix(color, crown*skyTint, smoothstep(.73,1.01,h));
        }
        color = mix(mist, color, smoothstep(.0,.155,h));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.name = 'Storm canopy';
  // Opaque objects fill the depth buffer first. Shade only the visible sky.
  sky.renderOrder = 100;
  sky.frustumCulled = false;
  scene.add(sky);

  // The sea mesh grows with the approach route, so identify it by its stable
  // harbour metadata instead of a fixed geometry width.
  const ocean = scene.children.find(object => object.geometry?.type === 'PlaneGeometry' && object.userData?.beacons);
  let harbour;
  if (ocean) {
    ocean.material.dispose();
    ocean.material = stormWater(THREE,uniforms,ocean.userData);
    if (ocean.userData.beacons) harbour=harbourWeather(THREE,scene,uniforms,ocean.userData);
  }

  // Pre-seeded weather in world space, so looking around doesn't drag the
  // precipitation across the scene. Only the time uniform changes per frame.
  const drops = [], tails = [], motes = [];
  for (let i = 0; i < 2550; i++) {
    const x = Math.random() * 48, y = Math.random() * 17, z = Math.random() * 56 - 29;
    drops.push(x,y,z, x,y,z);
    tails.push(0,1);
    if (i < 780) motes.push(x,y,z);
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.Float32BufferAttribute(drops,3));
  rainGeometry.setAttribute('tail', new THREE.Float32BufferAttribute(tails,1));
  const rain = new THREE.LineSegments(rainGeometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float elapsed, wind;
      attribute float tail;
      varying float alpha;
      void main() {
        float speed = 13. + 7. * fract(position.x * 2.13);
        float age = tail * .020;
        vec3 p = position;
        p.x = cameraPosition.x + mod(p.x + wind * 2.23 * elapsed,48.) - 24. - wind*2.23*age;
        p.z = cameraPosition.z + mod(p.z + 28.,56.) - 28.;
        p.y = mod(p.y - speed * elapsed,17.) + speed*age;
        vec4 view = modelViewMatrix*vec4(p,1.);
        float d = -view.z;
        alpha = (.21 - .18 * tail) * smoothstep(1.2,5.,d) * (1. - smoothstep(18.,34.,d));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        gl_FragColor = vec4(.80,.94,1.,alpha);
        #include <colorspace_fragment>
      }`,
  }));
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(motes,3));
  const dust = new THREE.Points(dustGeometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `
      uniform float elapsed, wind, fire;
      varying float alpha;
      void main() {
        vec3 p = position;
        float phase = 2.7 * p.x + p.z;
        p.x = cameraPosition.x + mod(p.x + elapsed * wind * .64,48.) - 24.;
        p.z = cameraPosition.z + mod(p.z + 28.,56.) - 28.;
        p.y = mod(p.y + elapsed * (.18 + .85*fire) + .27*sin(phase+elapsed),15.);
        p.z += sin(phase+.74*elapsed);
        vec4 view = modelViewMatrix * vec4(p,1.);
        float d = -view.z;
        alpha = (.26 + .21 * fire + .19*sin(phase+elapsed*2.)) * smoothstep(.8,4.,d) * (1. - smoothstep(19.,36.,d));
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp((19. + fire*17.)/d, 1.3, 7.);
      }`,
    fragmentShader: `
      uniform float fire;
      varying float alpha;
      void main() {
        vec3 tint = mix(vec3(.93,.89,.76),vec3(1.,.22,.035),fire);
        float glow = 1. - smoothstep(.02,.51,length(gl_PointCoord-.5));
        gl_FragColor = vec4(tint,alpha*glow);
        #include <colorspace_fragment>
      }`,
  }));
  rain.frustumCulled = dust.frustumCulled = false;
  scene.add(rain, dust);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const key = scene.children.find(object => object.isDirectionalLight);
  let climate, lightPower;
  function set(index) {
    climate = climates[index];
    uniforms.reactorOn.value = index===0 || index===5 ? 1 : 0;
    uniforms.cranesOn.value = index===0 ? 1 : 0;
    if (harbour) harbour.visible = index!==4;
    if (key) lightPower = key.intensity;
    uniforms.skyTint.value.setRGB(...climate.tint);
    uniforms.warmth.value = climate.warm;
    uniforms.mist.value.set(climate.mist);
    uniforms.wind.value = climate.wind;
    uniforms.fire.value = index === 5 ? 1 : 0;
    if (scene.fog) scene.fog.color.copy(uniforms.mist.value);
    rain.visible = climate.rain > 0;
    rain.geometry.setDrawRange(0, climate.rain * 2);
    dust.visible = climate.dust > 0;
    dust.geometry.setDrawRange(0, climate.dust);
  }
  set(0);
  return {
    set, sky, rain, dust, ocean,
    get lightning() { return uniforms.lightning.value; },
    update(time, dt) {
      sky.position.copy(camera.position);
      uniforms.elapsed.value = time;
      uniforms.drift.value = time * .00071 * climate.wind;
      const phase = time % 29.3;
      const flash = reducedMotion.matches ? 0 : climate.storm * (
        Math.exp(-8 * Math.abs(phase - 7.27)) + .45 * Math.exp(-11 * Math.abs(phase - 7.62)) +
        .62 * Math.exp(-6 * Math.abs(phase - 23.03)));
      uniforms.lightning.value = flash;
      if (key) key.intensity = lightPower * (1 + .41 * flash);
    },
  };
}
