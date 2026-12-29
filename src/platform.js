// Bounds include the existing deck center so mission start and objective
// coordinates keep their established world positions.
export const DECK = Object.freeze({
  minX: -22.5, maxX: 22.5, minZ: -30, maxZ: 28, width: 45, depth: 58,
});

export const COVER = [
  [-8, 10, 4.4, 2.3, 2.3],
  [8, 10, 4.4, 2.3, 2.3],
  [-9, -5, 4.6, 2.6, 2.5],
  [9, -5, 4.6, 2.6, 2.5],
  [-14, 3, 2, 3, 1.35],
  [14, 3, 2, 3, 1.35],
  // Outer service lanes add cover without touching the original routes.
  [-19.35, 18.2, 3.45, 2.25, 2.15],
  [19.35, 18.2, 3.45, 2.25, 2.15],
  [-19.55, -18.6, 3.65, 2.35, 2.2],
  [19.55, -18.6, 3.65, 2.35, 2.2],
  [-15.8, 25.0, 2.15, 3.05, 1.35],
  [15.8, 25.0, 2.15, 3.05, 1.35],
];
const {minX: DECK_MIN_X, maxX: DECK_MAX_X, minZ: DECK_MIN_Z, maxZ: DECK_MAX_Z, width: DECK_WIDTH, depth: DECK_DEPTH} = DECK;
const DECK_CENTER_Z = (DECK_MIN_Z + DECK_MAX_Z) / 2;
const DECK_HALF_WIDTH = DECK_WIDTH / 2;
const DECK_HALF_DEPTH = DECK_DEPTH / 2;

const tau = 2 * Math.PI;
const sides = [-1, 1];

function surface(width, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function texture(THREE, context, color = true) {
  const map = new THREE.CanvasTexture(context.canvas);
  if (color) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Layer different grain sizes to break up specular highlights and wear the paint.
function weathering(random) {
  const field = surface(512);
  field.fillStyle = '#808080';
  field.fillRect(0, 0, 512, 512);
  for (const size of [10, 25, 72, 190, 512]) {
    const layer = surface(size);
    const data = layer.createImageData(size, size);
    for (let i = 0; i < data.data.length; i += 4) {
      data.data[i] = data.data[i + 1] = data.data[i + 2] = random() * 255;
      data.data[i + 3] = 255;
    }
    layer.putImageData(data, 0, 0);
    field.globalAlpha = size < 50 ? 0.66 : 0.23;
    field.drawImage(layer.canvas, 0, 0, 512, 512);
  }
  return field.canvas;
}

function paintDeck(THREE, noise, random) {
  const ctx = surface(2048);
  // Canvas coordinates match the expanded world x and z, with the reactor at
  // the top. The former deck footprint remains intact inside the new lanes.
  ctx.setTransform(2048 / DECK_WIDTH, 0, 0, 2048 / DECK_DEPTH, 1024, 2048 * -DECK_MIN_Z / DECK_DEPTH);
  const rect = (color, x, z, width, depth) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, z, width, depth);
  };
  const arc = (color, radius, width, start = 0, end = tau) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 3, radius, start, end);
    ctx.stroke();
  };
  const paint = '#ee8a43';
  const chalk = '#d1d4c9';
  rect('#101c23', DECK_MIN_X, DECK_MIN_Z, DECK_WIDTH, DECK_DEPTH);
  rect('#17232b', -18, -24, 36, 46);
  // Reinforced perimeter plates make the added 4.5 m side and 6 m end lanes
  // read as welded service space instead of an empty texture border.
  rect('#263a43', DECK_MIN_X, DECK_MIN_Z, DECK_WIDTH, .54);
  rect('#263a43', DECK_MIN_X, DECK_MAX_Z - .54, DECK_WIDTH, .54);
  rect('#263a43', DECK_MIN_X, DECK_MIN_Z, .54, DECK_DEPTH);
  rect('#263a43', DECK_MAX_X - .54, DECK_MIN_Z, .54, DECK_DEPTH);
  for (const x of [-21.45, -19.75, 19.75, 21.45]) {
    rect('#1d3039', x - .055, DECK_MIN_Z + .7, .11, DECK_DEPTH - 1.4);
    for (let z = DECK_MIN_Z + 1.1; z < DECK_MAX_Z - .7; z += 2.35) {
      rect('#839497', x - .27, z, .54, .035);
    }
  }
  for (const z of [-28.85, -27.15, 25.15, 26.85]) {
    rect('#1d3039', DECK_MIN_X + .7, z - .055, DECK_WIDTH - 1.4, .11);
    for (let x = DECK_MIN_X + 1.1; x < DECK_MAX_X - .7; x += 2.35) {
      rect('#839497', x, z - .27, .035, .54);
    }
  }
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 15; col++) {
      const x = col * 2.4 - 18;
      const z = row * 4.6 - 24;
      const light = 61 + Math.round(random() * 13);
      rect('#879497', x + .025, z + .025, 2.35, 4.55);
      rect(`rgb(${light-10},${light+5},${light+14})`, x + .052, z + .052, 2.325, 4.525);
      ctx.lineWidth = .019;
      ctx.strokeStyle = '#182d3899';
      ctx.strokeRect(x + .14, z + .14, 2.12, 4.32);
      for (const dx of [.22, 2.18]) {
        for (const dz of [.23, 2.3, 4.37]) {
          rect('#839597', x + dx - .041, z + dz - .018, .082, .085);
          rect('#17242b', x + dx - .041, z + dz - .043, .082, .082);
        }
      }
      if ((col + row) % 4 === 1) {
        rect('#17242e', x + .69, z + .28, 1, .21);
        for (let j = 0; j < 10; j++) rect('#6c8188', x + .73 + j * .099, z + .29, .026, .19);
      }
    }
  }
  // Raised, bolted floor panels and an amber edge stripe detail the new
  // perimeter service lanes while keeping the central deck unchanged.
  for (const side of sides) {
    for (let z=DECK_MIN_Z+1.35;z<DECK_MAX_Z-1;z+=3.65) {
      rect('#263a43',side*18.11,z,.035,3.42);
      rect('#263a43',side*22.36,z,.035,3.42);
      for (const x of [side*18.72,side*21.72]) {
        rect('#273a43',x,z,.025,3.42);
        rect('#77868a',x+.23*side,z+.12,.065,.065);
        rect('#77868a',x+.23*side,z+3.19,.065,.065);
      }
    }
  }
  for (const z of [DECK_MIN_Z+.55,DECK_MIN_Z+4.1,DECK_MAX_Z-4.1,DECK_MAX_Z-.55]) {
    for (let x=DECK_MIN_X+1;x<DECK_MAX_X-.7;x+=3.45) {
      rect('#263a43',x,z,.025,.035);
      rect('#77868a',x+.12,z+.22,.065,.065);
      rect('#77868a',x+3.1,z+.22,.065,.065);
    }
  }
  // Recessed cable channels, safety stripes, position ticks, and maintenance zones.
  for (const side of sides) {
    ctx.save();
    ctx.scale(side, 1);
    rect('#2a3c45', 5.78, -24, .55, 46);
    rect('#11212a', 5.91, -24, .29, 46);
    rect('#8e9c9d', 6.25, -24, .035, 46);
    rect('#e5833d', 5.5, -24, .087, 46);
    rect('#89979b', 5.37, -24, .027, 46);
    rect('#283e49', 16.25, -24, 1.75, 46);
    rect(paint, 16.2, -24, .13, 46);
    for (let z = -24; z < 22; z += .23) rect('#556571', 5.93, z, .24, .046);
    for (let z = -24; z < 22; z += 1.15) {
      rect(chalk, 5.12, z, .19, .043);
      rect('#a6b1ad', 16.42, z, .41, .054);
    }
    for (const z of [-23.2, 20.9]) {
      rect('#172630', 0, z - .28, 17.9, .56);
      ctx.save();
      ctx.transform(1, 0, -.65, 1, 0, z);
      for (let x = .24; x < 18; x += .72) rect(paint, x, -.25, .35, .5);
      ctx.restore();
    }
    for (const [start, length] of [[-21.9, 19.7], [8.1, 11.2]]) {
      rect(chalk, 1.54, start, .11, length);
      rect(paint, 1.74, start, .045, length);
      for (let z = start; z < start + length - .3; z += 2.3) rect(chalk, 1.64, z, .25, .06);
    }
    ctx.restore();
  }
  // Open scupper channels follow the new perimeter. They stay flush with the
  // deck and leave the old center lanes and task approach lines untouched.
  for (const side of sides) {
    const x = side * 21.18;
    rect('#0b171d', x - .34, DECK_MIN_Z + .7, .68, DECK_DEPTH - 1.4);
    rect('#51646c', x - .05, DECK_MIN_Z + .72, .1, DECK_DEPTH - 1.44);
    for (let z = DECK_MIN_Z + 1.15; z < DECK_MAX_Z - .8; z += .78) {
      rect('#a06a3e', x - .37, z, .74, .052);
    }
  }
  for (const z of [DECK_MIN_Z + .82, DECK_MAX_Z - .82]) {
    rect('#0b171d', DECK_MIN_X + .7, z - .34, DECK_WIDTH - 1.4, .68);
    rect('#51646c', DECK_MIN_X + .72, z - .05, DECK_WIDTH - 1.44, .1);
    for (let x = DECK_MIN_X + 1.15; x < DECK_MAX_X - .8; x += .78) {
      rect('#a06a3e', x, z - .37, .052, .74);
    }
  }
  for (const z of [9.3, 10.15, 11, -11.5, -12.4]) {
    ctx.beginPath();
    ctx.moveTo(-.9, z + .43);
    ctx.lineTo(0, z);
    ctx.lineTo(.9, z + .43);
    ctx.strokeStyle = paint;
    ctx.lineWidth = .22;
    ctx.stroke();
  }
  for (const [x, z, width, depth] of COVER) {
    ctx.save();
    ctx.translate(x, z);
    for (const sx of sides) {
      for (const sz of sides) {
        const dx = sx * (width / 2 + .42);
        const dz = sz * (depth / 2 + .38);
        rect('#d3be90', dx, dz, -sx * .7, -.085 * sz);
        rect('#d3be90', dx, dz, -.085 * sx, -sz * .58);
      }
    }
    // Contact occlusion stays under the feet as the sun changes between sectors.
    for (const [blur, strength] of [[36,.38], [15,.55], [5,.83]]) {
      ctx.shadowColor = `rgba(3,10,18,${strength})`;
      ctx.shadowBlur = blur;
      rect('#061018', -width / 2 + .07, -depth / 2 + .07, width - .14, depth - .14);
    }
    ctx.restore();
  }
  arc('#14242e', 3.96, .48);
  arc('#899899', 4.16, .053);
  arc('#e6843b', 3.87, .18);
  arc(chalk, 3.53, .05);
  arc('#192c36', 2.05, .33);
  arc('#9ca8a8', 1.91, .06);
  for (let i = 0; i < 72; i++) {
    const angle = tau * i / 72;
    arc(i % 3 === 0 ? paint : '#a8b5b0', 3.33, i % 3 === 0 ? .23 : .092, angle, angle + .018);
    if (i % 9 === 0) arc(chalk, 2.14, .14, angle + .12, angle + .64);
  }
  // Pitted drains and flush inspection covers carry the scale at boot height.
  for (const s of sides) {
    for (const x of [s*3.55,s*12]) {
      for (let i=0; i<5; i++) {
        const z = -20.78+i*9.2 + (Math.abs(x)>10 ? 1.41 : 0);
        rect('#111c22',x-.82,z,1.64,.49);
        rect('#849094',x-.82,z+.49,1.64,.039);
        for (let j=-9;j<=9;j++) {
          rect('#51616a',x+j*.084-.023,z+.045,.047,.392);
          rect('#829196',x+j*.084-.023,z+.045,.014,.392);
        }
        rect('#34434a',x-.78,z+.226,1.56,.041);
        for (const side of sides) rect('#c9904f',x+.87*side,z+.051,.041,.39);
      }
    }
    for (let j=0;j<8;j++) {
      const x=s*15.36,z=-21.52+j*5.61;
      rect('#1a2931',x-.48,z-.46,.96,.92);
      rect('#6d8087',x-.45,z-.41,.9,.83);
      rect('#35424b',x-.4,z-.36,.8,.74);
      rect('#ac7339',x-.26,z-.2,.52,.061);
      rect('#14252c',x-.17,z-.06,.34,.16);
      for (const a of sides) for (const b of sides) rect('#a1aaac',x+.31*a-.03,z+.27*b-.03,.06,.06);
    }
  }
  // Interrupted rubber tracks, with a narrow darker contact edge on the turns.
  for (const s of sides) {
    for (let i=0;i<226;i++) {
      const z=i*.17-20;
      const x=s*1.1 + Math.sin(z*.26)*.14 + Math.max(0,-8-z)*.47;
      ctx.save();
      ctx.translate(x,z);
      ctx.rotate(z<-8 ? .43 : .03);
      ctx.globalAlpha=.065+.21*Math.max(0,Math.sin(z*.69)+.3);
      for (const sign of sides) {
        ctx.rotate(sign*.29);
        rect('#030c11',sign*.046,-.033,sign*.136,.08);
        ctx.rotate(-sign*.29);
      }
      ctx.restore();
    }
  }
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = .60;
  ctx.drawImage(noise, DECK_MIN_X, DECK_MIN_Z, DECK_WIDTH, DECK_DEPTH);
  ctx.globalAlpha = .40;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    ctx.drawImage(noise, DECK_MIN_X + i * 9, DECK_MIN_Z + j * 11.6, 9, 11.6);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 9000; i++) {
    const length = random() ** 5;
    rect(i % 5 ? '#102432' : '#cad3ce', random() * DECK_WIDTH + DECK_MIN_X, random() * DECK_DEPTH + DECK_MIN_Z, .009 + length * .18, .021 + random() * .035);
  }
  return ctx;
}

// The deck's light and stencil masks share an atlas. The red channel stores
// contact occlusion, green and blue carry the two pools of work light.
function deckMarkings(THREE) {
  const ctx=surface(768);
  ctx.setTransform(768/DECK_WIDTH,0,0,768/DECK_DEPTH,384,768*-DECK_MIN_Z/DECK_DEPTH);
  const map=texture(THREE,ctx,false);
  const decks=['LANDING','FREIGHT','COOLANT','ARRAY','TURBINE','REACTOR'];
  const ids=['H','02','03','04','05','06'];
  const paint = surface(512);
  const insignia=texture(THREE,paint,false);
  const drawPool=(x,z,w,d,color)=>{
    ctx.save();
    ctx.translate(x,z);
    ctx.scale(w,d);
    const spot = ctx.createRadialGradient(0,0,0,0,0,1);
    spot.addColorStop(0,color);
    spot.addColorStop(1,'#000');
    ctx.fillStyle=spot;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  };
  let previous=-1;
  function set(zone) {
    if (zone===previous) return;
    previous=zone;
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='#000';
    ctx.fillRect(DECK_MIN_X,DECK_MIN_Z,DECK_WIDTH,DECK_DEPTH);
    ctx.globalCompositeOperation='screen';
    for (const [x,z,w,d] of COVER) {
      for (const [margin,alpha] of [[1.3,.09],[.75,.18],[.39,.32],[.14,.48]]) {
        ctx.shadowColor=`rgba(255,0,0,${alpha})`;
        ctx.shadowBlur=margin*21;
        ctx.fillStyle='#f00';
        ctx.fillRect(x-w/2,z-d/2,w,d);
      }
      ctx.shadowColor='transparent';
      for (const side of sides) drawPool(x,z+side*d/2,w*.36,1.84,'#004500');
    }
    for (const s of sides) {
      for (let z=-21;z<=20;z+=4.6) drawPool(5.99*s,z,.85,1.52,'#00d100');
      for (let j=-1;j<=1;j++) {
        drawPool(17.75*s,j*11.4-1,2.54,2.1,'#0000ba');
        drawPool(j*8.88,s*22.8-1,2.54,2.1,'#0000ba');
      }
      if (zone===1) {
        for (const z of [-21,12]) drawPool(s*8,z,12.4,5.95,'#000072');
      } else if (zone===2 || zone===3) {
        for (let j=0;j<6;j++) drawPool(s*17.88,-23+8*j,7,5.1,'#00e700');
      } else if (zone===4) {
        for (let j=0;j<7;j++) {
          const z=-23.8+7.64*j;
          drawPool(s*6.84,z,11.12,5.27,'#00bf00');
          drawPool(s*6.84,z,7.45,3.52,'#0000b4');
          drawPool(s*17.9,z,4.55,2.18,'#00e100');
        }
      } else if (zone===5) {
        for (let j=0;j<4;j++) drawPool(s*18,-20+j*12,9.7,6.6,'#0000fc');
      }
      // Perimeter work lights mark the expanded service lanes without
      // changing the lighting pools used by the original objectives.
      for (let j=0;j<5;j++) {
        drawPool(s*21.05, -25.4 + j*12.2, 1.25, 3.7, '#006b7a');
      }
    }
    if (zone===5) drawPool(0,-23.7,16,21,'#0000fb');
    map.needsUpdate=true;

    paint.fillStyle='#000';
    paint.fillRect(0,0,512,512);
    paint.textAlign='center';
    paint.fillStyle='#fff';
    paint.font='900 260px Arial';
    paint.fillText(ids[zone],256,325,353);
    paint.font='bold 47px monospace';
    paint.fillText(decks[zone],256,396);
    for (const x of [94,370]) {
      paint.fillRect(x,367,48,7);
      paint.fillRect(x,385,48,7);
    }
    insignia.needsUpdate=true;
  }
  set(0);
  return {map,insignia,set};
}

// Bake tangent-space normals and roughness once. The green channel is linear,
// and all three maps share the same orientation and UV footprint.
function relief(THREE, w, h, heights, roughness) {
  const normals = surface(w, h);
  const vector = normals.createImageData(w,h);
  const mask = surface(w,h);
  const matte = mask.createImageData(w,h);
  for (let y = 0, i = 0; y < h; y++) {
    const above = y > 0 ? -w : (h - 1) * w;
    const below = y < h - 1 ? w : -(h - 1) * w;
    for (let x = 0; x < w; x++, i++) {
      const dx = heights[x ? i-1 : i+w-1] - heights[x < w-1 ? i+1 : i-w+1];
      const dy = heights[i+below] - heights[i+above];
      const scale = 127.5 / Math.sqrt(1 + dx*dx + dy*dy);
      const p = i * 4;
      vector.data[p] = 127.5 + scale * dx;
      vector.data[p+1] = 127.5 + scale * dy;
      vector.data[p+2] = 127.5 + scale;
      matte.data[p] = matte.data[p+1] = matte.data[p+2] = roughness[i];
      vector.data[p+3] = matte.data[p+3] = 255;
    }
  }
  normals.putImageData(vector,0,0);
  mask.putImageData(matte,0,0);
  return {normalMap: texture(THREE,normals,false), roughnessMap: texture(THREE,mask,false), roughness: 1};
}

function wetDeck(THREE, noise, random) {
  const paint = paintDeck(THREE, noise, random);
  const size = 1024;
  const sample = surface(size);
  sample.drawImage(paint.canvas, 0, 0, size, size);
  const color = sample.getImageData(0,0,size,size).data;
  const field = noise.getContext('2d').getImageData(0,0,512,512).data;
  const heights = new Float32Array(size * size);
  const roughness = new Uint8Array(size * size);
  const water = sample.createImageData(size,size);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const p = i * 4;
      const broad = field[((y & 511)*512 + (x & 511))*4];
      const fine = field[(((3*x+y) & 511)*512 + ((5*y-x) & 511))*4];
      const grain = random() - .5;
      const n = Math.min(1,Math.max(0,.5 + (broad-128)/155 + (fine-128)/360));
      const seam = color[p+1] < 48;
      const stripe = color[p] > 116 || color[p] > color[p+1] + 10;
      const pool = seam || stripe ? 0 : Math.min(1,Math.max(0,(n-.571)*9));
      const matte = seam || stripe ? 166 + 60*n : 89 + 71*(1-n);
      roughness[i] = matte * (1-pool) + pool * (23+35*(grain+.5));
      heights[i] = (seam ? -.31 : stripe ? .037 : 0) + (grain + .005*(fine-128)) * (.079 - .065*pool);
      water.data[p+1] = 16;
      water.data[p+2] = 22;
      water.data[p+3] = 61*pool;
    }
  }
  sample.putImageData(water,0,0);
  paint.resetTransform();
  paint.globalAlpha = 1;
  paint.drawImage(sample.canvas,0,0,2048,2048);
  // The puddles receive a second, planar reflection in lighting.js. Keep the
  // paint underneath dielectric so the sun cannot wash out the wet plating.
  return new THREE.MeshPhysicalMaterial({
    map: texture(THREE,paint), color: '#dae3e6', metalness: 0, specularIntensity: .115,
    ...relief(THREE,size,size,heights,roughness),
  });
}

// Salt blisters, chipped paint and streaks share their height and roughness
// cues with the colour map. The same steel is used on every sector's equipment.
function paintedSteel(THREE, noise, random, panel) {
  const ctx = panel || surface(512);
  const {width, height} = ctx.canvas;
  if (!panel) {
    ctx.fillStyle = '#e3e7e6';
    ctx.fillRect(0,0,width,height);
  }
  for (let i = 0; i < 210; i++) {
    const x = random()*width, y = random()*height;
    const length = 6 + random()**3*88;
    const w = .5 + random()**3*8;
    const streak = ctx.createLinearGradient(0,y,0,y+length);
    streak.addColorStop(0, i%3 ? '#40251644' : '#07131a50');
    streak.addColorStop(1, '#4f301000');
    ctx.fillStyle = streak;
    ctx.fillRect(x, y, w, length);
    for (let j = 0; j < 9; j++) {
      ctx.fillStyle = j%2 ? '#76361d8e' : '#3d292371';
      ctx.fillRect(x + (random()-.25)*w*3, y + (random()-.5)*w, 1 + random()*3.5, random()*2.5);
    }
  }
  for (let i = 0; i < 1060; i++) {
    const x = random()*width, y = random()*height;
    const length = random()**5*34 + 1;
    ctx.strokeStyle = i%3 ? '#fef3dc97' : '#1b252d88';
    ctx.lineWidth = .35 + random()*.85;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+length,y+(random()-.47)*length*.51);
    ctx.stroke();
  }
  // Add sparse, gravity-led wash marks and restrained fastener halos to the
  // shared atlas. Their sub-pixel scale keeps distant surfaces clean while
  // breaking up close highlights on pumps, gantries, crates and armor plates.
  for (let i = 0; i < 68; i++) {
    const x = random()*width, y = random()*height;
    const length = 5 + random()**2.4*38;
    const drift = (random()-.5)*7;
    const widthPx = .28 + random()*.78;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.bezierCurveTo(x+drift*.24,y+length*.32,x-drift*.18,y+length*.69,x+drift,y+length);
    ctx.lineWidth = widthPx*2.2;
    ctx.strokeStyle = i%4 ? '#2b302d37' : '#68452c40';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x-widthPx*.42,y+1);
    ctx.bezierCurveTo(x+drift*.12,y+length*.32,x+drift*.13,y+length*.66,x+drift-widthPx*.42,y+length*.88);
    ctx.lineWidth = Math.max(.22,widthPx*.42);
    ctx.strokeStyle = '#d8d2b349';
    ctx.stroke();
  }
  for (let i = 0; i < 94; i++) {
    const x = random()*width, y = random()*height;
    const r = .75 + random()*1.55;
    const start = random()*tau;
    ctx.beginPath();
    ctx.arc(x,y,r,start,start+Math.PI*(.55+random()*.75));
    ctx.lineWidth = .48+random()*.62;
    ctx.strokeStyle = i%3 ? '#161e2470' : '#6c50377b';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x+.14,y-.16,r*.61,start+.2,start+Math.PI*(.48+random()*.38));
    ctx.lineWidth = .32;
    ctx.strokeStyle = '#e8e0c574';
    ctx.stroke();
    ctx.fillStyle = '#18242b91';
    ctx.fillRect(x-.28,y-.24,.56,.48);
  }
  const pixels = ctx.getImageData(0,0,width,height);
  const field = noise.getContext('2d').getImageData(0,0,512,512).data;
  const heights = new Float32Array(width*height);
  const roughness = new Uint8Array(width*height);
  const color = pixels.data;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const p = i*4;
      const broad = field[((y & 511)*512 + (x & 511))*4];
      const streak = field[((y >> 2)*512 + ((x*2) & 511))*4];
      const grain = random() - .5;
      const rust = Math.max(0,(76-broad)/55) + Math.max(0,(56-streak)/116);
      const dust = .42*(broad-128) + .26*(streak-128) + grain * 28;
      color[p] += dust - 24*rust;
      color[p+1] += dust - 102*rust;
      color[p+2] += dust - 134*rust;
      heights[i] = grain*.14 - .23*rust + .0013*color[p+1];
      roughness[i] = Math.min(225, 143 + 31*grain - .38*(streak-128) + rust*65);
    }
  }
  ctx.putImageData(pixels,0,0);
  const material = new THREE.MeshStandardMaterial({
    map: texture(THREE,ctx), vertexColors: !panel, metalness: panel ? .22 : .39,
    ...relief(THREE,width,height,heights,roughness),
  });
  if (!panel) {
    for (const map of [material.map,material.roughnessMap,material.normalMap]) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 2;
    }
  }
  return material;
}

const consignments = [
  ['12','RESCUE / MED', '#ed763b','#e3e1cf','#a8aca1'],
  ['18','CARGO / EAST', '#efb54e','#c5ddd9','#819fa5'],
  ['34','POWER / GRID', '#ce5427','#ebe2c9','#b7a88a'],
  ['56','WATER / TANK', '#249d9c','#b8d5de','#7c98a9'],
  ['67','AIR / RESERVE', '#ffc852','#d4ccb9','#8c9696'],
  ['91','RELAY / AUX', '#36a6ab','#e8ded2','#a8afb4'],
];

function cargoDoor(ctx,random,[id,label,stripe,top,base]) {
  const body = ctx.createLinearGradient(0, 0, 0, 384);
  body.addColorStop(0, '#2f444d');
  body.addColorStop(.12, top);
  body.addColorStop(.82, base);
  body.addColorStop(1, '#33414b');
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, 768, 384);
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 258, 768, 69);
  ctx.fillRect(0, 245, 768, 7);
  ctx.fillStyle = '#223443';
  ctx.font = '900 148px Arial';
  ctx.fillText(id, 112, 198);
  ctx.font = 'bold 18px monospace';
  ctx.fillText(label, 117, 228);
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`TDF.${id}   /   MAX 4 800 KG`, 106, 67);
  ctx.fillStyle = '#15212b';
  ctx.fillRect(424, 82, 239, 152);
  ctx.fillRect(381,0,5,384);
  ctx.fillStyle = '#fcf2d5';
  ctx.fillRect(387,0,3,384);
  ctx.fillRect(527,47,128,24);
  ctx.fillStyle = '#24323e';
  for (let i = 0; i < 29; i++) ctx.fillRect(530+i*4.18,49,random()*3+.68,20);
  ctx.fillRect(61,269,107,45);
  ctx.fillStyle='#f4f4d5';
  ctx.font='bold 14px monospace';
  ctx.fillText('LIFT HERE',76,288);
  ctx.fillRect(76,296,75,5);
  for (const a of [85,279,716]) {
    const streak=ctx.createLinearGradient(a,0,a+55,0);
    streak.addColorStop(0,'#0d15231b');
    streak.addColorStop(.32,'#151c2300');
    streak.addColorStop(.48,'#0d152334');
    streak.addColorStop(.55,'#0d152300');
    streak.addColorStop(1,'#0d15231a');
    ctx.fillStyle=streak;
    ctx.fillRect(a,0,55,384);
  }
  ctx.fillStyle='#24323e';
  ctx.save();
  ctx.transform(1, 0, -.58, 1, 0, 0);
  for (let i = 0; i < 6; i++) ctx.fillRect(580 + i * 41, 258, 20, 69);
  ctx.restore();
  ctx.strokeStyle = '#313c3e';
  ctx.lineWidth = 2;
  for (const x of [18,395]) ctx.strokeRect(x,19,354,342);
  for (const x of [36,351,414,730]) {
    for (const y of [33,116,245,345]) {
      ctx.fillStyle = '#63372054';
      ctx.fillRect(x-4,y,9,7 + random()*22);
      for (const [r,offset,finish] of [[8,1,'#e8e8d8'],[7,-1,'#172530'],[4,0,'#81817b']]) {
        ctx.fillStyle = finish;
        ctx.beginPath();
        ctx.arc(x,y+offset,r,0,tau);
        ctx.fill();
      }
    }
  }
}

// Give both doors of every crate their own manifest while keeping all twelve
// faces in a single metal batch, including the shadow and reflection passes.
function cargoPanel(THREE,noise,random) {
  const atlas=surface(1536,512);
  for (const [i,manifest] of consignments.entries()) {
    atlas.setTransform(2/3,0,0,2/3,(i%3)*512,Math.floor(i/3)*256);
    cargoDoor(atlas,random,manifest);
  }
  atlas.resetTransform();
  return paintedSteel(THREE,noise,random,atlas);
}

export function createPlatform(THREE, mergeGeometries, scene) {
  scene.background = new THREE.Color('#879ca6');
  scene.fog = new THREE.Fog('#94abb7', 38, 140);
  let seed = 4242;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const noise = weathering(random);
  const dark = '#19242c', graphite = '#3b505b', steel = '#89989b', ivory = '#e1dfce', orange = '#eb7226';
  const gunmetal = '#526773', black = '#0d1519', brass = '#b78253', redOxide = '#8e3b20';
  const metal = paintedSteel(THREE, noise, random);
  const amber = new THREE.MeshBasicMaterial({ color: '#ffa349', fog: false, toneMapped: false });
  const cyan = new THREE.MeshBasicMaterial({ color: '#a3edff', toneMapped: false });
  const cargo = cargoPanel(THREE, noise, random);
  const cargoShapes = consignments.map((entry,i)=>{
    const shape=new THREE.BoxGeometry();
    const uv=shape.attributes.uv;
    for (let j=0;j<uv.count;j++) {
      const u=(.006+.988*uv.getX(j) + i%3)/3;
      const v=(.012+.976*uv.getY(j) + 1-Math.floor(i/3))/2;
      uv.setXY(j,u,v);
    }
    return shape;
  });
  const batches = new Map();
  const beacons = [], searchlights = [], spray = [], piers = [];
  // Keep the skyline in separate batches so each location only draws the
  // structures that surround it, including in shadows and reflections.
  const reactor = [], cranes = [], horizon = [];
  let section;
  function lamp(point, size, color = '#ff8a36', pulse = 0) {
    const bank = section===reactor ? 1 : section===cranes ? 2 : 0;
    beacons.push({point,size,color,pulse,bank});
  }
  function searchlight(point, direction) {
    searchlights.push({point,direction});
    lamp(point,6.8,'#c6efff');
  }
  const unit = new THREE.BoxGeometry();
  const rod = new THREE.CylinderGeometry(1, 1, 1, 12);
  const profileCache = new Map();
  const rigFrame = new THREE.Matrix4();
  const quarter = Math.PI / 2;
  const tr = new THREE.Object3D();
  const forward = new THREE.Vector3(0, 0, 1);
  const tint = new THREE.Color();
  function add(geometry, finish, pos, scale, rotation = [0, 0, 0]) {
    const material = typeof finish === 'string' ? metal : finish;
    const geo = geometry.clone();
    tr.position.set(...pos);
    tr.scale.set(...scale);
    if (rotation.isQuaternion) tr.quaternion.copy(rotation);
    else tr.rotation.set(...rotation);
    tr.updateMatrix();
    if (material === metal) {
      tint.set(finish);
      const {normal, uv, position} = geo.attributes;
      const colors = new Float32Array(position.count * 3);
      const [w,h,d] = scale;
      // Maintain the grain scale across panels, columns and thin truss members.
      for (let i = 0; i < position.count; i++) {
        const u = geometry === rod ? tau*w : Math.abs(normal.getX(i)) > .9 ? d : w;
        const v = Math.abs(normal.getY(i)) > .9 ? d : h;
        uv.setXY(i, uv.getX(i)*u*.39 + pos[0]*.13, uv.getY(i)*v*.39 + pos[2]*.17);
        const shade = geometry === unit || geometry === rod ? (.94+.27*position.getY(i)) : 1;
        colors[i*3] = tint.r * shade;
        colors[i*3+1] = tint.g * shade;
        colors[i*3+2] = tint.b * shade;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    geo.applyMatrix4(tr.matrix.premultiply(rigFrame));
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geo);
  }
  function box(finish, position, size, rotation) {
    add(unit, finish, position, size, rotation);
  }
  function cylinder(finish, position, radius, height, rotation) {
    add(rod, finish, position, [radius, height, radius], rotation);
  }
  // Octagonal plate with a formed lip. Reuse the profile at matching sizes.
  function casing(finish, position, size, cut, rotation) {
    const id = [...size,cut].join('/');
    let profile = profileCache.get(id);
    if (!profile) {
      const edge = Math.min(cut*.25, size[2]*.24, .08);
      const w = size[0]/2 - edge, h = size[1]/2 - edge;
      const c = Math.min(cut,w*.8,h*.8);
      const path = new THREE.Shape();
      path.moveTo(w-c,h);
      for (const [x,y] of [[w,h-c],[w,-h+c],[w-c,-h],[-w+c,-h],[-w,-h+c],[-w,h-c],[-w+c,h]]) path.lineTo(x,y);
      path.closePath();
      const depth = size[2]-edge*2;
      profile = new THREE.ExtrudeGeometry(path,{depth, bevelSegments:1, bevelThickness:edge, bevelSize:edge});
      profile.translate(0,0,-depth/2);
      profile.setIndex(Array.from({length:profile.attributes.position.count}, (_,i)=>i));
      profileCache.set(id,profile);
    }
    add(profile,finish,position,[1,1,1],rotation);
  }
  function beam(finish, start, end, width, height = width) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const axis = b.clone().sub(a);
    const length = axis.length();
    const angle = new THREE.Quaternion().setFromUnitVectors(forward, axis.normalize());
    box(finish, a.lerp(b, .5).toArray(), [width, height, length], angle);
  }
  function flushBatches(castShadow, receiveShadow=castShadow) {
    for (const [material, parts] of batches) {
      const combined = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      const mesh = new THREE.Mesh(combined, material);
      mesh.castShadow = castShadow && material.isMeshStandardMaterial === true;
      mesh.receiveShadow = receiveShadow && material.isMeshStandardMaterial === true;
      section?.push(mesh);
      scene.add(mesh);
    }
    batches.clear();
  }

  const deck = new THREE.Mesh(new THREE.PlaneGeometry(DECK_WIDTH, DECK_DEPTH), wetDeck(THREE, noise, random));
  deck.rotation.x = -Math.PI / 2;
  deck.position.z = DECK_CENTER_Z;
  deck.receiveShadow = true;
  scene.add(deck);
  box(dark, [0, -1.03, DECK_CENTER_Z], [DECK_WIDTH, 2, DECK_DEPTH]);
  // The walking surface remains a single plane. Welded edge girders, drain
  // scuppers and their gussets sit below it or outside the playable rim.
  for (const s of sides) {
    box(gunmetal,[s*(DECK_HALF_WIDTH+.035),-.38,DECK_CENTER_Z],[.11,.62,DECK_DEPTH-.08]);
    box(steel,[s*(DECK_HALF_WIDTH+.085),-.13,DECK_CENTER_Z],[.16,.085,DECK_DEPTH-.06]);
    box(graphite,[s*(DECK_HALF_WIDTH+.1),-1.74,DECK_CENTER_Z],[.22,.19,DECK_DEPTH-.06]);
    for(let j=0;j<15;j++) {
      const z=DECK_MIN_Z+1.95+j*4.0;
      box(black,[s*(DECK_HALF_WIDTH+.102),-.42,z],[.022,.18,.91]);
      box(steel,[s*(DECK_HALF_WIDTH+.12),-.55,z],[.077,.048,1.08]);
      box(gunmetal,[s*(DECK_HALF_WIDTH+.12),-1.04,z+1.45],[.2,1.37,.12]);
      beam(graphite,[s*(DECK_HALF_WIDTH+.12),-.28,z+1.45],[s*(DECK_HALF_WIDTH+.12),-1.63,z+2.53],.09,.1);
      box(redOxide,[s*(DECK_HALF_WIDTH+.18),-1.05,z+1.45],[.068,.29,.27]);
    }
  }
  for (const side of sides) {
    for (let z = -21; z <= 20; z += 4.6) {
      box(dark, [side * 5.99, .009, z], [.4, .025, 1.3]);
      box(cyan, [side * 5.99, .025, z], [.105, .014, .94]);
    }
    box(steel, [side * (DECK_HALF_WIDTH-.22), .08, DECK_CENTER_Z], [.34, .24, DECK_DEPTH]);
    box(orange, [side * (DECK_HALF_WIDTH-.22), .98, DECK_CENTER_Z], [.09, .08, DECK_DEPTH-.2]);
    box(steel, [side * (DECK_HALF_WIDTH-.22), .58, DECK_CENTER_Z], [.06, .056, DECK_DEPTH-.2]);
    const zEnd = DECK_CENTER_Z + DECK_HALF_DEPTH * side;
    box(steel, [0, .08, zEnd], [DECK_WIDTH-.44, .24, .36]);
    box(orange, [0, .98, zEnd], [DECK_WIDTH-.44, .08, .09]);
    box(steel, [0, .58, zEnd], [DECK_WIDTH-.44, .056, .06]);
    for (let i = -8; i <= 8; i++) {
      for (const [x, z] of [[side * (DECK_HALF_WIDTH-.22), i * 3.55 + DECK_CENTER_Z], [i * 2.62, zEnd]]) {
        box(graphite, [x, .47, z], [.15, 1.09, .15]);
        box(i % 3 ? ivory : dark, [x, 1.04, z], [.16, .085, .16]);
        if (i%3===0 && Math.abs(i)<8) {
          cylinder(black,[x,1.09,z],.134,.098);
          cylinder(amber,[x,1.19,z],.097,.143);
          cylinder(graphite,[x,1.28,z],.114,.039);
          lamp([x,1.19,z],1.64);
        }
      }
    }
    for (let i=-2; i<=2; i++) {
      spray.push([side*(DECK_HALF_WIDTH+2.1),-1.66,i*11.5+DECK_CENTER_Z]);
      if (side<0) spray.push([i*9.2,-1.66,DECK_MIN_Z-.6]);
    }
  }
  // Two new outer maintenance landings are built flush with the widened end
  // lanes. Their exposed frames, drain grates and service cabinets add scale
  // while leaving the existing central task routes clear.
  for (const side of sides) {
    const x=side*19.72, z=25.35;
    box(graphite,[x,-.67,z],[4.48,1.18,4.54]);
    box(dark,[x,-.035,z],[4.16,.09,4.27]);
    box(steel,[x,.018,z],[3.96,.035,4.06]);
    for (const t of sides) {
      box(orange,[x+t*1.93,.044,z],[.09,.035,3.94]);
      box(steel,[x+t*1.82,.09,z],[.055,.08,3.88]);
      const cabinetX=x+t*1.16;
      box(gunmetal,[cabinetX,.67,z-side*.54],[.86,1.24,1.18]);
      box(black,[cabinetX,.74,z-side*1.15],[.66,.64,.035]);
      box(cyan,[cabinetX,.84,z-side*1.18],[.43,.055,.025]);
      for (let j=0;j<5;j++) box(steel,[cabinetX,.48+j*.095,z-side*1.2],[.48,.033,.026]);
      cylinder(amber,[cabinetX,1.38,z-side*.58],.11,.12);
      lamp([cabinetX,1.43,z-side*.58],1.4,'#ff9a43');
    }
    for (let j=-2;j<=2;j++) {
      box(gunmetal,[x+j*.67,.075,z+side*1.43],[.48,.045,.48]);
      for (const t of sides) cylinder(steel,[x+j*.67+t*.16,.105,z+side*1.43],.038,.025);
    }
    box(orange,[x,.119,z-side*1.89],[1.7,.032,.12]);
    box(ivory,[x,.122,z-side*1.72],[.92,.028,.12]);
  }
  for (const [i,[x, z, w, d, h]] of COVER.entries()) {
    const cargoIndex=i%consignments.length;
    const stripe=consignments[cargoIndex][2];
    const frontWidth = w-.64, panelHeight = h-.64;
    casing(dark, [x,h/2,z], [w-.15,h-.12,d-.24], .22);
    casing(steel, [x,h-.135,z], [w-.26,.235,d-.18], .11);
    casing(graphite, [x,.19,z], [w-.12,.31,d-.14], .11);
    for (let j = -2; j <= 2; j++) box(gunmetal, [x,h-.016,z+d*j*.146], [w-.64,.031,.155]);
    for (const s of sides) {
      const face = z + s*d/2;
      const edge = x + s*w/2;
      const ventX = x + s * frontWidth * .208;
      casing(black, [x, h/2, face-s*.105], [w-.49,h-.48,.096], .14);
      add(cargoShapes[cargoIndex],cargo,[x, h/2, face-s*.069], [frontWidth, panelHeight, .044]);
      lamp([x,h-.205,face+s*.023],1.14,'#84ddf8');
      for (let i = -2; i <= 2; i++) {
        const y = h/2 + panelHeight*(.09+i*.073);
        box(i === 2 ? steel : gunmetal, [ventX,y,face-s*.033], [frontWidth*.298,panelHeight*.036,.055], [s*.4,0,0]);
      }
      box(gunmetal, [x,.251,face-s*.08], [w-.36,.154,.148]);
      box(dark, [x,h-.21,face-s*.067], [w-.38,.13,.124]);
      box(cyan, [x,h-.205,face-s*.012], [w*.14,.038,.026]);
      box(dark,[x,h/2,face-s*.047],[.078,panelHeight,.036]);
      for (const t of sides) {
        const handleX = x+t*frontWidth*.084;
        box(graphite,[handleX,h*.55,face-s*.031],[.103,panelHeight*.26,.042]);
        box(steel,[handleX,h*.55,face-s*.012],[.04,panelHeight*.187,.024]);
        for (const sign of sides) box(black,[handleX,h*.55+sign*panelHeight*.1,face-s*.019],[.081,.052,.035]);
        // Independent hinge barrels and a captive cam hold each door shut.
        const hingeX=x+t*(frontWidth*.5-.055);
        for(const y of [h*.32,h*.67]) {
          cylinder(gunmetal,[hingeX,y,face-s*.031],.037,.177);
          cylinder(steel,[hingeX,y+.067,face-s*.031],.043,.024);
          box(steel,[hingeX-t*.055,y,face-s*.026],[.119,.063,.033]);
        }
        box(black,[handleX,h*.443,face-s*.014],[.173,.066,.025]);
        box(brass,[handleX+t*.029,h*.443,face-s*.004],[.083,.036,.018]);
      }
      for (const f of sides) {
        const sx = x + f*(w/2-.161);
        const sz = face-s*.165;
        casing(graphite, [sx,h/2,sz], [.295,h-.04,.285], .105);
        casing(stripe, [sx,h*.72,sz], [.308,h*.18,.307], .05);
        box(black,[sx,h*.73,face-s*.008],[.168,h*.074,.019]);
        for (const a of sides) box(ivory,[sx+.041*a,h*.729,face+s*.002],[.022,h*.063,.009],[0,0,-.46]);
        box(gunmetal, [sx,h*.437,face-s*.025], [.19,h*.31,.05]);
        box(black, [sx,h*.437,face-s*.009], [.071,h*.22,.022]);
        for (const y of [.16,h-.16]) {
          casing(gunmetal,[sx,y,sz],[.322,.32,.33],.056);
          cylinder(black,[sx,y,face],.085,.01,[quarter,0,0]);
          cylinder(steel,[sx,y,face+s*.004],.052,.019,[quarter,0,0]);
        }
        box(black,[x + f*frontWidth*.28,.22,face-s*.01],[w*.107,.115,.021]);
        for (const y of [h*.28,h*.70]) box(steel,[sx-f*.18,y,face-s*.037],[.123,.09,.073]);
      }
      // Corrugated end doors and diagonal closing bars are visible when strafing.
      casing(dark,[edge-s*.086,h/2,z],[d-.38,h-.28,.1],.16,[0,quarter,0]);
      casing(gunmetal,[edge-s*.066,h/2,z],[d-.54,h-.49,.08],.115,[0,quarter,0]);
      for (let j = -2; j <= 2; j++) {
        const sz = z + j*(d-.91)/4;
        box(graphite,[edge-s*.026,h/2,sz],[.038,h-.64,.108]);
        box(steel,[edge-s*.008,h/2,sz+.043],[.018,h-.64,.019]);
      }
      box(stripe,[edge-s*.021,h*.675,z],[.038,h*.102,d-.55]);
      for (const t of sides) {
        const xEnd=edge+s*.018;
        const zEnd=z+t*(d*.5-.47);
        box(black,[xEnd,h*.72,zEnd],[.056,.28,.123]);
        box(steel,[xEnd+s*.03,h*.72,zEnd],[.032,.14,.104]);
        box(brass,[xEnd+s*.046,h*.695,zEnd],[.021,.054,.082]);
      }
      for (const t of sides) {
        const sz = z + t*(d*.5-.28);
        beam(gunmetal,[edge-s*.025,.23,sz],[edge-s*.025,h*.6,z],.052,.119);
        box(steel,[edge-s*.039,h*.5,sz],[.074,h-.35,.094]);
        for (const y of [.27,h-.27]) box(black,[edge-s*.035,y,sz],[.072,.13,.16]);
      }
      casing(black,[edge-s*.012,h*.74,z],[.55,.277,.045],.05,[0,quarter,0]);
      for (let j = -1; j <= 1; j++) box(j===1 ? cyan : steel,[edge+s*.012,h*.74+j*.065,z],[.013,.024,.393]);
    }
    // Flush roof hatch, lift recess and retained fasteners stay inside COVER.
    casing(black,[x,h-.018,z],[w*.26,d*.42,.012],.062,[quarter,0,0]);
    box(graphite,[x,h-.007,z],[w*.24,.012,d*.38]);
    box(black,[x,h-.003,z],[w*.077,.01,.076]);
    for(const sx of sides)for(const sz of sides) {
      box(steel,[x+sx*w*.099,h-.002,z+sz*d*.146],[.054,.008,.054]);
    }
  }
  for (const shape of cargoShapes) shape.dispose();
  flushBatches(true);

  // Reactor body, segmented cast shell, internal orange coils and a hollow aperture.
  section = reactor;
  const ringY = 13, ringZ = -44;
  function ring(finish, radius, tube, depth) {
    const geo = new THREE.TorusGeometry(radius, tube, tube > 1 ? 8 : 5, 96);
    add(geo, finish, [0, ringY, ringZ + depth], [1, 1, 1]);
    geo.dispose();
  }
  ring(dark, 15.2, 1.65, -.56);
  ring(graphite, 14.34, 1.05, .93);
  ring(steel, 13.5, .22, 1.40);
  ring(amber, 13.56, .139, 1.60);
  ring(amber, 13.28, .064, .43);
  ring(brass, 16.92, .17, .8);
  ring(gunmetal, 16.43, .13, 1.84);
  ring(orange, 14.56, .096, 1.99);
  ring(steel, 13.93, .075, 2.01);
  for (let i = 0; i < 56; i++) {
    const theta = i * tau / 56;
    const cos = Math.cos(theta), sin = Math.sin(theta);
    const point = (r,depth,shift=0) => [r*cos-shift*sin, ringY+r*sin+shift*cos, ringZ+depth];
    const block = (finish,r,depth,w,h,d,shift=0) => {
      box(finish,point(r,depth,shift),[w,h,d],[0,0,theta]);
    };
    block(i%7 === 0 ? orange : gunmetal,15.67,.93,1.81,1.60,1.55);
    block(dark,15.86,1.74,1.23,1.11,.26);
    block(i%7 === 0 ? ivory : brass,15.16,1.92,.42,.81,.23);
    block(amber,14.20,2.01,.26,i%7 ? 1.26 : .63,.09);
    block(i%2 ? steel : graphite,16.37,1.97,1.29,.74,.28);
    block(black,16.56,2.13,.46,.54,.096);
    block(i%4 ? steel : orange,16.54,2.19,.26,.35,.1);
    block(graphite,14.92,2.05,1.06,.157,.36,.68);
    if (i%2) beam(steel,point(15.8,1.55,-.65),point(17.21,.92,.8),.1);
    if (i % 7 === 0) {
      casing(dark,point(16.53,.29),[3.8,3.4,3.72],.58,[0,0,theta]);
      casing(gunmetal,point(16.61,2.18),[3.51,2.48,.83],.51,[0,0,theta]);
      for (const shift of sides) {
        block(orange,16.72,2.66,2.25,.18,.21,shift*1.04);
        block(steel,16.4,1.49,2.56,.21,1.92,shift*1.56);
        block(black,18,1.87,.55,.69,1.43,shift*.56);
      }
      cylinder(black,point(16.59,2.64),.92,.31,[quarter,0,0]);
      cylinder(steel,point(16.59,2.84),.77,.21,[quarter,0,0]);
      cylinder(dark,point(16.59,2.94),.57,.28,[quarter,0,0]);
      cylinder(amber,point(16.59,3.1),.3,.12,[quarter,0,0]);
      block(amber,15.21,2.66,.16,1.16,.11);
    }
  }
  const glowCtx = surface(512);
  const glow = glowCtx.createRadialGradient(256, 256, 0, 256, 256, 256);
  for (const [stop, opacity] of [[0,0],[.48,0],[.60,.10],[.652,.31],[.675,.73],[.695,.42],[.722,.52],[.75,.15],[.87,0],[1,0]]) {
    glow.addColorStop(stop, `rgba(255,103,27,${opacity})`);
  }
  glowCtx.fillStyle = glow;
  glowCtx.fillRect(0, 0, 512, 512);
  const halo = new THREE.MeshBasicMaterial({ map: texture(THREE, glowCtx), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped:false });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), halo);
  aura.position.set(0, ringY, ringZ + 2.15);
  reactor.push(aura);
  scene.add(aura);

  function railing(x,y,z,length,posts) {
    for (let i = 0; i <= posts; i++) box(gunmetal,[x+length*(i/posts-.5),y+.44,z],[.066,.88,.075]);
    box(steel,[x,y+.4,z],[length,.053,.056]);
    box(orange,[x,y+.865,z],[length,.062,.065]);
  }
  function crane(s,x,z) {
    // The pedestal and slew bearing sit on separate, serviceable landings.
    box(dark,[x,-.83,z],[10,4,11]);
    casing(gunmetal,[x,1.08,z],[10.4,.55,11.3],.19);
    railing(x,1.34,z+5.5,10,7);
    cylinder(steel,[x,1.74,z],2.45,.85);
    cylinder(black,[x,2.06,z],2.5,.14);
    for(let i=0;i<24;i++) {
      const a=i*tau/24;
      box(gunmetal,[x+2.47*Math.cos(a),2.1,z+2.47*Math.sin(a)],[.2,.12,.23],[0,-a,0]);
      if(i%3===0)cylinder(steel,[x+2.26*Math.cos(a),2.21,z+2.26*Math.sin(a)],.07,.067);
    }
    for(const t of sides) {
      box(graphite,[x+t*2.9,1.49,z+1.05],[1.15,.31,1.64]);
      cylinder(gunmetal,[x+t*2.9,1.91,z+1.05],.43,.69);
      cylinder(steel,[x+t*2.9,2.3,z+1.05],.47,.14);
      cylinder(brass,[x+t*2.9,2.48,z+1.05],.2,.24);
      beam(black,[x+t*2.9,1.75,z+.42],[x+t*1.69,1.87,z+.42],.11);
    }
    cylinder(graphite,[x,6.11,z],1.58,9.6);
    for (const [y,r,height,paint] of [[2.16,1.98,.3,dark],[3,1.68,.13,steel],[4.9,1.67,.18,dark],
      [5.27,1.61,.62,orange],[6.05,2.22,.27,gunmetal],[8.96,1.7,.18,brass],[9.67,1.88,.62,gunmetal],
      [10.08,2.09,.24,orange],[10.26,2.32,.22,black],[10.68,2.64,.61,graphite]]) {
      cylinder(paint,[x,y,z],r,height);
    }
    for (let i = 0; i < 12; i++) {
      const a = tau*i/12;
      const at = (r,y) => [x+Math.cos(a)*r, y, z+Math.sin(a)*r];
      beam(gunmetal,at(2.28,2.06),at(1.58,3.87),.16);
      beam(gunmetal,at(1.5,8.32),at(2.47,10.41),.18);
      box(steel,at(2.12,6.63),[.056,1,.062]);
      beam(orange,at(2.12,7.1),[x+2.12*Math.cos(a+tau/12),7.1,z+2.12*Math.sin(a+tau/12)],.058);
    }
    for (const t of sides) {
      box(steel,[x+t*.31,5.99,z+1.83],[.083,9.32,.09]);
      cylinder(t>0 ? brass : gunmetal,[x-s*1.65,5.91,z+t*.28],.163,9.36);
      for (let k = 0; k < 5; k++) cylinder(dark,[x-s*1.65,2.13+k*1.75,z+t*.28],.192,.126);
    }
    for (let k = 0; k < 23; k++) box(gunmetal,[x,1.62+k*.38,z+1.83],[.67,.071,.073]);

    // Open maintenance gallery, winch drums, stacked ballast and glazed cab.
    casing(graphite,[x+s*1.65,11.26,z],[10.4,.81,4.81],.35);
    casing(orange,[x+s*1.61,11.77,z],[9.71,.46,4.38],.19);
    casing(redOxide,[x+s*2,12.46,z],[4.3,1.35,3.14],.26);
    for (let i = 0; i < 4; i++) {
      casing(i===3 ? steel : graphite,[x+s*5.58,11.72+i*.52,z],[2.88,.48,4.17],.15);
      box(dark,[x+s*(.56+i*.83),12.4,z+1.61],[.63,.61,.1]);
      for (let j = 0; j < 3; j++) box(steel,[x+s*(.56+i*.83),12.19+j*.2,z+1.69],[.52,.067,.11]);
    }
    railing(x+s*3.37,11.73,z+2.34,6.74,8);
    for (const t of sides) {
      cylinder(black,[x+s*(1.8+t*.8),13.44,z],.56,2.05,[quarter,0,0]);
      cylinder(steel,[x+s*(1.8+t*.8),13.44,z+1.01],.61,.15,[quarter,0,0]);
      cylinder(orange,[x+s*(1.8+t*.8),13.44,z+1.1],.26,.12,[quarter,0,0]);
      cylinder(gunmetal,[x+s*(1.8+t*.8),13.44,z-1.34],.39,.67,[quarter,0,0]);
      for(let j=0;j<5;j++)cylinder(steel,[x+s*(1.8+t*.8),13.44,z-1.12-j*.11],.42,.034,[quarter,0,0]);
      for(const u of sides)beam(gunmetal,[x+s*(1.8+t*.8)+u*.37,12.22,z-.82],[x+s*(1.8+t*.8)+u*.37,13.43,z-.82],.13);
    }
    const cabX = x-s*1.98;
    casing(ivory,[cabX,12.24,z+1.86],[2.63,1.12,2.13],.28);
    casing('#143b4c',[cabX,13.07,z+1.86],[2.74,1.4,2.34],.19);
    casing(gunmetal,[cabX,13.89,z+1.86],[3.04,.36,2.61],.13);
    for (const t of sides) {
      box(steel,[cabX+t*1.26,13.12,z+2.99],[.122,1.49,.159]);
      box(gunmetal,[cabX+t*.52,13.12,z+3.03],[.078,1.44,.088]);
      box(amber,[cabX+t,12.14,z+2.94],[.24,.105,.13]);
    }
    box(steel,[cabX-s*1.38,13.03,z+1.68],[.077,1.42,.084]);
    box(dark,[cabX,12.02,z+2.91],[1.24,.28,.13]);
    box(cyan,[cabX,12.06,z+2.99],[.93,.049,.05]);
    box(steel,[cabX,14.82,z+1.81],[.06,1.64,.079]);
    box(amber,[cabX,15.72,z+1.81],[.135,.21,.135]);
    lamp([cabX,15.74,z+1.81],2.44,'#ff5922',1);
    // The cab lamps shine down from a short bracket clear of the gallery.
    for (const side of sides) {
      const workX = x+s*3.86+side*.42;
      box(dark,[workX,11.11,z+2.47],[.69,.45,.45],[.18,0,0]);
      box(cyan,[workX,11.08,z+2.69],[.51,.27,.055],[.18,0,0]);
    }
    lamp([x+s*3.86,11.08,z+2.8],4.15,'#d3f1ff');
    lamp([cabX,12.06,z+3.08],1.79,'#90e9ff');

    // Four tapering chords give the jib depth from any position on the deck.
    const rise = s > 0 ? 8.4 : 9.25;
    function joint(index,side,upper) {
      const t = index/12;
      const span = 1.1 - .77*t;
      return [x-s*(1.63+10.87*t + side*span*.56), 12.55 + rise*t + (upper ? 2.13-1.35*t : 0), z-8*t+side*span*.81];
    }
    const tip = joint(12,0,false);
    for (const side of sides) {
      const mast = [x+s*.42,18.92,z+side*.65];
      beam(gunmetal,[x+s*5.67,13.57,z+side*1.43],mast,.26);
      beam(orange,[x-s*1.92,12.35,z+side*1.17],mast,.29);
      beam(black,mast,joint(12,side,true),.073);
      beam(graphite,mast,joint(8,side,true),.05);
      cylinder(steel,mast,.36,.21,[quarter,0,0]);
      for (const upper of [false,true]) {
        beam(upper ? orange : redOxide,joint(0,side,upper),joint(12,side,upper),upper ? .194 : .245);
      }
      for (let i = 0; i < 12; i++) {
        const high = i%2===0;
        beam(orange,joint(i,side,high),joint(i+1,side,!high),.113);
        if (i%3===0) beam(gunmetal,joint(i,side,true),joint(i,side,false),.158);
        beam(graphite,joint(i,side,false),joint(i+1,-side,false),.086);
      }
      for (const i of [0,4,8,12]) beam(steel,joint(i,side,true),joint(i,-side,true),.119);
      beam(black,[tip[0]+side*.199,tip[1],tip[2]],[tip[0]+side*.199,14.91,tip[2]],.047);
    }
    cylinder(gunmetal,[x+s*.42,18.92,z],.23,1.34,[quarter,0,0]);
    cylinder(dark,[tip[0],tip[1]+.25,tip[2]],.52,1.03,[quarter,0,0]);
    cylinder(orange,[tip[0],tip[1]+.25,tip[2]+.55],.31,.15,[quarter,0,0]);
    box(amber,[tip[0],tip[1]+.84,tip[2]],[.24,.22,.24]);
    lamp([tip[0],tip[1]+.98,tip[2]],2.7,'#ff6a2e',1);
    casing(orange,[tip[0],14.67,tip[2]],[.69,.79,.52],.16);
    for (const t of sides) box(black,[tip[0]+t*.144,14.7,tip[2]+.26],[.124,.47,.061],[0,0,-.48]);
    const hook = new THREE.TorusGeometry(.224,.071,5,12,Math.PI*1.59);
    add(hook,gunmetal,[tip[0],14.06,tip[2]],[1,1,1],[0,0,1.49]);
    hook.dispose();
    // Two cheek plates capture the sheave axle; the hook has a safety gate.
    for(const t of sides) {
      casing(graphite,[tip[0],14.7,tip[2]+t*.294],[.59,.6,.069],.11);
      cylinder(steel,[tip[0],14.79,tip[2]+t*.337],.104,.034,[quarter,0,0]);
    }
    cylinder(gunmetal,[tip[0],14.23,tip[2]],.12,.24);
    beam(brass,[tip[0]+.087,14.13,tip[2]],[tip[0]+.179,13.94,tip[2]],.034);
  }

  // Offshore buttresses, supply pipelines and a pair of counterweighted luffing cranes.
  for (const s of sides) {
    const x = 18.7 * s;
    casing(graphite,[x,2.1,ringZ],[9,10,12],.9);
    casing(dark,[x,7.38,ringZ],[10.8,.74,13.4],.32);
    casing(gunmetal,[x+s*1.9,10.12,ringZ],[4.93,5.13,7.7],.73);
    casing(orange,[x+s*1.9,11.4,ringZ],[5.15,.61,7.94],.15);
    railing(x,7.76,ringZ+6.49,10.56,7);
    casing(black,[x,5.4,ringZ+6],[8.46,1,.45],.25);
    for (let i = 0; i < 8; i++) box(amber, [x+i-3.5,5.34,ringZ+6.24],[.68,.15,.1]);
    lamp([x,5.34,ringZ+6.5],4.52);
    for (const t of sides) {
      const mx = x+t*4.63;
      box(graphite,[mx,8.24,ringZ+6.57],[.28,1.31,.24]);
      box(dark,[mx,9,ringZ+6.58],[.93,.67,.46]);
      box(cyan,[mx,9,ringZ+6.84],[.76,.44,.09]);
      lamp([mx,9,ringZ+6.98],4.32,'#c5efff');
    }
    for (const t of sides) {
      beam(steel,[s*22.5,6.84,ringZ+t*2.9],[s*15.24,18.5,ringZ+t*1.3],.93,1.04);
      beam(graphite,[s*20,6,ringZ+t*4.6],[s*16,13,ringZ+t*1.2],1.27);
      beam(orange,[s*20,7.6,ringZ+t*5.5],[s*16,13,ringZ+t*1.9],.29);
      cylinder(gunmetal,[x+t*3.88,1.51,ringZ+6.17],.46,7.32);
      for (const y of [1.22,3.7]) cylinder(brass,[x+t*3.88,y,ringZ+6.17],.54,.23);
      cylinder(steel,[x+s*2.5+t*.55,13,ringZ-1],.32,4.37);
      cylinder(dark,[x+s*2.5+t*.55,15.1,ringZ-1],.4,.5);
    }
    for (let i = 0; i < 5; i++) {
      box(gunmetal,[x-2.3+i*1.13,2.51,ringZ+6.13],[.967,4.25,.29]);
      box(black,[x-2.3+i*1.13,3.31,ringZ+6.3],[.63,1.83,.116]);
      box(steel,[x+s*1.9,8.5+i*.49,ringZ+3.96],[3.36,.16,.37],[.28,0,0]);
    }
  }
  // The raised reactor core is a major light source landmark. Let its housing
  // cast onto the landing deck while keeping self-shadow acne off its shell.
  flushBatches(true,false);
  section = cranes;
  for (const s of sides) crane(s,s*(DECK_HALF_WIDTH+8),s>0 ? -11 : -17);
  flushBatches(true);
  section = null;
  for (const s of sides) {
    for (let i = 0; i < 2; i++) {
      const wx = (DECK_HALF_WIDTH + 1.55 + i * .65) * s;
      cylinder(i === 0 ? graphite : steel, [wx, .28, DECK_CENTER_Z], .31, DECK_DEPTH, [Math.PI/2, 0, 0]);
      for (let iz = DECK_MIN_Z+1; iz <= DECK_MAX_Z; iz += 4.5) cylinder(orange, [wx, .28, iz], .345, .21, [Math.PI/2, 0, 0]);
    }
    for (let z = DECK_MIN_Z+1; z <= DECK_MAX_Z; z += 4.5) box(graphite, [(DECK_HALF_WIDTH+1.15)*s, -.21, z], [2.36, .49, .56]);
  }

  // A control room, hangar and radio masts behind the starting point. Move
  // this complex clear of the enlarged north service lane.
  rigFrame.setPosition(0,0,7);
  box(graphite, [0, -1.45, 29], [38, 2.8, 14.3]);
  casing(dark, [0, 3.0, 30.5], [18, 6.25, 10], .76);
  casing(steel, [0, 3.15, 25.28], [11, 6.26, .52], .39);
  box(graphite, [0, 2.59, 24.92], [9, 5.2, .46]);
  for (let i = 1; i < 12; i++) box(dark, [0, .43 * i, 24.65], [9, .055, .15]);
  box(orange, [0, 5.47, 24.86], [10.2, .33, .52]);
  box(cyan, [0, 5.85, 24.80], [7.8, .08, .56]);
  casing(steel, [0, 6.71, 30.5], [21, .99, 12.4], .38);
  casing('#163b4d', [0, 8.12, 30.5], [19.9, 1.92, 11.6], .41);
  casing(ivory, [0, 9.47, 30.5], [21.41, .78, 12.6], .35);
  casing(gunmetal,[0,10.46,30],[9.4,1.32,6],.38);
  cylinder(dark,[0,12.14,28],.88,2.2);
  cylinder(steel,[0,13.22,28],1.12,.36);
  box(ivory,[0,13.65,28],[6.3,.58,.69],[0,-.46,0]);
  railing(0,9.87,24.37,20.92,16);
  for (let i = -6; i <= 6; i++) {
    box(steel, [1.5 * i, 8.13, 24.62], [.12, 2.12, .24], [.13, 0, 0]);
    box(cyan, [1.5 * i, 7.19, 24.58], [.58, .06, .46]);
    if (i < 6) box(i%3 ? '#245368' : '#244452',[1.5*i+.75,8.13,24.6],[1.38,1.76,.09],[.13,0,0]);
  }
  for (const s of sides) {
    casing(gunmetal,[s*7.1,2.88,25.23],[2.84,5.67,.79],.3);
    box(dark,[s*7.1,3.22,24.8],[2.08,3.84,.38]);
    for (let i = 0; i < 10; i++) box(steel,[s*7.1,1.54+i*.36,24.55],[1.78,.16,.29],[.34,0,0]);
    beam(graphite,[s*8.29,4.03,25],[s*10.06,6.37,25],.51);
    box(gunmetal,[s*4.98,2.56,24.67],[.66,5.15,.39]);
    for (let i = 0; i < 9; i++) box(orange,[s*4.98,.27+i*.55,24.46],[.43,.21,.026],[0,0,-s*.49]);
    cylinder(steel, [s * 6, 13.7, 29], .17, 8.1);
    cylinder(amber, [s * 6, 17.8, 29], .21, .37);
    lamp([s*6,17.88,36],3.7,'#ff622b',1);
    lamp([s*4.8,5.88,31.33],2.63,'#90e9ff');
    for (const y of [11.2, 14.6]) {
      box(graphite, [s * 6, y, 29], [2.5, .19, .22]);
      beam(dark,[s*6,y+2.85,29],[s*7.11,y,29],.069);
      box(steel,[s*4.89,y+.4,29],[.16,1.36,.24]);
    }
    beam(black,[s*9.91,9.73,26.5],[s*6,16.99,29],.062);
    beam(black,[s*1.98,10.84,31],[s*6,16.99,29],.062);
    for (let i = 0; i < 2; i++) {
      const cx = s * (11.64 + i * 4.43);
      cylinder(steel, [cx, 3, 30], 2.03, 6.19);
      cylinder(orange, [cx, 4.92, 30], 2.07, .63);
      cylinder(graphite, [cx, 6.23, 30], 2.13, .36);
      for (const y of [1.39,3.63,5.75]) cylinder(dark,[cx,y,30],2.076,.116);
      cylinder(gunmetal,[cx,6.69,30],.47,.75);
      cylinder(brass,[cx+s*1.13,3.12,28.19],.16,6.52);
      cylinder(steel,[cx,6.94,30],.18,4.19,[0,0,quarter]);
      railing(cx,6.4,28.35,3.15,4);
    }
  }
  flushBatches(true);
  rigFrame.identity();
  section = horizon;
  // The outlying rigs face the supply lane. Their elevations are relative to
  // the local service deck, so ladders and stays always meet their landings.
  const world = (x,y,z) => new THREE.Vector3(x,y,z).applyMatrix4(rigFrame).toArray();
  function offshore(x,z,height,kind,scale,side) {
    rigFrame.makeRotationY(Math.atan2(-x,-z)+.35*(random()-.5));
    rigFrame.setPosition(x,height,z);
    const low = -height-4;
    for (const t of sides) {
      for (const u of sides) {
        piers.push(world(t*5.44,low+2.2,u*3.7));
        beam(graphite,[t*5.62,low,u*3.94],[t*4.72,0,u*3.1],.98);
        beam(gunmetal,[t*5.33,low+1.82,u*3.7],[-t*4.72,0,u*3.1],.27);
        beam(graphite,[t*5.33,low+1.82,u*3.7],[t*4.72,0,-u*3.1],.24);
        box(redOxide,[t*5.44,low+3.54,u*3.7],[1.19,.86,1.16]);
        beam(graphite,[t*4.87,-2.32,u*3.18],[t*7.76,-.33,u*3.2],.51);
      }
      box(graphite,[0,low+4.75,t*3.57],[10.6,.4,.51]);
      box(steel,[0,-.89,t*3.19],[15.71,.32,.56]);
      box(gunmetal,[t*4.92,-2.28,0],[.47,.53,7.12]);
      box(brass,[t*7.34,-.47,0],[.54,.58,9.47]);
    }
    box(dark,[0,0,0],[16.12,1.22,10.24]);
    box(steel,[0,.66,0],[16.6,.25,10.53]);
    box(graphite,[-2.58,2.37,-.8],[8.6,3.32,7.12]);
    box(gunmetal,[-2.58,4.12,-.8],[9.39,.39,7.8]);
    box(black,[-2.58,2.92,2.78],[8.55,.87,.19]);
    for (let i=0; i<6; i++) box(i===2||i===4 ? gunmetal : amber,[-6.03+1.38*i,2.97,2.93],[.98,.28,.11]);
    box(redOxide,[-2.58,1.44,2.81],[8.58,.31,.24]);
    // Door, external cable tray and rooftop air handling establish human scale.
    box(dark,[-5.7,2.12,2.84],[1.19,2.42,.14]);
    box(steel,[-5.7,2.12,2.94],[1.02,2.27,.09]);
    box(black,[-5.7,2.64,3],[.61,.41,.05]);
    box(orange,[-5.35,2.02,3.01],[.12,.17,.04]);
    box(graphite,[-5.7,.89,3.13],[1.61,.18,.59]);
    box(graphite,[-1.44,1.06,2.96],[5.38,.16,.23]);
    for(let i=0;i<5;i++)box(steel,[-3.58+i*1.07,1.11,3.09],[.07,.24,.12]);
    box(ivory,[-1.77,4.69,-.28],[3.12,.81,2.17]);
    for(let i=0;i<6;i++)box(gunmetal,[-2.99+i*.48,4.72,.83],[.25,.49,.09],[.22,0,0]);
    for(const t of sides) {
      box(dark,[-1.77+t*1.26,4.37,-.28],[.23,.23,2.27]);
      beam(gunmetal,[t*5.05,-1.1,3.33],[t*6.96,-.19,3.33],.21);
    }
    for(let i=0;i<9;i++)box(steel,[.88,.97+i*.36,2.97],[.64,.059,.082]);
    for(const t of sides)box(gunmetal,[.88+t*.31,2.43,2.97],[.07,3.49,.1]);
    for(const y of [1.04,2.48,3.91])box(gunmetal,[.88,y,2.84],[.69,.061,.3]);
    for (const t of sides) {
      box(dark,[-2.58+4.16*t,2.5,2.88],[.32,3.34,.54]);
      box(amber,[7.59*t,.32,5.16],[.43,.28,.12]);
      lamp(world(7.59*t,.41,5.22),4.94);
    }
    railing(0,.77,5.09,16.23,9);
    box(dark,[-4,.06,5.19],[5.68,.58,.12]);
    for (let i=0; i<3; i++) box(orange,[-6.23+i*1.91,.06,5.28],[1.01,.4,.11]);
    box(steel,[-5.31,4.9,.25],[2.17,1.14,2.63]);
    box(dark,[-5.31,4.91,1.63],[1.83,.69,.19]);
    box(steel,[-2.74,5.36,-1.6],[.34,2.32,.37]);
    box(graphite,[-2.74,6.55,-1.6],[1.97,.32,.56]);
    lamp(world(-3,3.05,3.09),4.81);
    if (kind===0) {
      for (const t of sides) {
        const top = 6.42 + scale*.93 + t*1.04;
        cylinder(gunmetal,[4.47,top*.5,t*1.86],1.69,top);
        cylinder(orange,[4.47,top-1.56,t*1.86],1.71,.67);
        cylinder(graphite,[4.47,top,t*1.86],1.83,.33);
        cylinder(steel,[4.47,top+.56,t*1.86],.44,.96);
        cylinder(graphite,[-4.81+t*.96,8.61,-2.86],.62,8.88);
        cylinder(redOxide,[-4.81+t*.96,11.72,-2.86],.68,.71);
        cylinder(dark,[-4.81+t*.96,13,-2.86],.73,.54);
      }
      cylinder(brass,[2.4,5.24,3.28],.19,8.92);
      cylinder(gunmetal,[3.27,9.69,3.28],.18,1.96,[0,0,quarter]);
      lamp(world(-5.78,13.39,-2.86),4.85,'#ff602d',1);
      return;
    }
    const tower = 17+scale*3.15;
    const mount = (i,t,u) => {
      const breadth = 2.16-i*.16;
      return [4+t*breadth,.7+i*(tower-3.1)/7,u*breadth];
    };
    for (const t of sides) {
      for (const u of sides) beam(graphite,mount(0,t,u),mount(7,t,u),.36);
      for (let i=0; i<7; i++) {
        const sign = i%2 ? 1 : -1;
        beam(gunmetal,mount(i,t,1),mount(i+1,-t,1),.18);
        beam(graphite,mount(i,t,sign),mount(i+1,t,-sign),.18);
      }
      beam(dark,[t*7.78,.71,3.8],[4,tower-3,.86],.078);
      box(graphite,[4+t*1.46,tower+1.46,0],[.17,3.45,.16]);
    }
    for (const level of [2,5,7]) {
      const y = mount(level,0,0)[1];
      box(graphite,[4,y,0],[5.39,.36,5.2]);
      box(orange,[4,y+.17,2.57],[5.51,.17,.19]);
      box(steel,[4,y+.97,2.57],[5.47,.096,.13]);
      for (let j=-1;j<=1;j++) box(steel,[4+2.66*j,y+.52,2.57],[.13,1.05,.13]);
    }
    cylinder(graphite,[4,tower*.5,.32],.46,tower);
    cylinder(dark,[4,tower-1.17,0],1.74,2.15);
    cylinder(steel,[4,tower,0],2.41,.34);
    cylinder(graphite,[4,tower+.64,0],1.18,1.01);
    cylinder(steel,[4,tower+2.65,0],.13,3.86);
    cylinder(amber,[4,tower+4.61,0],.19,.34);
    box(cyan,[4,tower-1.35,1.8],[1.16,.46,.17]);
    lamp(world(4,tower+4.67,0),5.7,'#ff4f21',1);
    const direction = new THREE.Vector3(side*.82,-.09+.08*side,.52).transformDirection(rigFrame);
    searchlight(world(4,tower-1.35,2.06),direction.toArray());
    if (kind===2) {
      const tip = [-15.47,11.55,-.62];
      beam(gunmetal,[-3,4.1,-.61],tip,.49);
      beam(redOxide,[-3,5.88,-.61],tip,.27);
      beam(black,[4,tower-2.51,.51],tip,.097);
      beam(black,tip,[-15.47,6.86,-.62],.078);
      box(orange,[-15.47,6.69,-.62],[.53,.71,.52]);
      for (let i=0; i<6; i++) {
        const node = j=>[-3-2.078*j,4.1+1.24*j+(j%2 ? 0 : 1.78-.296*j),-.62];
        beam(graphite,node(i),node(i+1),.19);
      }
    }
  }
  for (const side of sides) {
    let previous;
    for (let i=0; i<7; i++) {
      const angle = .515 + i*.376 + random()*.08;
      const radius = i===0 ? 61 : 56+random()*31;
      const kind = i===0 ? 1 : (i+(side>0 ? 1 : 0))%3;
      offshore(side*Math.sin(angle)*radius,-Math.cos(angle)*radius,4+random()*4,kind,random()*3,side);
      const attachment = world(0,6.48,-2.38);
      box(dark,[0,3.61,-2.38],[.21,5.99,.21]);
      box(steel,[0,6.52,-2.38],[.22,.19,2.31]);
      rigFrame.identity();
      if (i%3!==0) {
        for (const rail of sides) {
          const span = step=>{
            const p = new THREE.Vector3(...previous).lerp(new THREE.Vector3(...attachment),step/6);
            p.y -= Math.sin(step/6*Math.PI)*2.92;
            p.z += rail*.85;
            return p.toArray();
          };
          for (let j=0;j<6;j++) beam(black,span(j),span(j+1),.062);
        }
      }
      previous = attachment;
      // Split the horizon into arcs for frustum culling. These structures are
      // outside the shadow camera's footprint and need no shadow-map pass.
      if (i===3 || i===6) flushBatches(false);
    }
  }
  for (const profile of profileCache.values()) profile.dispose();
  profileCache.clear();
  unit.dispose();
  rod.dispose();

  // Sample the storm swell most densely beside the rail. Beyond the rigs
  // only the wave silhouette survives the haze, so stretch the outer rows.
  const waterGrid = new THREE.PlaneGeometry(330,330,104,104).rotateX(-quarter);
  const vertices = waterGrid.attributes.position;
  const stretch = v => v * (.42 + .58 * (v/165)**4);
  for (let i=0; i<vertices.count; i++) {
    vertices.setXYZ(i,stretch(vertices.getX(i)),0,stretch(vertices.getZ(i)));
  }
  const sea = new THREE.Mesh(waterGrid, new THREE.MeshBasicMaterial({color:'#193541'}));
  sea.position.y = -1.78;
  sea.userData = {beacons,searchlights,spray,piers};
  scene.add(sea);
  scene.add(new THREE.HemisphereLight('#e1eff8', '#50627a', 2.02));
  const key = new THREE.DirectionalLight('#fff1dc', 3.30);
  key.position.set(-34, 43, -17);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#badfef', 1.77);
  fill.position.set(28, 19, 23);
  scene.add(fill);
  return {
    deck, metal, cargo, markings:deckMarkings(THREE),
    setSkyline(zone) {
      for (const mesh of reactor) mesh.visible = zone===0 || zone===5;
      for (const mesh of cranes) mesh.visible = zone===0;
      for (const mesh of horizon) mesh.visible = zone!==4;
    },
    update(time, dt) {
      halo.opacity = .84 + .15 * Math.sin(time * 1.76);
    },
  };
}
