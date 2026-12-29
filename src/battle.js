// The luminous cores and hulls use separate intersections. All coordinates
// are relative to each robot's forward axis, not the current camera.
const bodies={
  walker:{hp:122,speed:2.28,reach:7,radius:.56,core:[1.62,.43,.305],hull:[.67,1.15,.50,1.15],damage:8,rate:3.35,reward:100},
  flyer:{hp:95,speed:3.18,reach:10,radius:.5,core:[0,.44,.265],hull:[.96,.47,.52,0],damage:8,rate:3.1,reward:130,altitude:3.75},
  seeker:{hp:74,speed:4.42,reach:3.8,radius:.4,core:[0,.34,.245],hull:[.72,.39,.45,0],damage:6,rate:2.45,reward:140,altitude:2.27},
  crab:{name:'潮钳',hp:152,speed:3.45,reach:6.8,radius:.88,core:[.82,.65,.29],hull:[1.29,.66,.91,.72],damage:12,rate:3.6,reward:160,delay:.91},
  medusa:{name:'灯母',hp:118,speed:2.65,reach:12,radius:.85,core:[0,.45,.29],hull:[.84,1.04,.74,-.33],damage:10,rate:4.7,reward:190,altitude:4.23,delay:.94},
  manta:{name:'掠海鳐',hp:132,speed:5.1,reach:10,radius:1.13,core:[0,.75,.33],hull:[1.94,.48,.82,.015],damage:7,rate:3.52,reward:175,altitude:4.05,delay:.84},
  wasp:{name:'刺蜂',hp:94,speed:5.1,reach:9,radius:.76,core:[0,.52,.25],hull:[1.06,.46,.66,0],damage:5,rate:3.3,reward:155,altitude:3.4,delay:.78},
  warden:{name:'港卫',hp:318,speed:1.97,reach:12,radius:.92,core:[.92,.56,.3],hull:[1.02,.87,.79,.87],damage:14,rate:4.45,reward:275,delay:1.02},
  eel:{name:'电鳗',hp:105,speed:3.84,reach:6,radius:.55,core:[.62,.44,.22],hull:[.55,.6,.57,.18],damage:10,rate:3.3,reward:165,altitude:1.15,delay:.74},
  brute:{hp:476,speed:1.65,reach:9,radius:1.08,core:[2.22,.82,.5],hull:[1.53,1.9,.88,1.9],damage:13,rate:3.9,reward:350},
  boss:{hp:bossHealth,speed:0,reach:65,radius:3.8,core:[5.55,2.05,1.17],hull:[4.09,4.67,1.9,4.67],damage:10,rate:2.8,reward:4800}
};
const robotPool = Object.fromEntries(Object.keys(bodies).map(k => [k,[]]));
const shotRay=new THREE.Ray(), impactPoint=new Vec(), coreSphere=new THREE.Sphere(), hullBox=new THREE.Box3();
const direction=new Vec(), tip=new Vec(), aimAt=new Vec();
function locateCore(enemy) {
  const [y,z]=enemy.type.core;
  const angle=enemy.rush?.angle ?? Math.atan2(player.pos.x-enemy.pos.x,player.pos.z-enemy.pos.z);
  enemy.model.root.rotation.y=angle;
  enemy.core.set(enemy.pos.x+z*Math.sin(angle),enemy.pos.y+y,enemy.pos.z+z*Math.cos(angle));
}

function spawnEnemy(kind,x,z) {
  const type = bodies[kind];
  const model = robotPool[kind].pop() ?? arena.robot(kind);
  model.root.rotation.set(0,0,0);
  model.root.scale.setScalar(1);
  const pos=model.root.position;
  pos.set(x,type.altitude||0,z);
  if (type.altitude) pos.y=arena.nav.flightHeight(pos,pos.y,type.radius,kind==='medusa'?2.15:.7);
  else arena.nav.move(pos,0,0,type.radius);
  const maxHp=kind==='boss' ? type.hp : Math.round(type.hp*(1+zone*.065));
  const enemy={kind,type,model,pos,maxHp,hp:maxHp,core:new Vec(),angle:Math.random()*6.28,
    nextPath:0,route:null,flash:0,power:0,moving:0,attack:2.2+Math.random()*2,round:0,aim:new Vec(),
    rush:null,recover:0,bank:0,repair:null,repaired:0,linkTime:0};
  locateCore(enemy);
  model.update(player.elapsed,0,0,0,0);
  arena.scene.add(model.root);
  enemies.push(enemy);
  return enemy;
}

function removeUnit(enemy) {
  arena.scene.remove(enemy.model.root);
  robotPool[enemy.kind].push(enemy.model);
  enemies.splice(enemies.indexOf(enemy),1);
}
function clearBattle() {
  while(enemies.length) removeUnit(enemies[enemies.length-1]);
  boss=null;
  arena.barrier.visible=false;
  arena.threats.clear();
  arena.effects.clear();
}
function setBossBarrier(active) {
  arena.barrier.visible=active;
  boss.protected=active;
}

function traceShot() {
  const {camera,nav}=arena;
  camera.getWorldDirection(direction);
  shotRay.set(camera.position,direction);
  const limit=nav.obstacle(camera.position,direction,70);
  const results=[];
  for (const enemy of enemies) {
    const {type,pos,core}=enemy;
    const [w,h,d,y]=type.hull;
    const yaw=enemy.model.root.rotation.y;
    const sx=Math.abs(Math.sin(yaw)), sz=Math.abs(Math.cos(yaw));
    const ex=Math.sqrt((w*sz)**2+(d*sx)**2), ez=Math.sqrt((w*sx)**2+(d*sz)**2);
    hullBox.min.set(pos.x-ex,pos.y+y-h,pos.z-ez);
    hullBox.max.set(pos.x+ex,pos.y+y+h,pos.z+ez);
    const assist = touch ? .14 : .035;
    coreSphere.set(core,type.core[2]+assist);
    const crit = !!shotRay.intersectSphere(coreSphere,impactPoint);
    if (!crit && !shotRay.intersectBox(hullBox,impactPoint)) continue;
    const t = impactPoint.distanceTo(camera.position);
    if (t <= limit && (player.slot!==4 || inSweep(enemy,direction))) results.push({enemy,t,crit});
  }
  results.sort((a,b) => a.t-b.t);
  return results;
}

function strike(enemy,damage,crit,primary,charge=true) {
  if (enemy.hp<=0) return;
  if (enemy.protected) {
    enemy.flash=.7;
    if (primary && !notice) cue('护盾生效　·　前往蓝圈解除',1.8);
    return;
  }
  const floor = enemy===boss ? bossHealth * bossStages[stageIndex()+1] : 0;
  enemy.hp=Math.max(floor,enemy.hp-damage);
  enemy.flash=.92;
  if (primary) {
    player.ultimate=Math.min(100,(player.ultimate||0)+(crit ? 5 : 2));
    player.hit=1;
    player.crit=crit;
    player.kill=enemy.hp<=0;
    player.hits++;
    sound.effect(crit ? 'crit' : 'hit');
  }
  if (enemy.hp>0) return;
  if (enemy!==boss) encounter.defeated++;
  player.score+=enemy.type.reward + (crit ? 50 : 0);
  player.kills++;
  if (charge) player.ultimate=Math.min(100,player.ultimate+8);
  player.health=Math.min(100,player.health+(enemy.kind==='brute'?12:3));
  arena.effects.burst(enemy.core,enemy===boss ? 2.6 : enemy.kind==='brute' ? 1.7 : 1);
  sound.effect(enemy===boss ? 'blast' : 'kill');
  if (enemy===boss) {
    enemy.power=0;
    enemy.shutdownTime=player.elapsed;
    enemy.shutdownStep=0;
  } else removeUnit(enemy);
}

// The last responder returns the pilot's knock, then settles to the deck.
const shutdownEvents = [[.16,-2.67,6.7,1.1],[.43,2.58,6.65,1.4],[.84,-1.9,4.7,.92],[1.33,0,3.2,2.38],[2.1,0,1.05,1.6]];
const shutdownPoint = new Vec();
function updateShutdown() {
  const age=player.elapsed-boss.shutdownTime;
  const drop=THREE.MathUtils.smoothstep(age,.43,2.18);
  const root=boss.model.root;
  root.rotation.x=drop*.36;
  root.rotation.z=-.135*drop;
  root.position.y=-2.54*drop;
  boss.flash=Math.max(0,1-age*4);
  boss.power=0;
  const event=shutdownEvents[boss.shutdownStep];
  if (!event || age<event[0]) return;
  const [,x,y,size]=event;
  shutdownPoint.set(x,y,-16.25+drop*1.5);
  arena.effects.burst(shutdownPoint,size);
  sound.effect(size>=2 ? 'blast' : 'kill');
  boss.shutdownStep++;
  if (boss.shutdownStep===shutdownEvents.length) sound.effect('knock');
}

function closestVisible(origin,maxRange,except=null) {
  let best = null;
  for (const enemy of enemies) {
    if (enemy===except || enemy.protected) continue;
    const dist=enemy.core.distanceTo(origin);
    if (dist<maxRange && arena.nav.clear(origin,enemy.core)) { best=enemy; maxRange=dist; }
  }
  return best;
}

const arcDelta = new Vec();
function inSweep(enemy,forward) {
  const {camera,nav}=arena;
  aimAt.copy(enemy.core);
  if (enemy===boss) aimAt.y=clamp(camera.position.y,1.15,5.55);
  const dist=arcDelta.subVectors(aimAt,camera.position).length();
  if (dist>3.55+enemy.type.radius*.67 || arcDelta.normalize().dot(forward)<.44) return false;
  return nav.clear(camera.position,aimAt);
}

function slashArc() {
  const {camera,effects}=arena;
  camera.getWorldDirection(direction);
  let primary=true;
  for (const e of [...enemies]) {
    if (!inSweep(e,direction)) continue;
    effects.impact(aimAt,true);
    strike(e,e===boss ? 220 : 208,false,primary);
    primary=false;
  }
  if(!primary) sound.effect('arc');
}
function novaBurst(center,first) {
  arena.effects.burst(center,.98);
  sound.effect('novaHit');
  for (const e of [...enemies]) {
    if(e===first || e.protected) continue;
    const d=e.core.distanceTo(center);
    if (d>=4.7 || !arena.nav.clear(center,e.core)) continue;
    strike(e,Math.round(143-19*d),false,false);
  }
}
function muzzlePoint() {
  const {weapon,camera}=arena;
  updateWeapon(0);
  tip.set(weapon.muzzle.x*2-1,1-weapon.muzzle.y*2,.1).unproject(camera);
  return tip.sub(camera.position).normalize().multiplyScalar(.63).add(camera.position);
}

function activateUltimate() {
  if (status!=='active' || sceneLeft || encounter.cleared || player.ultimate<100 || player.reload || player.drawTime || player.swingTime) return;
  const {camera,effects,nav}=arena;
  const slot=player.slot, item=gear[slot];
  camera.getWorldDirection(direction);
  const eye=camera.position;
  const visible=enemies.filter(e=>e.hp>0 && !e.protected && nav.clear(eye,e.core));
  const alignment=e=>arcDelta.subVectors(e.core,eye).normalize().dot(direction);
  visible.sort((a,b)=>alignment(b)-alignment(a));
  let targets=visible.slice(0,5), center;
  if (slot===1) {
    const hit=traceShot()[0];
    center=eye.clone().addScaledVector(direction,Math.max(0,(hit?.t ?? nav.obstacle(eye,direction,16))-.05));
    targets=visible.filter(e=>e.core.distanceTo(center)<8.2 && nav.clear(center,e.core));
  } else if (slot===2) {
    // A wide piercing beam follows the sight line up to the first wall.
    shotRay.set(eye,direction);
    center=shotRay.at(nav.obstacle(eye,direction,72),new Vec());
    targets=visible.filter(e=>alignment(e)>0 && shotRay.distanceToPoint(e.core)<3.6+e.type.radius);
  } else if (slot===3) {
    targets=[];
    let origin=eye;
    while(visible.length && targets.length<7) {
      visible.sort((a,b)=>a.core.distanceToSquared(origin)-b.core.distanceToSquared(origin));
      const i=visible.findIndex(e=>nav.clear(origin,e.core));
      if(i<0) break;
      const next=visible.splice(i,1)[0];
      targets.push(next);
      origin=next.core;
    }
  } else if (slot===4) {
    targets=visible.filter(e=>e.core.distanceTo(eye)<7.5+e.type.radius && alignment(e)>.12);
  } else if (slot===5) targets=visible.slice(0,6);
  if (!targets.length) { cue(slot===4 ? '靠近目标，面向敌群' : '未锁定目标 · 能量保留',1.2); return; }
  player.ultimate=player.inspectTime=0;
  player.ultimateTime=2.8;
  player.recoil=1;
  const origin=muzzlePoint();
  cue('大招　·　'+item.ultimate,2.1);
  sound.effect(slot===3 ? 'arc' : slot===4 ? 'swing' : 'novaHit');
  if (slot===1) { effects.beam(origin,center,slot); effects.burst(center,3.35); }
  if (slot===2) effects.beam(origin,center,slot);
  if (slot===4) { player.swingDuration=player.swingTime=.56; player.combo=1-player.combo; }
  if (slot===5) player.health=Math.min(100,player.health+25);
  let previous=origin;
  for (const e of targets) {
    if (slot===3 || slot===4) effects.arc(previous,e.core);
    else if (slot!==1) effects.beam(origin,e.core,slot);
    previous=e.core;
    effects.impact(e.core,true);
    const damage=[235,520,410,195,470,205][slot];
    strike(e,e===boss ? damage*3 : damage,true,false,false);
  }
}
function firePulse() {
  const item=gear[player.slot];
  if (item.capacity && player.ammo<=0) {reload(); return;}
  player.shotTimer=item.period*(zone>=4 ? .82 : 1);
  player.shots++;
  sound.effect(item.sound);
  if(player.slot===4) {
    player.swingDuration=player.swingTime=player.shotTimer;
    player.combo=1-player.combo;
    player.slashPending=true;
    return;
  }
  player.ammo--;
  player.recoil=1;
  if (player.slot===3) player.arcCount++;
  const {weapon,camera,effects,nav}=arena;
  const hits=traceShot();
  muzzlePoint();
  const distance=nav.obstacle(camera.position,direction,55);
  const maxTargets=player.slot===2 ? 5 : zone>=1 && player.slot!==1 ? 2 : 1;
  const blocked=hits.findIndex(hit=>hit.enemy.protected);
  const count=Math.min(hits.length,maxTargets,blocked<0 ? Infinity : blocked+1);
  const t=count ? hits[count-1].t : distance;
  shotRay.at(t,impactPoint);
  effects.beam(tip,impactPoint,player.slot);
  if (player.slot===1 && t<55) {
    aimAt.copy(impactPoint).addScaledVector(direction,-.035);
    novaBurst(aimAt,hits[0]?.enemy);
  }
  if (!hits.length && distance<55) effects.impact(impactPoint);
  for (let i=0;i<count;i++) {
    const {enemy,t,crit}=hits[i];
    if (enemy.hp<=0) continue;
    shotRay.at(t,impactPoint);
    effects.impact(impactPoint,crit);
    const power = enemy===boss ? (crit ? item.weak : item.boss) : (crit ? item.critical*(zone===5?1.21:1) : item.damage);
    strike(enemy,Math.ceil(power*(i===0 ? 1 : player.slot===2 ? .91 : .72)),crit,i===0);
  }
  const target=hits[0]?.enemy;
  const arc=player.slot===3 ? player.arcCount%3===0 : zone>=2 && player.shots%3===0;
  if (arc && target && !target.protected) {
    const other=closestVisible(target.core,8,target);
    if (other) { effects.arc(target.core,other.core); strike(other,50,false,false); sound.effect('arc'); }
  }
  if (player.ammo===0) reload();
}

function droneShot() {
  if (player.droneTimer>0) return;
  player.droneTimer=.3;
  const start=arena.objectives.dronePoint;
  const enemy=closestVisible(start,25);
  if (!enemy) return;
  arena.effects.arc(start,enemy.core);
  arena.effects.impact(enemy.core,false);
  strike(enemy,enemy===boss?20:56,false,false);
  player.droneTimer=1.65;
  sound.effect('arc');
}

// Aim is frozen during the tell. The deck marker and the run share this axis.
function rushAttack(e,dt,dist) {
  const {nav,effects}=arena;
  const {pos,type}=e;
  if(e.recover>0) {
    e.recover-=dt;
    e.moving=e.power=0;
    return true;
  }
  if(!e.rush) {
    e.attack=Math.max(type.delay,e.attack-dt);
    if(e.attack>type.delay || dist>(e.kind==='eel'?9:7.5) || !nav.clear(e.core,player.pos)) return false;
    const angle=Math.atan2(player.pos.x-pos.x,player.pos.z-pos.z), x=Math.sin(angle), z=Math.cos(angle);
    const length=nav.runout(pos,x,z,dist+1.45,type.radius);
    if(length<dist-.6) return false;
    e.rush={x,z,angle,length,left:length,hit:false};
    e.route=null;
    sound.effect('warning');
  }
  const r=e.rush;
  e.moving=0;
  if(e.attack>0) {
    e.attack=Math.max(0,e.attack-dt);
    e.power=1-e.attack/type.delay;
    return true;
  }
  const stride=Math.min(r.left,dt*(e.kind==='eel'?19:14.2));
  nav.move(pos,r.x*stride,r.z*stride,type.radius);
  r.left-=stride;
  e.power=.22;
  e.moving=1;
  if(!r.hit && distanceXZ(pos,player.pos)<1.23 && player.pos.y<2.57 && nav.clear(e.core,player.pos)) {
    hurt(type.damage);
    r.hit=true;
  }
  if(r.left<=.001) {
    effects.impact(aimAt.set(pos.x,.08,pos.z),true);
    e.rush=null;
    e.recover=.58;
    e.power=0;
    e.attack=type.rate-zone*.1;
    e.round++;
    sound.effect('land');
  }
  return true;
}

function repairTarget(e) {
  let best=null, loss=0;
  for(const unit of enemies) {
    if(unit.kind==='medusa' || unit===boss || unit.hp<=0 || unit.maxHp-unit.hp<=loss) continue;
    if(e.core.distanceToSquared(unit.core)>121 || !arena.nav.clear(e.core,unit.core)) continue;
    best=unit;
    loss=unit.maxHp-unit.hp;
  }
  return best;
}

function walkEnemy(e,dt,dist,t) {
  const {nav}=arena;
  const {pos,type}=e;
  const speed=type.speed*dt;
  const dx=player.pos.x-pos.x,dz=player.pos.z-pos.z;
  const air=!!type.altitude;
  const sight=nav.clear(e.core,player.pos);
  const crab=e.kind==='crab', manta=e.kind==='manta', jelly=e.kind==='medusa';
  const advance = dist>type.reach || !sight || (crab && e.attack<=type.delay);
  const strafe = air ? .58*Math.sin(t*.96+e.angle) : .15*Math.sin(t+e.angle);
  let vx=0, vz=0;
  if (advance) {
    if (air) e.route=player.pos;
    else if (!e.route || e.nextPath<=0 || distanceXZ(pos,e.route)<.18) {
      e.route=nav.next(pos,player.pos,type.radius);
      e.nextPath=.26;
    }
    e.nextPath-=dt;
    const norm=Math.max(.01,distanceXZ(e.route,pos));
    vx=(e.route.x-pos.x)/norm;
    vz=(e.route.z-pos.z)/norm;
  } else {
    vx=dz/dist*strafe;
    vz=-dx/dist*strafe;
  }
  if (crab && sight && dist<10 && e.attack>type.delay) {
    const sideways=.74*Math.sin(t*2.2+e.angle);
    vx+=dz/dist*sideways;
    vz-=dx/dist*sideways;
  }
  if(manta || jelly) {
    const swing=Math.sin(t*(manta ? .79 : .51)+e.angle);
    const cross=manta ? .92*swing : .39*swing;
    const closing=!sight ? .9 : manta ? clamp((dist-9)*.29,-.83,.82)+.48*e.power : clamp((dist-12)*.27,-.68,1)*(.81+.19*Math.cos(3*t+e.angle));
    vx=(dx*closing+dz*cross)/dist;
    vz=(dz*closing-dx*cross)/dist;
    e.bank=lerp(e.bank,cross,1-Math.exp(-dt*4));
  }
  if (e.kind==='wasp' && sight) {
    const cross=Math.sin(2*t+e.angle)*(1-.84*e.power);
    const closing=clamp((dist-9)*.32,-.65,.94);
    vx=(dx*closing+dz*cross)/dist;
    vz=(dz*closing-dx*cross)/dist;
    e.bank=cross;
  }
  if (dist<2.1) { vx=-dx/dist; vz=-dz/dist; }
  for (const other of enemies) {
    if (other===e || Math.abs(other.pos.y-pos.y)>2.8) continue;
    const len=distanceXZ(pos,other.pos);
    const spread=type.radius+other.type.radius+.43;
    if (len<spread && len>.001) {
      const push=(spread-len)/len*1.6;
      vx+=(pos.x-other.pos.x)*push;
      vz+=(pos.z-other.pos.z)*push;
    }
  }
  e.moving=Math.min(1,Math.hypot(vx,vz));
  if (air) {
    const margin=manta ? 2.2 : 1.2;
    pos.x=clamp(pos.x+vx*speed,DECK.minX+margin,DECK.maxX-margin);
    pos.z=clamp(pos.z+vz*speed,DECK.minZ+margin,DECK.maxZ-margin);
    const cruise=type.altitude+Math.sin(t*1.96+e.angle)*.36;
    if(manta || jelly) {
      const dive=manta ? 2.43*e.power : .22*e.power;
      const height=lerp(pos.y,cruise-dive,1-Math.exp(-dt*(manta ? 6 : 3)));
      pos.y=nav.flightHeight(pos,height,manta ? 2.12 : type.radius,manta ? 1.18 : 2.15);
    } else pos.y=e.kind==='seeker' ? nav.flightHeight(pos,cruise+.98*clamp((dist-5)/4,0,1),type.radius) : nav.flightHeight(pos,cruise,type.radius,.76);
  } else nav.move(pos,vx*speed,vz*speed,type.radius);
}

function enemyAttack(e) {
  const {threats}=arena;
  const {core,type,aim}=e;
  e.round++;
  if(e.kind==='medusa') {
    const ally=e.repair;
    if(!ally) threats.blast(aim.x,aim.z,2.06,1.68,type.damage);
    else if(ally.hp>0 && core.distanceToSquared(ally.core)<=144 && arena.nav.clear(core,ally.core)) {
      ally.hp=Math.min(ally.maxHp,ally.hp+42);
      ally.repaired=.75;
      arena.effects.arc(core,ally.core);
      sound.effect('arc');
    }
    e.repair=null;
    return;
  }
  if(e.kind==='warden') {
    threats.blast(aim.x,aim.z,2.42,1.62,type.damage);
    if(e.round%2===0) threats.blast(aim.x+(aim.x>0?-3.3:3.3),aim.z,1.95,2.03,type.damage);
    return;
  }
  if(e.kind==='wasp') {
    for(const speed of [11,16]) threats.bolt(core,aim,speed,type.damage,.88);
    sound.effect('bolt');
    return;
  }
  if(e.kind==='manta') {
    const yaw=e.model.root.rotation.y;
    for(const side of [-1,1]) {
      const x=side*Math.cos(yaw), z=-side*Math.sin(yaw);
      tip.set(e.pos.x+x*1.32,e.pos.y+.14-e.bank*side*.41,e.pos.z+z*1.32);
      aimAt.set(aim.x-x*.28,aim.y,aim.z-z*.28);
      threats.bolt(tip,aimAt,12.5+zone*.34,type.damage,1.18);
    }
    sound.effect('bolt');
    return;
  }
  const count=e===boss ? 5+2*(e.stage-1) : e.kind==='brute' ? 3 : 1;
  const angle=Math.atan2(aim.x-core.x,aim.z-core.z);
  const dist=Math.max(5,distanceXZ(core,aim));
  for(let i=0;i<count;i++) {
    const spread=(i-(count-1)/2)*dist*(e===boss ? .105:.135);
    aimAt.set(aim.x+spread*Math.cos(angle),aim.y,aim.z-spread*Math.sin(angle));
    threats.bolt(core,aimAt,e===boss?13.2:9.5+zone*.45,type.damage,e===boss?2.1:e.kind==='brute'?1.55:1);
  }
  if (e.kind==='brute' && e.round%2===0) threats.blast(aim.x,aim.z,2.55,1.8,17);
  const pan = ((core.x-player.pos.x)*Math.cos(player.yaw)-(core.z-player.pos.z)*Math.sin(player.yaw))/dist;
  sound.effect('bolt',pan);
}

function updateEnemies(dt) {
  for (const e of enemies) {
    const dist=Math.max(.01,distanceXZ(e.pos,player.pos));
    e.repaired=Math.max(0,e.repaired-dt);
    const charger=e.kind==='crab'||e.kind==='eel';
    const rushing=charger && rushAttack(e,dt,dist);
    if (e!==boss && !rushing) walkEnemy(e,dt,dist,player.elapsed);
    locateCore(e);
    e.flash=Math.max(0,e.flash-dt*6.5);
    if(charger) continue;
    const delay=e===boss ? 1.06 : e.type.delay ?? .66;
    const canSee=dist<44 && arena.nav.clear(e.core,player.pos);
    if (!canSee && !e.repair) { e.attack=Math.max(e.attack,delay+.17); e.power=0; continue; }
    if (e.attack>delay && e.attack-dt<=delay) {
      e.aim.copy(player.pos);
      e.aim.y-=.39;
      if(e.kind==='medusa') { e.repair=repairTarget(e); e.linkTime=0; }
    }
    if(e.repair && e.repair.hp>0 && (e.linkTime-=dt)<=0 && arena.nav.clear(e.core,e.repair.core)) {
      arena.effects.arc(e.core,e.repair.core);
      e.linkTime=.14;
    }
    e.attack-=dt;
    e.power=clamp(1-e.attack/delay,0,1);
    if (e.attack<=0) {
      enemyAttack(e);
      e.attack=e.type.rate+Math.random()*.72-(e===boss ? (e.stage-1)*.35:zone*.075);
      e.power=0;
    }
  }
  if (boss && encounter.time>=encounter.nextHazard) {
    const {threats}=arena;
    const {x,z}=player.pos;
    if (boss.stage>=2) {
      threats.wave(boss.pos.x,boss.pos.z,10,16);
      sound.effect('wave');
    }
    if (boss.stage===3) {
      threats.blast(x,z,3,1.65,21);
      for (const side of [-1,1]) threats.blast(x+side*4.6,z-1.7,2.6,2.15,19);
    }
    encounter.nextHazard=encounter.time+(boss.stage===3?7.2:9.5);
  }
}
