const {THREE, mergeGeometries} = globalThis.TidefallVendor;
const {clamp,lerp} = THREE.MathUtils;
const Vec = THREE.Vector3;
const $ = id => document.getElementById(id);
const fmt = n => String(Math.floor(n)).padStart(2,'0');
const duration = seconds => `${fmt(seconds/60)}:${fmt(seconds%60)}`;
const sound = createSound();
const sky = new Image();
sky.src = '__SKY__';
const sectorArtwork=['__SECTOR0__','__SECTOR1__','__SECTOR2__','__SECTOR3__','__SECTOR4__','__SECTOR5__'];
const saveKey = 'tidefall.campaign.2';
const prefKey = 'tidefall.settings.2';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let persistent = true;
function readData(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function store(key,value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key,JSON.stringify(value));
  } catch { persistent = false; }
}
const preferences = {sound:true,motion:true,cinema:true,radio:true,dubbing:true,quality:'auto',sensitivity:100,...readData(prefKey)};
delete preferences.pilotCover;
let status = 'menu', checkpoint = null, lobby, arena, controls;
let lastDraw = 0, mouseX = 0, mouseY = 0;
// A narrow window or a tap on a convertible PC should not change input modes.
// Phones/tablets report a coarse primary pointer; on those, touch controls
// turn on automatically and the game asks for landscape.
const hasDigitizer=navigator.maxTouchPoints>0;
const isMobile=hasDigitizer && matchMedia('(pointer: coarse)').matches;
if (isMobile) preferences.touchControls=true;
let touch = hasDigitizer && preferences.touchControls===true;
async function lockLandscape() {
  if (!isMobile) return;
  try { await screen.orientation?.lock?.('landscape'); } catch {}
}
async function ensureLandscape() {
  if (!isMobile) return;
  try {
    if (!document.fullscreenElement && document.fullscreenEnabled)
      await document.documentElement.requestFullscreen();
  } catch {}
  await lockLandscape();
}
function syncOrientationHint() {
  if (!isMobile) return;
  let hint=$('orientationHint');
  if (!hint) {
    hint=document.createElement('div');
    hint.id='orientationHint';
    hint.textContent='请横屏游玩 · 触屏虚拟按键已开启';
    hint.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9999;pointer-events:none;background:rgba(6,38,48,.88);color:#a8ffd4;border:1px solid rgba(128,226,221,.6);border-radius:999px;padding:6px 14px;font-size:13px;letter-spacing:.05em;white-space:nowrap';
    document.body.append(hint);
  }
  hint.hidden=innerWidth>=innerHeight;
}
const show = id => { if (!$(id).open) $(id).showModal(); };
const closeDialogs = () => document.querySelectorAll('dialog[open]').forEach(box => box.close());

function syncPreferences() {
  const audio = preferences.sound;
  $('titleStage').classList.remove('crew');
  $('soundToggle').querySelector('use').setAttribute('href',audio ? '#volume':'#mute');
  $('soundToggle').title = audio ? '关闭声音':'开启声音';
  $('soundToggle').ariaLabel = $('soundToggle').title;
  $('soundBox').checked = audio;
  sound.mute(!audio);
  $('motionBox').checked = preferences.motion && !reducedMotion.matches;
  $('motionBox').disabled = reducedMotion.matches;
  $('cinemaBox').checked = preferences.cinema;
  $('radioBox').checked = preferences.radio;
  $('voiceBox').checked = preferences.dubbing;
  $('touchSetting').hidden=!hasDigitizer;
  $('touchBox').checked=touch;
  document.documentElement.classList.toggle('touch-mode',touch);
  syncSpeech();
  $('sensitivity').value = preferences.sensitivity;
  $('sensOut').value = `${preferences.sensitivity}%`;
  $('quality').value = preferences.quality;
  store(prefKey,preferences);
}

function refreshTitle() {
  const name = checkpoint ? '继续行动' : '开始行动';
  $('startLabel').textContent = $('briefStartBtn').textContent = name;
  $('saved').hidden = !checkpoint;
  if (checkpoint) {
    const {zone,step,elapsed} = checkpoint;
    $('savedLabel').textContent = `${campaign[zone].name} · 目标 ${step+1}　${duration(elapsed)}`;
  }
  if (!persistent) $('saveTip').textContent = '当前浏览器仅可在本次打开期间保留检查点。';
  selectSector(checkpoint?.zone ?? 0);
  highlightMenu($('startBtn'));
}

let activeSector=0;
function selectSector(index) {
  activeSector=(index+campaign.length)%campaign.length;
  const zone=campaign[activeSector];
  lobby.showSector(activeSector);
  $('sectorIndex').textContent=fmt(activeSector+1)+' / '+fmt(campaign.length);
  $('sectorArt').src=sectorArtwork[activeSector];
  $('sectorTitle').textContent=zone.name;
  $('sectorCaption').textContent=`第 ${fmt(activeSector+1)} 章　${chapters[activeSector].title}`;
  $('briefArt').src=chapters[activeSector].image;
  $('briefLocation').textContent=`第 ${fmt(activeSector+1)} 章　/　${zone.name}　·　约 ${zone.minutes} 分钟`;
  $('briefTitle').textContent=chapters[activeSector].title;
  $('briefBody').textContent=chapters[activeSector].body;
  for(const [i,mark] of Array.from($('slideMarks').children).entries()) {
    mark.classList.toggle('current',i===activeSector);
    mark.setAttribute('aria-pressed',String(i===activeSector));
  }
  for(const [i,item] of Array.from($('route').children).entries()) item.setAttribute('aria-pressed',String(i===activeSector));
}
function highlightMenu(selected) {
  for(const btn of $('hero').querySelectorAll(':scope > button')) btn.classList.toggle('selected',btn===selected);
}
function bindTitle() {
  const items=Array.from($('hero').querySelectorAll(':scope > button'));
  for(const btn of items) {
    btn.onpointerenter=btn.onfocus=()=>highlightMenu(btn);
  }
  $('hero').onpointerleave=()=>highlightMenu(items.includes(document.activeElement) ? document.activeElement : items[0]);
  $('route').innerHTML=campaign.map((z,i)=>`<button><img src="${sectorArtwork[i]}" alt=""><b>${fmt(i+1)}</b><strong>${z.name}</strong><small>${z.goal}</small></button>`).join('');
  for(const [i,z] of campaign.entries()) {
    $('route').children[i].onclick=()=>selectSector(i);
    const mark=document.createElement('button');
    mark.ariaLabel=z.name;
    mark.onclick=()=>selectSector(i);
    $('slideMarks').append(mark);
  }
  $('prevSector').onclick=()=>selectSector(activeSector-1);
  $('nextSector').onclick=()=>selectSector(activeSector+1);
  $('sectorCard').onclick=()=>show('briefScreen');
  $('briefScreen').onkeydown=event=>{
    if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
    event.preventDefault();
    selectSector(activeSector + (event.key==='ArrowRight'?1:-1));
    $('route').children[activeSector].focus();
  };
  window.addEventListener('keydown',event=>{
    if (status!=='menu' || $('menuChrome').inert || document.querySelector('dialog[open]')) return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight') selectSector(activeSector+(event.key==='ArrowRight'?1:-1));
    if(event.key==='ArrowDown'||event.key==='ArrowUp') {
      const current=items.findIndex(btn=>btn.classList.contains('selected'));
      items[(current+items.length+(event.key==='ArrowDown'?1:-1))%items.length].focus();
      event.preventDefault();
    }
  });
}

function toggleCover() {
  const clean = $('menuChrome').classList.toggle('clean');
  $('menuChrome').inert = clean;
  $('restoreBtn').hidden = !clean;
}

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else { await document.documentElement.requestFullscreen(); await lockLandscape(); }
  } catch { $('fullBtn').hidden = true; }
}

async function boot() {
  await sky.decode();
  arena=createArena();
  arena.resize();
  lobby=createLobby();
  syncPreferences();
  syncOrientationHint();
  lockLandscape();
  addEventListener('resize',syncOrientationHint);
  screen.orientation?.addEventListener?.('change',syncOrientationHint);
  // Orientation lock usually needs fullscreen + a user gesture on mobile.
  addEventListener('pointerdown',() => ensureLandscape(),{once:true});
  checkpoint = loadCheckpoint();
  bindTitle();
  bindArmory();
  refreshTitle();
  $('titleArt').hidden=true;
  $('titleStage').classList.add('live');
  $('hideBtn').onclick = $('restoreBtn').onclick = toggleCover;
  $('fullBtn').hidden = !document.fullscreenEnabled;
  $('fullBtn').onclick = fullscreen;
  document.addEventListener('fullscreenchange',() => {
    $('fullBtn').title = $('fullBtn').ariaLabel = document.fullscreenElement ? '退出全屏' : '全屏';
  });
  $('soundToggle').onclick = () => { preferences.sound = !preferences.sound; syncPreferences(); };
  $('soundBox').oninput = e => { preferences.sound = e.target.checked; syncPreferences(); };
  $('motionBox').oninput = e => { preferences.motion = e.target.checked; syncPreferences(); };
  $('cinemaBox').oninput = e => { preferences.cinema = e.target.checked; syncPreferences(); };
  $('radioBox').oninput = e => { preferences.radio = e.target.checked; syncPreferences(); };
  $('voiceBox').oninput = e => { preferences.dubbing = e.target.checked; syncPreferences(); };
  $('touchBox').oninput = e => {
    preferences.touchControls=touch=hasDigitizer && e.target.checked;
    controls.reset();
    controls.updateHelp();
    syncPreferences();
  };
  $('skipScene').onclick = endChapter;
  $('radioBtn').onclick = openLog;
  reducedMotion.addEventListener('change',() => { syncPreferences(); if (status==='menu') lobby.resize(); });
  $('sensitivity').oninput = e => { preferences.sensitivity = +e.target.value; syncPreferences(); };
  $('quality').onchange = e => { preferences.quality = e.target.value; syncPreferences(); if(status==='menu') lobby.resize(); else arena.resize(); };
  $('settingsBtn').onclick = $('pauseSettings').onclick = () => show('settings');
  $('identityBtn').onclick = () => show('pilotScreen');
  $('keysBtn').onclick = $('pauseHelp').onclick = () => show('controls');
  $('briefBtn').onclick = () => show('briefScreen');
  $('briefCloseBtn').onclick = () => $('briefScreen').close();
  $('newBtn').onclick = () => show('confirmNew');
  $('startBtn').onclick = $('briefStartBtn').onclick = $('retryBtn').onclick = $('restartBtn').onclick = () => { ensureLandscape(); deploy(checkpoint); };
  $('confirmBtn').onclick = () => { ensureLandscape(); deploy(null); };
  $('pauseBtn').onclick = () => pauseGame();
  $('resumeBtn').onclick = () => resumeGame();
  $('backBtn').onclick = $('quitBtn').onclick = () => returnToTitle();
  for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => button.closest('dialog').close();
  for (const id of ['pauseScreen','finishScreen','fatalScreen']) $(id).oncancel = e => {
    e.preventDefault();
    if (id === 'pauseScreen') resumeGame();
    if (id === 'finishScreen') returnToTitle();
  };
  document.addEventListener('pointerdown',event => {
    sound.unlock();
    if (event.target.closest('button')) sound.effect('click');
  },true);
  document.querySelectorAll('button').forEach(btn => btn.addEventListener('mouseenter',() => sound.effect('hover')));
  $('titleStage').onpointermove = e => {mouseX = 2*e.clientX/innerWidth-1; mouseY = 2*e.clientY/innerHeight-1;};
  addEventListener('resize',() => { if (status === 'menu') lobby.resize(); else arena?.resize(); });
  addEventListener('keydown',event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'KeyH' && $('controls').open) { $('controls').close(); return; }
    if (document.querySelector('dialog[open]')) return;
    if (event.code === 'KeyF') fullscreen();
    if (status !== 'menu') return;
    if (event.code === 'KeyV' || (event.code === 'Escape' && $('menuChrome').inert)) toggleCover();
    if (event.code === 'KeyH') show('controls');
    if (event.code === 'Enter' && !event.target.closest('button') && !$('menuChrome').inert) $('hero').querySelector('.selected')?.click();
  });
  if (typeof createInput === 'function') controls = createInput();
  document.documentElement.dataset.tidefallReady = 'true';
  requestAnimationFrame(frame);
}

function frame(now) {
  const gap = (now - lastDraw) / 1000;
  if (!document.hidden && status === 'menu' && gap >= .033) {
    const dt = Math.min(.08,gap);
    lastDraw = now;
    sound.update(dt,0);
    if (!document.querySelector('dialog[open]')) lobby.draw(dt);
  } else if (!document.hidden && status === 'active') {
    lastDraw = now;
    advance(Math.min(.24,Math.max(0,gap)));
  }
  requestAnimationFrame(frame);
}
