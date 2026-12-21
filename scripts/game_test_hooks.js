// Inserted into temporary HTML copies by check_game.py and stripped before delivery.
frame=function testFrame() {};
sound.effect=()=>{};
window.__playedClips=[];
const nativeNarrate=narrate;
narrate=function recordClip(clip) { window.__playedClips.push(clip);nativeNarrate(clip); };
HTMLMediaElement.prototype.play=function() {
  return Promise.resolve();
};
window.gameCheck={
  active:()=>status==='active' && !sceneLeft,
  campaign(seconds=1800) {
    const tasks=[];
    let last='',route=null;
    const neutral={fire:false,turn:0,tilt:0,x:0,z:0,sprint:false,aim:false};
    for(let i=0;i<seconds*60&&status==='active';i++) {
      if(sceneLeft) {tickChapter(1/60);continue;}
      const time=player.elapsed,key=zone+'-'+step;
      if(key!==last) {tasks.push({key,title:task.title,time});last=key;route=null;}
      if((player.health<83||boss)&&!player.cooldown)useShield();
      if(warning==='立即跳跃')jump();
      let best=null,nearest=Infinity;
      for(const enemy of enemies) {
        if(enemy.protected||!arena.nav.clear(player.pos,enemy.core))continue;
        const distance=enemy.core.distanceTo(player.pos);
        if(distance<nearest){nearest=distance;best=enemy;}
      }
      let fire=false;
      if(best) {
        const dx=player.pos.x-best.core.x,dz=player.pos.z-best.core.z;
        const delta=Math.atan2(Math.sin(Math.atan2(dx,dz)-player.yaw),Math.cos(Math.atan2(dx,dz)-player.yaw));
        player.yaw+=clamp(delta,-.11,.11);
        player.pitch=clamp(Math.atan2(best.core.y-player.pos.y,Math.hypot(dx,dz))+.0185*Math.sin(time*4),-1.38,1.38);
        fire=Math.abs(delta)<.26;
      }
      let x=0,z=0;
      if(mission.point&&distanceXZ(player.pos,mission.point)>1.7&&warning!=='离开红色区域') {
        if(!route||i%9===0||distanceXZ(route,player.pos)<.12)route=arena.nav.next(player.pos,mission.point,.41);
        x=route.x-player.pos.x;z=route.z-player.pos.z;
      } else if(warning==='离开红色区域') {
        x=player.pos.x>0?-1:1;z=player.pos.z>0?-1:1;
      } else if(!mission.point&&!best&&enemies.length) {
        if(!route||i%6===0)route=arena.nav.next(player.pos,enemies[0].pos,.41);
        x=route.x-player.pos.x;z=route.z-player.pos.z;
      } else if(boss||task.kind==='clear') {
        x=Math.cos(time*1.8)*.72-player.pos.x*.077;z=-.08*(player.pos.z-6.6);
      }
      const cs=Math.cos(player.yaw),sn=Math.sin(player.yaw);
      simulate(1/60,{...neutral,x:x*cs-z*sn,z:-x*sn-z*cs,fire});
    }
    return {status,zone,step,won:$('resultTitle').textContent==='平台已夺回',saved:!!loadCheckpoint(),elapsed:player.elapsed,
      tasks,kills:player.kills,health:player.health,clips:window.__playedClips};
  },
  stage(chapter,index=0) { zone=chapter;step=index;beginTask(true,true);renderGame(.016); },
  geometry() {
    const errors=[];
    const onDeck=p=>Math.abs(p.x)<=18.001&&p.z>=-24.001&&p.z<=22.001;
    for(let chapter=0;chapter<campaign.length;chapter++) for(let index=0;index<campaign[chapter].tasks.length;index++) {
      this.stage(chapter,index);
      if(!onDeck(player.pos)) errors.push({chapter,index,error:'spawn outside platform'});
      for(const [x,z] of task.path||[]) {
        const point={x,z};arena.nav.move(point,0,0,.41);
        if(Math.hypot(point.x-x,point.z-z)>.06||!onDeck(point)) errors.push({chapter,index,error:'blocked objective',x,z,point});
      }
      if(task.kind==='escort') for(let j=1;j<task.path.length;j++) {
        const [ax,az]=task.path[j-1],[bx,bz]=task.path[j];
        for(let i=0;i<=50;i++) {
          const x=lerp(ax,bx,i/50),z=lerp(az,bz,i/50),point={x,z};arena.nav.move(point,0,0,.65);
          if(Math.hypot(point.x-x,point.z-z)>.06||!onDeck(point)) {errors.push({chapter,index,error:'blocked escort path',segment:j,point});break;}
        }
      }
      clearBattle();
      for(let i=0;i<30;i++) releaseEnemy();
      for(const enemy of enemies) if(!enemy.type.altitude&&!onDeck(enemy.pos)) errors.push({chapter,index,error:'ground spawn outside platform',kind:enemy.kind,pos:enemy.pos.toArray()});
    }
    for(const [label,start,dx,dz,valid] of [
      ['right edge',{x:0,z:0},40,0,p=>p.x<=17.25],
      ['left edge',{x:0,z:0},-40,0,p=>p.x>=-17.25],
      ['front edge',{x:0,z:14},0,30,p=>p.z<=21.15],
      ['rear edge',{x:0,z:-14},0,-30,p=>p.z>=-23.15],
    ]) {const edge={...start};arena.nav.move(edge,dx,dz,.41);if(!valid(edge))errors.push({error:'walked beyond holdout deck',label,edge});}
    return {errors};
  },
  comms() {
    zone=0;step=1;beginTask(true,true);window.__playedClips.length=0;
    const originalSeconds=task.seconds;
    task.seconds=5;
    player.pos.copy(mission.point);clearBattle();
    const neutral={fire:false,turn:0,tilt:0,x:0,z:0,sprint:false,aim:false};
    for(let i=0;i<60*18;i++) simulate(1/60,neutral);
    campaign[0].tasks[1].seconds=originalSeconds;
    const clips=window.__playedClips.filter(clip=>clip.startsWith('0-1-'));
    return {clips,passed:clips.includes('0-1-0')&&clips.includes('0-1-1')&&step>1};
  },
  mouse() {
    const before=player.yaw;
    window.dispatchEvent(new MouseEvent('mousemove',{movementX:200,movementY:0,buttons:0,bubbles:true}));
    return {before,after:player.yaw};
  },
  seed(value) {let seed=value;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;},
};
