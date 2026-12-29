// Share the combat renderer and pooled models. Preview units never enter the
// combat roster and cannot change a checkpoint, award kills or fire projectiles.
function createLobby() {
  const {scene,camera,renderer,sectors,platform,atmosphere,lighting,objectives}=arena;
  const stage=$('titleStage'), still=$('titleCanvas');
  // Subject, pivot, eye height, orbit radius and starting azimuth in deck space.
  const shots=[
    ['brute',  0,  3, 1.96, 1.26,  6.6, -.41],
    ['warden',-4, -2,  .94,  .78,  3.6,  .63],
    ['eel',    1,  3, 1.88, 1.39,  3.8, -.95],
    ['wasp',  -1, -5, 3.42, 2.94,  3.9,  .66],
    ['walker', 0, -4, 1.38, 1.04,  4.5, -.62],
    ['boss',   0,-17.8,5.2, 2.64, 16.4,  .34]
  ];
  const observer={pos:camera.position,slot:0,recoil:0,swingTime:0,ultimateTime:0};
  const cast=[];
  let current=-1, elapsed=0, entry=0, pan=0, tilt=0, stale=true;
  function leave() {
    for (const {model,kind} of cast) {
      scene.remove(model.root);
      robotPool[kind].push(model);
    }
    cast.length=0;
    current=-1;
    still.hidden=true;
  }
  function showSector(index) {
    if (index===current) return;
    leave();
    current=index;
    sectors.set(index);
    atmosphere.set(index);
    objectives.set('off');
    objectives.update(0,0,0,0,false,0,0,0,false);
    const [kind,x,z]=shots[index];
    const model=robotPool[kind].pop() ?? arena.robot(kind);
    model.root.rotation.set(0,0,0);
    model.root.scale.setScalar(1);
    model.root.position.set(x,bodies[kind].altitude||0,z);
    scene.add(model.root);
    cast.push({kind,model,core:new Vec(),hp:1,power:0,flash:0});
    stage.dataset.sector=String(index);
    stage.dataset.model=kind;
    entry=0;
    stale=true;
    draw(0);
    if (preferences.motion && !reducedMotion.matches) {
      $('world').animate([{filter:'brightness(.48)'},{filter:'brightness(1)'}],{duration:430});
    }
  }
  function draw(dt) {
    if (current<0 || $('armoryScreen').open) return;
    const motion=preferences.motion && !reducedMotion.matches;
    if (!motion && !stale) return;
    stale=false;
    if (!motion) dt=0;
    elapsed+=dt;
    entry+=dt;
    const [kind,x,z,y,eye,radius,angle]=shots[current];
    const subject=cast[0], root=subject.model.root, type=bodies[kind];
    const k=1-Math.exp(-dt*4.6);
    pan=lerp(pan,mouseX,k);
    tilt=lerp(tilt,mouseY,k);
    const t=elapsed, intro=motion ? Math.exp(-entry*2.3) : 0;
    const portrait=camera.aspect<1;
    const orbit=angle+.24*Math.sin(t*.33)+pan*.16+intro*.38;
    const distance=radius*(1+intro*.22+.038*Math.sin(t*.52))*(portrait ? Math.max(1.35,.86/camera.aspect) : 1);
    camera.position.set(x+Math.sin(orbit)*distance,eye+radius*(.035*Math.sin(t*.57)+.062*tilt),z+Math.cos(orbit)*distance);
    camera.fov=portrait ? 57 : 46;
    camera.updateProjectionMatrix();
    camera.lookAt(x,y,z);
    if (portrait) camera.rotateX(-.18);
    else camera.rotateY(Math.atan(.22*camera.aspect*Math.tan(camera.fov*Math.PI/360)));
    camera.updateMatrixWorld(true);
    root.position.y=type.altitude ? type.altitude+.1*Math.sin(t*1.7) : 0;
    root.rotation.y=.18*Math.sin(.61*t)+.22*angle;
    const [cy,cz]=type.core;
    subject.core.set(x+cz*Math.sin(root.rotation.y),root.position.y+cy,z+cz*Math.cos(root.rotation.y));
    subject.power=.24+.21*Math.sin(2*t);
    subject.model.update(t,dt,type.altitude?.34:0,0,subject.power,1,1);
    platform.update(t,dt);
    sectors.update(t,dt);
    atmosphere.update(t,dt);
    lighting.update(t,current,observer,cast);
    renderer.clear();
    renderer.render(scene,camera);
  }
  function resize() {
    arena.resize();
    stale=true;
    draw(0);
  }
  // The armory borrows the same WebGL canvas at a different aspect ratio.
  function freeze() {
    stale=true;
    draw(0);
    still.width=renderer.domElement.width;
    still.height=renderer.domElement.height;
    still.getContext('2d').drawImage(renderer.domElement,0,0);
    still.hidden=false;
  }
  return {showSector,draw,leave,resize,freeze};
}
