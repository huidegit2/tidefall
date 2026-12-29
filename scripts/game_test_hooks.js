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
  uiStructure() {
    const groups={
      lobby:['#titleStage','#menuChrome','#menuLayout','#hero','#sectorSpot','#armoryBtn','#briefBtn'],
      lobbyModel:['#armoryScreen','.armory-layout','#itemList','#showcase','#itemDetail'],
      combat:['#combatUI','#mission','#vitals','#ammo','#radar','#notice','#guidance'],
      dialogs:['#controls','#settings','#briefScreen','#armoryScreen']
    };
    const missing=Object.fromEntries(Object.entries(groups).map(([name,selectors])=>[name,selectors.filter(selector=>!document.querySelector(selector))]));
    const itemCount=document.querySelectorAll('#itemList button').length;
    const showcase=document.querySelector('#showcase');
    return {
      passed:Object.values(missing).every(list=>!list.length) && itemCount>=6,
      missing,itemCount,
      showcase:showcase ? {width:showcase.width,height:showcase.height,clientWidth:showcase.clientWidth,clientHeight:showcase.clientHeight} : null,
      semantic:{dialogs:[...document.querySelectorAll('dialog')].filter(node=>node.id).map(node=>node.id),
        labelledButtons:[...document.querySelectorAll('button')].filter(node=>node.getAttribute('aria-label')).length}
    };
  },
  lobbyModelState() {
    const canvas=document.querySelector('#showcase');
    if(!canvas) return {present:false,nonBlank:false,width:0,height:0};
    let nonBlank=false;
    try {
      const ctx=canvas.getContext('2d');
      const w=Math.max(1,Math.min(canvas.width,96)),h=Math.max(1,Math.min(canvas.height,96));
      const image=ctx.getImageData(0,0,w,h).data;
      for(let i=3;i<image.length;i+=4) if(image[i]>3) {nonBlank=true;break;}
    } catch {}
    return {present:true,nonBlank,width:canvas.width,height:canvas.height};
  },
  shieldState() {
    const fields=['shield','cooldown'].filter(name=>Object.prototype.hasOwnProperty.call(player,name) || player[name]!==undefined);
    const selectors=['#shieldDial','#shieldFill','#shieldCounter','#shieldTime','#shieldBtn'];
    const nodes=selectors.filter(selector=>document.querySelector(selector));
    const controlsText=document.querySelector('#controls')?.textContent || '';
    return {
      playerFields:fields,
      useShieldPresent:typeof useShield==='function',
      uiNodes:nodes,
      controlsMentionShield:/护盾|shield/i.test(controlsText),
      qKeyMentioned:/\bQ\b/.test(controlsText)
    };
  },
  mapBounds() {
    const deck=arena?.platform?.deck;
    const parameters=deck?.geometry?.parameters || {};
    const width=Number(parameters.width)||36;
    const depth=Number(parameters.height ?? parameters.depth)||46;
    const centerZ=Number(deck?.position?.z)||-1;
    return {width,depth,centerZ,minX:-width/2,maxX:width/2,minZ:centerZ-depth/2,maxZ:centerZ+depth/2,
      requiredWidth:43.2,requiredDepth:55.2,expanded:width>=43.2 && depth>=55.2};
  },
  ultimateState() {
    const names=['ultimateCharge','specialCharge','overdriveCharge','ultimate','special','overdrive'];
    let field=null,charge=null,max=null,object=false;
    for(const name of names) {
      const value=player?.[name];
      if(typeof value==='number') {field=name;charge=value;break;}
      if(value && typeof value==='object' && typeof value.charge==='number') {
        field=name;charge=value.charge;max=Number(value.max ?? value.capacity ?? value.required)||null;object=true;break;
      }
    }
    const maxNames=['ultimateMax','specialMax','overdriveMax','ultimateCapacity','specialCapacity'];
    if(max===null) for(const name of maxNames) if(Number.isFinite(Number(player?.[name]))) {max=Number(player[name]);break;}
    const keyNode=document.querySelector('[data-ultimate-key],[data-action=ultimate] [data-key],#ultimateKey,#specialKey');
    const rawKey=keyNode?.getAttribute('data-ultimate-key') || keyNode?.getAttribute('data-key') ||
      document.querySelector('[data-ultimate-key]')?.getAttribute('data-ultimate-key') || 'KeyE';
    const keyCode=/^Key[A-Z]$|^Digit[0-9]$|^Numpad[0-9]$|^(Space|Tab|Enter)$/.test(rawKey) ? rawKey :
      (/^[a-z]$/i.test(rawKey) ? `Key${rawKey.toUpperCase()}` : rawKey);
    const selectors=['#ultimate','#ultimateMeter','#ultimateCharge','#special','#specialMeter','#overdrive'];
    const uiNodes=selectors.filter(selector=>document.querySelector(selector));
    const timers=['ultimateTime','ultimateTimer','specialTime','overdriveTime','ultimateCooldown','specialCooldown'];
    const activeField=timers.find(name=>Number(player?.[name])>0) || null;
    const useFields=['ultimateUses','specialUses','overdriveUses'];
    const usesField=useFields.find(name=>Number.isFinite(Number(player?.[name]))) || null;
    const uses=usesField ? Number(player[usesField]) : null;
    const ready=(max!==null && charge!==null && charge>=max) || Boolean(player?.ultimateReady || player?.specialReady || player?.overdriveReady);
    return {present:field!==null || uiNodes.length>0,field,object,charge,max,ready,keyCode,uiNodes,activeField,usesField,uses};
  },
  setUltimateCharge(value) {
    const state=this.ultimateState();
    if(!state.field) return {...state,changed:false,reason:'missing player ultimate charge field'};
    const current=player[state.field];
    const next=Math.max(0,Number(value)||0);
    if(state.object) current.charge=next;
    else player[state.field]=next;
    return {...this.ultimateState(),changed:true};
  },
  triggerUltimate() {
    const state=this.ultimateState();
    if(!state.present) return {before:state,after:state,triggered:false,reason:'ultimate feature missing'};
    const before=state;
    window.dispatchEvent(new KeyboardEvent('keydown',{code:state.keyCode,key:state.keyCode.replace(/^Key/,''),bubbles:true}));
    this.tick(.02);
    window.dispatchEvent(new KeyboardEvent('keyup',{code:state.keyCode,key:state.keyCode.replace(/^Key/,''),bubbles:true}));
    const after=this.ultimateState();
    const triggered=Boolean(after.activeField) || (before.uses!==null && after.uses>before.uses) ||
      (before.charge!==null && after.charge<before.charge) || (after.ready===false && before.ready===true);
    return {before,after,triggered};
  },
  active:()=>status==='active' && !sceneLeft,
  campaign(seconds=1800) {
    const tasks=[];
    let last='',route=null;
    const neutral={fire:false,turn:0,tilt:0,x:0,z:0,sprint:false,aim:false};
    for(let i=0;i<seconds*60&&status==='active';i++) {
      if(sceneLeft) {tickChapter(1/60);continue;}
      const time=player.elapsed,key=zone+'-'+step;
      if(key!==last) {tasks.push({key,title:task.title,time});last=key;route=null;}
      if((player.health<83||boss)&&(player.ultimate||0)>=100&&typeof activateUltimate==='function')activateUltimate();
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
    const bounds=this.mapBounds();
    const onDeck=p=>p.x>=bounds.minX+.001&&p.x<=bounds.maxX-.001&&p.z>=bounds.minZ+.001&&p.z<=bounds.maxZ-.001;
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
      ['right edge',{x:0,z:bounds.centerZ},bounds.width*2,0,p=>p.x<=bounds.maxX+.001],
      ['left edge',{x:0,z:bounds.centerZ},-bounds.width*2,0,p=>p.x>=bounds.minX-.001],
      ['front edge',{x:0,z:bounds.centerZ+Math.min(15,bounds.depth*.3)},0,bounds.depth*2,p=>p.z<=bounds.maxZ+.001],
      ['rear edge',{x:0,z:bounds.centerZ-Math.min(15,bounds.depth*.3)},0,-bounds.depth*2,p=>p.z>=bounds.minZ-.001],
    ]) {const edge={...start};arena.nav.move(edge,dx,dz,.41);if(!valid(edge))errors.push({error:'walked beyond holdout deck',label,edge});}
    return {errors,bounds};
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
  uiStructure() {
    const groups={
      lobby:['#titleStage','#menuChrome','#menuLayout','#hero','#sectorSpot','#armoryBtn','#briefBtn'],
      lobbyModel:['#armoryScreen','.armory-layout','#itemList','#showcase','#itemDetail'],
      combat:['#combatUI','#mission','#vitals','#ammo','#radar','#notice','#guidance'],
      dialogs:['#controls','#settings','#briefScreen','#armoryScreen']
    };
    const missing=Object.fromEntries(Object.entries(groups).map(([name,selectors])=>[name,selectors.filter(selector=>!document.querySelector(selector))]));
    const itemCount=document.querySelectorAll('#itemList button').length;
    const showcase=document.querySelector('#showcase');
    return {passed:Object.values(missing).every(list=>!list.length)&&itemCount>=6,missing,itemCount,
      showcase:showcase?{width:showcase.width,height:showcase.height,clientWidth:showcase.clientWidth,clientHeight:showcase.clientHeight}:null,
      labelledButtons:[...document.querySelectorAll('button')].filter(node=>node.getAttribute('aria-label')).length};
  },
  lobbyModelState() {
    const canvas=document.querySelector('#showcase');
    if(!canvas)return{present:false,nonBlank:false,width:0,height:0};
    let nonBlank=false;
    try {const ctx=canvas.getContext('2d'),image=ctx.getImageData(0,0,Math.max(1,Math.min(canvas.width,96)),Math.max(1,Math.min(canvas.height,96))).data;
      for(let i=3;i<image.length;i+=4)if(image[i]>3){nonBlank=true;break;}
    } catch {}
    return{present:true,nonBlank,width:canvas.width,height:canvas.height};
  },
  shieldState() {
    const fields=['shield','cooldown'].filter(name=>Object.prototype.hasOwnProperty.call(player,name)||player[name]!==undefined);
    const selectors=['#guard','#shieldDial','#shieldFill','#shieldCounter','#shieldTime','#shieldBtn'];
    const controlsText=document.querySelector('#controls')?.textContent||'';
    const nodes=selectors.filter(selector=>{
      const node=document.querySelector(selector);
      return node && !node.hidden && node.getAttribute('aria-hidden')!=='true';
    });
    return{playerFields:fields,useShieldPresent:typeof useShield==='function',
      uiNodes:nodes,
      controlsMentionShield:/护盾|shield/i.test(controlsText),qKeyMentioned:/\bQ\b/.test(controlsText)};
  },
  mapBounds() {
    const deck=arena?.platform?.deck,parameters=deck?.geometry?.parameters||{};
    const width=typeof DECK_WIDTH==='number'?DECK_WIDTH:Number(parameters.width)||36;
    const depth=typeof DECK_DEPTH==='number'?DECK_DEPTH:Number(parameters.height??parameters.depth)||46;
    const minX=typeof DECK_MIN_X==='number'?DECK_MIN_X:-width/2;
    const maxX=typeof DECK_MAX_X==='number'?DECK_MAX_X:width/2;
    const minZ=typeof DECK_MIN_Z==='number'?DECK_MIN_Z:Number(deck?.position?.z||-1)-depth/2;
    const maxZ=typeof DECK_MAX_Z==='number'?DECK_MAX_Z:minZ+depth;
    const centerZ=typeof DECK_CENTER_Z==='number'?DECK_CENTER_Z:(minZ+maxZ)/2;
    return{width,depth,centerZ,minX,maxX,minZ,maxZ,
      requiredWidth:43.2,requiredDepth:55.2,expanded:width>=43.2&&depth>=55.2};
  },
  ultimateState() {
    const names=['ultimate','ultimateCharge','specialCharge','overdriveCharge','special','overdrive'];
    let field=null,charge=null,max=null,object=false;
    for(const name of names){const value=player?.[name];
      if(typeof value==='number'){field=name;charge=value;break;}
      if(value&&typeof value==='object'&&typeof value.charge==='number'){field=name;charge=value.charge;max=Number(value.max??value.capacity??value.required)||null;object=true;break;}
    }
    const maxNames=['ultimateMax','ultimateCapacity','specialMax','specialCapacity','overdriveMax'];
    if(max===null)for(const name of maxNames)if(Number.isFinite(Number(player?.[name]))){max=Number(player[name]);break;}
    if(max===null && (field==='ultimate' || field==='ultimateCharge'))max=100;
    const keyNode=document.querySelector('[data-ultimate-key],[data-action=ultimate] [data-key],#ultimateKey,#specialKey');
    const rawKey=keyNode?.getAttribute('data-ultimate-key')||keyNode?.getAttribute('data-key')||'KeyE';
    const keyCode=/^Key[A-Z]$|^Digit[0-9]$|^Numpad[0-9]$|^(Space|Tab|Enter)$/.test(rawKey)?rawKey:(/^[a-z]$/i.test(rawKey)?`Key${rawKey.toUpperCase()}`:rawKey);
    const selectors=['#ultimate','#ultimateDial','#ultimateMeter','#ultimateFill','#ultimateCharge','#special','#specialMeter','#overdrive'];
    const activeField=['ultimateTime','ultimateTimer','specialTime','overdriveTime'].find(name=>Number(player?.[name])>0)||null;
    const usesField=['ultimateUses','specialUses','overdriveUses'].find(name=>Number.isFinite(Number(player?.[name])))||null;
    const ready=(max!==null&&charge!==null&&charge>=max)||Boolean(player?.ultimateReady||player?.specialReady||player?.overdriveReady);
    return{present:field!==null||selectors.some(selector=>document.querySelector(selector)),field,object,charge,max,ready,keyCode,
      uiNodes:selectors.filter(selector=>document.querySelector(selector)),activeField,usesField,uses:usesField?Number(player[usesField]):null};
  },
  setUltimateCharge(value) {
    const state=this.ultimateState();
    if(!state.field)return{...state,changed:false,reason:'missing player ultimate charge field'};
    if(state.object)player[state.field].charge=Math.max(0,Number(value)||0);else player[state.field]=Math.max(0,Number(value)||0);
    return{...this.ultimateState(),changed:true};
  },
  spawnChargeTarget() {
    if(typeof spawnEnemy!=='function') return {present:false,reason:'spawnEnemy hook unavailable'};
    clearBattle();
    encounter.nextSpawn=1e9;
    player.yaw=0;player.pitch=0;
    updateCamera();
    const enemy=spawnEnemy('walker',player.pos.x,player.pos.z-7);
    return {present:true,kind:enemy.kind,hp:enemy.hp,pos:enemy.pos.toArray()};
  },
  triggerUltimate() {
    const before=this.ultimateState();
    if(!before.present)return{before,after:before,triggered:false,reason:'ultimate feature missing'};
    window.dispatchEvent(new KeyboardEvent('keydown',{code:before.keyCode,key:before.keyCode.replace(/^Key/,''),bubbles:true}));
    this.tick(.02);
    window.dispatchEvent(new KeyboardEvent('keyup',{code:before.keyCode,key:before.keyCode.replace(/^Key/,''),bubbles:true}));
    const after=this.ultimateState();
    return{before,after,triggered:Boolean(after.activeField)||(before.uses!==null&&after.uses>before.uses)||
      (before.charge!==null&&after.charge<before.charge)||(before.ready&&!after.ready)};
  },
  weaponState() {
    const mount=arena?.weapon?.scene?.children?.[0];
    return {slot:player.slot,nextSlot:player.nextSlot,name:gear[player.slot].name,ammo:player.ammo,gearCount:gear.length,
      shots:player.shots,reload:player.reload,inspectTime:player.inspectTime,aim:player.aim,
      position:mount?.position?.toArray()||[],rotation:mount?.rotation?.toArray()||[],ultimate:this.ultimateState()};
  },
  readInput() { return controls.read(); },
  prepareWeaponTest() {
    zone=0;step=0;beginTask(true,true);
    clearBattle();
    encounter.nextSpawn=1e9;
    player.health=100;player.immune=100;
    controls.reset();
  },
  tick(seconds,input=null) {
    const neutral={fire:false,turn:0,tilt:0,x:0,z:0,sprint:false,aim:false};
    const count=Math.ceil(seconds*60);
    for(let i=0;i<count&&status==='active';i++) {
      const dt=Math.min(1/60,seconds/Math.max(1,count));
      simulate(dt,{...neutral,...controls.read(),...input});
    }
    updateWeapon(0);
    return this.weaponState();
  },
  seed(value) {let seed=value;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;},
};
