function createHUD(THREE, COVER) {
  const panel = document.getElementById('combatUI');
  const ui = Object.fromEntries([...panel.querySelectorAll('[id]')].map(el => [el.id, el]));
  const ctx = ui.fieldHUD.getContext('2d');
  const map = ui.radar.getContext('2d');
  const point = new THREE.Vector3();
  const tau = 2 * Math.PI;
  const ice = '#82fff1';
  const unit = n => Math.min(1, Math.max(0, n));
  const pad = n => String(n).padStart(2, '0');
  const missionKeys = ['sectorNum','sectorName','stepNum','taskName','taskInfo','taskStatus','taskCount'];
  const messageKeys = ['guidance','notice','warning','charging','upgrade'];
  const names = ['能量弹幕', '冲击波', '核心暴走'];
  ui.itemKeys.innerHTML=gear.map((item,i)=>`<i>${i+1}</i>`).join('');
  let previousSlot=-1;
  const heightOffsets = {walker:2.53, brute:4.2, flyer:.85, seeker:.69,crab:1.75,medusa:1.16,manta:1.05};
  let width, height, scale;

  function resize() {
    width = panel.clientWidth || innerWidth;
    height = panel.clientHeight || innerHeight;
    const density = Math.min(devicePixelRatio || 1, 1.5);
    scale = THREE.MathUtils.clamp(Math.min(width/1120, height/720), .8, 1.45);
    ui.fieldHUD.width = Math.round(width * density);
    ui.fieldHUD.height = Math.round(height * density);
    ctx.setTransform(ui.fieldHUD.width/width, 0, 0, ui.fieldHUD.height/height, 0, 0);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  }

  function text(key, value) {
    const label = String(value ?? '');
    if (ui[key].textContent !== label) ui[key].textContent = label;
  }
  function fill(key, value) {
    ui[key].style.transform = `scaleX(${unit(value).toFixed(3)})`;
  }

  function updatePanels(state) {
    const {player, mission, boss, item} = state;
    for (const key of missionKeys) text(key, mission[key]);
    for (const key of messageKeys) {
      text(key, state[key]);
      ui[key].hidden = !state[key];
    }
    fill('taskFill', mission.progress);
    const time = Math.floor(player.elapsed);
    text('missionClock', `${pad(Math.floor(time/60))}:${pad(time%60)}`);
    const active = player.shield > 0, waiting = !active && player.cooldown > 0;
    text('hp', Math.ceil(player.health));
    fill('hpFill', player.health / 100);
    if (previousSlot!==player.slot) {
      previousSlot=player.slot;
      ui.ammo.style.setProperty('--item',item.color);
      ui.equippedItem.setAttribute('href',`#item${player.slot}`);
      text('itemName',item.name);
      text('capacity',item.capacity ? `/ ${item.capacity}` : '');
      for (const [i,key] of Array.from(ui.itemKeys.children).entries()) key.classList.toggle('active',i===player.slot);
    }
    text('battery',item.capacity ? pad(player.ammo) : '∞');
    fill('batteryFill',item.capacity ? player.ammo / item.capacity : 1-player.swingTime/(player.swingDuration||1));
    const shieldLabel = active ? `护盾 ${player.shield.toFixed(1)} 秒` : waiting ? '充能中' : '护盾就绪';
    text('shieldTime', shieldLabel);
    text('shieldCounter',waiting ? Math.ceil(player.cooldown) : '');
    const remaining = active ? player.shield/4 : 1-player.cooldown/16;
    ui.shieldFill.style.setProperty('--arc',`${unit(remaining)*360}deg`);
    ui.damage.style.opacity = Math.max(player.hurt, unit((26 - player.health)/45)).toFixed(2);
    ui.ammo.classList.toggle('low',!!item.capacity && player.ammo <= Math.ceil(item.capacity/6));
    ui.vitals.classList.toggle('low', player.health <= 30);
    ui.guard.classList.toggle('waiting', waiting);
    panel.classList.toggle('shield-up', active);
    panel.classList.toggle('touch', Boolean(state.touch));
    ui.bossPanel.hidden = !boss;
    if (boss) {
      const ratio = unit(boss.hp / boss.maxHp);
      text('bossValue', `${Math.ceil(100 * ratio)}%`);
      ui.bossPanel.classList.toggle('protected',boss.protected);
      text('bossState', boss.protected ? '护盾开启' : names[boss.stage - 1]);
      fill('bossFill', ratio);
    }
  }

  function circle(context,x,y,r) {
    context.beginPath();
    context.arc(x,y,r,0,tau);
  }

  function radar({player, enemies, mission, camera}) {
    map.clearRect(0,0,288,288);
    map.save();
    map.translate(144,144);
    map.scale(2,2);
    circle(map,0,0,68);
    map.fillStyle = '#041a20b5';
    map.fill();
    map.strokeStyle = '#b3e6e1bb';
    map.lineWidth = 1.4;
    map.stroke();
    map.save();
    map.clip();

    // Map unit positions into local camera space. The player always faces up.
    // A chapter can expose a longer chain of decks through mission.layout.
    // Keep the original deck as a fallback so older checkpoints and the boss
    // arena retain the same radar treatment.
    const zoom = 2.45;
    map.save();
    const sweepAngle=(player.elapsed*.72%1)*tau;
    const gradient=map.createConicGradient(sweepAngle,0,0);
    gradient.addColorStop(0,'#6bf8ff00');
    gradient.addColorStop(.78,'#6bf8ff00');
    gradient.addColorStop(1,'#6bf8ff24');
    map.fillStyle=gradient;
    map.fillRect(-69,-69,138,138);
    map.rotate(player.yaw);
    map.scale(zoom,zoom);
    map.translate(-player.pos.x,-player.pos.z);

    const decks = Array.isArray(mission.layout?.decks) && mission.layout.decks.length
      ? mission.layout.decks : [[0,-1,36,46]];
    const cover = Array.isArray(mission.layout?.cover) && mission.layout.cover.length
      ? mission.layout.cover : COVER;
    for (let i=0; i<decks.length; i++) {
      const [x,z,w,d] = decks[i];
      if (![x,z,w,d].every(Number.isFinite)) continue;
      map.fillStyle = i === 0 ? '#c6ebf05c' : (i % 2 ? '#79cbd53d' : '#9fe6e53d');
      map.fillRect(x - w/2, z - d/2, w, d);
      map.lineWidth = i === 0 ? .55 : .8;
      map.strokeStyle = i === 0 ? '#81cddf99' : '#91e8e58a';
      map.strokeRect(x - w/2, z - d/2, w, d);
    }
    map.fillStyle = '#c6ebf05c';
    for (const [x,z,w,d] of cover) {
      if (![x,z,w,d].every(Number.isFinite)) continue;
      map.fillRect(x - w/2, z - d/2, w, d);
    }

    // Show the planned advance as a quiet dashed line. It stays underneath
    // enemies and the player marker, while the clipped line still points to
    // a destination when the next platform is beyond radar range.
    const route = Array.isArray(mission.route) ? mission.route : [];
    if (route.length > 1) {
      map.save();
      map.beginPath();
      for (let i=0; i<route.length; i++) {
        const [x,z] = route[i] || [];
        if (![x,z].every(Number.isFinite)) continue;
        if (i === 0) map.moveTo(x,z); else map.lineTo(x,z);
      }
      map.setLineDash(mission.travel ? [1.8,1.1] : [1.1,1.5]);
      map.lineWidth = mission.travel ? 1.05 : .7;
      map.strokeStyle = mission.travel ? '#82fff1bd' : '#9bdadf6b';
      map.stroke();
      map.setLineDash([]);
      const end = route[route.length-1];
      if (end && end.length >= 2 && Number.isFinite(end[0]) && Number.isFinite(end[1])) {
        map.beginPath();
        map.arc(end[0],end[1],mission.travel ? .9 : .65,0,tau);
        map.fillStyle = mission.travel ? '#82fff1d9' : '#9bdadf99';
        map.fill();
      }
      map.restore();
    }
    map.restore();

    const halfView = Math.atan(Math.tan(camera.fov * Math.PI/360) * camera.aspect);
    map.beginPath();
    map.moveTo(0,0);
    map.arc(0,0,68,-Math.PI/2 - halfView,-Math.PI/2 + halfView);
    map.fillStyle = '#7ee8e623';
    map.fill();
    map.lineWidth = .7;
    map.strokeStyle = '#c1f4f744';
    for (const r of [22,44]) {
      circle(map,0,0,r);
      map.stroke();
    }
    map.beginPath();
    map.moveTo(-68,0); map.lineTo(68,0);
    map.moveTo(0,-68); map.lineTo(0,68);
    map.stroke();
    map.restore();
    for (let i=0; i<32; i++) {
      map.fillStyle = i % 8 ? '#d7f4f571' : '#fbf9ec';
      map.fillRect(-.55,-70,1.1,i%8 ? 3 : 6);
      map.rotate(tau/32);
    }
    map.rotate(player.yaw);
    if (mission.point) {
      const x = (mission.point.x-player.pos.x)*zoom;
      const y = (mission.point.z-player.pos.z)*zoom;
      const factor = Math.min(1, 57/Math.max(.001,Math.hypot(x,y)));
      circle(map,x*factor,y*factor,3.8*zoom);
      map.strokeStyle = ice;
      map.lineWidth = 1.3;
      map.stroke();
      map.fillStyle = '#70ffde49';
      map.fill();
    }
    for (const e of enemies) {
      const x = (e.pos.x - player.pos.x)*zoom, y = (e.pos.z - player.pos.z)*zoom;
      const factor = Math.min(1, 61/Math.max(.001,Math.hypot(x,y)));
      const r = e.kind === 'boss' ? 5.5 : e.kind === 'brute' ? 4.1 : 3.1;
      map.save();
      map.translate(x*factor,y*factor);
      map.rotate(-player.yaw);
      map.beginPath();
      if(e.kind==='medusa') {
        map.moveTo(0,-4.8);map.lineTo(4,0);map.lineTo(0,4.8);map.lineTo(-4,0);map.closePath();
      } else if(e.kind==='manta') {
        map.moveTo(0,-3.8);map.lineTo(5,2.9);map.lineTo(0,1.4);map.lineTo(-5,2.9);map.closePath();
      } else if(e.kind==='crab') map.rect(-3.4,-3.4,6.8,6.8);
      else circle(map,0,0,r);
      map.fillStyle = e.flash > .25 ? '#ffeb9f' : e.kind==='medusa' ? '#f598ff' : '#ff673e';
      map.fill();
      map.strokeStyle = '#3a100d';
      map.lineWidth = 1;
      map.stroke();
      if(e.type.name && e.power>.01) {
        map.beginPath();map.arc(0,0,6.6,-Math.PI/2,tau*e.power-Math.PI/2);
        map.strokeStyle=e.repair ? '#66fff1' : '#ffcc7e';map.lineWidth=1.6;map.stroke();
      }
      map.restore();
    }
    map.rotate(-player.yaw);
    map.beginPath();
    map.moveTo(0,-7); map.lineTo(5,5); map.lineTo(0,3); map.lineTo(-5,5); map.closePath();
    map.fillStyle = '#ffffff'; map.strokeStyle = '#04202c'; map.lineWidth=1.5;
    map.fill(); map.stroke();
    map.restore();
  }

  function edgedLine(color, size) {
    ctx.lineWidth = size + 2;
    ctx.strokeStyle = '#05111dc7';
    ctx.stroke();
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function marker({camera,mission,player}) {
    if (!mission.point || mission.inside) return;
    const dx = mission.point.x - player.pos.x, dz = mission.point.z - player.pos.z;
    const distance = Math.hypot(dx,dz);
    point.copy(mission.point);
    point.y += 2.75;
    point.project(camera);
    const visible = point.z >= -1 && point.z <= 1 && Math.abs(point.x) < .85 && Math.abs(point.y) < .69;
    let x, y, angle = 0;
    if (visible) {
      x = (point.x+1) * width/2;
      y = (1-point.y) * height/2;
      if (Math.abs(x-width/2) < 60*scale) y = Math.min(y,height/2 - 80*scale);
    } else {
      const horizontal = dx*Math.cos(player.yaw) - dz*Math.sin(player.yaw);
      const forward = -dx*Math.sin(player.yaw) - dz*Math.cos(player.yaw);
      const side = horizontal < 0 ? -1 : 1;
      const verticalExit = forward > 0 && Math.abs(point.x) < .85;
      if (verticalExit) {
        angle = point.y > 0 ? -Math.PI/2 : Math.PI/2;
        x = width * (.5 + .25*point.x);
        y = height * (point.y > 0 ? .32 : .7);
      } else {
        x = width/2 + side * (width/2 - Math.max(36*scale,width*.06));
        y = height * (.5 - .07 * forward / Math.max(.01,distance));
        angle = side > 0 ? 0 : Math.PI;
      }
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    if (visible) {
      ctx.moveTo(0,-11); ctx.lineTo(10,0); ctx.lineTo(0,11); ctx.lineTo(-10,0);
    } else {
      ctx.moveTo(10,0); ctx.lineTo(-7,-9); ctx.lineTo(-3,0); ctx.lineTo(-7,9);
    }
    ctx.closePath();
    ctx.fillStyle = visible ? '#062329b0' : ice;
    ctx.fill();
    edgedLine(ice,2);
    if (visible) {
      circle(ctx,0,0,2.7); ctx.fillStyle=ice; ctx.fill();
    }
    ctx.restore();
    ctx.font = '600 16px Barlow, sans-serif';
    ctx.fillStyle = '#00151fcc'; ctx.fillRect(-21,15,42,21);
    ctx.fillStyle = ice; ctx.fillText(`${Math.ceil(distance)} m`,0,31);
    ctx.restore();
  }

  function enemyBars({enemies,camera,aimTarget,player}) {
    for (const enemy of enemies) {
      const scanning=enemy.type.name && (enemy.power>.06 || player.elapsed<4.5);
      if (enemy.kind === 'boss' || (!scanning && !enemy.repaired && aimTarget !== enemy && enemy.flash <= .02)) continue;
      if(!arena.nav.clear(camera.position,enemy.core)) continue;
      point.copy(enemy.pos);
      point.y += heightOffsets[enemy.kind];
      point.project(camera);
      if (point.z < -1 || point.z > 1 || Math.abs(point.x) > .98 || Math.abs(point.y) > .94) continue;
      const x = width * (point.x+1)/2;
      const y = height * (1-point.y)/2;
      const w = (enemy.kind === 'brute' ? 78 : enemy.type.name ? 59 : 47) * scale;
      const label=enemy.repaired ? '修复中' : enemy.repair ? '灯母 · 修复' : enemy.type.name;
      if(label && y>23 && (width>600 || Math.abs(x-width/2)<width*.43)) {
        const size=Math.round(Math.max(11,12*scale));
        ctx.font='600 '+size+'px Microsoft YaHei UI, sans-serif';
        const span=ctx.measureText(label).width+12;
        ctx.fillStyle='#05132ad9';
        ctx.fillRect(x-span/2,y-size-8,span,size+6);
        ctx.fillStyle=enemy.repair||enemy.repaired ? ice : enemy.power>.2 ? '#ffbf7d' : '#fff';
        ctx.fillText(label,x,y-6);
      }
      ctx.fillStyle = '#07141fda';
      ctx.fillRect(x-w/2-1,y-1,w+2,4*scale+2);
      ctx.fillStyle = enemy.repaired ? ice : '#ff6d52';
      ctx.fillRect(x-w/2,y,w*unit(enemy.hp/enemy.maxHp),4*scale);
      ctx.fillStyle='#192336a6';
      for(let i=1;i<5;i++)ctx.fillRect(x-w/2+w*i/5,y,1,4*scale);
      if(enemy.type.name && enemy.power>.01) {
        ctx.fillStyle=enemy.repair ? ice : '#ffdb86';
        ctx.fillRect(x-w/2,y+5*scale,w*enemy.power,2*scale);
      }
    }
  }

  function reticle({player,aimTarget}) {
    ctx.save();
    ctx.translate(width/2,height/2);
    ctx.scale(scale,scale);
    const gap = 8 - 4 * player.aim + 4 * player.recoil;
    const color = aimTarget ? '#ffce84' : '#f2ffff';
    if(player.slot===1 || player.slot===4) {
      const r=player.slot===4 ? 18 : 16 - player.aim*5 + player.recoil*6;
      ctx.beginPath();
      for(let i=0;i<4;i++) {
        ctx.arc(0,0,r,.24,Math.PI/2-.24);
        ctx.rotate(Math.PI/2);
        ctx.moveTo(r*Math.cos(.24),r*Math.sin(.24));
      }
      edgedLine(color,1.3);
    }
    ctx.beginPath();
    for(let i=0; i<4; i++) {
      ctx.moveTo(gap,0);
      ctx.lineTo(gap+6,0);
      ctx.rotate(Math.PI/2);
    }
    edgedLine(color,1.65);
    circle(ctx,0,0,1.48);
    ctx.strokeStyle = '#041114c4'; ctx.lineWidth = 1.35; ctx.stroke();
    ctx.fillStyle = color; ctx.fill();
    if (player.hit > .01) {
      ctx.rotate(Math.PI/4);
      ctx.globalAlpha = unit(player.hit * 2);
      const start = 7 + (1-unit(player.hit)) * 5;
      ctx.beginPath();
      for (let i=0; i<4; i++) {
        ctx.moveTo(start,0);
        ctx.lineTo(start+(player.kill ? 12 : 7),0);
        ctx.rotate(Math.PI/2);
      }
      const tint = player.kill ? '#ff612d' : player.crit ? '#ffe268' : '#fff';
      edgedLine(tint,player.kill ? 3.4 : 2.2);
    }
    ctx.restore();
  }

  function render(state) {
    updatePanels(state);
    radar(state);
    ctx.clearRect(0,0,width,height);
    marker(state);
    enemyBars(state);
    reticle(state);
  }
  resize();
  return {resize,render};
}
