// Tekken-Style Arcade Fighting Audio Engine + Voice Announcer
class FightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.timer = null;
    this.step = 0;
    this.lastRefTime = 0;
    this.crowdSrc = null;
    this.crowdGain = null;
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopMusic();
    else this.startMusic();
    return this.muted;
  }

  announce(text, priority = true) {
    if (this.muted) return;
    const now = Date.now();
    if (!priority && now - this.lastRefTime < 3400) return;
    this.lastRefTime = now;
    try {
      if ('speechSynthesis' in window) {
        if (priority) window.speechSynthesis.cancel();
        else if (window.speechSynthesis.speaking) return;
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.12;
        u.pitch = 0.82;
        u.volume = 0.95;
        window.speechSynthesis.speak(u);
      }
    } catch (_) {}
  }

  // Authentic metallic boxing / fighting ring bell (DING! or DING-DING-DING!)
  ringBell(strikes = 1) {
    if (this.muted) return;
    this.init();
    for (let s = 0; s < strikes; s++) {
      const d = s * 0.24;
      const partials = [
        [932, 0.22, 1.05],
        [1864, 0.14, 0.80],
        [2540, 0.10, 0.65],
        [3420, 0.08, 0.45],
        [466, 0.10, 0.90]
      ];
      partials.forEach(([freq, vol, dur]) => {
        this.tone(freq, dur, 'sine', vol, d);
      });
      this.noise(0.03, 0.16, d); // metallic clapper strike
    }
  }

  // Stadium cheering crowd roar (filtered noise swell!)
  crowdCheer(big = false) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = big ? 2.1 : 1.05;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const env = p < 0.14 ? (p / 0.14) : Math.pow(1 - (p - 0.14) / 0.86, 1.35);
      // Warm modulated roar
      const mod = 0.8 + 0.2 * Math.sin(i * 0.0028);
      data[i] = (Math.random() * 2 - 1) * env * mod;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(big ? 1150 : 980, now);
    bp.Q.setValueAtTime(0.75, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(big ? 0.26 : 0.15, now);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  tone(freq, dur, type = 'sawtooth', vol = 0.14, delay = 0, slideTo = null) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(28, slideTo), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur = 0.12, vol = 0.16, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  whiff() { this.noise(0.07, 0.08); this.tone(240, 0.06, 'sine', 0.05, 0, 110); }
  hitLight() { this.noise(0.09, 0.19); this.tone(210, 0.09, 'square', 0.14, 0, 70); }
  hitHeavy() {
    this.noise(0.16, 0.28);
    this.tone(160, 0.16, 'sawtooth', 0.22, 0, 42);
    this.tone(420, 0.08, 'square', 0.12, 0.01, 140);
  }
  launcher() {
    this.noise(0.18, 0.25);
    this.tone(180, 0.22, 'sawtooth', 0.20, 0, 620);
    this.tone(90, 0.18, 'triangle', 0.22, 0, 40);
  }
  block() {
    this.tone(680, 0.07, 'triangle', 0.16, 0, 440);
    this.noise(0.06, 0.12);
  }
  counterParry() {
    this.tone(920, 0.10, 'triangle', 0.22, 0, 1480);
    this.tone(520, 0.16, 'sawtooth', 0.18, 0.05, 180);
    this.noise(0.14, 0.24, 0.04);
  }
  special() {
    this.tone(320, 0.18, 'sawtooth', 0.16, 0, 880);
    this.noise(0.14, 0.15, 0.03);
  }
  rageActivate() {
    this.noise(0.32, 0.28);
    [220, 330, 440, 660, 880].forEach((f, i) => {
      this.tone(f, 0.24, 'sawtooth', 0.16, i * 0.045, f * 1.4);
    });
  }
  koBoom() {
    this.noise(0.45, 0.34);
    this.tone(120, 0.50, 'sawtooth', 0.28, 0, 32);
    this.tone(65, 0.55, 'triangle', 0.26, 0.04, 28);
  }
  selectBlip() { this.tone(540, 0.06, 'square', 0.09, 0, 740); }
  confirmGong() {
    this.tone(146.8, 0.35, 'sawtooth', 0.18, 0, 140);
    this.tone(293.7, 0.35, 'triangle', 0.15, 0, 290);
    this.tone(440, 0.40, 'square', 0.12, 0.05, 587);
  }

  startMusic() {
    // NO music — continuous live cheering stadium crowd background ambience!
    if (this.muted) return;
    this.stopMusic();
    this.init();
    if (!this.ctx) return;

    // Layer 1: Seamless looping warm arena crowd roar/murmur
    const dur = 4.0;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish noise for warm natural human crowd voices
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      const swell = 0.78 + 0.22 * Math.sin((i / len) * Math.PI * 2);
      d[i] = (b0 + b1 + b2 + white * 0.04) * 1.6 * swell;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(880, this.ctx.currentTime);
    bp.Q.setValueAtTime(0.65, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, this.ctx.currentTime);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
    this.crowdSrc = src;
    this.crowdGain = gain;

    // Layer 2: Organic periodic crowd swells & distant clapping cheers in the stands!
    this.timer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      if (Math.random() < 0.72) {
        this.crowdCheer(false);
      }
      // Subtle scattered applause claps
      for (let c = 0; c < 4; c++) {
        this.noise(0.035, 0.035, 0.1 + c * 0.18 + Math.random() * 0.08);
      }
    }, 2600);
  }

  stopMusic() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.crowdSrc) {
      try { this.crowdSrc.stop(); this.crowdSrc.disconnect(); } catch (_) {}
      this.crowdSrc = null;
    }
    if (this.crowdGain) {
      try { this.crowdGain.disconnect(); } catch (_) {}
      this.crowdGain = null;
    }
  }
}

window.fightAudio = new FightAudio();
