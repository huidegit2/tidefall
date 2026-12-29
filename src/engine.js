const player = {pos:new Vec()};
let notice = '', noticeLeft = 0, warning = '', lastX = 0, lastY = 0;
let curtainTimer;
const enemies = [];
const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));

function createBarrier() {
  const field = new THREE.ShaderMaterial({
    uniforms: {clock:{value:0}, impact:{value:0}},
    transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
    vertexShader:`
      varying vec3 world, eye, axis;
      void main() {
        vec4 pos=modelMatrix * vec4(position,1.);
        world=position;
        eye=cameraPosition-pos.xyz;
        axis=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      uniform float clock,impact;
      varying vec3 world, eye, axis;
      float hexBorder(vec2 p) {
        vec2 period=vec2(1.73205,1.);
        vec2 a=abs(mod(p,period)-period*.5);
        vec2 b=abs(mod(p-period*.5,period)-period*.5);
        vec2 q=dot(a,a)<dot(b,b) ? a:b;
        float d=max(dot(q,vec2(.866025,.5)),q.y);
        return smoothstep(.47-fwidth(d)*.55,.5,d);
      }
      void main() {
        vec3 n=normalize(axis);
        float rim=pow(1.-abs(dot(n,normalize(eye))),2.35);
        vec2 panel=vec2(atan(world.x,world.z)*6.616,world.y*1.2);
        float grid=hexBorder(panel);
        float scan=exp(-12.*abs(fract(world.y*.095-clock*.28)-.5));
        float alpha=.032+.52*rim+grid*(.085+.18*scan)+.07*scan+impact*.15;
        if(!gl_FrontFacing) alpha*=.33;
        vec3 color=mix(vec3(.055,.38,.47),vec3(.5,1.,.9),clamp(rim+grid*.5+scan*.3+impact*.5,0.,1.));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  });
  const barrier = new THREE.Mesh(new THREE.SphereGeometry(6,64,44),field);
  barrier.position.set(0,4.35,-17.8);
  barrier.visible=false;
  return barrier;
}

function createArena() {
  const renderer = new THREE.WebGLRenderer({canvas:$('world'),alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.055,380);
  camera.rotation.order = 'YXZ';
  const nav = createNavigation(THREE,COVER,DECK);
  const platform = createPlatform(THREE,mergeGeometries,scene);
  const atmosphere = createAtmosphere(THREE,scene,camera,sky);
  const sectors = createSectors(THREE,mergeGeometries,scene,platform.metal,atmosphere.sky.material.uniforms.field);
  const weapon = createGauntlet(THREE,mergeGeometries);
  const lighting = createLighting(THREE,renderer,scene,camera,platform,atmosphere,weapon);
  const objectives = createObjectives(THREE,mergeGeometries,scene,platform.metal);
  const robot = buildRobotFactory(THREE,mergeGeometries);
  const effects = createEffects(THREE,scene);
  const threats = createThreats(THREE,scene,nav,effects,sound);
  const hud = createHUD(THREE,COVER);
  const barrier = createBarrier();
  scene.add(barrier);
  let budget = 2211840, frameSum=0, frameCount=0;
  function resize() {
    const maxPixels = preferences.quality === 'high' ? 4500000 : preferences.quality === 'low' ? 650000 : budget;
    const density = Math.min(devicePixelRatio||1,1.8,Math.sqrt(maxPixels/(innerWidth*innerHeight)));
    renderer.setPixelRatio(density);
    renderer.setSize(innerWidth,innerHeight,false);
    lighting.resize(preferences.quality,budget<1000000);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    hud.resize();
  }
  function adapt(dt) {
    if (preferences.quality !== 'auto') return;
    frameSum+=dt;
    frameCount++;
    if (frameSum < 2.5) return;
    const fps=frameCount/frameSum;
    frameCount=frameSum=0;
    const before=budget;
    if (fps<35) budget=Math.max(520000,Math.min(budget,renderer.domElement.width*renderer.domElement.height)*.76);
    if (fps>57) budget=Math.min(2211840,budget*1.1);
    if (Math.abs(budget-before)>1000) resize();
  }
  return {renderer,scene,camera,platform,sectors,atmosphere,lighting,objectives,robot,weapon,effects,threats,hud,nav,barrier,resize,adapt};
}

function cue(text,seconds=2) {
  notice = text;
  noticeLeft = seconds;
}

async function deploy(save) {
  if (status==='loading' || status==='active') return;
  status='loading';
  lobby.leave();
  stopSpeech();
  closeDialogs();
  sound.unlock();
  sound.mode('play');
  sound.effect('deploy');
  zone = save?.zone ?? 0;
  step = save?.step ?? 0;
  $('loadingText').textContent = `正在部署　/　${campaign[zone].name}`;
  clearTimeout(curtainTimer);
  $('curtain').classList.remove('leave');
  $('curtain').hidden = false;
  // Make the pointer-lock target renderable before requesting it. This stays
  // in the start button's trusted click, while the curtain hides deployment.
  $('combatUI').hidden = false;
  controls.reset();
  controls.lock();
  await Promise.all([sky.decode(),nextPaint()]);
  await nextPaint();
  $('titleStage').hidden = true;
  arena.resize();
  for (const key of ['elapsed','kills','score','shots','hits']) player[key] = save?.[key] ?? 0;
  player.walk = player.foot = lastX = lastY = 0;
  player.sprinting = player.crit = player.kill = false;
  beginTask(true,true);
  if (save) cue(`检查点　·　${task.title}`);
  updateCamera();
  renderGame(0);
  await nextPaint();
  $('curtain').classList.add('leave');
  curtainTimer=setTimeout(() => $('curtain').hidden=true,380);
  lastDraw=performance.now();
  status='active';
  if (!save) startChapter();
  if (document.hidden) pauseGame();
}

function pauseGame() {
  if (status!=='active') return;
  status='paused';
  player.inspectTime=0;
  syncSpeech();
  $('chapter').classList.add('suspended');
  controls.release();
  sound.mode('pause');
  $('pauseName').textContent = `${fmt(zone+1)}　${campaign[zone].name}`;
  $('pauseHint').textContent = `当前目标　${task.title}　·　${duration(player.elapsed)}。返回主菜单后可从本目标起点继续。`;
  show('pauseScreen');
}

function resumeGame() {
  if (status!=='paused') return;
  closeDialogs();
  status='active';
  $('chapter').classList.remove('suspended');
  if (!preferences.cinema) endChapter();
  syncSpeech();
  lastDraw=performance.now();
  sound.unlock();
  sound.mode('play');
  controls.reset();
  controls.lock();
}

function returnToTitle() {
  status='menu';
  resetStory();
  controls.release();
  closeDialogs();
  clearBattle();
  $('combatUI').hidden=true;
  $('titleStage').hidden=false;
  $('curtain').hidden=true;
  sound.mode('menu');
  lobby.resize();
  refreshTitle();
}

function finishGame(won) {
  if (status!=='active') return;
  status='finish';
  stopSpeech();
  controls.release();
  sound.mode('finish');
  sound.effect(won ? 'victory':'defeat');
  if (won) {
    store(saveKey,null);
    checkpoint=null;
  }
  $('finishScreen').classList.toggle('rescued',won);
  $('finishScreen').style.setProperty('--ending',`url(${homeArt})`);
  $('resultLabel').textContent = won ? '尾声　/　归航' : `战区 ${fmt(zone+1)}　·　${campaign[zone].name}`;
  $('resultTitle').textContent = won ? '平台已夺回' : '机体失去响应';
  $('resultMessage').textContent = won ? '十二个人，一个都没少。诺亚在救援船的栏杆上敲了三短一长。艾琳伸手抱住他。海风里，已经熄灭的泰坦胸口，最后亮了一下。' : `从「${task.title}」重新部署。命中与击破会积累武器大招。`;
  $('retryBtn').textContent = won ? '再来一局' : '重试当前目标';
  const record = 'tidefall.best.v1';
  const best = Math.max(Number(readData(record))||0,won ? player.score : 0);
  if (won) store(record,best);
  $('stats').innerHTML = [['击破',player.kills],['积分',player.score],['通关最高分',best||'—'],['行动用时',duration(player.elapsed)]].map(([k,v]) => `<div>${k}<b>${v}</b></div>`).join('');
  show('finishScreen');
  if (won) narrate('end');
}

function look(dx,dy) {
  if (status!=='active' || sceneLeft) return;
  const speed = .00224*preferences.sensitivity/100*(1-.45*player.aim)*(touch ? 1.8 : 1);
  player.yaw -= dx*speed;
  player.pitch = clamp(player.pitch-dy*speed,-1.38,1.38);
  lastX=dx;
  lastY=dy;
}
function jump() {
  if (status!=='active' || player.pos.y>1.721 || player.vy>0) return;
  player.vy=6.5;
  sound.effect('jump');
}
const reloadDuration = () => gear[player.slot].charge*(zone>=4 ? .73 : 1);
function reload() {
  if (status!=='active' || player.ammo>=gear[player.slot].capacity || player.reload>0 || player.drawTime>0) return;
  player.inspectTime=0;
  player.reload=reloadDuration();
  sound.effect('reload');
}
function hurt(damage) {
  if (player.immune>0 || player.health<=0) return;
  player.health=Math.max(0,player.health-damage);
  player.hurt=1;
  player.immune=.31;
  player.regen=3.9;
  sound.effect('hurt');
}
function movePlayer(dt,input) {
  const p=player;
  for (const field of ['immune','regen','shotTimer','droneTimer']) p[field]=Math.max(0,(p[field]||0)-dt);
  if (p.regen<=0) p.health=Math.min(100,p.health+dt*8);
  p.hit=Math.max(0,p.hit-dt*5.8);
  p.hurt=Math.max(0,p.hurt-dt*2.7);
  p.recoil=Math.max(0,p.recoil-dt*10.4);
  if (p.reload>0) {
    p.reload=Math.max(0,p.reload-dt);
    if (p.reload===0) { p.ammo=gear[p.slot].capacity; sound.effect('ready'); }
  }
  const aim = input.aim && !p.reload && !p.drawTime && p.slot!==4 ? 1 : 0;
  p.aim=lerp(p.aim,aim,1-Math.exp(-dt*14));
  const turnSpeed=dt*(2.08-1.32*p.aim);
  p.yaw-=input.turn*turnSpeed;
  p.pitch=clamp(p.pitch+input.tilt*turnSpeed*.77,-1.38,1.38);
  const len=Math.hypot(input.x,input.z);
  p.sprinting=!!input.sprint && len>.2 && p.aim<.35 && !input.fire;
  p.inspectTime=input.fire || input.aim || p.sprinting ? 0 : Math.max(0,p.inspectTime-dt);
  p.ultimateTime=Math.max(0,(p.ultimateTime||0)-dt);
  p.moving=lerp(p.moving, Math.min(1,len),1-Math.exp(-12*dt));
  const stride=dt*(p.sprinting ? 8.65 : 5.55-p.aim*2.4)/Math.max(len,1);
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
  arena.nav.move(p.pos,(input.x*cos-input.z*sin)*stride,(-input.x*sin-input.z*cos)*stride,.41);
  if (p.vy>0 || p.pos.y>1.72) {
    p.vy-=19*dt;
    p.pos.y=Math.max(1.72,p.pos.y+p.vy*dt);
    if (p.pos.y<=1.72) { p.vy=0; sound.effect('land'); }
  } else if (len>.1) {
    p.walk+=stride*len;
    if (p.walk-p.foot>2.1) { p.foot=p.walk; sound.effect('step'); }
  }
}

function updateCamera() {
  const {camera}=arena;
  const bob = reducedMotion.matches ? 0 : Math.sin(player.walk*2.98)*player.moving*(player.sprinting?.048:.026);
  camera.position.copy(player.pos);
  camera.position.y+=bob;
  camera.rotation.set(player.pitch,player.yaw,bob*.1,'YXZ');
  const portrait=clamp((.95-camera.aspect)*46,0,26);
  const fov=72+portrait-(player.slot===2 ? 34 : 25)*player.aim+(player.sprinting?3:0);
  if (Math.abs(camera.fov-fov)>.015) { camera.fov=fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(true);
}

function updateWeapon(dt) {
  const p=player;
  arena.weapon.update({time:p.elapsed,dt,aspect:arena.camera.aspect,moving:p.moving,sprinting:p.sprinting,
    yaw:p.yaw,pitch:p.pitch,zone,lightning:arena.atmosphere.lightning,
    slot:p.slot,capacity:gear[p.slot].capacity,draw:Math.sin(Math.PI*p.drawTime/equipTime),combo:p.combo,
    swing:p.swingTime ? 1-p.swingTime/p.swingDuration : 0,
    inspect:p.inspectTime ? 1-p.inspectTime/inspectDuration : 0,
    ultimate:p.ultimateTime||0, ultimateCharge:p.ultimate||0,
    aim:p.aim,reload:p.reload ? 1-p.reload/reloadDuration() : 0,recoil:p.recoil,ammo:p.ammo,lookX:lastX,lookY:lastY});
}

function renderGame(dt) {
  const {renderer,scene,camera,weapon,platform,sectors,atmosphere,hud}=arena;
  const time=player.elapsed;
  platform.update(time,dt);
  sectors.update(time,dt);
  atmosphere.update(time,dt);
  updateWeapon(dt);
  lastX*=Math.exp(-dt*20);
  lastY*=Math.exp(-dt*20);
  if (arena.barrier.visible) {
    arena.barrier.rotation.y=time*.046;
    arena.barrier.material.uniforms.clock.value=time;
    arena.barrier.material.uniforms.impact.value=boss?.flash||0;
  }
  for (const e of enemies) e.model.update(time,dt,e.moving,e.flash,e.power,e.stage||1,e.hp/e.maxHp,e);
  arena.lighting.update(time,zone,player,enemies);
  renderer.clear();
  renderer.render(scene,camera);
  renderer.clearDepth();
  renderer.render(weapon.scene,weapon.camera);
  const item=gear[player.slot];
  const low = item.capacity && player.ammo<=Math.ceil(item.capacity/6);
  const charging = player.reload ? '正在更换电池' : low && !touch ? 'R　更换电池' : '';
  let guidance='';
  if (time<7) guidance=touch ? '左侧移动　右侧滑动转向　按住准星攻击' : 'WASD　移动　　左键　攻击　　右键　瞄准';
  else if (time<14) guidance=touch ? '轻触切换轮换武器　满能量时点按大招' : '1 – 6　切换武器　　K　检视　　E　大招';
  hud.render({camera,player,enemies,mission,boss,notice,warning,guidance,charging,item,upgrade:zone ? campaign[zone].perk : '',touch,aimTarget:traceShot()[0]?.enemy});
}

function simulate(dt,input) {
  if (sceneLeft) { tickChapter(dt); return; }
  player.elapsed+=dt;
  if (noticeLeft>0 && (noticeLeft-=dt)<=0) notice='';
  movePlayer(dt,input);
  updateCamera();
  updateGear(dt);
  arena.effects.update(dt);
  const {point,progress,inside}=mission;
  arena.objectives.update(player.elapsed,point?.x||0,point?.z||0,progress,inside,player.pos.x,player.pos.z,player.yaw,zone>=3);
  if (boss && boss.hp===0) updateShutdown();
  if (!encounter.cleared) {
    updateEnemies(dt);
    if (input.fire && !player.reload && !player.drawTime && player.shotTimer===0) firePulse();
    if (zone>=3) droneShot();
    warning=arena.threats.update(dt,player,hurt);
    if(!warning && enemies.some(e=>{
      if(!e.rush) return false;
      const dx=player.pos.x-e.pos.x,dz=player.pos.z-e.pos.z;
      const along=dx*e.rush.x+dz*e.rush.z;
      return along>-.3 && along<e.rush.left+1 && Math.abs(dx*e.rush.z-dz*e.rush.x)<1.23;
    })) warning='潮钳扑击　横向闪避';
    if (!player.health) { finishGame(false); return; }
  }
  updateMission(dt);
  updateComms();
}

function advance(gap) {
  sound.update(gap,Math.min(1,(enemies.length+(boss ? 4:0))/7));
  if (sceneLeft) { tickChapter(gap); return; }
  const steps=Math.max(1,Math.ceil(gap*60));
  const input=controls.read();
  for (let i=0; i<steps && status==='active'; i++) simulate(gap/steps,input);
  if (status!=='active') return;
  arena.adapt(gap);
  renderGame(gap);
}
