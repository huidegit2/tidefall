export function createStorm(canvas, image, portrait, pilotCover) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const { sin, cos, exp, abs, pow } = Math;
  const W = 1904, H = 1072;
  let seed = 9137;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const wrap = value => value - Math.floor(value);
  const bell = x => exp(-x*x);
  const saturate = x => Math.max(0, Math.min(1, x));
  const smooth = x => x * x * (3 - 2 * x);
  const mix = (a, b, t) => a + (b-a)*t;
  const particles = (n, init) => Array.from({ length: n }, init);

  // All anchors, light masks and weather use the illustration's native coordinates.
  const sky = new Path2D(`M-4000 -600H6000V833H-4000Z
    M692 326L713 245 778 180 843 168 825 95 849 89 874 166 904 156 936 171 960 164
    L975 137 1003 130 1051 139 1071 173 1100 188 1146 106 1170 112 1134 204
    L1156 224 1170 219 1180 188 1249 202 1294 252 1308 347 1284 345 1308 422
    L1324 465 1349 600 1334 605 1349 650 1331 687 1297 703 1270 693 1301 652
    L1293 625 1266 651 1264 588 1210 495 1205 446 1174 348 1156 349 1136 423
    L1081 483 1129 467 1169 494 1226 663 1220 765 1241 836 1127 836 1091 711
    L1085 574 1054 621 999 620 978 572 938 685 912 836 798 836 824 692 820 605
    L851 519 883 473 948 468 897 430 848 340 829 340 801 419 785 510 748 569
    L782 617 770 650 747 617 734 639 764 697 714 702 681 646 667 598 681 531
    L664 455 686 396 716 321Z`);

  function surface(w,h) {
    const tile = document.createElement('canvas');
    tile.width = w;
    tile.height = h;
    return tile;
  }
  function makeLight(color) {
    const tile = surface(128,128);
    const g = tile.getContext('2d');
    const bloom = g.createRadialGradient(64,64,0,64,64,64);
    for (const [stop, alpha] of [[0,1],[.1,.74],[.28,.41],[.57,.13],[1,0]]) {
      bloom.addColorStop(stop, `rgba(${color},${alpha})`);
    }
    g.fillStyle = bloom;
    g.fillRect(0,0,128,128);
    return tile;
  }
  const warm = makeLight('255,100,26');
  const hot = makeLight('255,197,92');
  const cold = makeLight('148,223,255');
  function glow(light,x,y,rx,ry,a) {
    ctx.globalAlpha = saturate(a);
    ctx.drawImage(light, x-rx,y-ry,2*rx,2*ry);
  }

  // Tileable value noise for rolling low mist and high cloud. The beam's soft
  // edge is baked too, so moving lamps need no expensive live blur filters.
  function makeMist() {
    const tile = surface(512,128);
    const g = tile.getContext('2d');
    const rgba = g.createImageData(512,128);
    const fields = [8,16,32,64,128].map(n => {
      const data = Float32Array.from({length:n*n}, random);
      return (x,y) => {
        const row = Math.floor(y*n)*n;
        const col = Math.floor(x*n);
        const next = (col+1)%n;
        const below = (row+n)%data.length;
        const fx = smooth(wrap(x*n));
        return mix(mix(data[row+col],data[row+next],fx),
          mix(data[below+col],data[below+next],fx),smooth(wrap(y*n)));
      };
    });
    for (let y=0; y<128; y++) {
      const fade = pow(sin(Math.PI*y/128),2.2);
      for (let x=0; x<512; x++) {
        let n = 0;
        let weight = .48;
        for (const field of fields) {
          n += field(x/512, y/128*.48)*weight;
          weight *= .55;
        }
        const i = (y*512+x)*4;
        rgba.data[i]=170;
        rgba.data[i+1]=202;
        rgba.data[i+2]=208;
        rgba.data[i+3]=smooth(saturate((n-.25)*2))*fade*230;
      }
    }
    g.putImageData(rgba,0,0);
    return tile;
  }
  function makeBeam() {
    const tile = surface(384,128);
    const g = tile.getContext('2d');
    const rgba = g.createImageData(384,128);
    for (let y=0;y<128;y++) {
      for (let x=0;x<384;x++) {
        const t = x/384;
        const brightness = bell((y-64)/(t*29+1.8))*pow(1-t,1.15);
        rgba.data.set([220,232,222,255*brightness],(y*384+x)*4);
      }
    }
    g.putImageData(rgba,0,0);
    return tile;
  }
  const mist = makeMist();
  const beam = makeBeam();
  function makeBolt(x,y,dx,dy) {
    const path = new Path2D();
    function crack(x1,y1,x2,y2,d) {
      if (d<1) {
        path.lineTo(x2,y2);
        return;
      }
      const shift = (random()-.5)*.57;
      const mx = (x1+x2)*.5 + shift*(y2-y1);
      const my = (y1+y2)*.5 - shift*(x2-x1);
      crack(x1,y1,mx,my,d-1);
      if (d>2 && random()<.34) {
        crack(mx,my,mx + (y2-y1)*(random()-.5),my+(y2-y1)*.34,d-2);
        path.moveTo(mx,my);
      }
      crack(mx,my,x2,y2,d-1);
    }
    path.moveTo(x,y);
    crack(x,y,x+dx,y+dy,7);
    return path;
  }
  const bolts = [makeBolt(1515,35,135,552),makeBolt(564,12,-223,538)];
  const rain = [
    [354,565,20,.9,.12], [184,1070,34,1.12,.16], [36,1850,76,1.76,.116],
  ].map(([count,speed,len,width,alpha])=>({
    width, alpha, drops:particles(count,()=>({
      x:random(), y:random(), v:speed*(.81+.39*random()), len:len*(.5+.9*random()),
    })),
  }));
  const sparks = particles(67,()=>({
    start:random()*tau, life:1.25+random()*2, offset:random(),
    speed:58+random()*190, heat:.7+random()*.3, radius: .55+1.2*random(),
  }));
  const impacts = particles(46,()=>({
    offset:random(), life:.72+random()*.86, x:random(), y:random(),
  }));
  let aspect, scale, cameraX, cameraY, left, right;
  let mouseX=0, mouseY=0, still=false;

  // The rescue deck uses its own perspective, independent of the Titan art.
  function pilot(t, animate) {
    const zoom = 1.04+.018*sin(.27*t);
    const scaleY = Math.max(canvas.height/H,canvas.width/W) * zoom;
    const frameX = mix(.704,.659,smooth(saturate((aspect-.5)/.91)));
    const slide = (canvas.width-W*scaleY)*frameX;
    const top = (canvas.height-H*scaleY)*.18;
    ctx.setTransform(scaleY,0,0,scaleY,slide+7*mouseX,top+2*mouseY);
    ctx.drawImage(portrait,0,0,W,H);
    if (!animate) return;
    left=-slide/scaleY;
    right=left+canvas.width/scaleY;
    const beat=t%11;
    const signal=bell(beat/.09)+bell((beat-.35)/.09)+bell((beat-.7)/.09)+bell((beat-1.32)/.36);
    const flare=.54+.35*sin(t*1.7)+.14*sin(t*5.6);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    glow(hot,626,269,194,143,.15+.16*flare);
    glow(warm,614,269,420,4,.38*flare);
    glow(hot,546,683,115,388,.15+.20*flare);
    glow(warm,1497,311,86,86,.12+.3*signal);
    glow(hot,1497,311,111,1.9,.06+.45*signal);
    glow(cold,1165,858,61,58,.11+.43*signal);
    glow(cold,1165,858,81,2,.34*signal);
    const flash=bell((beat-5.2)/.095)+.38*bell((beat-5.44)/.19);
    if(flash>.003) {
      glow(cold,1700,135,754,653,flash*.58);
      glow(cold,960,76,849,465,flash*.25);
      ctx.save();
      ctx.translate(252,-172);
      ctx.strokeStyle='#daffff';
      ctx.globalAlpha=flash*.73;
      ctx.lineWidth=2;
      ctx.stroke(bolts[0]);
      ctx.restore();
    }
    for (const s of sparks) {
      const age=wrap(t/s.life+s.offset);
      const x=537+Math.cos(s.start)*s.speed+age*(182+s.speed);
      const y=795-2*age*s.speed-75*age*age;
      glow(hot,x,y,6*s.radius,6*s.radius,.68*sin(Math.PI*age)*s.heat);
    }
    ctx.restore();
    ctx.save();
    ctx.setTransform(canvas.height/H,0,0,canvas.height/H,0,0);
    left=0;
    right=aspect*H;
    cloud(t,783,1536,380,74,.24,21);
    cloud(t,923,980,252,88,.25,31);
    downpour(t);
    ctx.restore();
  }

  function background(t) {
    const zoom = 1.078+.012*sin(t*.31-.48);
    scale = canvas.height/H*zoom;
    const shift = smooth(saturate((aspect-.74)/.51));
    cameraX = canvas.width*(.54+.07*shift) + scale*(sin(t*.25)*5+mouseX*12);
    cameraY = canvas.height*(.28+.02*shift) + scale*(cos(t*.27)*3+mouseY*6);
    const ox = cameraX-1029*scale;
    const oy = cameraY-334*scale;
    left = -ox/scale;
    right = left+canvas.width/scale;
    ctx.setTransform(scale,0,0,scale,ox,oy);
    // Extend sky and sea at the edges on wide displays, keeping both the
    // pilot and the head in view, with no change to the mech's proportions.
    for (const side of [-1,1]) {
      const space = side<0 ? -left : right-W;
      if (space<=0) continue;
      ctx.save();
      ctx.translate(side<0 ? 0 : W,0);
      ctx.scale(-1,1);
      const crop = Math.min(210,space+3);
      ctx.drawImage(image,side<0 ? 0 : W-crop,0,crop,H,
        side<0 ? 0 : -space-2,0,space+2,H);
      ctx.restore();
    }
    ctx.drawImage(image,0,0,W,H);
  }

  function cloud(t, y, w, height, wind, alpha, parallax) {
    ctx.globalAlpha = alpha;
    const start = -t*wind + parallax*mouseX;
    const first = start + Math.floor((left-start)/w)*w;
    const top = y + sin(t*.39+wind)*height*.05+parallax*mouseY*.36;
    for (let x=first; x<right; x+=w) ctx.drawImage(mist, x, top, w+.5, height);
  }

  function weather(t) {
    ctx.save();
    ctx.clip(sky, 'evenodd');
    cloud(t,-180,1380,864,19,.115,-10);
    cloud(t,106,968,556,33,.08,-5);
    cloud(t,605,868,245,35,.22,-5);
    ctx.globalCompositeOperation='lighter';
    const cycle = t%17.8;
    const index = cycle<9 ? 0 : 1;
    const since = cycle-(index===0?3.73:12.51);
    const flash = bell(since/.086)+.36*bell((since-.24)/.17);
    if (flash>.005) {
      const x = index===0?1540:515;
      glow(cold,x,193,723,533,flash*.45);
      glow(cold,x,300,274,518,flash*.29);
      ctx.strokeStyle='#cdfaff';
      ctx.globalAlpha=flash*.69;
      ctx.lineWidth=1.35;
      ctx.stroke(bolts[index]);
      ctx.globalAlpha=flash*.09;
      ctx.lineWidth=7;
      ctx.stroke(bolts[index]);
    }
    for (const [x,y,side] of [[530,321,-1],[1487,318,1]]) {
      const sweep = sin(t*.47+side*1.72);
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(side,1);
      ctx.rotate(-.37+sweep*.65);
      ctx.globalAlpha=.18+.12*abs(sweep);
      ctx.drawImage(beam,0,-121,690,242);
      ctx.restore();
      glow(hot,x,y,38,24,.72);
      glow(hot,x,y,9,6,1);
      const blink = pow(Math.max(0,sin(t*3.2+side)),9);
      glow(warm,x+side*3,y-106,27,26,blink*.8);
      glow(hot,x+side*3,y-106,5,5,blink);
    }
    ctx.restore();
  }

  function reactor(t) {
    const pulse = .5+.5*sin(2.42*t);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    glow(warm,1028,334,195,187,.1+.28*pulse);
    glow(hot,1028,334,42+13*pulse,42+13*pulse,.15+.35*pulse);
    glow(warm,1028,334,282,6,.05+.24*pulse*pulse);
    glow(warm,1031,179,70,21,.22+.17*pulse);
    glow(hot,1031+sin(t*1.42)*14,179,11,4,.66);
    glow(warm,1031,179,118,2.2,.4*pulse);
    for (const [x,y] of [[812,259],[1235,282]]) {
      glow(warm,x,y,55,54,.17+.27*pulse);
      glow(hot,x,y,11,11,.53+.14*pulse);
    }
    ctx.save();
    ctx.translate(1028,334);
    ctx.rotate(-.08);
    ctx.scale(1,.945);
    for (const [radius,speed,count] of [[69,.53,5],[50,-1.01,3],[33,1.86,4]]) {
      for (let i=0;i<count;i++) {
        const angle = speed*t+i*tau/count;
        const len = i%2 ? .31 : .46;
        ctx.globalAlpha=.37+.25*pulse;
        ctx.strokeStyle='#ffb034';
        ctx.lineWidth=1.7;
        ctx.beginPath();
        ctx.arc(0,0,radius,angle-len,angle);
        ctx.stroke();
        glow(hot,cos(angle)*radius,sin(angle)*radius,9,9,.81);
      }
    }
    ctx.restore();
    for (const s of sparks) {
      const age = wrap(t/s.life+s.offset);
      const elapsed = age*1.2;
      const vx = (s.speed*cos(s.start)-24);
      const vy = s.speed*sin(s.start)-8;
      const x = 1028+68*cos(s.start)+vx*elapsed-34*elapsed*elapsed;
      const y = 334+63*sin(s.start)+vy*elapsed+161*elapsed*elapsed;
      const alpha = sin(Math.PI*age)*s.heat*(.75+.25*sin(t*18+s.start));
      const r = s.radius;
      glow(warm,x,y,r*7,r*7,alpha*.87);
      ctx.globalAlpha=alpha;
      ctx.strokeStyle='#ffc574';
      ctx.lineWidth=r;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x-vx*.02,y-(vy+322*elapsed)*.02);
      ctx.stroke();
    }
    ctx.restore();
  }

  function deck(t) {
    ctx.save();
    cloud(t,705,981,253,43,.31,8);
    cloud(t,756,692,167,65,.18,10);
    cloud(t,879,1526,264,91,.097,22);
    ctx.globalCompositeOperation='lighter';
    for (const [x,y,size] of [[660,859,1],[1439,859,1],[1031,812,.38],[474,747,.47],[1555,747,.47]]) {
      const glowSize=1+.18*sin(t*2.61+x)+.11*sin(t*6.12+y);
      glow(warm,x,y,97*glowSize*size,77*glowSize*size,.48);
      glow(hot,x,y,105*size,2.8*size,glowSize*.33);
    }
    for (const [x,r] of [[657,23],[1031,61],[1446,24]]) {
      const pulse = .5+.5*sin((x===1031?2.42:2.61)*t);
      glow(warm,x,1028,r*2.1,136,.08+.22*pulse);
      for (let i=0;i<24;i++) {
        const u = i/24;
        const phase = x+i*11.3;
        const drift = cos(phase+t*3)*4+sin(phase)*r*u*.65;
        const y = 938+132*u+2*sin(phase+t*4.7);
        const shimmer = .5+.5*sin(phase+t*5.63);
        glow(hot,x+drift,y,(.26+shimmer)*r*(.52+u),.87+1.73*u,shimmer*(.12+.25*pulse));
      }
    }
    for (const p of impacts) {
      const age = wrap(t/p.life+p.offset);
      const n = Math.floor(t/p.life+p.offset);
      const distance = wrap(p.y+.43*n);
      const y = 926+145*distance;
      const x = 1031+(wrap(p.x+.37*n)-.5)*(835+776*distance);
      if (x<left || x>right || (abs(x-1031)<22 && y<935)) continue;
      const r = (.12+age)*(12+distance*22);
      ctx.globalAlpha = (1-age)*.37;
      ctx.strokeStyle = abs(x-1031)<64 ? '#ffaa5a' : '#9cc8d1';
      ctx.lineWidth=1.04;
      ctx.beginPath();
      ctx.ellipse(x,y,r,r*.15,0,0,tau);
      if (age<.24) {
        ctx.moveTo(x-3,y-1);
        ctx.lineTo(x-9*age,y-sin(age*13)*6);
        ctx.moveTo(x+1,y-1);
        ctx.lineTo(x+19*age,y-sin(age*13)*4);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function downpour(t) {
    ctx.save();
    ctx.strokeStyle='#d4f4ff';
    for (const layer of rain) {
      const gust = sin(t*.69+layer.width);
      ctx.globalAlpha=layer.alpha;
      ctx.lineWidth=layer.width;
      ctx.beginPath();
      for (const p of layer.drops) {
        const span = right-left+280;
        const x = left-140 + wrap(p.x - p.v*(.145*t-.025*gust)/span)*span+mouseX*32*layer.width;
        const y = wrap(p.y+t*p.v/1260)*1260-87+mouseY*18*layer.width;
        ctx.moveTo(x,y);
        ctx.lineTo(x-p.len*(.145-.017*cos(t*.69+layer.width)),y+p.len);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function update(time, dt=1/60, x=0, y=0) {
    if (reduced.matches) {
      if (!still) {
        mouseX=mouseY=0;
        if(pilotCover) pilot(0,false);
        else background(0);
      }
      still = true;
      return;
    }
    still = false;
    const easing = 1-exp(-Math.max(0,dt)*3.9);
    mouseX = mix(mouseX,Math.max(-1, Math.min(1,x)),easing);
    mouseY = mix(mouseY,Math.max(-1, Math.min(1,y)),easing);
    if(pilotCover) return pilot(time,true);
    background(time);
    weather(time);
    reactor(time);
    deck(time);
    downpour(time);
  }
  function resize() {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.8, Math.sqrt(3136000/(w*h)));
    canvas.width = Math.max(1,Math.round(w*ratio));
    canvas.height = Math.max(1,Math.round(h*ratio));
    aspect = canvas.width/canvas.height;
    still=false;
    update(0,0);
  }
  resize();
  function switchCover(value) {
    pilotCover=value;
    still=false;
    update(0,0);
  }
  return {update,resize,switchCover};
}
