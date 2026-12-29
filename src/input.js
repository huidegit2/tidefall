function createInput() {
  const world = $('world');
  const fallback = $('fallback');
  const stick = $('joystick');
  const knob = stick.querySelector('i');
  const keys = new Set();
  const drags = new Map();
  const gameKeys = new Set([
    'KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space','KeyR','KeyE',
    'KeyJ','KeyK','KeyZ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyP','KeyH','Escape',
    ...gear.flatMap((_,i)=>['Digit'+(i+1),'Numpad'+(i+1)])
  ]);
  let stickId = null, fireId = null, axisX = 0, axisZ = 0;
  let primary = false, secondary = false, tapped = false;
  // The hosted preview has an opaque origin and no allow-pointer-lock.
  // A standalone file may also have a null origin, but has no preview runtime.
  const preview = window.origin === 'null' && typeof window.claude?.use === 'function';
  const supported = !preview && typeof world.requestPointerLock === 'function';
  const retryMouse = $('retryMouseBtn');
  const help = $('mouseHelp');
  const normalHelp = help.textContent;
  let mode = supported ? 'idle' : 'windowed';
  let requestId = 0, hintTimer;

  function centerStick() {
    stickId = null;
    axisX = axisZ = 0;
    knob.style.transform = '';
  }

  function reset() {
    keys.clear();
    drags.clear();
    centerStick();
    fireId = null;
    primary = secondary = tapped = false;
  }

  const locked = () => document.pointerLockElement === world;
  const canLock = () => !touch && (status === 'loading' || status === 'active');

  function clearHint() {
    clearTimeout(hintTimer);
    fallback.hidden = true;
  }

  function updateHelp() {
    const windowed = mode === 'windowed';
    retryMouse.hidden = touch || !windowed || !supported;
    help.hidden = touch;
    help.textContent = !windowed ? normalHelp : supported
      ? '指针未锁定，可在窗口内移动鼠标或按方向键转向。按 Esc 暂停后可手动重试。'
      : '在窗口内移动鼠标或按方向键转向。需要锁定鼠标时，请用桌面浏览器打开离线版。';
  }
  retryMouse.onclick = () => {
    if (status !== 'paused' || touch || !supported) return;
    mode = 'idle';
    updateHelp();
    resumeGame();
  };
  updateHelp();

  function release() {
    const pending = mode === 'pending';
    if (!pending) ++requestId;
    if (!pending && mode !== 'windowed') mode = 'idle';
    document.documentElement.classList.remove('mouse-look');
    document.documentElement.classList.remove('pointer-locked');
    clearHint();
    reset();
    if (locked()) document.exitPointerLock();
  }

  function denied(id) {
    if (id !== requestId || mode !== 'pending' || locked()) return;
    // One refusal can reach both the promise and pointerlockerror. Only an
    // explicit retry in the pause menu should prompt for permission again.
    mode = 'windowed';
    clearHint();
    updateHelp();
  }

  function lock() {
    clearHint();
    document.documentElement.classList.toggle('mouse-look',canLock());
    if (!canLock() || locked() || mode === 'windowed' || mode === 'pending') return;
    const id = ++requestId;
    mode = 'pending';
    try {
      world.requestPointerLock()?.catch(() => denied(id));
    } catch {
      denied(id);
    }
  }

  document.addEventListener('pointerlockerror', () => denied(requestId));
  document.addEventListener('pointerlockchange', () => {
    if (locked()) {
      if (!canLock() || mode === 'idle') {
        mode = 'idle';
        updateHelp();
        document.exitPointerLock();
        return;
      }
      mode = 'locked';
      clearHint();
      updateHelp();
      document.documentElement.classList.add('pointer-locked');
      return;
    }
    document.documentElement.classList.remove('pointer-locked');
    if (mode !== 'locked') return;
    mode = 'released';
    primary = secondary = tapped = false;
    if (!canLock() || sceneLeft || document.hidden) return;
    fallback.hidden = false;
    hintTimer = setTimeout(clearHint, 2000);
  });

  window.addEventListener('keydown', e => {
    if (!gameKeys.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (status === 'paused' && e.code === 'KeyP' && !e.repeat &&
        !document.querySelector('dialog[open]:not(#pauseScreen)')) {
      e.preventDefault();
      resumeGame();
      return;
    }
    if (status !== 'active') return;
    e.preventDefault();
    if (e.repeat) return;
    if (sceneLeft) {
      if (e.code==='Space') endChapter();
      else if (e.code==='KeyP' || e.code==='Escape') pauseGame();
      return;
    }
    if (/^(Digit|Numpad)\d$/.test(e.code)) return switchGear(Number(e.code.slice(-1))-1);
    keys.add(e.code);
    switch (e.code) {
      case 'KeyP': case 'Escape': pauseGame(); break;
      case 'KeyH': pauseGame(); show('controls'); break;
      case 'Space': jump(); break;
      case 'KeyE': activateUltimate(); break;
      case 'KeyR': reload(); break;
      case 'KeyJ': tapped = true; break;
      case 'KeyK': inspectGear(); break;
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));

  document.addEventListener('contextmenu', e => {
    if (status === 'active') e.preventDefault();
  }, true);
  let lastWheel=-Infinity;
  world.addEventListener('wheel',e=>{
    if(status!=='active' || sceneLeft || !e.deltaY) return;
    e.preventDefault();
    if(e.timeStamp-lastWheel<110) return;
    lastWheel=e.timeStamp;
    cycleGear(Math.sign(e.deltaY));
  },{passive:false});
  world.addEventListener('mousedown', e => {
    if (status !== 'active' || e.sourceCapabilities?.firesTouchEvents) return;
    if (sceneLeft) { if (e.button===0) endChapter(); return; }
    e.preventDefault();
    if (e.button === 0) primary = tapped = true;
    else if (e.button === 2) secondary = true;
    else return;
    if (e.button === 0 && mode === 'released') lock();
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) primary = false;
    if (e.button === 2) secondary = false;
  });
  window.addEventListener('mousemove', e => {
    if (status !== 'active' || e.sourceCapabilities?.firesTouchEvents) return;
    if (!locked()) {
      // Keep firing state accurate when an unlocked mouse leaves the window.
      if (!(e.buttons & 1)) primary = false;
      if (!(e.buttons & 2)) secondary = false;
    }
    // Pointer lock is blocked in some embedded and local-file browser contexts.
    // Retain mouse-look as a no-button fallback so turning never depends on a
    // held click. The pointer-lock path still allows unrestricted movement.
    look(e.movementX, e.movementY);
  });

  function moveStick(e) {
    const rect = stick.getBoundingClientRect();
    const dx = e.clientX - rect.left - rect.width/2;
    const dy = e.clientY - rect.top - rect.height/2;
    const range = Math.max(1, rect.width * .30);
    const length = Math.hypot(dx,dy);
    const divisor = Math.max(range,length);
    axisX = length > range * .12 ? dx/divisor : 0;
    axisZ = length > range * .12 ? -dy/divisor : 0;
    knob.style.transform = `translate(${axisX*range}px,${-axisZ*range}px)`;
  }

  function beginTouch(e) {
    if (!touch || status !== 'active' || sceneLeft || e.pointerType === 'mouse') return;
    e.preventDefault();
    fallback.hidden = true;
    const element = e.currentTarget;
    if (element === $('jumpBtn')) return jump();
    if (element === $('ultimateBtn')) return activateUltimate();
    if (element === $('switchBtn')) return cycleGear(1);
    element.setPointerCapture(e.pointerId);
    if (element === stick) {
      if (stickId !== null) return;
      stickId = e.pointerId;
      moveStick(e);
      return;
    }
    if (element === $('fireBtn')) {
      fireId = e.pointerId;
      tapped = true;
    }
    drags.set(e.pointerId, {x:e.clientX, y:e.clientY});
  }

  function endTouch(e) {
    if (stickId === e.pointerId) centerStick();
    if (fireId === e.pointerId) fireId = null;
    drags.delete(e.pointerId);
  }

  for (const el of [world,stick,$('jumpBtn'),$('ultimateBtn'),$('fireBtn'),$('switchBtn')].filter(Boolean)) {
    el.addEventListener('pointerdown',beginTouch);
    el.addEventListener('lostpointercapture',endTouch);
  }
  window.addEventListener('pointerup',endTouch);
  window.addEventListener('pointercancel',endTouch);
  window.addEventListener('pointermove', e => {
    if (!touch || status !== 'active' || e.pointerType === 'mouse') return;
    if (e.pointerId === stickId) return moveStick(e);
    const drag = drags.get(e.pointerId);
    if (!drag) return;
    look(e.clientX - drag.x,e.clientY - drag.y);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (status === 'active') pauseGame();
    else reset();
  });

  function read() {
    const fire = tapped || primary || fireId !== null || keys.has('KeyJ');
    tapped = false;
    return {
      x: Math.max(-1, Math.min(1, axisX + keys.has('KeyD') - keys.has('KeyA'))),
      z: Math.max(-1, Math.min(1, axisZ + keys.has('KeyW') - keys.has('KeyS'))),
      turn: keys.has('ArrowRight') - keys.has('ArrowLeft'),
      tilt: keys.has('ArrowUp') - keys.has('ArrowDown'),
      fire,
      aim: secondary || keys.has('KeyZ'),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(axisX,axisZ) > .85
    };
  }
  return {reset,lock,release,read,updateHelp};
}
