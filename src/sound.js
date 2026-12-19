export function createSound() {
  let context, master, weather, score, noise;
  let state = 'menu', muted = false, speaking = false, intensity = 0;
  let nextBeat = 0, beat = 0;
  const positions = [];
  const lastPlayed = new Map();
  const spacing = {
    hover: .075, pulse: .055, hit: .062, crit: .075, kill: .065, blast: .09,
    bolt: .085, hurt: .18, step: .14, arc: .095, warning: .4, wave: .38
  };

  function gain(level, output) {
    const node = context.createGain();
    node.gain.value = level;
    node.connect(output);
    return node;
  }

  function filter(type, hz, resonance) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = resonance;
    return node;
  }

  function modulate(param, hz, depth) {
    const lfo = context.createOscillator();
    lfo.frequency.value = hz;
    lfo.connect(gain(depth, param));
    lfo.start();
  }

  // Several unsynchronised swells keep the short, shared noise loop moving.
  function createWeather() {
    for (const [frequency, level, rate, pan] of [
      [170, .49, .115, -3], [360, .18, .072, 2], [1700, .028, .182, 4], [3400, .016, .12, -4]
    ]) {
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      source.playbackRate.value = 1 + pan * .027;
      const band = filter('bandpass', frequency, .85);
      const swell = gain(level, weather);
      if (context.createStereoPanner) {
        const stereo = context.createStereoPanner();
        stereo.pan.value = pan / 5;
        source.connect(band).connect(stereo).connect(swell);
      } else source.connect(band).connect(swell);
      modulate(band.frequency, rate, frequency * .33);
      modulate(swell.gain, rate * .84, level * .58);
      source.start(0, Math.random() * noise.duration);
    }
    for (const [hz, level, rate] of [[55, .042, .081], [82.41, .021, .048], [110.4, .013, .099], [164.81, .009, .032]]) {
      const pad = context.createOscillator();
      pad.frequency.value = hz;
      const volume = gain(level, weather);
      modulate(volume.gain, rate, level * .9);
      pad.connect(volume);
      pad.start();
    }
  }

  function mix() {
    if (!master) return;
    const now = context.currentTime;
    const silent = muted || state === 'pause' || document.hidden;
    master.gain.setTargetAtTime(silent ? 0 : speaking ? .31 : .8, now, silent ? .006 : .075);
    weather.gain.setTargetAtTime(state === 'menu' ? 1 : .33, now, .32);
    const music = state === 'play' ? .62 : state === 'menu' ? .3 : state === 'finish' ? .18 : 0;
    score.gain.setTargetAtTime(music, now, state === 'pause' ? .12 : .8);
  }

  function init() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    context = new Audio();
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 10;
    compressor.ratio.value = 5;
    compressor.attack.value = .004;
    compressor.release.value = .16;
    compressor.connect(context.destination);
    master = gain(0, compressor);
    weather = gain(0, master);
    score = gain(0, master);
    noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    // Two filtered reflections share a single send across the entire deck.
    const fx = gain(1, master);
    const damp = filter('lowpass', 1670, .4);
    fx.connect(damp);
    for (const delay of [.084, .176]) {
      const tap = context.createDelay(.2);
      tap.delayTime.value = delay;
      damp.connect(tap).connect(gain(delay < .1 ? .14 : .065, master));
    }
    for (let i = -5; i <= 5; i++) {
      if (!context.createStereoPanner) {
        positions.push(fx);
        continue;
      }
      const stereo = context.createStereoPanner();
      stereo.pan.value = i * .17;
      stereo.connect(fx);
      positions.push(stereo);
    }
    createWeather();
    document.addEventListener('visibilitychange', mix);
    mix();
  }

  function unlock() {
    try {
      if (!context) init();
      if (context && context.state !== 'running') context.resume().catch(() => {});
    } catch {
      // Some embedded browsers deny audio entirely. Gameplay can still run.
      master = null;
    }
  }

  function mode(name) {
    if (state === name) return;
    state = name;
    nextBeat = beat = intensity = 0;
    lastPlayed.clear();
    mix();
  }

  function mute(value) {
    muted = !!value;
    mix();
  }

  function duck(value) {
    if (speaking === value) return;
    speaking = value;
    mix();
  }

  function voice(output, time, type, start, end, length, level, attack = .004) {
    const envelope = gain(0, output);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(level, time + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + length);
    let source, frequency;
    if (type === 'noise') {
      source = context.createBufferSource();
      source.buffer = noise;
      const band = filter('bandpass', start, .8);
      frequency = band.frequency;
      source.connect(band).connect(envelope);
      source.start(time, Math.random() * (noise.duration - length));
    } else {
      source = context.createOscillator();
      source.type = type;
      frequency = source.frequency;
      source.connect(envelope);
      source.start(time);
    }
    frequency.setValueAtTime(start, time);
    frequency.exponentialRampToValueAtTime(end, time + length);
    source.stop(time + length + .002);
  }

  function effect(name, pan = 0) {
    if (!master || muted || state === 'pause' || document.hidden) return;
    const now = context.currentTime;
    if (now - (lastPlayed.get(name) ?? -1) < (spacing[name] ?? .04)) return;
    lastPlayed.set(name, now);
    const output = positions[Math.round(5 + 5 * Math.min(1, Math.max(-1, pan || 0)))];
    const sound = (type, from, to, duration, volume, delay = 0, attack = .004) =>
      voice(output, now + delay, type, from, to, duration, volume, attack);
    function chord(notes, spacing, duration, level) {
      notes.forEach((note, i) => sound('sine', note, note, duration, level, i * spacing, .018));
    }
    const pitch = .94 + Math.random() * .12;
    switch (name) {
      case 'hover': sound('sine', 600, 770, .065, .039); break;
      case 'click': sound('triangle', 520, 270, .11, .078); break;
      case 'knock':
        for (const delay of [0,.23,.46,.94]) {
          const sustain=delay>.8 ? .93 : .25;
          sound('noise',880,120,.087,.25,delay);
          sound('sine',195,160,sustain,.19,delay);
          sound('sine',397,383,sustain*1.25,.089,delay);
        }
        break;
      case 'comms':
        sound('noise',1800,2900,.14,.065);
        chord([622.25,830.61],.08,.105,.021);
        break;
      case 'deploy':
        sound('noise', 190, 1360, .85, .26, 0, .19);
        sound('sine', 143, 41, 1, .22, .14);
        chord([220, 330, 440], .105, .7, .072);
        break;
      case 'switch':
        sound('noise', 620, 1820, .15, .12);
        sound('sine', 352, 597, .092, .052,.12);
        break;
      case 'nova':
        sound('sine',182,32,.51,.35);
        sound('triangle',680,54,.354,.14);
        sound('noise',1930,172,.28,.27);
        break;
      case 'novaHit':sound('noise',520,68,.61,.32,.037);break;
      case 'aurora':
        sound('sine',950,106,.239,.103);
        sound('triangle',1160,377,.12,.06);
        sound('noise',2700,550,.16,.19);
        break;
      case 'spark':
        sound('triangle',385,144,.144,.17);
        sound('noise',3600,820,.16,.22);
        break;
      case 'swing':
        sound('noise',2520,165,.34,.35,0,.077);
        sound('sine',423,89,.28,.13,.028,.049);
        break;
      case 'pulse':
        sound('triangle', 295 * pitch, 62, .128, .155);
        sound('sine', 119 * pitch, 48, .165, .143);
        sound('noise', 2740 * pitch, 330, .125, .22);
        break;
      case 'hit': sound('noise', 1960, 710, .086, .16); break;
      case 'crit':
        sound('sine', 1330, 842, .113, .062);
        sound('triangle', 680, 810, .102, .054, .02);
        break;
      case 'kill':
        sound('triangle', 610, 190, .165, .093);
        sound('noise', 1750, 120, .34, .27);
        break;
      case 'blast':
        sound('noise', 830, 64, .95, .57);
        sound('sine', 118, 36, .61, .235);
        sound('noise', 1550, 200, .56, .22, .11);
        break;
      case 'bolt':
        sound('triangle', 790 * pitch, 135, .295, .08, 0, .014);
        sound('noise', 1680, 510, .27, .12);
        break;
      case 'hurt':
        sound('sine', 167, 47, .32, .194);
        sound('noise', 890, 170, .28, .39);
        break;
      case 'jump': sound('noise', 240, 1560, .38, .16, 0, .047); break;
      case 'land':
        sound('sine', 136, 50, .218, .13);
        sound('noise', 920, 116, .29, .3);
        break;
      case 'step':
        sound('noise', 530 * pitch, 130, .149, .225);
        sound('noise', 2610 * pitch, 1280, .118, .07, .023);
        break;
      case 'shield':
        sound('noise', 350, 1930, .72, .215, 0, .088);
        sound('sine', 123, 493, .72, .15, 0, .074);
        chord([246.94, 369.99, 493.88], .071, .91, .055);
        break;
      case 'reload':
        sound('noise', 1740, 410, .194, .28);
        sound('triangle', 153, 418, .64, .095, .18, .18);
        sound('noise', 670, 2270, .28, .158, .53);
        break;
      case 'ready': chord([493.88, 739.99], .075, .17, .064); break;
      case 'arc':
        sound('noise', 3200, 380, .205, .27);
        sound('triangle', 340, 1250, .132, .071, .014);
        break;
      case 'warning':
        for (const delay of [0, .185]) sound('triangle', 587, 493, .18, .134, delay, .014);
        break;
      case 'wave': chord([164.81, 220, 329.63], .119, .61, .102); break;
      case 'clear': chord([220, 329.63, 440, 659.25], .135, .85, .093); break;
      case 'defeat':
        chord([220, 164.81, 130.81, 110], .255, 1.33, .146);
        sound('noise', 640, 60, 1.71, .26, 0, .09);
        break;
      case 'victory':
        chord([110, 164.81, 220, 277.18, 329.63, 440], .197, 1.73, .124);
        chord([440, 554.37, 659.25, 880], .146, 1.67, .056);
        break;
    }
  }

  const roots = [55, 55, 43.65, 49, 55, 41.2, 43.65, 49];
  function update(dt = 0, pressure = 0) {
    if (!master || muted || !['menu','play'].includes(state) || document.hidden) return;
    dt = Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0;
    pressure = Number.isFinite(pressure) ? Math.max(0, Math.min(1, pressure)) : 0;
    intensity += (pressure - intensity) * (1 - Math.exp(-2 * dt));
    const now = context.currentTime;
    if (nextBeat < now) nextBeat = now;
    if (nextBeat > now + .09) return;
    const root = roots[Math.floor(beat / 8) % roots.length];
    const accent = .047 + .094 * intensity;
    if (beat % 4 === 0 || (beat % 8 === 3 && intensity > .56)) {
      voice(score, nextBeat, 'sine', 109, 39, .29, accent);
    }
    if (beat % 2 === 0) {
      voice(score, nextBeat, 'triangle', root, root, .61, accent * .56, .035);
    } else if (intensity > .34) {
      voice(score, nextBeat, 'noise', 2550, 920, .142, accent * .51);
    }
    if (beat % 8 === 0) {
      const tonic = root * 2;
      voice(score, nextBeat, 'sine', tonic, tonic, 3.7, .036, .3);
      voice(score, nextBeat, 'sine', tonic * 1.1892, tonic * 1.1892, 3.25, .023, .38);
      voice(score, nextBeat, 'sine', tonic * 1.4983, tonic * 1.4983, 3.1, .018, .46);
      voice(score, nextBeat, 'sine', root * 3, root * 3, 2.15, .022, .19);
    } else if (beat % 8 === 4) {
      const note = root * 4 * [1,1.1892,1.4983,2][Math.floor(beat / 4) % 4];
      voice(score, nextBeat, 'sine', note, note * .997, 1.25, .013 + .01 * intensity, .12);
    }
    nextBeat += 30 / (86 + 36 * intensity);
    beat++;
  }

  function debug() {
    if (!context) return {state,muted,contextState:'uninitialized',beat};
    return {state,muted,contextState:context.state,beat,musicGain:state === 'play' ? .62 : state === 'menu' ? .3 : state === 'finish' ? .18 : 0};
  }

  return { unlock, mute, mode, effect, update, duck, debug };
}
