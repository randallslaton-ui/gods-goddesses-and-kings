// Gods, Goddesses & Kings — Tekken-Style 2.5D Comic Fighting Engine!
(() => {
  const W = 1024, H = 576;
  const FLOOR_Y = 486;
  const STAGE_LEFT = 64, STAGE_RIGHT = W - 64;

  const canvas = document.getElementById('fightCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;

  // Movie Cutscene Theater & Rage Art Real Video Cut-In Controller!
  const MOVIE_SCENES_LIST = [
    { file: 'intro',         label: 'Ep 1: Heroes Suit Up!',          title: 'EPISODE 1 — AN EPIC TURN OF EVENTS',     sub: 'Lord Umbra opens a rift over downtown — the five family heroes suit up!' },
    { file: 'vs_mirror',     label: 'Ep 3: Mirror Clone Trap',        title: 'EPISODE 3 — THE CRYSTAL CITADEL',        sub: 'Mirror Clone King steps out of the Crystal Labyrinth!' },
    { file: 'vs_empress',    label: 'Ep 3: Silver Empress Ambush',    title: 'EPISODE 3 — GAUNTLET OF STORMS',         sub: 'The Silver Empress tests Earth\'s five heroes!' },
    { file: 'vs_titan',      label: 'Ep 2: Shadow Titan Clash',       title: 'EPISODE 2 — THE CROWN OF STARS',         sub: 'The colossal Shadow Titan attacks in outer space!' },
    { file: 'vs_magma',      label: 'Ep 4: Magma Dragon Awakens!',    title: 'EPISODE 4 — MOUNT PYRE VOLCANO',         sub: 'The fiery Magma Dragon erupts from the volcano crater!' },
    { file: 'vs_obsidian',   label: 'Ep 5: King Jr. vs Obsidian',     title: 'EPISODE 5 — THE SHADOW FORTRESS',        sub: 'General Obsidian clashes with The King Jr. over downtown!' },
    { file: 'vs_malakor',    label: 'Season 2: Dragon Awakens',       title: 'SEASON 2 PREVIEW — DRAGON SOVEREIGN',    sub: 'An ancient dragon awakens across the cosmic realm!' },
    { file: 'vs_umbra',      label: 'Ep 6: Eclipse Colossus Boss!',   title: 'FINAL BOSS — EPISODE 6 FINALE',          sub: 'Lord Umbra unleashes the monstrous Eclipse Colossus!' },
    { file: 'victory',       label: 'Ep 6: Block-Party Victory!',     title: 'SEASON 1 VICTORY CELEBRATION!',          sub: 'The five family heroes celebrate saving the galaxy!' },
    { file: 'rage_king',     label: 'Rage Art: The King Jr.',         title: 'RAGE ART — TRUE ROYAL AWAKENING!',       sub: 'The King Jr. ignites his golden royal crown aura!' },
    { file: 'rage_rakesha',  label: 'Rage Art: Rakesha',              title: 'RAGE ART — CELESTIAL PHOENIX TEMPEST!',  sub: 'Rakesha spreads her radiant rainbow-prism wings!' },
    { file: 'rage_ice_eli',  label: 'Rage Art: Kid Ice God Eli',      title: 'RAGE ART — STARLIGHT BOOTS BLITZ!',      sub: 'Kid Ice God Eli rockets faster than light!' },
    { file: 'rage_super_eli',label: 'Rage Art: Kid Super God Eli',    title: 'RAGE ART — SUPERNOVA STAR-BREAKER!',     sub: 'Kid Super God Eli unleashes a violet star-fire smash!' },
    { file: 'rage_lucky7',   label: 'Rage Art: Baby God Lucky #7',    title: 'RAGE ART — GRAND LUCKY "7" SUPERNOVA!',  sub: 'Baby God Lucky #7 claps for a universe-sized golden 7!' }
  ];
  window.MOVIE_SCENES_LIST = MOVIE_SCENES_LIST;

  const VILLAIN_SCENE_MAP = {
    mirror:   MOVIE_SCENES_LIST[1],
    empress:  MOVIE_SCENES_LIST[2],
    titan:    MOVIE_SCENES_LIST[3],
    magma:    MOVIE_SCENES_LIST[4],
    obsidian: MOVIE_SCENES_LIST[5],
    malakor:  MOVIE_SCENES_LIST[6],
    umbra:    MOVIE_SCENES_LIST[7]
  };
  const RAGE_SCENE_MAP = {
    king:      MOVIE_SCENES_LIST[9],
    rakesha:   MOVIE_SCENES_LIST[10],
    ice_eli:   MOVIE_SCENES_LIST[11],
    super_eli: MOVIE_SCENES_LIST[12],
    lucky7:    MOVIE_SCENES_LIST[13],
    umbra:     MOVIE_SCENES_LIST[7]
  };

  let moviePlaying = false;
  let movieCallback = null;

  function playMovieScene(fileKey, title, sub, onDone) {
    const ov = document.getElementById('movieOverlay');
    const vid = document.getElementById('moviePlayer');
    if (!ov || !vid) { if (onDone) onDone(); return; }

    moviePlaying = true;
    movieCallback = onDone;
    window.fightAudio.stopMusic();
    document.getElementById('movieTitle').textContent = '🎬 ' + title;
    document.getElementById('movieSub').textContent = sub || '';
    ov.classList.remove('hidden');

    vid.onended = () => window.skipMovieScene();
    vid.onerror = () => window.skipMovieScene();
    vid.src = `assets/scenes/${fileKey}.mp4`;
    vid.currentTime = 0;
    const p = vid.play();
    if (p && p.catch) p.catch(() => { vid.muted = true; vid.play().catch(() => window.skipMovieScene()); });
  }
  window.playMovieScene = playMovieScene;

  window.skipMovieScene = () => {
    if (!moviePlaying) return;
    moviePlaying = false;
    const ov = document.getElementById('movieOverlay');
    const vid = document.getElementById('moviePlayer');
    if (vid) { vid.pause(); vid.onended = null; vid.onerror = null; vid.src = ''; }
    if (ov) ov.classList.add('hidden');
    const cb = movieCallback;
    movieCallback = null;
    if (cb) cb();
  };

  // Preload real fighter portraits for Rage Art Cut-Ins + Movie-Accurate Multi-Pose Transparent Sprites!
  const portraitCache = {};
  const spriteCache = {};
  const POSE_KEYS = ['idle', 'punch', 'kick', 'launcher', 'block', 'special', 'ko'];
  window.FIGHTERS.forEach(f => {
    const im = new Image();
    im.src = f.img;
    portraitCache[f.id] = im;

    spriteCache[f.id] = {};
    POSE_KEYS.forEach(pose => {
      const sp = new Image();
      sp.onload = () => { sp._ready = true; };
      sp.onerror = () => { sp._ready = false; };
      sp.src = `assets/sprites/${f.id}/${pose}.png`;
      spriteCache[f.id][pose] = sp;
    });
  });

  function pickSpritePose(f) {
    const bank = spriteCache[f.def.id];
    if (!bank) return null;

    // Periodic dramatic glance at the screen (or victory pose!) shows front-facing movie pose!
    const glancingAtCamera = f.glanceTimer > 0 && (f.state === 'idle' || f.state === 'walk');
    if (glancingAtCamera && bank.idle && bank.idle._ready) {
      return { img: bank.idle, pose: 'cameraGlance', isSide: false };
    }

    let want = 'sideStance';
    if (f.state === 'ko' || f.state === 'hit') want = 'ko';
    else if (f.state === 'block') want = 'block';
    else if (f.state === 'attack' && f.move) {
      const k = f.move.kind;
      if (k === 'launcher') want = 'launcher';
      else if (k === 'kick1' || k === 'kick2' || k === 'sweep' || k === 'airKick') want = 'kick';
      else if (k === 'special' || k === 'rage') want = 'special';
      else want = 'punch';
    }

    // Use real side-profile fighting sprites facing EACH OTHER during combat!
    if (want === 'sideStance') {
      if (bank.punch && bank.punch._ready) return { img: bank.punch, pose: 'sideStance', isSide: true };
      if (bank.idle && bank.idle._ready) return { img: bank.idle, pose: 'idle', isSide: false };
    }
    if (bank[want] && bank[want]._ready) return { img: bank[want], pose: want, isSide: true };
    if (bank.punch && bank.punch._ready) return { img: bank.punch, pose: want, isSide: true };
    if (bank.idle && bank.idle._ready) return { img: bank.idle, pose: 'idle', isSide: false };
    return null;
  }

  // Live Input State for P1 & P2
  const inp = {
    p1: { left: false, right: false, up: false, down: false, punch: false, heavyPunch: false, kick: false, heavyKick: false, launcher: false, block: false, counter: false, special: false, rage: false },
    p2: { left: false, right: false, up: false, down: false, punch: false, heavyPunch: false, kick: false, heavyKick: false, launcher: false, block: false, counter: false, special: false, rage: false }
  };
  window.fightInput = inp;

  const state = {
    mode: 'arcade', // 'arcade' | 'vs_cpu' | 'vs_2p'
    screen: 'menu', // 'menu' | 'select' | 'intro' | 'fighting' | 'ko' | 'roundend' | 'matchover'
    p1Idx: 0,
    p2Idx: 11, // Lord Umbra default opponent
    arenaIdx: 0,
    arcadeOrder: [],
    arcadeStage: 0,
    round: 1,
    p1Wins: 0,
    p2Wins: 0,
    timer: 99,
    timerTick: 0,
    hitstop: 0,
    slowMo: 0,
    shake: 0,
    bannerText: '',
    bannerSub: '',
    bannerTimer: 0,
    rageCutIn: null, // { fighter, side, timer }
    crowdHype: 0, // 0..100 makes the stadium crowd jump & roar!
    refGesture: 'idle', // 'idle' | 'fight' | 'ko' | 'cheer'
    refTimer: 0,
    tick: 0,
    p1: null,
    p2: null,
    projectiles: [],
    particles: [],
    sparks: [],
    popups: []
  };
  window.fightState = state;

  function createFighter(def, x, facing, isCpu) {
    return {
      def, x, y: FLOOR_Y, vx: 0, vy: 0,
      w: Math.round(70 * def.scale),
      h: Math.round(166 * def.scale),
      facing, isCpu,
      hp: def.maxHp, maxHp: def.maxHp,
      meter: 35, maxMeter: 100,
      rageUsed: false,
      state: 'idle', // idle, walk, crouch, jump, attack, hit, block, counter, ko, frozen
      stateTimer: 0,
      stridePhase: 0,
      strideAmt: 0,
      counterCd: 0,
      fallAngle: 0,
      glanceTimer: 0,
      nextGlanceIn: 180 + Math.floor(Math.random() * 220),
      move: null, // active attack data
      moveFrame: 0,
      hitDealt: false,
      comboStep: 0,
      comboWindow: 0,
      hitsTakenCombo: 0,
      comboDisplayTimer: 0,
      freezeTimer: 0,
      flashTimer: 0,
      aiTimer: 16,
      aiPlan: 'approach'
    };
  }

  function spawnParticles(x, y, color, count = 14, speed = 7) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.9) * speed;
      state.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
        life: 18 + Math.random() * 18, maxLife: 36,
        color, size: 3 + Math.random() * 5
      });
    }
  }

  function spawnHitSpark(x, y, color, big = false) {
    state.sparks.push({ x, y, color, r: big ? 18 : 10, maxR: big ? 76 : 42, life: 12, maxLife: 12 });
    spawnParticles(x, y, color, big ? 20 : 10, big ? 9 : 6);
  }

  function addPopup(x, y, text, color = '#FACC15', size = 30) {
    state.popups.push({ x, y, text, color, size: Math.round(size * 1.22), life: 46 });
  }

  // Tekken-style move definitions per button!
  function getMoveData(f, kind) {
    const pwr = f.def.power;
    const isBaby = f.def.isBaby;
    const rangeMul = isBaby ? 0.88 : f.def.scale;
    const moves = {
      jab: {
        name: 'JAB', startup: 5, active: 5, recovery: 9, dmg: Math.round(52 * pwr),
        range: 84 * rangeMul, hitY: -110 * f.def.scale, kbX: 4.5, kbY: 0, stun: 15,
        hitType: 'high', heavy: false, launch: false, guardBreak: false, meterGain: 9
      },
      cross: {
        name: 'CROSS', startup: 6, active: 6, recovery: 11, dmg: Math.round(68 * pwr),
        range: 92 * rangeMul, hitY: -108 * f.def.scale, kbX: 6.5, kbY: 0, stun: 18,
        hitType: 'mid', heavy: false, launch: false, guardBreak: false, meterGain: 11
      },
      finisher: {
        name: 'POWER BLOW', startup: 8, active: 7, recovery: 16, dmg: Math.round(98 * pwr),
        range: 102 * rangeMul, hitY: -104 * f.def.scale, kbX: 13.5, kbY: -5.5, stun: 26,
        hitType: 'mid', heavy: true, launch: false, guardBreak: false, meterGain: 14
      },
      launcher: {
        name: 'UPPERCUT LAUNCHER!', startup: 8, active: 7, recovery: 15, dmg: Math.round(82 * pwr),
        range: 90 * rangeMul, hitY: -100 * f.def.scale, kbX: 4.2, kbY: -13.8, stun: 34,
        hitType: 'mid', heavy: true, launch: true, guardBreak: false, meterGain: 14
      },
      kick1: {
        name: 'HIGH KICK', startup: 7, active: 6, recovery: 12, dmg: Math.round(74 * pwr),
        range: 102 * rangeMul, hitY: -96 * f.def.scale, kbX: 7.0, kbY: 0, stun: 18,
        hitType: 'high', heavy: false, launch: false, guardBreak: false, meterGain: 11
      },
      kick2: {
        name: 'ROUNDHOUSE!', startup: 9, active: 7, recovery: 16, dmg: Math.round(108 * pwr),
        range: 112 * rangeMul, hitY: -98 * f.def.scale, kbX: 14.5, kbY: -6.5, stun: 28,
        hitType: 'mid', heavy: true, launch: false, guardBreak: false, meterGain: 15
      },
      sweep: {
        name: 'LOW SWEEP!', startup: 8, active: 7, recovery: 15, dmg: Math.round(76 * pwr),
        range: 104 * rangeMul, hitY: -28, kbX: 5.5, kbY: -8.5, stun: 28,
        hitType: 'low', heavy: true, launch: false, guardBreak: false, meterGain: 12
      },
      airKick: {
        name: 'JUMP KICK', startup: 5, active: 12, recovery: 8, dmg: Math.round(80 * pwr),
        range: 92 * rangeMul, hitY: -70, kbX: 7.5, kbY: -2, stun: 20,
        hitType: 'overhead', heavy: true, launch: false, guardBreak: false, meterGain: 12
      },
      special: {
        name: f.def.specialName, startup: 10, active: 10, recovery: 18, dmg: Math.round(115 * pwr),
        range: 120, hitY: -95 * f.def.scale, kbX: 10, kbY: -8, stun: 28,
        hitType: 'mid', heavy: true, launch: f.def.specialType === 'cycloneLaunch',
        guardBreak: f.def.specialType === 'starBlast', meterGain: 0, isSpecial: true
      },
      rage: {
        name: f.def.rageName, startup: 12, active: 18, recovery: 24, dmg: Math.round(255 * pwr),
        range: 280, hitY: -95 * f.def.scale, kbX: 18, kbY: -12, stun: 44,
        hitType: 'mid', heavy: true, launch: true, guardBreak: true, meterGain: 0, isRage: true
      }
    };
    return moves[kind];
  }

  function startAttack(f, kind) {
    const mv = getMoveData(f, kind);
    f.state = 'attack';
    f.move = { ...mv, kind };
    f.moveFrame = 0;
    f.hitDealt = false;
    if (mv.isSpecial) {
      f.meter = Math.max(0, f.meter - 25);
      window.fightAudio.special();
      addPopup(f.x, f.y - f.h - 14, f.def.specialName + '!', f.def.aura, 18);
      spawnSpecialEffect(f);
    } else if (mv.isRage) {
      f.meter = 0;
      f.rageUsed = true;
      window.fightAudio.rageActivate();
      window.fightAudio.crowdCheer(true);
      state.crowdHype = 100;
      state.refGesture = 'cheer'; state.refTimer = 75;
      const rageClip = RAGE_SCENE_MAP[f.def.id];
      if (rageClip) {
        playMovieScene(rageClip.file, rageClip.title, f.def.rageQuote, () => {
          window.fightAudio.startMusic();
          window.fightAudio.announce(f.def.rageName + '!', true);
          spawnRageProjectile(f);
        });
      } else {
        window.fightAudio.announce('Watch out! Ultimate Rage Art! ' + f.def.rageName + '!', true);
        state.rageCutIn = { fighter: f.def, side: f === state.p1 ? 'left' : 'right', timer: 56 };
        spawnRageProjectile(f);
      }
    } else {
      window.fightAudio.whiff();
    }
  }

  function spawnSpecialEffect(f) {
    const st = f.def.specialType;
    const ox = f.x + f.facing * 52;
    const oy = f.y - f.h * 0.52;
    if (st === 'groundWave') {
      state.projectiles.push({
        owner: f, kind: 'groundWave', x: ox, y: FLOOR_Y - 26, w: 66, h: 44,
        vx: f.facing * 12.5, vy: 0, life: 42, dmg: Math.round(115 * f.def.power),
        color: f.def.aura, kbX: 12, kbY: -9, guardBreak: false, freeze: false, launch: true
      });
    } else if (st === 'cycloneLaunch') {
      state.projectiles.push({
        owner: f, kind: 'cyclone', x: ox, y: FLOOR_Y - 120, w: 68, h: 120,
        vx: f.facing * 9.5, vy: 0, life: 45, dmg: Math.round(105 * f.def.power),
        color: '#22D3EE', accent: '#EC4899', kbX: 5, kbY: -15.5, guardBreak: false, freeze: false, launch: true
      });
    } else if (st === 'freezeShard') {
      state.projectiles.push({
        owner: f, kind: 'ice', x: ox, y: oy, w: 54, h: 28,
        vx: f.facing * 15.5, vy: 0, life: 42, dmg: Math.round(85 * f.def.power),
        color: '#38BDF8', kbX: 2, kbY: 0, guardBreak: false, freeze: true, launch: false
      });
    } else if (st === 'starBlast') {
      state.projectiles.push({
        owner: f, kind: 'star', x: ox, y: oy - 12, w: 58, h: 52,
        vx: f.facing * 12.0, vy: 0, life: 46, dmg: Math.round(128 * f.def.power),
        color: '#C084FC', kbX: 14, kbY: -7, guardBreak: true, freeze: false, launch: false
      });
    } else if (st === 'luckySeven') {
      // Baby God Lucky Number Seven launches bouncing emerald "7" energy!
      state.projectiles.push({
        owner: f, kind: 'seven', x: ox, y: oy - 10, w: 56, h: 56,
        vx: f.facing * 10.5, vy: -7, life: 60, dmg: Math.round(118 * f.def.power),
        color: '#4ADE80', accent: '#FACC15', kbX: 11, kbY: -11, guardBreak: true, freeze: false, launch: true
      });
    } else if (st === 'shadowBeam') {
      state.projectiles.push({
        owner: f, kind: 'shadow', x: ox, y: oy - 8, w: 84, h: 36,
        vx: f.facing * 14.5, vy: 0, life: 44, dmg: Math.round(122 * f.def.power),
        color: '#EF4444', accent: '#7C3AED', kbX: 13, kbY: -6, guardBreak: false, freeze: false, launch: false
      });
    } else if (st === 'fireball') {
      state.projectiles.push({
        owner: f, kind: 'fireball', x: ox, y: oy - 14, w: 72, h: 52,
        vx: f.facing * 13.5, vy: 0, life: 48, dmg: Math.round(126 * f.def.power),
        color: f.def.aura, accent: '#FACC15', kbX: 14, kbY: -8, guardBreak: true, freeze: false, launch: false
      });
    } else if (st === 'crystalSpike') {
      const opp = f === state.p1 ? state.p2 : state.p1;
      state.projectiles.push({
        owner: f, kind: 'crystal', x: opp.x, y: FLOOR_Y - 126, w: 58, h: 126,
        vx: 0, vy: 0, life: 22, dmg: Math.round(112 * f.def.power),
        color: '#A5F3FC', kbX: f.facing * 8, kbY: -13, guardBreak: false, freeze: false, launch: true
      });
    }
    spawnParticles(ox, oy, f.def.aura, 18, 7);
  }

  function spawnRageProjectile(f) {
    const ox = f.x + f.facing * 60;
    state.projectiles.push({
      owner: f, kind: f.def.isBaby ? 'rageSeven' : 'rageBeam',
      x: ox, y: FLOOR_Y - 170, w: 190, h: 165,
      vx: f.facing * 16.5, vy: 0, life: 52,
      dmg: Math.round(265 * f.def.power),
      color: f.def.aura, accent: f.def.secondary,
      kbX: 18, kbY: -13, guardBreak: true, freeze: false, launch: true, isRage: true
    });
  }

  function applyHit(attacker, defender, hitInfo) {
    // TEKKEN COUNTER DEFENSE REVERSAL! If defender is in Counter Stance (M), parry & slam attacker backwards!
    if (defender.state === 'counter' && defender.freezeTimer <= 0 && !hitInfo.isCounterReversal) {
      defender.state = 'attack';
      defender.move = {
        name: 'COUNTER REVERSAL!', kind: 'finisher',
        startup: 2, active: 10, recovery: 12,
        dmg: Math.round(138 * defender.def.power), range: 150,
        kbX: 16, kbY: -9.5, stun: 34, heavy: true, launch: false, guardBreak: true, isCounterReversal: true
      };
      defender.moveFrame = 2;
      defender.hitDealt = true;
      defender.meter = Math.min(defender.maxMeter, defender.meter + 22);
      defender.glanceTimer = 46; // Confident camera glance after pulling off a Counter!
      defender.vx = defender.facing * 7.5;
      state.hitstop = 11;
      state.shake = 16;
      state.crowdHype = 100;
      state.refGesture = 'cheer'; state.refTimer = 60;
      window.fightAudio.counterParry();
      window.fightAudio.crowdCheer(true);
      window.fightAudio.announce('Oh! What a counter reversal!', false);
      const midX = (attacker.x + defender.x) / 2;
      spawnHitSpark(midX, defender.y - defender.h * 0.58, '#FACC15', true);
      addPopup(defender.x, defender.y - defender.h - 28, '⚡ COUNTER REVERSAL!!', '#FACC15', 26);

      // Blast the attacker smoothly backwards!
      const revDmg = Math.round(138 * defender.def.power);
      attacker.hp = Math.max(0, attacker.hp - revDmg);
      attacker.flashTimer = 14;
      attacker.state = 'hit';
      attacker.stateTimer = 34;
      attacker.move = null;
      attacker.vx = defender.facing * 15 / attacker.def.weight;
      attacker.vy = -9.5;
      attacker.fallAngle = -0.35;
      attacker.hitsTakenCombo++;
      attacker.comboDisplayTimer = 75;

      if (attacker.hp <= 0) {
        attacker.state = 'ko';
        attacker.vx = defender.facing * 13;
        attacker.vy = -10;
        state.screen = 'ko';
        state.slowMo = 75;
        state.shake = 22;
        state.bannerText = 'COUNTER K.O.!!';
        state.bannerSub = `${defender.def.name} WINS WITH A PERFECT COUNTER!`;
        state.bannerTimer = 135;
        state.crowdHype = 100;
        state.refGesture = 'ko'; state.refTimer = 140;
        window.fightAudio.koBoom();
        window.fightAudio.ringBell(3);
        window.fightAudio.crowdCheer(true);
        window.fightAudio.announce(`Knockout! Ding ding ding! ${defender.def.name} wins with a counter!`, true);
        if (defender === state.p1) state.p1Wins++; else state.p2Wins++;
      }
      updateHUD();
      return;
    }

    const isBlocking = (defender.state === 'idle' || defender.state === 'walk' || defender.state === 'crouch' || defender.state === 'block') &&
      defender.freezeTimer <= 0 &&
      !hitInfo.guardBreak &&
      isHoldingBack(defender, attacker) &&
      !(hitInfo.hitType === 'low' && defender.state !== 'crouch') &&
      !(hitInfo.hitType === 'overhead' && defender.state === 'crouch');

    const hitX = (attacker.x + defender.x) / 2;
    const hitY = defender.y - defender.h * 0.58;

    if (isBlocking) {
      const chip = Math.max(4, Math.round(hitInfo.dmg * 0.16));
      defender.hp = Math.max(1, defender.hp - chip);
      defender.state = 'block';
      defender.stateTimer = 14;
      defender.vx = attacker.facing * 5.5;
      defender.meter = Math.min(defender.maxMeter, defender.meter + 8);
      attacker.meter = Math.min(attacker.maxMeter, attacker.meter + 6);
      window.fightAudio.block();
      spawnHitSpark(hitX, hitY, '#38BDF8', false);
      addPopup(defender.x, defender.y - defender.h - 10, 'BLOCK!', '#38BDF8', 16);
      updateHUD();
      return;
    }

    // Direct Hit!
    const rageBonus = attacker.hp <= attacker.maxHp * 0.30 ? 1.15 : 1.0;
    const finalDmg = Math.round(hitInfo.dmg * rageBonus);
    defender.hp = Math.max(0, defender.hp - finalDmg);
    defender.flashTimer = 10;
    defender.hitsTakenCombo++;
    defender.comboDisplayTimer = 75;

    attacker.meter = Math.min(attacker.maxMeter, attacker.meter + (hitInfo.meterGain || 10));
    defender.meter = Math.min(defender.maxMeter, defender.meter + 12);

    if (hitInfo.freeze) {
      defender.freezeTimer = 105; // Frozen solid for 1.75 seconds!
      defender.state = 'frozen';
      defender.vx = 0; defender.vy = 0;
      addPopup(defender.x, defender.y - defender.h - 20, 'FROZEN SOLID!!', '#7DD3FC', 22);
    } else {
      defender.freezeTimer = 0;
      defender.state = 'hit';
      defender.stateTimer = hitInfo.stun || 20;
      defender.fallAngle = -0.25;
      defender.vx = attacker.facing * (hitInfo.kbX || 7) / defender.def.weight;
      if (hitInfo.launch || hitInfo.kbY < 0 || defender.y < FLOOR_Y) {
        defender.vy = (hitInfo.kbY || -9) / Math.sqrt(defender.def.weight);
      }
    }

    state.hitstop = hitInfo.isRage ? 12 : (hitInfo.heavy ? 6 : 3);
    state.shake = hitInfo.isRage ? 20 : (hitInfo.heavy ? 10 : 4);
    if (hitInfo.launch) window.fightAudio.launcher();
    else if (hitInfo.heavy || hitInfo.isRage) window.fightAudio.hitHeavy();
    else window.fightAudio.hitLight();

    spawnHitSpark(hitX, hitY, hitInfo.isRage ? '#FACC15' : attacker.def.aura, hitInfo.heavy || hitInfo.isRage);
    if (hitInfo.guardBreak) addPopup(defender.x, defender.y - defender.h - 32, 'GUARD CRUSH!', '#F43F5E', 20);
    if (defender.hitsTakenCombo >= 2) {
      const label = defender.hitsTakenCombo >= 6 ? 'GODLIKE!!' : (defender.hitsTakenCombo >= 4 ? 'ROYAL!!' : 'HITS!');
      addPopup(attacker.x, attacker.y - attacker.h - 28, `${defender.hitsTakenCombo} ${label}`, '#FACC15', 24);
      state.crowdHype = Math.min(100, state.crowdHype + 35);
      if (defender.hitsTakenCombo === 3) {
        attacker.glanceTimer = 44; // Quick badass glance at the screen after a 3-hit combo!
        window.fightAudio.crowdCheer(false);
        window.fightAudio.announce('What a combo!', false);
      } else if (defender.hitsTakenCombo === 5) {
        attacker.glanceTimer = 54;
        window.fightAudio.crowdCheer(true);
        window.fightAudio.announce('Unbelievable combination!', false);
      }
    } else if (hitInfo.heavy) {
      state.crowdHype = Math.min(100, state.crowdHype + 20);
      window.fightAudio.crowdCheer(false);
    }

    if (defender.hp > 0 && defender.hp <= defender.maxHp * 0.25 && defender.hp + finalDmg > defender.maxHp * 0.25) {
      window.fightAudio.announce('Down to the wire! Rage mode activated!', false);
    }

    // Check K.O.!
    if (defender.hp <= 0) {
      defender.state = 'ko';
      defender.vx = attacker.facing * 12;
      defender.vy = -12;
      state.screen = 'ko';
      state.slowMo = 75;
      state.shake = 22;
      state.crowdHype = 100;
      state.refGesture = 'ko'; state.refTimer = 140;
      state.bannerText = 'K.O.!!';
      state.bannerSub = attacker.hp === attacker.maxHp ? 'PERFECT VICTORY!!' : `${attacker.def.name} WINS THE ROUND!`;
      state.bannerTimer = 135;
      window.fightAudio.koBoom();
      window.fightAudio.ringBell(3);
      window.fightAudio.crowdCheer(true);
      window.fightAudio.announce(
        attacker.hp === attacker.maxHp
          ? `Knockout! Perfect victory for ${attacker.def.name}!`
          : `Knockout! It is all over! ${attacker.def.name} takes the round!`,
        true
      );
      if (attacker === state.p1) state.p1Wins++; else state.p2Wins++;
    }
    updateHUD();
  }

  function isHoldingBack(f, opp) {
    if (f.isCpu) return f.aiPlan === 'block';
    const k = f === state.p1 ? inp.p1 : inp.p2;
    return k.block || (f.facing > 0 && k.left) || (f.facing < 0 && k.right);
  }

  function runCpuAI(cpu, opp) {
    cpu.aiTimer--;
    const dist = Math.abs(cpu.x - opp.x);
    const canRage = cpu.meter >= 100 || (cpu.hp <= cpu.maxHp * 0.30 && !cpu.rageUsed);
    const diff = state.mode === 'arcade' ? 0.55 + state.arcadeStage * 0.11 : 0.72;

    if (cpu.aiTimer <= 0) {
      cpu.aiTimer = 10 + Math.floor(Math.random() * 14);
      const r = Math.random();
      if (opp.state === 'attack' && dist < 150 && r < 0.42 * diff) {
        cpu.aiPlan = 'block';
      } else if (canRage && dist < 290 && r < 0.35 * diff) {
        cpu.aiPlan = 'rage';
      } else if (dist > 170) {
        cpu.aiPlan = (cpu.meter >= 25 && r < 0.34) ? 'special' : 'approach';
      } else if (dist < 130) {
        if (r < 0.32) cpu.aiPlan = 'combo';
        else if (r < 0.54) cpu.aiPlan = 'kick';
        else if (r < 0.72) cpu.aiPlan = 'launch';
        else if (r < 0.85 && cpu.meter >= 25) cpu.aiPlan = 'special';
        else cpu.aiPlan = 'retreat';
      } else {
        cpu.aiPlan = 'approach';
      }
    }

    const out = { left: false, right: false, up: false, down: false, punch: false, kick: false, special: false, rage: false };
    const towardLeft = opp.x < cpu.x;
    if (cpu.aiPlan === 'approach') { if (towardLeft) out.left = true; else out.right = true; }
    else if (cpu.aiPlan === 'retreat' || cpu.aiPlan === 'block') { if (towardLeft) out.right = true; else out.left = true; }
    else if (cpu.aiPlan === 'combo') { out.punch = true; }
    else if (cpu.aiPlan === 'kick') { out.kick = true; }
    else if (cpu.aiPlan === 'launch') { out.down = true; out.punch = true; cpu.aiPlan = 'combo'; }
    else if (cpu.aiPlan === 'special') { out.special = true; cpu.aiPlan = 'approach'; }
    else if (cpu.aiPlan === 'rage') { out.rage = true; cpu.aiPlan = 'approach'; }
    return out;
  }

  function updateFighter(f, opp, rawCtrl) {
    if (f.flashTimer > 0) f.flashTimer--;
    if (f.counterCd > 0) f.counterCd--;
    if (f.comboWindow > 0) f.comboWindow--;
    // Periodic dramatic camera glance timer (fighters face each other most of the fight, then glance at the screen!)
    if (f.glanceTimer > 0) {
      f.glanceTimer--;
    } else if (state.screen === 'fighting' && (f.state === 'idle' || f.state === 'walk')) {
      f.nextGlanceIn--;
      if (f.nextGlanceIn <= 0) {
        f.glanceTimer = 46; // ~0.76s confident glance toward the camera!
        f.nextGlanceIn = 260 + Math.floor(Math.random() * 260);
      }
    }
    if (f.comboDisplayTimer > 0) {
      f.comboDisplayTimer--;
      if (f.comboDisplayTimer === 0) f.hitsTakenCombo = 0;
    }

    // Frozen solid by Kid Ice God Eli!
    if (f.freezeTimer > 0) {
      f.freezeTimer--;
      if (f.freezeTimer <= 0) f.state = 'idle';
      return;
    }

    const onGround = f.y >= FLOOR_Y;
    if (onGround && f.state !== 'attack' && f.state !== 'hit' && f.state !== 'ko') {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    // Physics
    f.vy += 0.78;
    f.x += f.vx;
    f.y += f.vy;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      if (f.state === 'ko' && Math.abs(f.vy) > 4) {
        f.vy = -f.vy * 0.35;
        f.vx *= 0.6;
        spawnParticles(f.x, FLOOR_Y, '#94A3B8', 8, 4);
      } else {
        f.vy = 0;
        if (f.state === 'jump') f.state = 'idle';
      }
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));

    // Friction
    if (f.y >= FLOOR_Y && f.state !== 'walk') f.vx *= 0.80;

    // Grounded realistic stride tracking driven by actual floor movement (zero idle hopping!)
    if (f.y >= FLOOR_Y && f.state === 'walk' && Math.abs(f.vx) > 0.35) {
      f.stridePhase += (f.vx * f.facing) * 0.055;
      f.strideAmt = Math.min(1, (f.strideAmt || 0) + 0.16);
    } else {
      f.strideAmt = (f.strideAmt || 0) * 0.80;
      if (f.strideAmt < 0.02) f.strideAmt = 0;
    }

    if (f.state === 'ko') return;

    // Hitstun / Blockstun / Counter Defense Stance
    if (f.state === 'hit' || f.state === 'block' || f.state === 'counter') {
      f.stateTimer--;
      if (f.state === 'hit') {
        // Smooth backwards fall arc (never spins around!)
        const targetAng = f.y < FLOOR_Y - 6 ? -0.92 : -0.34;
        f.fallAngle += (targetAng - f.fallAngle) * 0.16;
      }
      if (f.stateTimer <= 0 && f.y >= FLOOR_Y) {
        f.state = 'idle';
        f.fallAngle = 0;
      }
      return;
    }

    // Active Attack Frame Progression
    if (f.state === 'attack' && f.move) {
      f.moveFrame++;
      const mv = f.move;
      // Slight forward step on Tekken punches/kicks
      if (f.moveFrame === mv.startup && f.y >= FLOOR_Y && !mv.isSpecial && !mv.isRage) {
        f.vx = f.facing * 4.5;
      }
      // Active hitbox window (melee)
      if (!mv.isSpecial && !mv.isRage && !f.hitDealt &&
          f.moveFrame >= mv.startup && f.moveFrame < mv.startup + mv.active) {
        const reach = mv.range;
        const dx = (opp.x - f.x) * f.facing;
        const dy = Math.abs((opp.y - opp.h * 0.5) - (f.y + mv.hitY));
        if (dx > -18 && dx < reach + opp.w * 0.45 && dy < 105) {
          f.hitDealt = true;
          applyHit(f, opp, mv);
        }
      }
      // Allow Tekken Combo Canceling on hit into next string hit!
      if (f.hitDealt && f.moveFrame >= mv.startup + 2 && !mv.isSpecial && !mv.isRage) {
        if (rawCtrl.special && f.meter >= 25) { startAttack(f, 'special'); return; }
        if (rawCtrl.launcher) { startAttack(f, 'launcher'); return; }
        if ((rawCtrl.punch || rawCtrl.heavyPunch) && mv.kind === 'jab') { startAttack(f, 'cross'); return; }
        if ((rawCtrl.punch || rawCtrl.heavyPunch) && mv.kind === 'cross') { startAttack(f, 'finisher'); return; }
        if ((rawCtrl.kick || rawCtrl.heavyKick) && (mv.kind === 'jab' || mv.kind === 'cross' || mv.kind === 'kick1')) { startAttack(f, 'kick2'); return; }
      }
      if (f.moveFrame >= mv.startup + mv.active + mv.recovery) {
        f.state = f.y >= FLOOR_Y ? 'idle' : 'jump';
        f.move = null;
      }
      return;
    }

    if (state.screen !== 'fighting') return;

    // Trigger Counter Defense Stance (M) — blocks & automatically reverses any incoming hit!
    if (rawCtrl.counter && f.counterCd <= 0 && f.y >= FLOOR_Y) {
      f.state = 'counter';
      f.stateTimer = 28; // ~0.46s golden parry window
      f.counterCd = 42;
      f.vx = 0;
      window.fightAudio.block();
      addPopup(f.x, f.y - f.h - 14, 'COUNTER STANCE!', '#FACC15', 18);
      return;
    }

    // Active Hold-Block (Spacebar / E / P) — visibly raises guard shield immediately!
    if (rawCtrl.block && f.y >= FLOOR_Y) {
      f.state = 'block';
      f.stateTimer = 2;
      f.vx *= 0.5;
      return;
    }

    // Trigger Rage Art Ultimate! (Full Meter OR Tekken Rage < 30% HP once per round)
    const canRage = f.meter >= 100 || (f.hp <= f.maxHp * 0.30 && !f.rageUsed);
    if (rawCtrl.rage && canRage) {
      startAttack(f, 'rage');
      return;
    }
    // Trigger Signature Comic Superpower (25% meter)
    if (rawCtrl.special && f.meter >= 25) {
      startAttack(f, 'special');
      return;
    }
    // Air Attack
    if (f.y < FLOOR_Y) {
      if (rawCtrl.punch || rawCtrl.heavyPunch || rawCtrl.kick || rawCtrl.heavyKick) startAttack(f, 'airKick');
      return;
    }
    // Ground Attacks (A=Jab, S=Heavy Punch, K=Kick, L=Heavy Kick, D/J=Launcher!)
    if (rawCtrl.launcher) {
      startAttack(f, 'launcher');
      return;
    }
    if (rawCtrl.punch) {
      startAttack(f, rawCtrl.down ? 'launcher' : 'jab');
      return;
    }
    if (rawCtrl.heavyPunch) {
      startAttack(f, rawCtrl.down ? 'launcher' : 'finisher');
      return;
    }
    if (rawCtrl.kick) {
      startAttack(f, rawCtrl.down ? 'sweep' : 'kick1');
      return;
    }
    if (rawCtrl.heavyKick) {
      startAttack(f, rawCtrl.down ? 'sweep' : 'kick2');
      return;
    }

    // Jump / Crouch / Walk (Faster, snappier Tekken footwork!)
    if (rawCtrl.up) {
      f.vy = -16.4;
      f.state = 'jump';
      f.vx = (rawCtrl.right ? 1 : (rawCtrl.left ? -1 : 0)) * f.def.speed * 1.15;
    } else if (rawCtrl.down) {
      f.state = 'crouch';
      f.vx *= 0.6;
    } else if (rawCtrl.left) {
      f.vx = -f.def.speed * (f.facing > 0 ? 1.08 : 1.34);
      f.state = 'walk';
    } else if (rawCtrl.right) {
      f.vx = f.def.speed * (f.facing < 0 ? 1.08 : 1.34);
      f.state = 'walk';
    } else {
      f.state = 'idle';
    }
  }

  function updateProjectiles() {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.x += pr.vx;
      pr.y += pr.vy;
      if (pr.kind === 'seven') {
        pr.vy += 0.45;
        if (pr.y + pr.h > FLOOR_Y) { pr.y = FLOOR_Y - pr.h; pr.vy = -10.5; }
      }
      pr.life--;

      const opp = pr.owner === state.p1 ? state.p2 : state.p1;
      const oppBox = { x: opp.x - opp.w / 2, y: opp.y - opp.h, w: opp.w, h: opp.h };
      if (pr.x < oppBox.x + oppBox.w && pr.x + pr.w > oppBox.x &&
          pr.y < oppBox.y + oppBox.h && pr.y + pr.h > oppBox.y && opp.state !== 'ko') {
        applyHit(pr.owner, opp, pr);
        if (!pr.isRage) pr.life = 0;
        else pr.dmg = 0; // Rage beam passes through dramatically after dealing full hit
      }
      if (pr.life <= 0 || pr.x < -250 || pr.x > W + 250) {
        state.projectiles.splice(i, 1);
      }
    }
  }

  function startRound() {
    const f1 = window.FIGHTERS[state.p1Idx];
    const f2 = window.FIGHTERS[state.p2Idx];
    state.p1 = createFighter(f1, 290, 1, false);
    state.p2 = createFighter(f2, W - 290, -1, state.mode !== 'vs_2p');
    state.projectiles = [];
    state.particles = [];
    state.sparks = [];
    state.popups = [];
    state.timer = 99;
    state.timerTick = 0;
    state.rageCutIn = null;
    state.screen = 'intro';
    const roundName = (state.p1Wins === 1 && state.p2Wins === 1) ? 'FINAL ROUND' : `ROUND ${state.round}`;
    state.bannerText = roundName;
    state.bannerSub = 'FIGHTERS READY... LISTEN FOR THE BELL!';
    state.bannerTimer = 92;
    state.crowdHype = 70;
    state.refGesture = 'fight';
    state.refTimer = 95;
    window.fightAudio.crowdCheer(false);
    window.fightAudio.announce(`Fighters ready! ${roundName}!`, true);
    updateHUD();
  }

  function update() {
    if (moviePlaying) return;
    state.tick++;
    if (state.crowdHype > 0) state.crowdHype = Math.max(0, state.crowdHype - 0.55);
    if (state.refTimer > 0) { state.refTimer--; if (state.refTimer === 0) state.refGesture = 'idle'; }
    if (state.shake > 0) state.shake *= 0.84;
    if (state.shake < 0.3) state.shake = 0;

    // Rage Art Full-Screen Portrait Cut-In Freeze!
    if (state.rageCutIn) {
      state.rageCutIn.timer--;
      if (state.rageCutIn.timer <= 0) state.rageCutIn = null;
      return;
    }

    if (state.hitstop > 0) { state.hitstop--; return; }
    if (state.slowMo > 0) {
      state.slowMo--;
      if (state.slowMo % 3 !== 0) return;
    }

    if (state.screen === 'intro') {
      state.bannerTimer--;
      if (state.bannerTimer === 28) {
        state.bannerText = 'FIGHT!! 🔔';
        state.bannerSub = 'DING! DING!';
        state.crowdHype = 95;
        window.fightAudio.ringBell(2);
        window.fightAudio.crowdCheer(true);
        window.fightAudio.announce('Fight!', true);
      }
      if (state.bannerTimer <= 0) state.screen = 'fighting';
    } else if (state.screen === 'ko') {
      state.bannerTimer--;
      updateFighter(state.p1, state.p2, {});
      updateFighter(state.p2, state.p1, {});
      if (state.bannerTimer <= 0) {
        if (state.p1Wins >= 2 || state.p2Wins >= 2) {
          finishMatch();
        } else {
          state.round++;
          startRound();
        }
      }
    } else if (state.screen === 'fighting') {
      // Round countdown timer
      state.timerTick++;
      if (state.timerTick >= 60) {
        state.timerTick = 0;
        state.timer = Math.max(0, state.timer - 1);
        document.getElementById('hudTimer').textContent = String(state.timer).padStart(2, '0');
        if (state.timer === 0) {
          // Time Over winner = higher HP %
          const p1Won = (state.p1.hp / state.p1.maxHp) >= (state.p2.hp / state.p2.maxHp);
          if (p1Won) state.p1Wins++; else state.p2Wins++;
          state.screen = 'ko';
          state.bannerText = 'TIME OVER!';
          state.bannerSub = (p1Won ? state.p1.def.name : state.p2.def.name) + ' WINS!';
          state.bannerTimer = 110;
          updateHUD();
          return;
        }
      }

      // Passive small meter charge
      state.p1.meter = Math.min(100, state.p1.meter + 0.04);
      state.p2.meter = Math.min(100, state.p2.meter + 0.04);

      const c1 = { ...inp.p1 };
      const c2 = state.p2.isCpu ? runCpuAI(state.p2, state.p1) : { ...inp.p2 };
      // Consume single-press attack buttons cleanly
      ['punch', 'heavyPunch', 'kick', 'heavyKick', 'launcher', 'counter', 'special', 'rage'].forEach(k => { inp.p1[k] = false; inp.p2[k] = false; });

      updateFighter(state.p1, state.p2, c1);
      updateFighter(state.p2, state.p1, c2);

      // Pushbox separation so fighters don't overlap!
      const minSep = (state.p1.w + state.p2.w) * 0.44;
      const dx = state.p2.x - state.p1.x;
      if (Math.abs(dx) < minSep && Math.abs(state.p1.y - state.p2.y) < 120) {
        const push = (minSep - Math.abs(dx)) * 0.5;
        const dir = dx >= 0 ? 1 : -1;
        state.p1.x = Math.max(STAGE_LEFT, state.p1.x - dir * push);
        state.p2.x = Math.min(STAGE_RIGHT, state.p2.x + dir * push);
      }

      updateProjectiles();
    }

    // Particles, Sparks, Popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.25; pt.life--;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.r += (sp.maxR - sp.r) * 0.35; sp.life--;
      if (sp.life <= 0) state.sparks.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const po = state.popups[i];
      po.y -= 1.1; po.life--;
      if (po.life <= 0) state.popups.splice(i, 1);
    }
  }

  function finishMatch() {
    state.screen = 'matchover';
    const p1Won = state.p1Wins >= 2;
    const winner = p1Won ? state.p1.def : state.p2.def;
    window.fightAudio.announce(winner.name + ' wins!');

    const ov = document.getElementById('matchOverOverlay');
    document.getElementById('moPortrait').src = winner.img;
    document.getElementById('moTitle').textContent = winner.name + ' WINS!!';

    const btnNext = document.getElementById('btnNextArcade');
    if (state.mode === 'arcade' && p1Won && state.arcadeStage < state.arcadeOrder.length - 1) {
      document.getElementById('moSub').textContent = `ARCADE STAGE ${state.arcadeStage + 1}/${state.arcadeOrder.length} CLEARED! Next Rival: ${window.FIGHTERS[state.arcadeOrder[state.arcadeStage + 1]].name}`;
      btnNext.classList.remove('hidden');
    } else if (state.mode === 'arcade' && p1Won) {
      document.getElementById('moTitle').textContent = '👑 TOURNAMENT CHAMPION!! 👑';
      document.getElementById('moSub').textContent = `${winner.name} conquered all 7 bad guys and defeated Lord Umbra!`;
      btnNext.classList.add('hidden');
      const vic = MOVIE_SCENES_LIST[8];
      playMovieScene(vic.file, vic.title, vic.sub, () => {
        ov.classList.remove('hidden');
      });
      return;
    } else {
      document.getElementById('moSub').textContent = `${state.p1.def.name} (${state.p1Wins}) vs ${state.p2.def.name} (${state.p2Wins})`;
      btnNext.classList.add('hidden');
    }
    ov.classList.remove('hidden');
  }

  // ==================== 2.5D TEKKEN RENDERING ====================
  function drawArena() {
    const ar = window.ARENAS[state.arenaIdx];
    const g = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    g.addColorStop(0, ar.skyTop); g.addColorStop(0.6, ar.skyMid); g.addColorStop(1, ar.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    // Stars / Embers
    for (let i = 0; i < 36; i++) {
      const sx = (i * 197 + state.tick * (ar.theme === 'volcano' ? 0.5 : 0.1)) % W;
      const sy = ar.theme === 'volcano' ? (FLOOR_Y - ((i * 83 + state.tick * 1.4) % FLOOR_Y)) : ((i * 71) % 280);
      ctx.fillStyle = ar.theme === 'volcano' ? 'rgba(251,146,60,0.75)' : 'rgba(255,255,255,0.6)';
      ctx.fillRect(sx, sy, 2.5, 2.5);
    }

    // Background silhouettes (Iconic Chicago Skyline with Willis Tower & Hancock Center!)
    if (ar.theme === 'city' || ar.theme === 'fortress') {
      ctx.fillStyle = 'rgba(10,14,28,0.74)';
      // Willis Tower (iconic stepped silhouette + twin white broadcast antennas!)
      ctx.fillRect(195, FLOOR_Y - 315, 76, 315);
      ctx.fillRect(208, FLOOR_Y - 355, 50, 40);
      ctx.fillStyle = 'rgba(226,232,240,0.85)';
      ctx.fillRect(220, FLOOR_Y - 418, 4, 65);
      ctx.fillRect(242, FLOOR_Y - 418, 4, 65);
      // John Hancock Center (tapered X-braced tower + twin spires on right!)
      ctx.fillStyle = 'rgba(10,14,28,0.74)';
      ctx.beginPath(); ctx.moveTo(745, FLOOR_Y); ctx.lineTo(762, FLOOR_Y - 310); ctx.lineTo(816, FLOOR_Y - 310); ctx.lineTo(833, FLOOR_Y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(226,232,240,0.85)';
      ctx.fillRect(775, FLOOR_Y - 365, 3, 56);
      ctx.fillRect(800, FLOOR_Y - 365, 3, 56);

      ctx.fillStyle = 'rgba(10,14,28,0.68)';
      for (let i = 0; i < 12; i++) {
        const bw = 72 + (i % 3) * 26;
        const bh = 135 + ((i * 67) % 165);
        ctx.fillRect(i * 90 - 10, FLOOR_Y - bh, bw, bh);
        ctx.fillStyle = ar.theme === 'city' ? 'rgba(250,204,21,0.32)' : 'rgba(244,63,94,0.30)';
        for (let wy = FLOOR_Y - bh + 18; wy < FLOOR_Y - 24; wy += 24) {
          ctx.fillRect(i * 90 + 6, wy, 14, 10);
          ctx.fillRect(i * 90 + 34, wy, 14, 10);
        }
        ctx.fillStyle = 'rgba(10,14,28,0.68)';
      }
    } else if (ar.theme === 'crystal' || ar.theme === 'volcano') {
      ctx.fillStyle = ar.theme === 'crystal' ? 'rgba(103,232,249,0.22)' : 'rgba(69,10,10,0.68)';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 165 - 30, FLOOR_Y);
        ctx.lineTo(i * 165 + 60, 120 + (i % 3) * 55);
        ctx.lineTo(i * 165 + 150, FLOOR_Y);
        ctx.fill();
      }
    } else {
      // Giant planet + galaxy ring
      ctx.fillStyle = 'rgba(139,92,246,0.34)';
      ctx.beginPath(); ctx.arc(W * 0.5, 210, 110, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(250,204,21,0.45)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(W * 0.5, 210, 195, 34, -0.15, 0, Math.PI * 2); ctx.stroke();
    }

    // 2.5D Tekken Perspective Stage Floor!
    drawCheeringCrowdAndRef();

    const fg = ctx.createLinearGradient(0, FLOOR_Y - 48, 0, H);
    fg.addColorStop(0, ar.floorA); fg.addColorStop(1, ar.floorB);
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y - 48, W, H - (FLOOR_Y - 48));

    // Perspective lines radiating from vanishing point + PS3-Style Glossy Specular Floor & Sweeping Stadium Spotlights!
    ctx.strokeStyle = ar.lineCol;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 2;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + i * 65, FLOOR_Y - 48);
      ctx.lineTo(W / 2 + i * 165, H);
      ctx.stroke();
    }
    // Glossy neon horizon rim glow
    ctx.save();
    ctx.shadowColor = ar.lineCol;
    ctx.shadowBlur = 18;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, FLOOR_Y - 48); ctx.lineTo(W, FLOOR_Y - 48); ctx.stroke();
    ctx.restore();

    // Volumetric PS3 Arena Spotlight Cones sweeping over the fighters
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sw1 = Math.sin(state.tick * 0.018) * 140;
    const sw2 = Math.cos(state.tick * 0.015) * 140;
    [[W * 0.24, W * 0.34 + sw1, 'rgba(0,240,255,0.13)'], [W * 0.76, W * 0.66 + sw2, 'rgba(255,213,79,0.12)']].forEach(([ox, tx, col]) => {
      const sg = ctx.createLinearGradient(ox, 0, tx, FLOOR_Y + 30);
      sg.addColorStop(0, col); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(ox - 24, 0); ctx.lineTo(ox + 24, 0);
      ctx.lineTo(tx + 145, FLOOR_Y + 35); ctx.lineTo(tx - 145, FLOOR_Y + 35);
      ctx.closePath(); ctx.fill();
    });
    // Floor specular reflection sheen
    const refGrad = ctx.createLinearGradient(0, FLOOR_Y - 48, 0, H);
    refGrad.addColorStop(0, 'rgba(0,240,255,0.12)');
    refGrad.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    refGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = refGrad;
    ctx.fillRect(0, FLOOR_Y - 48, W, H - (FLOOR_Y - 48));
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Animated Stadium Cheering Crowd + Flashing Cameras + Ring Referee!
  function drawCheeringCrowdAndRef() {
    const baseY = FLOOR_Y - 48;
    const hypeBoost = 1 + (state.crowdHype / 100) * 2.2;

    // Dark arena bleachers backdrop
    ctx.fillStyle = 'rgba(6, 10, 24, 0.78)';
    ctx.fillRect(0, baseY - 122, W, 122);

    // 3 tiered rows of lively cheering spectators!
    const shirtColors = ['#FACC15', '#38BDF8', '#EC4899', '#4ADE80', '#A855F7', '#F97316', '#E2E8F0', '#EF4444'];
    for (let row = 0; row < 3; row++) {
      const ry = baseY - 82 + row * 28;
      const count = 34;
      for (let i = 0; i < count; i++) {
        const seed = row * 97 + i * 31;
        const cx = (i + (row % 2) * 0.5) * (W / count) + 12;
        const speed = 0.14 + (seed % 7) * 0.02 + (state.crowdHype * 0.0022);
        const jump = Math.abs(Math.sin(state.tick * speed + seed)) * (7 + row * 2) * hypeBoost;
        const py = ry - jump;

        // Torso
        ctx.fillStyle = shirtColors[seed % shirtColors.length];
        ctx.globalAlpha = 0.52 + row * 0.18;
        ctx.beginPath();
        ctx.roundRect(cx - 10, py + 8, 20, 26, 5);
        ctx.fill();

        // Cheering raised arms!
        const wave = Math.sin(state.tick * (speed * 1.4) + seed) * 6;
        ctx.strokeStyle = shirtColors[seed % shirtColors.length];
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - 8, py + 14); ctx.lineTo(cx - 15, py - 4 + wave);
        ctx.moveTo(cx + 8, py + 14); ctx.lineTo(cx + 15, py - 4 - wave);
        ctx.stroke();

        // Head
        ctx.fillStyle = seed % 2 === 0 ? '#7C4A2D' : '#B87B56';
        ctx.beginPath(); ctx.arc(cx, py + 2, 7.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Cheering Fan Signs held up in the crowd!
    const signs = [
      { x: 135, text: 'CHI-TOWN!!', col: '#FACC15' },
      { x: 355, text: 'LUCKY #7!!', col: '#4ADE80' },
      { x: 675, text: 'GO KING JR!', col: '#EC4899' },
      { x: 885, text: 'ELI TWINS!', col: '#38BDF8' }
    ];
    signs.forEach((sg, idx) => {
      const bob = Math.sin(state.tick * 0.16 + idx * 1.7) * (5 + state.crowdHype * 0.08);
      const sy = baseY - 108 - Math.abs(bob);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = sg.col; ctx.lineWidth = 2.5;
      ctx.fillRect(sg.x - 46, sy, 92, 22);
      ctx.strokeRect(sg.x - 46, sy, 92, 22);
      ctx.fillStyle = sg.col;
      ctx.font = 'bold 12px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sg.text, sg.x, sy + 15);
    });

    // Random stadium camera flashes when hype is high!
    const flashRate = state.crowdHype > 30 ? 4 : 18;
    if (state.tick % flashRate === 0) {
      const fx = ((state.tick * 373) % (W - 80)) + 40;
      const fy = baseY - 25 - ((state.tick * 131) % 85);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(fx, fy, 9, 0, Math.PI * 2); ctx.fill();
    }

    // Arena Guardrail & Ring Ropes separating crowd from fighters
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, baseY - 14, W, 14);
    ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, baseY - 14); ctx.lineTo(W, baseY - 14); ctx.stroke();

    // Animated Ring Referee standing behind center ropes calling the fight!
    const rx = W / 2;
    const ry = baseY - 12;
    const refBob = Math.sin(state.tick * 0.14) * 2;
    ctx.save();
    ctx.translate(rx, ry + refBob);
    // Striped Ref Shirt
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-16, -46, 32, 34);
    ctx.fillStyle = '#090D1F';
    for (let sx = -14; sx <= 12; sx += 7) ctx.fillRect(sx, -46, 3.5, 34);
    // Ref Head
    ctx.fillStyle = '#8B5A3C';
    ctx.beginPath(); ctx.arc(0, -56, 11, 0, Math.PI * 2); ctx.fill();
    // Ref Arm Signals (FIGHT chop / K.O. wave / CHEER!)
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    if (state.refGesture === 'fight') {
      ctx.beginPath(); ctx.moveTo(-14, -40); ctx.lineTo(-34, -64); ctx.moveTo(14, -40); ctx.lineTo(34, -64); ctx.stroke();
    } else if (state.refGesture === 'ko') {
      const wv = Math.sin(state.tick * 0.45) * 14;
      ctx.beginPath(); ctx.moveTo(-14, -40); ctx.lineTo(-30 + wv, -72); ctx.moveTo(14, -40); ctx.lineTo(30 - wv, -72); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-14, -40); ctx.lineTo(-24, -26); ctx.moveTo(14, -40); ctx.lineTo(24, -26); ctx.stroke();
    }
    // Tiny Golden Ring Bell right beside the ref stand!
    ctx.fillStyle = '#FACC15';
    ctx.beginPath(); ctx.arc(46, -12, 9, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(36, -12, 20, 4);
    ctx.restore();
  }

  function drawArticulatedFighter(f) {
    const d = f.def;
    const sc = d.scale;
    const breath = f.state === 'idle' ? Math.sin(state.tick * 0.075) * 1.2 : 0;
    const crouchOffset = f.state === 'crouch' ? 38 * sc : 0;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    const shScale = Math.max(0.4, 1 - (FLOOR_Y - f.y) / 280);
    ctx.beginPath();
    ctx.ellipse(f.x, FLOOR_Y + 6, 52 * sc * shScale, 13 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // If Movie-Accurate AI Transparent Sprites exist for this fighter, render them with FULL Tekken Body Choreography!
    const spr = pickSpritePose(f);
    if (spr) {
      ctx.save();
      ctx.translate(f.x, f.y);
      if (f.facing < 0) ctx.scale(-1, 1);

      // Tekken Red-Gold RAGE Aura when HP <= 30%
      if (f.hp > 0 && f.hp <= f.maxHp * 0.30) {
        const pulse = Math.sin(state.tick * 0.35) * 8;
        ctx.strokeStyle = state.tick % 8 < 4 ? '#EF4444' : '#FACC15';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(0, -110 * sc, (74 + pulse) * sc, (118 + pulse) * sc, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const baseH = Math.round(240 * sc);
      const aspect = spr.img.naturalWidth / Math.max(1, spr.img.naturalHeight);
      let drawH = baseH;
      let drawW = Math.round(drawH * aspect);

      // Realistic Grounded Martial-Arts Motion Parameters (planted feet, ZERO cartoon bouncing!)
      let offX = 0, offY = 0, rot = 0, scaleX = 1.0, scaleY = 1.0, skewX = 0;
      let arcEffect = null; // 'punch' | 'heavy' | 'kick' | 'spinKick' | 'launcher' | 'sweep' | 'special'
      let leadLegAng = 0, rearLegAng = 0, leadLegLift = 0, rearLegLift = 0, torsoLeanX = 0, torsoBreathY = 0;
      let useArticulatedLegs = false;

      if (f.state === 'idle') {
        // Calm, grounded martial-arts ready stance — BOTH feet planted solidly on the mat (NO bouncing!)
        const breathWave = Math.sin(state.tick * 0.075 + (f === state.p1 ? 0 : 1.7));
        offY = 0;
        const sideTurn = spr.pose === 'cameraGlance' ? 1.0 : (spr.isSide ? 0.96 : 0.90);
        scaleY = 1.0;
        scaleX = sideTurn;
        skewX = spr.pose === 'cameraGlance' ? 0 : (spr.isSide ? -0.02 : 0.05);
        rot = breathWave * 0.008;
        torsoBreathY = breathWave * 1.6;
        // Subtle settled athletic stance (lead foot slightly forward, rear foot braced)
        leadLegAng = -0.06;
        rearLegAng = 0.07;
        useArticulatedLegs = true;
        if (spr.pose === 'sideStance') offX = -6 * sc;
      } else if (f.state === 'walk') {
        // Grounded realistic martial-arts footwork stride (NO vertical hopping!)
        const phase = f.stridePhase || 0;
        const amt = f.strideAmt || 0;
        const dirSign = (f.vx * f.facing >= 0) ? 1 : -1;
        const s = Math.sin(phase) * amt;
        const c = Math.cos(phase) * amt;
        offY = -Math.abs(s) * 2.5; // Natural subtle 2.5px hip roll, NEVER bouncing!
        rot = dirSign * 0.045 * amt;
        skewX = dirSign * 0.04 * amt;
        scaleY = 1.0;
        scaleX = spr.isSide ? 0.96 : 0.90;
        // Articulated alternating hip-pivot stride: swinging leg lifts foot slightly, planted leg stays flat!
        leadLegAng = -s * 0.34 - 0.04;
        rearLegAng = s * 0.34 + 0.04;
        leadLegLift = Math.max(0, c) * -9 * amt;
        rearLegLift = Math.max(0, -c) * -9 * amt;
        torsoLeanX = dirSign * 4 * amt;
        torsoBreathY = -Math.abs(s) * 2.0;
        useArticulatedLegs = true;
        if (state.tick % 9 === 0 && f.y >= FLOOR_Y) spawnParticles(f.x, FLOOR_Y, '#CBD5E1', 2, 1.8);
      } else if (f.state === 'crouch') {
        scaleY = 0.74; scaleX = 1.12; rot = 0.06;
      } else if (f.state === 'jump') {
        // Clean upright athletic jump (NO spinning around!)
        rot = f.vy < 0 ? -0.08 : 0.09;
        scaleY = 1.0;
        scaleX = 0.96;
        offY = -4;
      } else if (f.state === 'block') {
        offX = -8; rot = -0.08; scaleX = 0.94; scaleY = 0.97; skewX = -0.06;
        leadLegAng = -0.10; rearLegAng = 0.14; useArticulatedLegs = true;
      } else if (f.state === 'counter') {
        offX = -6; rot = -0.06; scaleX = 1.02; scaleY = 0.98;
        leadLegAng = -0.12; rearLegAng = 0.12; useArticulatedLegs = true;
      } else if (f.state === 'hit') {
        if (f.y < FLOOR_Y - 10) {
          rot = Math.max(-1.05, Math.min(-0.25, f.fallAngle || -0.68));
          offX = -18; offY = -4;
        } else {
          offX = -18; rot = -0.22; skewX = -0.12; scaleY = 0.96;
        }
      } else if (f.state === 'ko') {
        offX = -26; offY = -14; rot = -Math.PI * 0.48; scaleY = 0.95;
      } else if (f.state === 'attack' && f.move) {
        const mv = f.move;
        const tot = mv.startup + mv.active + mv.recovery;
        const t = Math.min(1, f.moveFrame / Math.max(1, tot));
        const inWindup = f.moveFrame < mv.startup;
        const inStrike = f.moveFrame >= mv.startup && f.moveFrame < mv.startup + mv.active + 3;
        const k = mv.kind;

        if (k === 'jab' || k === 'cross') {
          // Grounded boxing step-in punch (feet stay firmly on mat!)
          useArticulatedLegs = true;
          if (inWindup) { offX = -8; rot = -0.06; leadLegAng = -0.08; rearLegAng = 0.10; }
          else if (inStrike) {
            offX = (k === 'cross' ? 28 : 20) * sc; rot = 0.12; skewX = 0.14; scaleX = 1.06;
            leadLegAng = -0.18; rearLegAng = 0.20; torsoLeanX = 10 * sc;
            arcEffect = 'punch';
          } else { offX = 8 * (1 - t); rot = 0.04 * (1 - t); leadLegAng = -0.08; rearLegAng = 0.08; }
        } else if (k === 'finisher') {
          // Grounded heavy haymaker with planted front lunge!
          useArticulatedLegs = true;
          if (inWindup) { offX = -14; rot = -0.14; leadLegAng = -0.06; rearLegAng = 0.16; }
          else if (inStrike) {
            offX = 40 * sc; offY = 0; rot = 0.20; skewX = 0.20; scaleX = 1.12;
            leadLegAng = -0.26; rearLegAng = 0.28; torsoLeanX = 16 * sc;
            arcEffect = 'heavy';
          } else { offX = 14 * (1 - t); rot = 0.08 * (1 - t); }
        } else if (k === 'launcher') {
          // Athletic rising uppercut (controlled lift, not cartoon pogo bounce!)
          if (inWindup) { scaleY = 0.86; scaleX = 1.08; offX = -6; }
          else if (inStrike) {
            offX = 24 * sc; offY = -28 * sc; rot = -0.12; scaleY = 1.06; scaleX = 0.96; skewX = 0.10;
            arcEffect = 'launcher';
          } else { offY = -10 * (1 - t); rot = -0.04; }
        } else if (k === 'kick1') {
          // Grounded Martial-Arts Snap Kick — support leg planted flat, kicking leg pivots out from hip!
          useArticulatedLegs = true;
          if (inWindup) { offX = -6; rot = -0.08; leadLegAng = -0.45; leadLegLift = -14; rearLegAng = 0.08; }
          else if (inStrike) {
            offX = 20 * sc; offY = 0; rot = -0.14; scaleX = 1.04;
            leadLegAng = -1.22; leadLegLift = -20; rearLegAng = 0.10; torsoLeanX = -8 * sc;
            arcEffect = 'kick';
          } else { rot = -0.05 * (1 - t); leadLegAng = -0.35 * (1 - t); rearLegAng = 0.06; }
        } else if (k === 'kick2') {
          // Grounded Power Side/Roundhouse Thrust Kick — planted support foot, full high leg extension!
          useArticulatedLegs = true;
          if (inWindup) { offX = -10; rot = -0.12; leadLegAng = -0.55; leadLegLift = -18; rearLegAng = 0.12; }
          else if (inStrike) {
            offX = 36 * sc; offY = 0; rot = -0.18; scaleX = 1.08;
            leadLegAng = -1.46; leadLegLift = -26; rearLegAng = 0.16; torsoLeanX = -12 * sc;
            arcEffect = 'spinKick';
          } else { offX = 12 * (1 - t); rot = -0.06 * (1 - t); leadLegAng = -0.4 * (1 - t); }
        } else if (k === 'sweep') {
          // Low grounded leg sweep!
          useArticulatedLegs = true;
          scaleY = 0.78; scaleX = 1.12; offX = inStrike ? 28 * sc : 8; rot = 0.16;
          leadLegAng = inStrike ? -1.05 : -0.3; rearLegAng = 0.25;
          if (inStrike) arcEffect = 'sweep';
        } else if (k === 'airKick') {
          offX = 24 * sc; rot = 0.28; scaleX = 1.08; scaleY = 0.96;
          arcEffect = 'kick';
        } else if (k === 'special' || k === 'rage') {
          // Grounded Power Stance Blast (NO cartoon hovering!)
          useArticulatedLegs = true;
          if (inWindup) {
            offX = -12; offY = 0; scaleY = 0.95; scaleX = 1.05; rot = -0.08;
            leadLegAng = -0.16; rearLegAng = 0.18;
          } else {
            offX = 28 * sc; offY = 0; rot = 0.12; skewX = 0.14; scaleX = 1.08; scaleY = 1.0;
            leadLegAng = -0.24; rearLegAng = 0.26; torsoLeanX = 12 * sc;
            arcEffect = 'special';
          }
        }
      }

      // Draw glowing multi-ghost Tekken afterimages during high-speed moves!
      if (f.state === 'attack' && f.move) {
        const trails = (f.move.heavy || f.move.isSpecial || f.move.isRage || f.move.kind === 'kick2') ? 3 : 1;
        for (let gIdx = trails; gIdx >= 1; gIdx--) {
          ctx.save();
          ctx.translate(offX - gIdx * 20, offY);
          ctx.rotate(rot * 0.85);
          ctx.transform(scaleX, 0, skewX * 0.7, scaleY, 0, 0);
          ctx.globalAlpha = 0.26 / gIdx;
          ctx.filter = `drop-shadow(0 0 12px ${d.aura})`;
          ctx.drawImage(spr.img, -drawW / 2, -drawH, drawW, drawH);
          ctx.restore();
        }
      }

      ctx.save();
      ctx.translate(offX, offY);
      ctx.rotate(rot);
      ctx.transform(scaleX, 0, skewX, scaleY, 0, 0);

      if (f.flashTimer > 0) ctx.filter = 'brightness(2.3) contrast(1.15)';
      else if (f.state === 'attack' && f.move && (f.move.isSpecial || f.move.isRage)) {
        ctx.shadowColor = d.aura; ctx.shadowBlur = 26;
      }

      // Realistic Hip-Pivoted Articulated Two-Leg Kinematics (planted footwork + extending kicks!)
      if (useArticulatedLegs) {
        const splitY = Math.floor(spr.img.naturalHeight * 0.54);
        const drawSplit = Math.floor(drawH * 0.54);
        const legH = drawH - drawSplit;
        const hipDrawY = -drawH + drawSplit;
        const halfW = Math.floor(spr.img.naturalWidth * 0.5);
        const drawHalfW = Math.floor(drawW * 0.5);

        // Rear / Support Leg (left half of sprite, anchored at rear hip joint)
        ctx.save();
        ctx.translate(-drawW * 0.14, hipDrawY + rearLegLift);
        ctx.rotate(rearLegAng);
        ctx.drawImage(
          spr.img,
          0, splitY, halfW, spr.img.naturalHeight - splitY,
          -drawHalfW * 0.72, -4, drawHalfW, legH + 4
        );
        ctx.restore();

        // Lead / Striking Leg (right half of sprite, anchored at front hip joint)
        ctx.save();
        ctx.translate(drawW * 0.14, hipDrawY + leadLegLift);
        ctx.rotate(leadLegAng);
        ctx.drawImage(
          spr.img,
          halfW, splitY, spr.img.naturalWidth - halfW, spr.img.naturalHeight - splitY,
          -drawHalfW * 0.28, -4, drawW - drawHalfW, legH + 4
        );
        ctx.restore();

        // Upper Body (torso, shoulders, arms & head — steady breathing & athletic weight lean!)
        ctx.drawImage(
          spr.img,
          0, 0, spr.img.naturalWidth, splitY + 8,
          -drawW / 2 + torsoLeanX, -drawH + torsoBreathY, drawW, drawSplit + 8
        );
      } else {
        ctx.drawImage(spr.img, -drawW / 2, -drawH, drawW, drawH);
      }

      // Dramatic golden eye-glint sparkle when a fighter briefly looks toward the camera!
      if (spr.pose === 'cameraGlance' && f.glanceTimer > 20 && f.glanceTimer < 40) {
        ctx.fillStyle = '#FEF08A';
        ctx.shadowColor = '#FACC15'; ctx.shadowBlur = 12;
        const gx = 8, gy = -drawH * 0.84;
        ctx.beginPath();
        ctx.moveTo(gx, gy - 14); ctx.lineTo(gx + 3, gy - 3); ctx.lineTo(gx + 14, gy);
        ctx.lineTo(gx + 3, gy + 3); ctx.lineTo(gx, gy + 14); ctx.lineTo(gx - 3, gy + 3);
        ctx.lineTo(gx - 14, gy); ctx.lineTo(gx - 3, gy - 3);
        ctx.closePath(); ctx.fill();
      }

      ctx.filter = 'none';
      ctx.shadowBlur = 0;
      ctx.restore();

      // Dynamic Comic Kinetic Strike Arcs (Punch Fist Burst, Kick Crescent, Launcher Spiral, Sweep Trail!)
      if (arcEffect) {
        ctx.save();
        ctx.strokeStyle = d.aura;
        ctx.shadowColor = d.aura; ctx.shadowBlur = 18;
        if (arcEffect === 'punch' || arcEffect === 'heavy') {
          ctx.lineWidth = arcEffect === 'heavy' ? 14 : 9;
          ctx.beginPath();
          ctx.arc(offX + 36 * sc, -118 * sc, (arcEffect === 'heavy' ? 56 : 38) * sc, -0.95, 0.95);
          ctx.stroke();
        } else if (arcEffect === 'kick' || arcEffect === 'spinKick') {
          ctx.lineWidth = 12;
          ctx.beginPath();
          ctx.ellipse(offX + 24 * sc, -108 * sc, 78 * sc, 24 * sc, -0.25, -Math.PI * 0.4, Math.PI * 0.9);
          ctx.stroke();
        } else if (arcEffect === 'launcher') {
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(offX + 10, -20);
          ctx.quadraticCurveTo(offX + 68 * sc, -120 * sc, offX + 20, -230 * sc);
          ctx.stroke();
        } else if (arcEffect === 'sweep') {
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(offX - 20, -14); ctx.lineTo(offX + 95 * sc, -14);
          ctx.stroke();
        } else if (arcEffect === 'special') {
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(offX + 44 * sc, -115 * sc, 64 * sc, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Block Shield (Spacebar) & Golden Counter Parry Aura (M)
      if (f.state === 'block') {
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 6;
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.beginPath(); ctx.arc(40 * sc, -118 * sc, 72 * sc, -1.35, 1.35); ctx.fill(); ctx.stroke();
      } else if (f.state === 'counter') {
        const pulse = Math.sin(state.tick * 0.5) * 8;
        ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 7;
        ctx.fillStyle = 'rgba(250,204,21,0.20)';
        ctx.beginPath(); ctx.arc(18 * sc, -118 * sc, (78 + pulse) * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // Frozen Ice Crystal Cage visual!
      if (f.freezeTimer > 0) {
        ctx.fillStyle = 'rgba(125,211,252,0.45)';
        ctx.strokeStyle = '#E0F2FE'; ctx.lineWidth = 5;
        ctx.fillRect(-drawW * 0.48, -drawH, drawW * 0.96, drawH);
        ctx.strokeRect(-drawW * 0.48, -drawH, drawW * 0.96, drawH);
      }
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(f.x, f.y + crouchOffset);
    if (f.facing < 0) ctx.scale(-1, 1);
    if (f.state === 'ko') {
      ctx.translate(0, -18);
      ctx.rotate(-Math.PI * 0.48);
    }

    // Tekken Red-Gold RAGE Aura when HP <= 30%!
    if (f.hp > 0 && f.hp <= f.maxHp * 0.30) {
      ctx.strokeStyle = state.tick % 8 < 4 ? '#EF4444' : '#FACC15';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, -82 * sc, 54 * sc, 94 * sc, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Animated limb angles based on Tekken move!
    let armF = 0.3, armB = -0.35, legF = 0.2, legB = -0.22, torsoLean = 0.06;
    if (f.state === 'walk') {
      const w = Math.sin(f.stridePhase || 0) * (f.strideAmt || 0);
      legF = w * 0.42; legB = -w * 0.42; armF = -w * 0.22;
    } else if (f.state === 'block') {
      armF = -1.2; armB = -1.1; torsoLean = -0.14;
    } else if (f.state === 'hit') {
      torsoLean = -0.35; armF = -0.7; armB = -0.9;
    } else if (f.state === 'attack' && f.move) {
      const k = f.move.kind;
      if (k === 'jab' || k === 'cross' || k === 'finisher') {
        armF = -1.55; torsoLean = 0.24;
      } else if (k === 'launcher') {
        armF = -2.45; torsoLean = -0.12;
      } else if (k === 'kick1' || k === 'kick2' || k === 'airKick') {
        legF = -1.52; torsoLean = -0.22;
      } else if (k === 'sweep') {
        legF = -1.25; torsoLean = 0.45; ctx.translate(0, 34 * sc);
      } else if (k === 'special' || k === 'rage') {
        armF = -1.5; armB = -1.35; torsoLean = 0.18;
      }
    }

    const drawLimb = (x, y, len, thick, angle, col, bootCol) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = col;
      ctx.strokeStyle = '#090D1F'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-thick / 2, 0, thick, len, thick / 2);
      ctx.fill(); ctx.stroke();
      if (bootCol) {
        ctx.fillStyle = bootCol;
        ctx.beginPath();
        ctx.roundRect(-thick / 2 - 2, len - thick * 0.9, thick + 6, thick, 5);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    };

    const hipY = -70 * sc + breath;
    const shY  = -124 * sc + breath;

    // Wings (Rakesha's Rainbow Prism Wings OR Magma Dragon / Lord Malakor Dragon Wings!)
    if (d.hasWings) {
      const flap = Math.sin(state.tick * 0.22) * 14;
      const wg = ctx.createLinearGradient(-95 * sc, shY - 40, -10, shY + 50);
      if (d.id === 'rakesha') {
        wg.addColorStop(0, '#22D3EE'); wg.addColorStop(1, '#EC4899');
      } else {
        wg.addColorStop(0, d.secondary); wg.addColorStop(1, d.primary);
      }
      ctx.fillStyle = wg;
      ctx.strokeStyle = d.id === 'rakesha' ? '#FFFFFF' : '#090D1F'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-8 * sc, shY + 10);
      ctx.quadraticCurveTo(-108 * sc, shY - 62 + flap, -94 * sc, shY + 26 + flap);
      ctx.quadraticCurveTo(-55 * sc, shY + 54, -8 * sc, shY + 34);
      ctx.fill(); ctx.stroke();
    }

    // Flowing Cape (King Jr., Baby God Lucky #7, Lord Umbra, Silver Empress)
    if (d.hasCape) {
      const wave = Math.sin(state.tick * 0.2) * 10;
      ctx.fillStyle = d.trim;
      ctx.strokeStyle = '#090D1F'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12 * sc, shY + 4);
      ctx.quadraticCurveTo(-58 * sc, shY + 54 + wave, -44 * sc, -14 * sc + wave);
      ctx.lineTo(-4 * sc, hipY + 12);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Back Leg & Back Arm
    drawLimb(-10 * sc, hipY, 64 * sc, 18 * sc, legB, d.primary, d.secondary);
    drawLimb(-12 * sc, shY + 6, 52 * sc, 15 * sc, armB, d.primary, d.secondary);

    // Torso
    ctx.save();
    ctx.rotate(torsoLean);
    ctx.fillStyle = f.flashTimer > 0 ? '#FFFFFF' : d.primary;
    ctx.strokeStyle = '#090D1F'; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-24 * sc, shY, 48 * sc, 60 * sc, 12 * sc);
    ctx.fill(); ctx.stroke();

    // Belt + Chest Emblem
    ctx.fillStyle = d.secondary;
    ctx.fillRect(-23 * sc, hipY - 12 * sc, 46 * sc, 8 * sc);
    if (d.id === 'lucky7') {
      ctx.fillStyle = '#FACC15';
      ctx.font = `bold ${Math.round(28 * sc)}px Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('7', 2 * sc, shY + 36 * sc);
    } else if (d.id === 'ice_eli') {
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath(); ctx.moveTo(4 * sc, shY + 12 * sc); ctx.lineTo(-4 * sc, shY + 26 * sc); ctx.lineTo(6 * sc, shY + 26 * sc); ctx.lineTo(-2 * sc, shY + 42 * sc); ctx.stroke();
    } else {
      ctx.fillStyle = d.secondary;
      ctx.beginPath(); ctx.moveTo(2 * sc, shY + 12 * sc); ctx.lineTo(14 * sc, shY + 26 * sc); ctx.lineTo(2 * sc, shY + 38 * sc); ctx.lineTo(-10 * sc, shY + 26 * sc); ctx.closePath(); ctx.fill();
    }

    // Head + Signature Hair / Braids / Helmet!
    const headY = shY - 22 * sc;
    const headR = 22 * sc;
    ctx.fillStyle = d.skin;
    ctx.strokeStyle = '#090D1F'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(2 * sc, headY, headR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (d.id === 'king') {
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(2 * sc, headY - 4 * sc, headR, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-10 * sc, headY + 8 * sc, 24 * sc, 11 * sc); // beard
    } else if (d.id === 'rakesha') {
      ctx.fillStyle = '#EAB308'; // Blonde box braids + top bun!
      ctx.beginPath(); ctx.arc(-4 * sc, headY - headR - 4 * sc, 11 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-headR - 6 * sc, headY - 8 * sc, 12 * sc, 38 * sc);
      ctx.fillStyle = '#0F172A'; // stylish dark shades
      ctx.fillRect(2 * sc, headY - 6 * sc, 19 * sc, 8 * sc);
    } else if (d.id === 'ice_eli' || d.id === 'super_eli') {
      ctx.fillStyle = '#1C1917'; // Locs
      for (let b = -3; b <= 2; b++) ctx.fillRect(b * 7 * sc - 2, headY - headR - 6 * sc, 6 * sc, 18 * sc);
    } else if (d.id === 'lucky7') {
      // Baby God Lucky Number Seven: NEAT DARK TODDLER BOX BRAIDS (NO BEANIE!) + Floating Crown!
      ctx.fillStyle = '#1C1917';
      for (let b = -3; b <= 2; b++) ctx.fillRect(b * 6.5 * sc - 2, headY - headR - 3 * sc, 5.5 * sc, 16 * sc);
      const cb = Math.sin(state.tick * 0.16) * 4;
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-12 * sc, headY - headR - 10 * sc + cb);
      ctx.lineTo(-8 * sc, headY - headR - 24 * sc + cb);
      ctx.lineTo(0, headY - headR - 14 * sc + cb);
      ctx.lineTo(8 * sc, headY - headR - 24 * sc + cb);
      ctx.lineTo(12 * sc, headY - headR - 10 * sc + cb);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (d.id === 'umbra' || d.id === 'obsidian' || d.id === 'magma' || d.id === 'malakor' || d.id === 'titan') {
      // Distinct Villain Helmets, Dragon Horns, or Glowing Void Visors!
      ctx.fillStyle = d.primary;
      ctx.beginPath(); ctx.arc(2 * sc, headY, headR + 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = d.secondary;
      ctx.beginPath(); ctx.moveTo(-10 * sc, headY - 12 * sc); ctx.lineTo(-26 * sc, headY - 40 * sc); ctx.lineTo(0, headY - 18 * sc); ctx.fill();
      if (d.id === 'magma' || d.id === 'malakor') {
        ctx.beginPath(); ctx.moveTo(6 * sc, headY - 14 * sc); ctx.lineTo(18 * sc, headY - 38 * sc); ctx.lineTo(14 * sc, headY - 12 * sc); ctx.fill();
      }
      ctx.fillRect(4 * sc, headY - 6 * sc, 16 * sc, 7 * sc); // glowing villain visor
    } else if (d.id === 'mirror') {
      // Translucent Crystal Clone of The King Jr.
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.arc(2 * sc, headY - 4 * sc, headR, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-10 * sc, headY + 8 * sc, 24 * sc, 11 * sc);
    } else if (d.id === 'empress') {
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.arc(0, headY - 4 * sc, headR + 2, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.moveTo(0, headY - headR - 14 * sc); ctx.lineTo(8 * sc, headY - headR); ctx.lineTo(-8 * sc, headY - headR); ctx.fill();
    }

    // Eyes
    if (!['rakesha','umbra','obsidian','magma','malakor','titan'].includes(d.id)) {
      ctx.fillStyle = d.id === 'mirror' ? '#67E8F9' : '#FFFFFF'; ctx.fillRect(6 * sc, headY - 6 * sc, 8 * sc, 7 * sc);
      ctx.fillStyle = '#090D1F'; ctx.fillRect(10 * sc, headY - 5 * sc, 4 * sc, 5 * sc);
    }
    ctx.restore();

    // Front Leg & Front Arm (with glowing strike aura when attacking!)
    drawLimb(10 * sc, hipY, 64 * sc, 19 * sc, legF, d.primary, d.secondary);
    drawLimb(12 * sc, shY + 6, 54 * sc, 16 * sc, armF, d.primary, d.secondary);

    if (f.state === 'attack' && f.move && f.moveFrame >= f.move.startup && f.moveFrame < f.move.startup + f.move.active) {
      ctx.strokeStyle = d.aura;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(44 * sc, shY + 20 * sc, 34 * sc, -1.1, 1.1);
      ctx.stroke();
    }

    // Block Shield visual
    if (f.state === 'block') {
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 5;
      ctx.fillStyle = 'rgba(56,189,248,0.22)';
      ctx.beginPath(); ctx.arc(28 * sc, -92 * sc, 52 * sc, -1.3, 1.3); ctx.fill(); ctx.stroke();
    }

    // Frozen Ice Crystal Cage visual!
    if (f.freezeTimer > 0) {
      ctx.fillStyle = 'rgba(125,211,252,0.48)';
      ctx.strokeStyle = '#E0F2FE'; ctx.lineWidth = 4;
      ctx.fillRect(-44 * sc, -172 * sc, 88 * sc, 174 * sc);
      ctx.strokeRect(-44 * sc, -172 * sc, 88 * sc, 174 * sc);
    }

    ctx.restore();
  }

  function drawProjectiles() {
    for (const pr of state.projectiles) {
      ctx.save();
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 18;
      if (pr.kind === 'seven' || pr.kind === 'rageSeven') {
        ctx.fillStyle = pr.color;
        ctx.beginPath(); ctx.arc(pr.x + pr.w / 2, pr.y + pr.h / 2, pr.w * 0.48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.font = `bold ${pr.isRage ? 96 : 36}px Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('7', pr.x + pr.w / 2, pr.y + pr.h / 2 + (pr.isRage ? 34 : 13));
      } else if (pr.kind === 'cyclone') {
        const cg = ctx.createLinearGradient(pr.x, pr.y, pr.x, pr.y + pr.h);
        cg.addColorStop(0, '#22D3EE'); cg.addColorStop(1, '#EC4899');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x + pr.w, pr.y); ctx.lineTo(pr.x + pr.w * 0.65, pr.y + pr.h); ctx.lineTo(pr.x + pr.w * 0.35, pr.y + pr.h);
        ctx.closePath(); ctx.fill();
      } else if (pr.kind === 'crystal') {
        ctx.fillStyle = '#A5F3FC';
        ctx.beginPath();
        ctx.moveTo(pr.x + pr.w / 2, pr.y); ctx.lineTo(pr.x + pr.w, pr.y + pr.h); ctx.lineTo(pr.x, pr.y + pr.h);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = pr.color;
        ctx.beginPath(); ctx.roundRect(pr.x, pr.y, pr.w, pr.h, pr.h / 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.roundRect(pr.x + 8, pr.y + pr.h * 0.28, pr.w - 16, pr.h * 0.44, pr.h / 4); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawRageCutIn() {
    const rc = state.rageCutIn;
    if (!rc) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,18,0.82)';
    ctx.fillRect(0, 0, W, H);

    // Dramatic diagonal anime/Tekken speed stripe!
    ctx.fillStyle = rc.fighter.primary;
    ctx.beginPath(); ctx.moveTo(0, 120); ctx.lineTo(W, 60); ctx.lineTo(W, 440); ctx.lineTo(0, 500); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rc.fighter.aura; ctx.lineWidth = 8; ctx.stroke();

    // Real Superhero Portrait Cut-In!
    const img = portraitCache[rc.fighter.id];
    if (img && img.complete) {
      const px = rc.side === 'left' ? 70 : W - 360;
      ctx.save();
      ctx.beginPath(); ctx.roundRect(px, 118, 290, 320, 18); ctx.clip();
      ctx.drawImage(img, px, 118, 290, 320);
      ctx.restore();
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(px, 118, 290, 320, 18); ctx.stroke();
    }

    const tx = rc.side === 'left' ? 660 : 340;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 28px Impact, sans-serif';
    ctx.fillText('⚡ RAGE ART ULTIMATE ⚡', tx, 200);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 48px Impact, sans-serif';
    ctx.strokeStyle = '#000'; ctx.lineWidth = 8;
    ctx.strokeText(rc.fighter.rageName, tx, 270);
    ctx.fillText(rc.fighter.rageName, tx, 270);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'italic bold 22px Segoe UI, sans-serif';
    ctx.fillText(rc.fighter.rageQuote, tx, 330);
    ctx.restore();
  }

  function render() {
    ctx.save();
    const sx = (Math.random() - 0.5) * state.shake;
    const sy = (Math.random() - 0.5) * state.shake;
    ctx.translate(sx, sy);

    drawArena();
    if (state.p1 && state.p2) {
      // PS3-Style Glossy Floor Aura Reflections & Contact Shadows under both fighters!
      ctx.save();
      [state.p1, state.p2].forEach(ft => {
        const auraCol = ft.rage >= 100 ? '#ffd54f' : (ft.def.accent || '#00f0ff');
        const ag = ctx.createRadialGradient(ft.x, FLOOR_Y + 8, 6, ft.x, FLOOR_Y + 8, ft.rage >= 100 ? 92 : 66);
        ag.addColorStop(0, auraCol + '66');
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.ellipse(ft.x, FLOOR_Y + 8, ft.rage >= 100 ? 88 : 64, 20, 0, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
      drawArticulatedFighter(state.p1);
      drawArticulatedFighter(state.p2);
    }
    drawProjectiles();

    // PS3-Style Bloom Hit Sparks & Additive Energy Particles
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const sp of state.sparks) {
      ctx.strokeStyle = sp.color;
      ctx.shadowColor = sp.color;
      ctx.shadowBlur = 18;
      ctx.globalAlpha = sp.life / sp.maxLife;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(2, pt.size * 0.65), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // Cinematic PS3 Edge Vignette
    const vig = ctx.createRadialGradient(W/2, H/2, W*0.28, W/2, H/2, W*0.66);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,6,18,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Popups
    for (const po of state.popups) {
      ctx.font = `bold ${po.size}px Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000'; ctx.lineWidth = 5;
      ctx.strokeText(po.text, po.x, po.y);
      ctx.fillStyle = po.color;
      ctx.fillText(po.text, po.x, po.y);
    }

    // Center Round / FIGHT! / K.O.! Banner
    if (state.bannerTimer > 0 && state.bannerText) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 82px Impact, sans-serif';
      ctx.strokeStyle = '#000'; ctx.lineWidth = 12;
      ctx.strokeText(state.bannerText, W / 2, H / 2 - 12);
      const bg = ctx.createLinearGradient(0, H / 2 - 80, 0, H / 2 + 10);
      bg.addColorStop(0, '#FEF08A'); bg.addColorStop(1, '#EF4444');
      ctx.fillStyle = bg;
      ctx.fillText(state.bannerText, W / 2, H / 2 - 12);
      if (state.bannerSub) {
        ctx.font = 'bold 26px Segoe UI, sans-serif';
        ctx.strokeStyle = '#000'; ctx.lineWidth = 6;
        ctx.strokeText(state.bannerSub, W / 2, H / 2 + 34);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(state.bannerSub, W / 2, H / 2 + 34);
      }
      ctx.restore();
    }

    ctx.restore();
    drawRageCutIn();
  }

  function updateHUD() {
    if (!state.p1 || !state.p2) return;
    document.getElementById('p1Name').textContent = state.p1.def.name;
    document.getElementById('p2Name').textContent = state.p2.def.name;
    document.getElementById('p1Port').src = state.p1.def.img;
    document.getElementById('p2Port').src = state.p2.def.img;
    document.getElementById('p1HpFill').style.width = `${Math.max(0, (state.p1.hp / state.p1.maxHp) * 100)}%`;
    document.getElementById('p2HpFill').style.width = `${Math.max(0, (state.p2.hp / state.p2.maxHp) * 100)}%`;
    document.getElementById('p1MeterFill').style.width = `${Math.min(100, state.p1.meter)}%`;
    document.getElementById('p2MeterFill').style.width = `${Math.min(100, state.p2.meter)}%`;
    document.getElementById('p1Wins').textContent = '★'.repeat(state.p1Wins) + '☆'.repeat(Math.max(0, 2 - state.p1Wins));
    document.getElementById('p2Wins').textContent = '★'.repeat(state.p2Wins) + '☆'.repeat(Math.max(0, 2 - state.p2Wins));

    const p1RageReady = state.p1.meter >= 100 || (state.p1.hp <= state.p1.maxHp * 0.30 && !state.p1.rageUsed);
    const p2RageReady = state.p2.meter >= 100 || (state.p2.hp <= state.p2.maxHp * 0.30 && !state.p2.rageUsed);
    document.getElementById('p1RageTag').classList.toggle('hidden', !p1RageReady);
    document.getElementById('p2RageTag').classList.toggle('hidden', !p2RageReady);
    document.getElementById('hudTimer').textContent = String(state.timer).padStart(2, '0');
  }

  // Public UI controls
  function startMatchWithCutscene(isFirstArcade = false) {
    const oppDef = window.FIGHTERS[state.p2Idx];
    const scene = isFirstArcade ? MOVIE_SCENES_LIST[0] : VILLAIN_SCENE_MAP[oppDef.id];
    if (scene && (state.mode === 'arcade' || state.mode === 'vs_cpu')) {
      playMovieScene(scene.file, scene.title, scene.sub, () => {
        window.fightAudio.startMusic();
        startRound();
      });
    } else {
      window.fightAudio.startMusic();
      startRound();
    }
  }

  window.launchFight = () => {
    document.getElementById('menuOverlay').classList.add('hidden');
    document.getElementById('selectOverlay').classList.add('hidden');
    document.getElementById('matchOverOverlay').classList.add('hidden');
    state.round = 1;
    state.p1Wins = 0;
    state.p2Wins = 0;
    if (state.mode === 'arcade') {
      // Full 7-Bad-Guy Variation Gauntlet ending in Boss Lord Umbra!
      const villainLadder = [5, 6, 7, 8, 9, 10, 11].filter(i => i !== state.p1Idx);
      if (state.p1Idx === 11) villainLadder.push(0); // If playing Lord Umbra, final boss is The King Jr.!
      state.arcadeOrder = villainLadder;
      state.arcadeStage = 0;
      state.p2Idx = state.arcadeOrder[0];
      state.arenaIdx = 0;
      startMatchWithCutscene(true);
    } else {
      startMatchWithCutscene(false);
    }
  };

  window.nextArcadeMatch = () => {
    document.getElementById('matchOverOverlay').classList.add('hidden');
    state.arcadeStage++;
    state.p2Idx = state.arcadeOrder[state.arcadeStage];
    state.arenaIdx = state.arcadeStage % window.ARENAS.length;
    state.round = 1;
    state.p1Wins = 0;
    state.p2Wins = 0;
    startMatchWithCutscene(false);
  };

  window.rematch = () => {
    document.getElementById('matchOverOverlay').classList.add('hidden');
    state.round = 1;
    state.p1Wins = 0;
    state.p2Wins = 0;
    startRound();
  };

  // Keyboard Controls: A/S = Punches, K/L = Kicks, Nearby Keys = Superpower / Rage Art / Launcher / Block!
  window.addEventListener('keydown', e => {
    if (moviePlaying && (e.key === 'Enter' || e.key === 'Escape')) {
      e.preventDefault();
      window.skipMovieScene();
      return;
    }
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key)) e.preventDefault();
    const k = e.key.toLowerCase();

    if (state.mode === 'vs_2p') {
      // P1 (Left Side): Z/X Move, C Jump, V Crouch | A/S Punches, D Launcher, Q Superpower, W Rage Art, Space Block, E Counter
      if (k === 'z') inp.p1.left = true;
      if (k === 'x') inp.p1.right = true;
      if (k === 'c') inp.p1.up = true;
      if (k === 'v') inp.p1.down = true;
      if (k === 'a') inp.p1.punch = true;
      if (k === 's') inp.p1.heavyPunch = true;
      if (k === 'd') inp.p1.launcher = true;
      if (k === 'q') inp.p1.special = true;
      if (k === 'w') inp.p1.rage = true;
      if (e.key === ' ') inp.p1.block = true;
      if (k === 'e') inp.p1.counter = true;

      // P2 (Right Side): Arrows Move/Jump/Crouch | K/L Kicks, J Launcher, I Superpower, O Rage Art, P Block, M Counter
      if (e.key === 'ArrowLeft') inp.p2.left = true;
      if (e.key === 'ArrowRight') inp.p2.right = true;
      if (e.key === 'ArrowUp') inp.p2.up = true;
      if (e.key === 'ArrowDown') inp.p2.down = true;
      if (k === 'k') inp.p2.kick = true;
      if (k === 'l') inp.p2.heavyKick = true;
      if (k === 'j') inp.p2.launcher = true;
      if (k === 'i') inp.p2.special = true;
      if (k === 'o') inp.p2.rage = true;
      if (k === 'p') inp.p2.block = true;
      if (k === 'm') inp.p2.counter = true;
    } else {
      // 1-Player Tekken Layout:
      // Move: Arrow Keys (or Z/X)
      // Punches: A (Fast Punch) & S (Heavy Punch)
      // Kicks:   K (Fast Kick)  & L (Heavy Kick)
      // Defense: SPACEBAR = BLOCK/GUARD (hold!) | M = COUNTER DEFENSE ATTACK (Parry + Reversal!)
      // Surrounding Keys: Q/I = Comic Superpower | W/O = RAGE ART! | D/J = Air Launcher | E/P = Backup Block
      if (e.key === 'ArrowLeft' || k === 'z') inp.p1.left = true;
      if (e.key === 'ArrowRight' || k === 'x') inp.p1.right = true;
      if (e.key === 'ArrowUp') inp.p1.up = true;
      if (e.key === 'ArrowDown') inp.p1.down = true;
      if (k === 'a') inp.p1.punch = true;
      if (k === 's') inp.p1.heavyPunch = true;
      if (k === 'k') inp.p1.kick = true;
      if (k === 'l') inp.p1.heavyKick = true;
      if (k === 'd' || k === 'j') inp.p1.launcher = true;
      if (k === 'q' || k === 'i') inp.p1.special = true;
      if (k === 'w' || k === 'o') inp.p1.rage = true;
      if (e.key === ' ' || k === 'e' || k === 'p') inp.p1.block = true;
      if (k === 'm') inp.p1.counter = true;
    }

    if (k === 'n') {
      const m = window.fightAudio.toggleMute();
      document.getElementById('btnMute').textContent = m ? '🔇' : '🔊';
    }
  });

  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (state.mode === 'vs_2p') {
      if (k === 'z') inp.p1.left = false;
      if (k === 'x') inp.p1.right = false;
      if (k === 'c') inp.p1.up = false;
      if (k === 'v') inp.p1.down = false;
      if (e.key === ' ') inp.p1.block = false;
      if (e.key === 'ArrowLeft') inp.p2.left = false;
      if (e.key === 'ArrowRight') inp.p2.right = false;
      if (e.key === 'ArrowUp') inp.p2.up = false;
      if (e.key === 'ArrowDown') inp.p2.down = false;
      if (k === 'p') inp.p2.block = false;
    } else {
      if (e.key === 'ArrowLeft' || k === 'z') inp.p1.left = false;
      if (e.key === 'ArrowRight' || k === 'x') inp.p1.right = false;
      if (e.key === 'ArrowUp') inp.p1.up = false;
      if (e.key === 'ArrowDown') inp.p1.down = false;
      if (e.key === ' ' || k === 'e' || k === 'p') inp.p1.block = false;
    }
  });

  function loop() {
    update();
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
