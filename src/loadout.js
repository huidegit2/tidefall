const gear = [
  {name:'潮汐脉冲',type:'主武器',color:'#55efff',capacity:36,period:.112,charge:1.18,damage:33,critical:78,boss:23,weak:48,ultimate:'潮汐矩阵',sound:'pulse',text:'稳定连发，连续命中核心可快速击破机甲。'},
  {name:'熔星重炮',type:'主武器',color:'#ff8441',capacity:8,period:.56,charge:1.52,damage:155,critical:310,boss:136,weak:234,ultimate:'恒星坠落',sound:'nova',text:'炽热星核在落点爆开，同时灼伤附近的机群。'},
  {name:'极光光束',type:'主武器',color:'#cd92ff',capacity:18,period:.245,charge:1.26,damage:76,critical:152,boss:54,weak:104,ultimate:'极光断层',sound:'aurora',text:'凝聚紫色光束，穿透同一直线上的机甲。'},
  {name:'弧光短铳',type:'副武器',color:'#73beff',capacity:12,period:.182,charge:.67,damage:49,critical:106,boss:40,weak:72,ultimate:'电弧风暴',sound:'spark',text:'换电迅速，每三次发射会引出一道跳跃电弧。'},
  {name:'裂潮光刃',type:'近战武器',color:'#7effed',capacity:0,period:.49,charge:0,ultimate:'裂潮风暴',sound:'swing',text:'左右交替挥斩，横扫身前的敌人，无需换电。'},
  {name:'潮汐卡宾枪',type:'主武器',color:'#69f6bb',capacity:24,period:.162,charge:1.04,damage:52,critical:112,boss:36,weak:69,ultimate:'救援齐射',sound:'pulse',text:'紧凑的救援型能量卡宾枪。射速低于潮汐脉冲，但单发威力更高。'}
];
const startSlot = () => Number.isInteger(preferences.slot) && gear[preferences.slot] ? preferences.slot : 0;
const equipTime=.26, inspectDuration=1.65;
function inspectGear() {
  const p=player;
  if (status!=='active' || sceneLeft || !gear[p.slot]?.capacity || p.reload || p.drawTime || p.aim>.25 || p.sprinting || p.inspectTime) return;
  p.inspectTime=inspectDuration;
}
function prepareGear(fresh) {
  const slot = fresh ? startSlot() : player.nextSlot;
  player.cells=gear.map(item=>item.capacity);
  player.slot=player.nextSlot=slot;
  player.ammo=player.cells[slot];
  player.drawTime=player.swingTime=player.combo=player.arcCount=player.inspectTime=0;
  player.slashPending=false;
}
function switchGear(slot) {
  const p=player;
  if (status!=='active' || !gear[slot] || slot===p.nextSlot) return;
  p.nextSlot=slot;
  p.reload=p.swingTime=p.recoil=p.inspectTime=0;
  p.slashPending=false;
  p.drawTime=equipTime;
  sound.effect('switch');
}
function cycleGear(delta) {
  switchGear((player.nextSlot+delta+gear.length)%gear.length);
}
function updateGear(dt) {
  const p=player;
  if (p.drawTime>0) {
    p.drawTime=Math.max(0,p.drawTime-dt);
    if (p.slot!==p.nextSlot && p.drawTime<=equipTime/2) {
      p.cells[p.slot]=p.ammo;
      p.slot=p.nextSlot;
      p.ammo=p.cells[p.slot];
    }
    if (!p.drawTime && !p.ammo && gear[p.slot].capacity) reload();
  }
  p.swingTime=Math.max(0,p.swingTime-dt);
  if (p.slashPending && p.swingTime<p.swingDuration*.68) {
    p.slashPending=false;
    if (!encounter.cleared) slashArc();
  }
}

function bindArmory() {
  const dialog=$('armoryScreen'), canvas=$('showcase'), list=$('itemList');
  const context=canvas.getContext('2d');
  const camera=new THREE.PerspectiveCamera(28,1,.04,35);
  const anchor=new Vec(), view=new Vec();
  let slot=0, angle=0, drag=null, previousTime=0, frameId=0, session=0;
  list.innerHTML=gear.map((item,i)=>`<button style="--glow:${item.color}"><kbd>${i+1}</kbd><svg class="itemShape"><use href="#item${i}"/></svg><span><small>${item.type}</small>${item.name}</span></button>`).join('');
  for(const [i,button] of Array.from(list.children).entries()) button.onclick=()=>select(i);
  function select(index) {
    slot=index;
    angle=0;
    const item=gear[slot];
    dialog.style.setProperty('--glow',item.color);
    for(const [i,button] of Array.from(list.children).entries()) button.setAttribute('aria-pressed',String(i===slot));
    $('itemTitle').textContent=item.name;
    const ability=['锁定五个目标同步开火','在瞄准落点引发大范围爆破','沿准星方向贯穿整排敌人','在七个目标之间跳跃放电','大范围横扫前方近敌','锁定六个目标并回复 25 点生命'][slot];
    $('itemDescription').textContent=item.text+'　E · '+item.ultimate+'　'+ability+'。';
    $('itemSpec').textContent=item.capacity ? `${item.type}　/　${item.capacity} 发` : '近战武器　/　无限能量';
    $('kitSummary').textContent=`初始武器　${gear[startSlot()].name}`;
    $('equipBtn').disabled=slot===startSlot();
    $('equipBtn').textContent=slot===startSlot() ? '已装备' : '设为初始武器';
    if(slot===4) { anchor.set(-.08,0,.8); camera.up.set(1,0,0); }
    else {anchor.set(0,[.49,.53,.87,.42,0,.51][slot],[.05,.17,.06,.08,0,.10][slot]); camera.up.set(0,0,1);}
  }
  function paint(now) {
    if(!dialog.open) return;
    frameId=requestAnimationFrame(paint);
    if (now-previousTime<30 && drag===null) return;
    previousTime=now;
    const {renderer,weapon}=arena;
    const scale=preferences.quality==='low' ? 1 : Math.min(1.8,Math.max(1.4,devicePixelRatio||1));
    const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
    if (!w || !h) return;
    if(canvas.width!==w || canvas.height!==h || renderer.domElement.width!==w || renderer.domElement.height!==h) {
      canvas.width=w;canvas.height=h;
      renderer.setPixelRatio(1);
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
    }
    const t=reducedMotion.matches ? 0 : now*.001;
    weapon.gallery(slot,t);
    if(slot===4) view.set(.31,-1,-.22);
    else view.set(-.81,-.51,.42);
    view.applyAxisAngle(camera.up,angle+.18*Math.sin(t*.65));
    const distance=[3.28,4.08,4.37,2.92,3.6,3.35][slot]*Math.max(1,1.64/camera.aspect);
    camera.position.copy(anchor).addScaledVector(view,distance);
    camera.lookAt(anchor);
    renderer.setClearColor(0,0);
    renderer.clear();
    renderer.render(weapon.scene,camera);
    context.clearRect(0,0,w,h);
    context.drawImage(renderer.domElement,0,0);
    $('loadingModel').hidden=true;
  }
  canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(drag===null) return;
    angle-=(e.clientX-drag)*.014;
    drag=e.clientX;
  };
  canvas.onlostpointercapture=()=>drag=null;
  $('armoryBtn').onclick=async()=>{
    const opening=++session;
    cancelAnimationFrame(frameId);
    $('loadingModel').hidden=false;
    context.clearRect(0,0,canvas.width,canvas.height);
    select(startSlot());
    lobby.freeze();
    show('armoryScreen');
    await Promise.all([sky.decode(),nextPaint()]);
    await nextPaint();
    if (!dialog.open || session!==opening) return;
    frameId=requestAnimationFrame(paint);
  };
  dialog.onclose=()=>{
    if (dialog.open) return;
    session++;
    cancelAnimationFrame(frameId);
    drag=null;
    if (status==='menu') {
      arena.weapon.restore();
      lobby.resize();
      $('titleCanvas').hidden=true;
    }
  };
  dialog.onkeydown=e=>{
    const number=Number(e.key);
    if (Number.isInteger(number) && number>=1 && number<=gear.length) select(number-1);
    if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault();
      select((slot+(e.key==='ArrowDown'?1:gear.length-1))%gear.length);
      list.children[slot].focus();
    }
  };
  $('equipBtn').onclick=()=>{
    preferences.slot=slot;
    store(prefKey,preferences);
    select(slot);
    sound.effect('ready');
  };
}
