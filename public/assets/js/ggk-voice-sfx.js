// Gods, Goddesses & Kings — Original Hollywood-Arcade Announcer Voice & HD PS3-Style Web Audio SFX Engine
// 100% original synthesized & system-licensed neural speech — zero celebrity likeness or copyright risk!
(function () {
  if (window.GGKVoice) return;

  let enabled = localStorage.getItem('ggk_voice_enabled') !== '0';
  let actx = null;
  let pickedVoice = null;
  let lastSpeakAt = 0;

  function getCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!actx) actx = new AC();
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }

  function pickBestVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    // Prefer rich, resonant, movie-trailer style English voices available on Windows/Android/iOS/macOS
    const preferred = [
      /Microsoft Guy Online/i,
      /Microsoft Andrew Online/i,
      /Microsoft Christopher Online/i,
      /Microsoft Ryan Online/i,
      /Microsoft Davis/i,
      /Microsoft Mark/i,
      /Microsoft David/i,
      /Google US English/i,
      /Aaron/i,
      /Daniel/i,
      /Alex/i,
      /en-US/i,
      /en_US/i,
      /^en/i,
    ];
    for (const rx of preferred) {
      const v = voices.find(x => rx.test(x.name) || rx.test(x.lang));
      if (v) { pickedVoice = v; return v; }
    }
    pickedVoice = voices[0];
    return pickedVoice;
  }

  if ('speechSynthesis' in window) {
    pickBestVoice();
    window.speechSynthesis.onvoiceschanged = pickBestVoice;
  }

  function say(text, style = 'announcer', urgent = false) {
    if (!enabled || !text || !('speechSynthesis' in window)) return;
    const now = Date.now();
    if (!urgent && now - lastSpeakAt < 1100) return;
    lastSpeakAt = now;
    try {
      if (urgent) window.speechSynthesis.cancel();
      const cleanText = String(text).replace(/sugar\s*crush/gi, 'Cosmic Blast').replace(/candy\s*crush/gi, 'Gem Blast');
      const u = new SpeechSynthesisUtterance(cleanText);
      const v = pickedVoice || pickBestVoice();
      if (v) u.voice = v;
      u.lang = 'en-US';
      if (style === 'boss') {
        u.pitch = 0.52; u.rate = 0.86; u.volume = 1.0;
      } else if (style === 'hero') {
        u.pitch = 0.96; u.rate = 1.05; u.volume = 0.95;
      } else {
        // Deep charismatic Chicago movie-trailer / arcade announcer cadence
        u.pitch = 0.76; u.rate = 1.0; u.volume = 1.0;
      }
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function noiseBurst(ctx, dur, filterFreq, vol, delay = 0) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(filterFreq, ctx.currentTime + delay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, ctx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(ctx.currentTime + delay);
  }

  function osc(ctx, f1, f2, dur, type, vol, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(25, f1), t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(25, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur);
  }

  function sfx(kind) {
    if (!enabled) return;
    const ctx = getCtx();
    if (!ctx) return;
    try {
      if (kind === 'start') {
        osc(ctx, 130, 130, 0.45, 'sawtooth', 0.14, 0);
        osc(ctx, 261, 523, 0.32, 'triangle', 0.16, 0.05);
        osc(ctx, 392, 784, 0.35, 'sine', 0.13, 0.12);
      } else if (kind === 'nitro') {
        noiseBurst(ctx, 0.42, 1600, 0.22);
        osc(ctx, 140, 620, 0.38, 'sawtooth', 0.14);
        osc(ctx, 70, 220, 0.35, 'triangle', 0.16);
      } else if (kind === 'coin') {
        osc(ctx, 880, 1320, 0.09, 'sine', 0.14, 0);
        osc(ctx, 1320, 1760, 0.14, 'triangle', 0.12, 0.06);
      } else if (kind === 'hit') {
        noiseBurst(ctx, 0.18, 900, 0.26);
        osc(ctx, 150, 42, 0.18, 'sawtooth', 0.22);
      } else if (kind === 'explosion') {
        noiseBurst(ctx, 0.52, 650, 0.3);
        osc(ctx, 110, 28, 0.48, 'sawtooth', 0.22);
      } else if (kind === 'laser') {
        osc(ctx, 1280, 280, 0.12, 'sawtooth', 0.11);
        osc(ctx, 640, 180, 0.1, 'triangle', 0.08);
      } else if (kind === 'powerup') {
        [440, 554, 659, 880].forEach((f, i) => osc(ctx, f, f * 1.04, 0.14, 'triangle', 0.13, i * 0.055));
      } else if (kind === 'victory') {
        [523, 659, 784, 1046].forEach((f, i) => osc(ctx, f, f, 0.32, 'triangle', 0.16, i * 0.09));
        osc(ctx, 131, 262, 0.55, 'sawtooth', 0.11, 0.1);
      } else if (kind === 'gameover') {
        [392, 349, 311, 261].forEach((f, i) => osc(ctx, f, f * 0.92, 0.22, 'sawtooth', 0.12, i * 0.11));
      }
    } catch (e) {}
  }

  // Inject unobtrusive floating Audio/Voice toggle pill in every game
  function mountToggle() {
    if (document.getElementById('ggkVoiceToggle')) return;
    const btn = document.createElement('button');
    btn.id = 'ggkVoiceToggle';
    btn.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9999;background:rgba(5,8,20,.84);color:#ffd54f;border:1.5px solid rgba(255,213,79,.55);border-radius:99px;padding:4px 12px;font-size:11px;font-weight:900;cursor:pointer;backdrop-filter:blur(4px);font-family:Segoe UI,system-ui,sans-serif';
    const sync = () => { btn.textContent = enabled ? '🎙️ HD Voice & SFX: ON' : '🔇 Voice & SFX: MUTED'; btn.style.color = enabled ? '#86efac' : '#fda4af'; };
    sync();
    btn.onclick = (e) => {
      e.stopPropagation();
      enabled = !enabled;
      localStorage.setItem('ggk_voice_enabled', enabled ? '1' : '0');
      if (!enabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      sync();
      if (enabled) { sfx('powerup'); say('Chicago HD Voice and Sound Effects Online!', 'announcer', true); }
    };
    document.body.appendChild(btn);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountToggle);
  else mountToggle();

  // Auto-load Universal Controller, PS5 Ultra Graphics & Zero-Room Drop-In Multiplayer across all 17 games!
  if (!window.GGKGamepad && !document.querySelector('script[src*="ggk-gamepad.js"]')) {
    const gs = document.createElement('script');
    gs.src = '/assets/js/ggk-gamepad.js';
    gs.defer = true;
    (document.head || document.documentElement).appendChild(gs);
  }
  if (!window.GGKUltraGfx && !document.querySelector('script[src*="ggk-ultra-gfx.js"]')) {
    const ug = document.createElement('script');
    ug.src = '/assets/js/ggk-ultra-gfx.js';
    ug.defer = true;
    (document.head || document.documentElement).appendChild(ug);
  }
  if (!window.GGKMultiplayer && !document.querySelector('script[src*="ggk-multiplayer.js"]')) {
    const mp = document.createElement('script');
    mp.src = '/assets/js/ggk-multiplayer.js';
    mp.defer = true;
    (document.head || document.documentElement).appendChild(mp);
  }
  if (!window.GGKGlobalRoster && !document.querySelector('script[src*="ggk-global-roster.js"]')) {
    const gr = document.createElement('script');
    gr.src = '/assets/js/ggk-global-roster.js';
    gr.defer = true;
    (document.head || document.documentElement).appendChild(gr);
  }

  window.GGKVoice = { say, sfx, isEnabled: () => enabled };
})();
