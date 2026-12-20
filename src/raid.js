// Each entry is a recoverable encounter. Coordinates are in deck metres.
const assault = (title,count,roster,info) => ({title,kind:'advance',count,roster,info});
const capture = (kind,title,path,seconds,roster,info) => ({kind,title,path,seconds,roster,info});
const convoy = (title,path,roster) => capture('escort',title,path,16,roster,'跟随能源车，在蓝圈内为它供能。');
const bossStages = [1,.70,.35,0];
const bossHealth = 56000;
const campaign = [
  {name:'海上登陆区',minutes:4,goal:'夺回甲板',perk:'潮汐脉冲',tasks:[
    assault('清除先遣机群',20,'wcmjwwfc','瞄准橙色核心，侧移躲开潮钳扑击。'),
    capture('hold','接通甲板电源',[[0,3]],5,'wcwfjw','在中央蓝圈内维持供电。'),
    assault('拦截低空突袭',24,'mwjfswmc','掠海鳐俯冲时，横移避开双翼弹。'),
    assault('突破外围封锁',23,'cwmfjwb','击破黄色重装机甲和护卫。')
  ]},
  {name:'货运枢纽',minutes:5,goal:'护送能源车',perk:'脉冲穿透',tasks:[
    convoy('护送能源车出港',[[0,12],[-2,4],[-10,2],[-13,-1],[-13,-12]],'ccswfjw'),
    assault('清理西侧装卸区',26,'fcwmbsj','在下一批能源车到达前清理机群。'),
    convoy('穿过集装箱区',[[-13,-12],[-3,-15],[4,-11],[4,1],[11,2]],'scfmwb'),
    capture('hold','转接备用电池',[[11,2],[0,3]],5,'wjscmf','依次接通两座充电台。'),
    convoy('送达冷却泵站',[[0,3],[3,8],[8.8,4],[13.8,-3.5],[13,-10],[6,-16],[0,-19]],'bcwfsm')
  ]},
  {name:'冷却泵站',minutes:5,goal:'重启冷却',perk:'连锁电弧',tasks:[
    capture('pump','启动一号冷却泵',[[-9,1]],5,'jwcsmwb','进入阀台蓝圈，恢复进水。'),
    assault('阻断维修机群',27,'sjfcmjb','优先击落灯母，切断修复电弧。'),
    capture('pump','平衡双侧压力',[[9,2],[9,-13]],5,'cwbsmj','依次调平东侧两台阀门。'),
    capture('pump','疏通回流管线',[[-11,-14],[0,-7],[-7,4]],5,'jsmwbw','依次接通三处回流阀。'),
    assault('守住冷却总闸',26,'bcsmjwb','躲开重装机甲的红色冲击区。')
  ]},
  {name:'雷达阵列',minutes:5,goal:'夺回制空权',perk:'追踪无人机',tasks:[
    capture('radar','校准南侧天线',[[-3,13],[11,15]],5,'mfsjwc','依次对准两座南侧天线。'),
    assault('击退蜂群攻势',32,'fmsjfsm','红色小型机体会高速接近。'),
    capture('radar','接通北侧阵列',[[12,-15],[-10,-14]],5,'wmfjsc','沿蓝色信标接通两座雷达。'),
    assault('清除干扰机',30,'sjmbsfw','优先击落空中干扰机。'),
    capture('radar','完成三角定位',[[-12,1],[10,3],[0,-10]],5,'bmjwcf','占领三处天线，锁定泰坦。')
  ]},
  {name:'涡轮机库',minutes:5,goal:'突破重装防线',perk:'过载模式',tasks:[
    assault('击破第一道防线',27,'bcsjbw','重装机甲正在增援，利用掩体周旋。'),
    capture('hold','关闭双侧涡轮',[[11,3],[-10,2]],5,'cwmbbsj','进入两侧控制圈，切断涡轮供电。'),
    assault('拦截装甲纵队',26,'bcsbjm','保持移动，躲避重装机甲轰击。'),
    convoy('运送过载电池',[[-10,2],[-4,5],[3,1],[2,-12],[-8,-15],[0,-19]],'bbmfwc'),
    assault('肃清核心通道',27,'bjbwcm','摧毁最后一批重装守卫。')
  ]},
  {name:'主反应堆',minutes:6,goal:'让泰坦停机',perk:'潮汐超载',tasks:[
    capture('hold','解除泰坦外盾',[[0,3]],5,'wcjfm','蓝圈内破解护盾，留意扇形弹幕。'),
    {kind:'boss',title:'击碎外层装甲',roster:'wmcs',info:'攻击橙色核心，将耐久压至 70%。'},
    capture('pump','切断装甲再生',[[-10,2],[10,1]],5,'sjcfm','接通两个冷却阀，跳过冲击波。'),
    {kind:'boss',title:'破坏泰坦动力',roster:'fmws',info:'压至 35% 耐久，跳跃躲避冲击波。'},
    capture('radar','标定暴走核心',[[11,15],[0,3],[-11,-12]],5,'sjcm','接通三座雷达，离开红色落点。'),
    {kind:'boss',title:'让泰坦停机',roster:'mcfs',info:'躲开连续落雷，击破失控核心。'}
  ]}
];

const mission = {};
let zone = 0, step = 0, task, encounter, boss;
const distanceXZ = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const stageIndex = () => Math.floor(step/2);
const modelNames = {w:'walker',f:'flyer',s:'seeker',b:'brute',c:'crab',j:'medusa',m:'manta'};
// Chapters one through five occupy successive service platforms. The sixth
// returns to the original reactor deck for the Titan encounter.
const routeBase = [49,78,107,136,165];
function routePath(path, chapter, stepIndex, kind) {
  if (chapter >= 5) return path?.map(([x,z]) => [x,z]);
  const base = routeBase[chapter];
  if (path) {
    const radius=kind==='escort' ? .85 : .55;
    const points = path.map(([x,z]) => {
      const point={x:clamp(x,-13,13),z:clamp(z,-11,11)+base};
      arena.nav.move(point,0,0,radius);
      return [point.x,point.z];
    });
    if (kind==='escort') {
      const route=[points[0]];
      for (const [x,z] of points.slice(1)) {
        const target={x,z};
        let cursor={x:route[route.length-1][0],z:route[route.length-1][1]};
        for (let hop=0;hop<24;hop++) {
          const next=arena.nav.next(cursor,target,radius);
          if (Math.hypot(next.x-cursor.x,next.z-cursor.z)<.001) break;
          route.push([next.x,next.z]);
          cursor=next;
          if (Math.hypot(cursor.x-x,cursor.z-z)<.001) break;
        }
      }
      return route;
    }
    return points;
  }
  if (kind === 'advance') {
    return [[0,base+6],[0,base-7]];
  }
  return null;
}
function loadCheckpoint() {
  const cp = readData(saveKey);
  if (!cp || !Number.isInteger(cp.zone) || !Number.isInteger(cp.step) || !campaign[cp.zone]?.tasks[cp.step]) return null;
  if (['elapsed','kills','score','shots','hits'].some(key => !Number.isFinite(cp[key]) || cp[key] < 0)) return null;
  return cp;
}

function saveCheckpoint() {
  const {elapsed,kills,score,shots,hits} = player;
  checkpoint = {zone,step,elapsed,kills,score,shots,hits};
  store(saveKey,checkpoint);
}

function pathProgress() {
  if (!task.path || task.path.length < 2) return 0;
  const finish=task.path[task.path.length-1];
  if (Math.hypot(player.pos.x-finish[0],player.pos.z-finish[1])<2.35) return 1;
  let total = 0, best = 0, bestGap = Infinity;
  for (let i=1; i<task.path.length; i++) total += Math.hypot(task.path[i][0]-task.path[i-1][0],task.path[i][1]-task.path[i-1][1]);
  let walked = 0;
  for (let i=1; i<task.path.length; i++) {
    const [ax,az] = task.path[i-1], [bx,bz] = task.path[i];
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)||1;
    const t=clamp(((player.pos.x-ax)*dx+(player.pos.z-az)*dz)/(len*len),0,1);
    const px=ax+dx*t,pz=az+dz*t,gap=Math.hypot(player.pos.x-px,player.pos.z-pz);
    if (gap < bestGap) { bestGap=gap; best=(walked+len*t)/Math.max(.001,total); }
    walked+=len;
  }
  return clamp(best,0,1);
}

function updateMarker() {
  if (!task.path) return;
  const point = mission.point;
  if (task.kind === 'escort') {
    const pos = mission.progress*(task.path.length-1);
    const segment = Math.min(task.path.length-2,Math.floor(pos));
    const [x,z] = task.path[segment], [tx,tz] = task.path[segment+1];
    point.set(lerp(x,tx,pos-segment),0,lerp(z,tz,pos-segment));
  } else {
    const index = task.kind === 'advance'
      ? task.path.length-1
      : Math.min(task.path.length-1,Math.floor(mission.progress * task.path.length));
    const [x,z] = task.path[index];
    point.set(x,0,z);
  }
  mission.inside = distanceXZ(player.pos,point) <= 3.8;
}

function beginTask(resetPosition,fresh=false) {
  resetStory(!fresh || (zone>0 && step===0 && player.elapsed>0));
  clearBattle();
  const area = campaign[zone];
  const sourceTask = area.tasks[step];
  task = {...sourceTask, path:routePath(sourceTask.path,zone,step,sourceTask.kind)};
  encounter = {time:0,work:0,spawned:0,defeated:0,nextSpawn:0,sequence:0,nextHazard:6,cleared:0};
  Object.assign(mission,{
    sectorName:area.name,sectorNum:`${fmt(zone+1)} / 06`,stepNum:`${step+1} / ${area.tasks.length}`,
    taskName:task.title,taskInfo:task.info,taskStatus:'',taskCount:'',progress:0,
    point:task.path ? new Vec() : null,inside:false,
    layout:arena.platform.layout,
    route:task.path ? task.path.map(([x,z])=>[x,z]) : [],
    travel:task.kind === 'advance' || task.kind === 'escort'
  });
  if (resetPosition) {
    const startZ = zone < 5 ? routeBase[zone] + 12.5 : 14.5;
    player.pos.set(0,1.72,startZ);
    player.yaw = 0;
    player.pitch = zone === 5 ? .11 : -.007;
    player.vy = 0;
    player.aim = player.moving = 0;
  }
  player.health = 100;
  player.shield = player.cooldown = player.hurt = player.hit = player.reload = player.recoil = 0;
  prepareGear(fresh);
  player.immune = 2;
  player.shotTimer = player.droneTimer = 0;
  arena.sectors.set(zone,zone<5 ? routeBase[zone] : 0);
  arena.nav.set(arena.platform.layout);
  arena.atmosphere.set(zone);
  arena.objectives.set(task.path ? task.kind : 'off');
  updateMarker();
  updateCamera();
  arena.objectives.update(player.elapsed,mission.point?.x||0,mission.point?.z||0,0,mission.inside,player.pos.x,player.pos.z,player.yaw,zone>=3);
  if (zone === 5) {
    boss = spawnEnemy('boss',0,-17.8);
    boss.stage = stageIndex()+1;
    boss.hp = bossHealth * bossStages[stageIndex()];
    setBossBarrier(!!task.path);
  }
  if (zone === 0 && step === 0) {
    const base=routeBase[0];
    spawnEnemy('walker',0,base+1.6);
    spawnEnemy('crab',-3.6,base+3.5);
    spawnEnemy('manta',4.45,base-.4);
    spawnEnemy('medusa',-4.65,base-4.7).attack=5.8;
    encounter.spawned = enemies.length;
  } else if (!boss) {
    releaseEnemy();
    releaseEnemy();
  }
  encounter.nextSpawn = 2.8;
  notice = warning = '';
  updateMission(0);
  saveCheckpoint();
}

function releaseEnemy() {
  const index = encounter.spawned++;
  const kind = modelNames[task.roster[index % task.roster.length]];
  const base=zone<5 ? routeBase[zone] : 0;
  const gates = zone<5
    ? [[0,base-10],[-11,base-9],[11,base-9],[-12,base+3],[12,base+3],[-10,base+10],[10,base+10],[0,base+11]]
    : [[0,-21],[-4,-19],[4,-19],[-13,-18],[13,-18],[-15,-10],[15,-10],[-15,7],[15,7],[-11,18],[11,18],[0,19]];
  const maxGate = Math.min(gates.length, zone === 0 && step === 0 ? 5 : 12);
  let best, highest = -Infinity;
  for (let i=0;i<maxGate;i++) {
    const [x,z] = gates[i];
    const d = Math.hypot(player.pos.x-x,player.pos.z-z);
    const occupied = enemies.some(e => Math.hypot(e.pos.x-x,e.pos.z-z) < (e === boss ? 6 : 2.3));
    const facing = ((player.pos.x-x)*Math.sin(player.yaw)+(player.pos.z-z)*Math.cos(player.yaw))/(d||1);
    const weight = Math.random()*9+facing*3-(d<10?20:0)-(occupied?24:0)-Math.abs(21-d)*.15;
    if (weight>highest) { best=gates[i]; highest=weight; }
  }
  spawnEnemy(kind,best[0]+Math.random()-.5,best[1]);
}

function deployWave() {
  if (encounter.time < encounter.nextSpawn) return;
  const amount = enemies.length - Number(!!boss);
  const max = boss ? 3 : Math.min(8,5+zone);
  const clear = task.kind === 'clear' || task.kind === 'advance';
  if (amount>=max || (clear && encounter.spawned>=task.count)) return;
  const burst = Math.min(max-amount, encounter.sequence%3===1 ? 2 : 1, clear ? task.count-encounter.spawned : 2);
  for (let i=0; i<burst; i++) releaseEnemy();
  encounter.sequence++;
  const spacing = clear ? 54/(task.count-3) : boss ? (task.path ? 4.7 : 6.4) : 3.12 - zone*.27;
  encounter.nextSpawn = encounter.time + spacing*burst;
}

function updateMission(dt) {
  if (encounter.cleared) {
    encounter.cleared -= dt;
    if (encounter.cleared<=0) nextTask();
    return;
  }
  encounter.time += dt;
  if (task.kind === 'clear') {
    mission.progress = encounter.defeated/task.count;
    mission.taskStatus = encounter.spawned === task.count ? '清除剩余敌人' : '已击破';
    mission.taskCount = `${encounter.defeated} / ${task.count}`;
  } else if (task.kind === 'advance') {
    const travel = pathProgress();
    mission.progress = Math.min(travel, encounter.defeated / task.count);
    updateMarker();
    mission.taskStatus = encounter.defeated >= task.count ? '继续推进至下一段' : '前进并击破拦截';
    mission.taskCount = `${encounter.defeated} / ${task.count}`;
  } else if (task.kind === 'boss') {
    const from = bossStages[stageIndex()], to = bossStages[stageIndex()+1];
    mission.progress = clamp((from*bossHealth - boss.hp)/((from-to)*bossHealth),0,1);
    if (boss.hp <= to*bossHealth) mission.progress = 1;
    mission.taskStatus = '本阶段破坏进度';
    mission.taskCount = `${Math.floor(100*mission.progress)}%`;
  } else {
    updateMarker();
    if (mission.inside) encounter.work += dt;
    const old = Math.floor(mission.progress * task.path.length);
    mission.progress = Math.min(1,encounter.work/task.seconds);
    updateMarker();
    const n = Math.min(task.path.length,1+Math.floor(mission.progress*task.path.length));
    if (task.kind !== 'escort' && old+1<n) { cue('信号稳定　·　前往下一处蓝圈',2); sound.effect('ready'); }
    const active = task.kind === 'escort' ? '能源车移动中' : `接入中　${n}/${task.path.length}`;
    mission.taskStatus = mission.inside ? active : `前往蓝圈　${Math.ceil(distanceXZ(mission.point,player.pos))} m`;
    mission.taskCount = `${Math.floor(100*mission.progress)}%`;
  }
  if (mission.progress>=1) {
    queueTaskComms();
    encounter.cleared = zone===5 && step===5 ? 3.8 : 1.8;
    player.score += 600;
    player.immune = 3;
    arena.threats.clear();
    warning = '';
    sound.effect('clear');
    const next = campaign[zone].tasks[step+1];
    const text = next ? `目标完成　·　${next.title}` : zone===5 ? '泰坦已停机　·　十二人全部获救' : `战区肃清　·　${campaign[zone+1].name}`;
    cue(text,2.2);
    return;
  }
  deployWave();
}

function nextTask() {
  if (step+1 === campaign[zone].tasks.length && zone === campaign.length-1) { finishGame(true); return; }
  const newZone = ++step === campaign[zone].tasks.length;
  if (newZone) {zone++; step=0;}
  beginTask(newZone || zone===5);
  if (newZone) {
    startChapter();
    const upgrades = ['', '脉冲可穿透一台机甲','命中触发连锁电弧','无人机自动追击','提高射速与换电速度','核心伤害提升'];
    cue(`${campaign[zone].perk}　·　${upgrades[zone]}`,4.4);
    sound.effect('deploy');
  } else cue(`检查点　·　${task.title}`,2);
}
