// 3D Chicago Sky-Hero — Studio Web Audio 3D Engine (Master Compressor, Stereo Echo, Layered SFX, Heroic Score & Smart Neural Voices)
(function(){
  let ctx = null;
  let masterGain = null;
  let compNode = null;
  let echoIn = null;
  let muted = false;
  let musicOn = true;
  let musicTimer = null;
  let stepIdx = 0;
  let cachedVoices = [];

  function refreshVoices(){
    try {
      if ('speechSynthesis' in window) {
        const v = window.speechSynthesis.getVoices();
        if (v && v.length) cachedVoices = v;
      }
    } catch (e) {}
  }
  refreshVoices();
  try {
    if ('speechSynthesis' in window && window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  } catch (e) {}

  // Pick the richest, most natural English voice available on Windows/Mac/iOS/Android
  function pickVoice(role){
    refreshVoices();
    const en = cachedVoices.filter(v => (v.lang || '').toLowerCase().startsWith('en'));
    if (!en.length) return null;

    const scoreVoice = (v) => {
      const n = (v.name || '').toLowerCase();
      let s = 0;
      if (n.includes('natural') || n.includes('neural') || n.includes('online')) s += 45;
      if (n.includes('google')) s += 30;
      if (n.includes('aria') || n.includes('guy') || n.includes('davis') || n.includes('jenny') || n.includes('andrew') || n.includes('christopher') || n.includes('eric') || n.includes('steffan')) s += 28;
      if (n.includes('samantha') || n.includes('daniel') || n.includes('alex') || n.includes('karen')) s += 20;
      if (n.includes('en-us') || (v.lang || '').toLowerCase() === 'en-us') s += 10;

      const isFem = n.includes('female') || n.includes('aria') || n.includes('jenny') || n.includes('zira') || n.includes('samantha') || n.includes('victoria') || n.includes('michelle') || n.includes('ana');
      const isMale = n.includes('male') || n.includes('guy') || n.includes('davis') || n.includes('david') || n.includes('mark') || n.includes('andrew') || n.includes('christopher') || n.includes('eric') || n.includes('daniel') || n.includes('alex') || n.includes('roger');

      if (role === 'female' && isFem) s += 35;
      if ((role === 'male' || role === 'villain' || role === 'announcer') && isMale) s += 35;
      if (role === 'kid' && (n.includes('ana') || isFem)) s += 25;
      return s;
    };

    const sorted = en.slice().sort((a, b) => scoreVoice(b) - scoreVoice(a));
    return sorted[0] || en[0];
  }

  function ensure(){
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      // Master Dynamics Compressor -> prevents clipping & gives punchy cinema loudness!
      compNode = ctx.createDynamicsCompressor();
      compNode.threshold.value = -14;
      compNode.knee.value = 18;
      compNode.ratio.value = 6;
      compNode.attack.value = 0.005;
      compNode.release.value = 0.16;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.92;

      // Subtle Sci-Fi Stereo Space Echo Bus
      const delay = ctx.createDelay(0.6);
      delay.delayTime.value = 0.19;
      const fb = ctx.createGain();
      fb.gain.value = 0.24;
      const echoFlt = ctx.createBiquadFilter();
      echoFlt.type = 'lowpass';
      echoFlt.frequency.value = 2600;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;

      echoIn = ctx.createGain();
      echoIn.connect(delay);
      delay.connect(echoFlt);
      echoFlt.connect(fb);
      fb.connect(delay);
      echoFlt.connect(wet);
      wet.connect(compNode);

      compNode.connect(masterGain);
      masterGain.connect(ctx.destination);
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(()=>{});
    }
    return ctx;
  }

  function tone(freq, dur, type='sine', vol=0.14, freqEnd=null, delay=0, useEcho=false, filterHz=0){
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(22, freqEnd), t + dur);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.014, dur * 0.22));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    if (filterHz > 0) {
      const flt = c.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(filterHz, t);
      flt.Q.value = 2.4;
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(compNode);
    if (useEcho && echoIn) gain.connect(echoIn);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function noise(dur, vol=0.18, filterFreq=1200, filterType='bandpass', delay=0, useEcho=false){
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime + delay;
    const bufSize = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(filterFreq, t);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(compNode);
    if (useEcho && echoIn) gain.connect(echoIn);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  function radioChirp(delay=0){
    tone(1420, 0.04, 'sine', 0.09, 1960, delay);
    noise(0.06, 0.08, 2800, 'bandpass', delay + 0.02);
  }

  function speakLine(text, opts){
    if (muted) return;
    try {
      if (!('speechSynthesis' in window)) return;
      if (opts.interrupt) window.speechSynthesis.cancel();
      const cleaned = text
        .replace(/NOOOOO/gi, 'Noooo')
        .replace(/AAAAARGH/gi, 'Aaaargh')
        .replace(/ROAAAR/gi, 'Roar');
      const u = new SpeechSynthesisUtterance(cleaned);
      const v = pickVoice(opts.role || 'male');
      if (v) u.voice = v;
      u.pitch = opts.pitch !== undefined ? opts.pitch : 1.0;
      u.rate = opts.rate !== undefined ? opts.rate : 1.0;
      u.volume = 1.0;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  const SFX = {
    unlock(){ ensure(); refreshVoices(); },
    setMuted(m){
      muted = !!m;
      if (masterGain && ctx) masterGain.gain.setValueAtTime(muted ? 0 : 0.92, ctx.currentTime);
      if (muted) {
        SFX.stopMusic();
        try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
      }
    },
    isMuted(){ return muted; },
    setMusic(on){
      musicOn = !!on;
      if (!musicOn) SFX.stopMusic();
    },
    isMusicOn(){ return musicOn; },

    // Rich Signature Hero Lasers
    shoot(heroId){
      if (heroId === 'king') {
        tone(460, 0.09, 'sawtooth', 0.075, 140, 0, false, 1800);
        tone(920, 0.06, 'triangle', 0.055, 360);
      } else if (heroId === 'rakesha') {
        tone(880, 0.11, 'sine', 0.075, 1520, 0, true);
        tone(620, 0.09, 'triangle', 0.05, 1080);
      } else if (heroId === 'goddess_tt') {
        tone(660, 0.10, 'triangle', 0.075, 1320, 0, true);
        tone(990, 0.10, 'sine', 0.06, 1760, 0.012, true);
        noise(0.04, 0.04, 4200, 'highpass');
      } else if (heroId === 'ice_eli') {
        tone(1380, 0.07, 'sawtooth', 0.055, 580, 0, false, 3200);
        tone(1980, 0.05, 'sine', 0.05, 980);
      } else if (heroId === 'super_eli') {
        tone(380, 0.12, 'sawtooth', 0.075, 760, 0, false, 2000);
        tone(190, 0.10, 'triangle', 0.065, 95);
      } else {
        // Lucky #7 sparkling harmonic star chime
        tone(784, 0.09, 'triangle', 0.075, 1175, 0, true);
        tone(1046, 0.08, 'sine', 0.055, 1568, 0.018, true);
      }
    },

    // Heavy Signature Secondary Weapons
    secondary(type){
      if (type === 'rail') {
        tone(140, 0.44, 'sawtooth', 0.20, 680, 0, true, 2400);
        tone(62, 0.42, 'sine', 0.24, 34);
        noise(0.32, 0.18, 1400, 'bandpass', 0, true);
      } else if (type === 'freeze') {
        tone(1620, 0.36, 'sine', 0.16, 320, 0, true);
        tone(2400, 0.28, 'triangle', 0.12, 840, 0.03, true);
        noise(0.30, 0.16, 4200, 'highpass', 0, true);
      } else if (type === 'cluster' || type === 'meteors') {
        tone(220, 0.38, 'sawtooth', 0.18, 720, 0, true, 2200);
        tone(58, 0.36, 'triangle', 0.22, 32);
        tone(660, 0.28, 'triangle', 0.13, 1320, 0.05, true);
        noise(0.28, 0.16, 1100, 'bandpass', 0, true);
      } else {
        for (let i = 0; i < 5; i++) {
          tone(640 + i * 160, 0.12, 'triangle', 0.10, 1320 + i * 110, i * 0.04, true);
        }
        noise(0.26, 0.13, 2100, 'bandpass', 0, true);
      }
    },

    hit(){
      tone(220, 0.055, 'triangle', 0.08, 88);
      noise(0.045, 0.075, 2200, 'highpass');
    },

    // Layered Cinema 3D Explosions (Sub-bass thump + fire crackle + stereo reverb tail)
    explode(big=false){
      if (big) {
        tone(95, 0.65, 'sine', 0.28, 24);
        tone(145, 0.55, 'sawtooth', 0.20, 28, 0, true, 900);
        noise(0.70, 0.28, 420, 'lowpass', 0, true);
        noise(0.36, 0.18, 1600, 'bandpass', 0.04, true);
      } else {
        tone(140, 0.26, 'sine', 0.18, 36);
        tone(195, 0.22, 'sawtooth', 0.12, 42, 0, false, 1100);
        noise(0.26, 0.17, 720, 'lowpass');
      }
    },

    megaBoom(){
      tone(78, 1.35, 'sine', 0.34, 18);
      tone(125, 1.15, 'sawtooth', 0.25, 22, 0, true, 750);
      noise(1.45, 0.34, 340, 'lowpass', 0, true);
      noise(0.65, 0.24, 1500, 'bandpass', 0.07, true);
      noise(0.85, 0.19, 860, 'bandpass', 0.26, true);
    },

    coin(){
      tone(1046.5, 0.07, 'sine', 0.10, 1046.5, 0, true);
      tone(1567.98, 0.15, 'triangle', 0.11, 1567.98, 0.045, true);
    },

    ring(){
      tone(523.25, 0.14, 'triangle', 0.12, 659.25, 0, true);
      tone(659.25, 0.16, 'triangle', 0.12, 783.99, 0.055, true);
      tone(1046.5, 0.30, 'sine', 0.14, 1318.5, 0.11, true);
    },

    dodge(){
      noise(0.24, 0.17, 1750, 'bandpass', 0, true);
      tone(290, 0.20, 'sine', 0.11, 780, 0, true);
    },

    reflect(){
      tone(1180, 0.12, 'triangle', 0.13, 1980, 0, true);
      tone(1580, 0.18, 'sine', 0.11, 2420, 0.03, true);
    },

    boost(){
      noise(0.46, 0.20, 920, 'bandpass', 0, true);
      tone(140, 0.44, 'sawtooth', 0.14, 580, 0, true, 1600);
    },

    damage(){
      tone(125, 0.28, 'sawtooth', 0.22, 42, 0, false, 800);
      noise(0.24, 0.22, 520, 'lowpass');
    },

    nova(){
      tone(82, 1.0, 'sawtooth', 0.24, 720, 0, true, 2200);
      tone(440, 0.9, 'triangle', 0.18, 1760, 0.05, true);
      noise(0.95, 0.24, 1200, 'bandpass', 0.10, true);
      tone(880, 0.75, 'sine', 0.16, 220, 0.35, true);
    },

    siren(){
      for (let i = 0; i < 3; i++) {
        tone(520, 0.26, 'sawtooth', 0.14, 860, i * 0.34, true, 1800);
        tone(860, 0.14, 'sawtooth', 0.12, 460, i * 0.34 + 0.18, true, 1600);
      }
    },

    shopBuy(){
      tone(587.33, 0.10, 'triangle', 0.13, null, 0, true);
      tone(880.00, 0.10, 'triangle', 0.13, null, 0.07, true);
      tone(1174.66, 0.26, 'sine', 0.15, null, 0.14, true);
    },

    swap(){
      tone(440, 0.09, 'sine', 0.11, 880, 0, true);
      tone(660, 0.12, 'triangle', 0.10, 1180, 0.04, true);
    },

    victory(){
      // Heroic orchestral brass fanfare + Chicago stadium crowd cheer!
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        tone(n, 0.34, 'sawtooth', 0.09, null, i * 0.10, true, 2400);
        tone(n * 0.5, 0.36, 'triangle', 0.11, null, i * 0.10, true);
      });
      noise(1.4, 0.14, 1550, 'bandpass', 0.22, true);
      noise(1.5, 0.10, 2700, 'bandpass', 0.38, true);
    },

    // Upgraded Villain Warship Transmission Voice (with Radio Static Chirp + Deep Sub-Bass Rumble!)
    bossSpeak(text, isFemale=false){
      if (muted) return;
      radioChirp(0);
      tone(68, 1.15, 'sawtooth', 0.16, 36, 0.04, true, 320);
      noise(0.55, 0.12, 420, 'lowpass', 0.04);
      speakLine(text, {
        role: isFemale ? 'female' : 'villain',
        pitch: isFemale ? 0.88 : 0.62,
        rate: 0.92,
        interrupt: true
      });
    },

    // Energetic Game Announcer Voice!
    announcerSpeak(text){
      if (muted) return;
      tone(440, 0.08, 'triangle', 0.09, 660, 0, true);
      speakLine(text, { role: 'announcer', pitch: 1.02, rate: 1.06, interrupt: false });
    },

    // Hero Signature Battle Callouts!
    heroSpeak(heroId){
      if (muted) return;
      const lines = {
        king:       { t: 'For Chicago! Golden power!', role: 'male', pitch: 0.88, rate: 1.04 },
        rakesha:    { t: 'Wings up! Feel the storm!', role: 'female', pitch: 1.08, rate: 1.06 },
        goddess_tt: { t: 'Goddess T T! Starlight strike!', role: 'female', pitch: 1.02, rate: 1.04 },
        ice_eli:    { t: 'Cryo lightning! Too fast!', role: 'kid', pitch: 1.24, rate: 1.12 },
        super_eli:  { t: 'Super God Elias! Star fire!', role: 'kid', pitch: 1.18, rate: 1.08 },
        lucky7:     { t: 'Lucky Seven! Crown of Stars!', role: 'kid', pitch: 1.38, rate: 1.10 }
      };
      const cfg = lines[heroId] || lines.king;
      speakLine(cfg.t, { role: cfg.role, pitch: cfg.pitch, rate: cfg.rate, interrupt: false });
    },

    // Full 16-Step Cinematic Superhero Synth-Orchestral Soundtrack!
    startMusic(boss=false){
      SFX.stopMusic();
      if (muted || !musicOn) return;
      ensure();
      // 16-step chord roots & soaring heroic lead melody
      const bassFlight = [146.83,146.83,146.83,146.83, 116.54,116.54,116.54,116.54, 174.61,174.61,174.61,174.61, 130.81,130.81,164.81,130.81];
      const leadFlight = [587.33,0,659.25,698.46, 587.33,0,523.25,440.00, 698.46,0,783.99,880.00, 783.99,659.25,587.33,0];
      const padFlight  = [293.66,0,0,0, 233.08,0,0,0, 349.23,0,0,0, 261.63,0,0,0];

      const bassBoss   = [110.00,110.00,130.81,110.00, 146.83,146.83,130.81,116.54, 110.00,110.00,146.83,130.81, 98.00,103.83,110.00,123.47];
      const leadBoss   = [440.00,523.25,0,587.33, 622.25,587.33,523.25,0, 659.25,0,587.33,523.25, 493.88,523.25,440.00,0];
      const padBoss    = [220.00,0,0,0, 293.66,0,0,0, 220.00,0,0,0, 196.00,0,0,0];

      const bass = boss ? bassBoss : bassFlight;
      const lead = boss ? leadBoss : leadFlight;
      const pad  = boss ? padBoss : padFlight;

      stepIdx = 0;
      const tempo = boss ? 138 : 162;
      musicTimer = setInterval(() => {
        if (muted || !musicOn) return;
        const i = stepIdx % 16;

        // Punchy analog-style bassline
        tone(bass[i], 0.14, 'sawtooth', 0.044, bass[i] * 0.98, 0, false, 680);

        // Warm cinematic pad chord every 4 steps
        if (pad[i] > 0) {
          tone(pad[i], 0.58, 'triangle', 0.032, null, 0, true, 1200);
          tone(pad[i] * 1.5, 0.58, 'sine', 0.022, null, 0, true);
        }

        // Soaring superhero synth-brass lead
        if (lead[i] > 0) {
          tone(lead[i], 0.18, boss ? 'sawtooth' : 'triangle', 0.034, null, 0, true, 2400);
        }

        // Driving Kick + Snare + Crisp Hi-Hat percussion
        if (i % 4 === 0) {
          tone(92, 0.10, 'sine', 0.085, 32);
        }
        if (i % 4 === 2) {
          noise(0.08, 0.055, 1900, 'bandpass');
          tone(185, 0.06, 'triangle', 0.045, 95);
        }
        if (i % 2 === 1) {
          noise(0.025, 0.022, 6500, 'highpass');
        }
        stepIdx++;
      }, tempo);
    },

    stopMusic(){
      if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
    }
  };

  window.SKY_SFX = SFX;
})();
