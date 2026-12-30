// 3D Chicago Sky-Hero: Rise of the Five — Core 3D Gameplay Engine, Boss AI, Shop & Phone/PC Controls
(function(){
  const DATA = window.SKY_DATA;
  const WORLD = window.SKY_WORLD;
  const SFX = window.SKY_SFX;

  let save = DATA.loadSave();
  let renderer, scene, camera;
  let worldCtrl = null;
  let heroRig = null;
  let remotePeers = {}; // peerId -> { heroId, isGold, x, y, targetX, targetY, bank, rig } (Up to 5 wingmen = 6 Players Total!)
  let coopActive = false;
  let clock = null;
  let rafId = null;

  // Game State
  let mode = 'menu'; // menu | playing | paused | cutscene | victory | gameover
  let currentMission = DATA.getMission(1);
  let currentHero = DATA.getHero(save.selectedHero);
  let isTouchDevice = false;

  // Player Runtime State
  const player = {
    x: 0, y: 1.5,
    vx: 0, vy: 0,
    targetX: 0, targetY: 1.5,
    hp: 130, maxHp: 130,
    nova: 35,
    secondaryEnergy: 100,
    boostEnergy: 100,
    boosting: false,
    dodgeTimer: 0,
    dodgeCd: 0,
    invulnTimer: 0,
    fireTimer: 0,
    specialPoseTimer: 0,
    frontGlanceTimer: 0,
    freezeTimer: 0,
    rollAngle: 0,
    bankAngle: 0,
    pitchAngle: 0
  };

  // Run Stats
  let runScore = 0;
  let runCoins = 0;
  let lives = 3;
  let revivesUsed = 0;
  let scoreSubmittedThisRun = false;
  let combo = 1;
  let comboTimer = 0;
  let missionElapsed = 0;
  let spawnTimer = 0;
  let robotTimer = 5.5; // Spawns a walking 3D street robot occasionally (not a lot, just some!)
  let ringTimer = 2.2;
  let coinClusterTimer = 1.6;
  let bossActive = false;
  let bossDefeatedCount = 0;
  let screenShake = 0;
  let endlessBossTimer = 42;
  let firingHeld = false;
  let autoFire = true;

  // Active 3D Entities
  let playerShots = [];
  let enemyShots = [];
  let enemies = [];
  let rings = [];
  let coins = [];
  let particles = [];
  let novaWaves = [];
  let activeBoss = null;
  let bossDying = null; // 4.2-second multi-explosion boss meltdown + "NOOOOO!!" voice sequence!

  // Input State
  const keys = {};
  let pointerSteerActive = false;
  let touchDragId = null;
  let touchLastX = 0, touchLastY = 0;

  // Shared Geometries & Materials for blazing 60fps performance
  let sharedGeo = {};
  function initSharedGeo(){
    sharedGeo = {
      bolt: new THREE.CylinderGeometry(0.18, 0.18, 3.2, 6),
      orb: new THREE.SphereGeometry(0.75, 10, 10),
      coin: new THREE.CylinderGeometry(1.05, 1.05, 0.34, 14),
      ring: new THREE.TorusGeometry(4.6, 0.36, 8, 28),
      droneCore: new THREE.OctahedronGeometry(1.75, 0),
      droneWing: new THREE.BoxGeometry(4.8, 0.32, 1.4),
      heal: new THREE.OctahedronGeometry(1.2, 0),
      part: new THREE.SphereGeometry(0.55, 6, 6),
      novaSphere: new THREE.SphereGeometry(1, 18, 14)
    };
    sharedGeo.bolt.rotateX(Math.PI / 2);
    sharedGeo.coin.rotateX(Math.PI / 2);
  }

  function detectPlatform(){
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const touch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const narrow = window.innerWidth <= 900;
    isTouchDevice = !!(coarse || touch || narrow);
    document.body.classList.toggle('is-touch', isTouchDevice);
    document.body.classList.toggle('is-desktop', !isTouchDevice);
  }

  function initThree(){
    const canvas = document.getElementById('gameCanvas');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    const ps3RimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    ps3RimLight.position.set(-40, 35, -60);
    scene.add(ps3RimLight);
    const ps3WarmKey = new THREE.PointLight(0xffd54f, 1.35, 180);
    ps3WarmKey.position.set(22, 18, 25);
    scene.add(ps3WarmKey);
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 620);
    camera.position.set(0, 5.8, 20.5);
    camera.lookAt(0, 1.8, -45);

    clock = new THREE.Clock();
    initSharedGeo();

    loadSceneEnvironment(DATA.getMission(1));
    mountHeroRig(DATA.getHero(save.selectedHero));

    window.addEventListener('resize', onResize);
    detectPlatform();
  }

  function onResize(){
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    detectPlatform();
  }

  function loadSceneEnvironment(mission){
    if (worldCtrl) worldCtrl.dispose();
    currentMission = mission;
    worldCtrl = WORLD.createChicagoWorld(scene, mission);
  }

  function mountHeroRig(hero){
    if (heroRig) scene.remove(heroRig);
    currentHero = hero;
    const isGold = save.goldenHeroes.includes(hero.id);
    heroRig = WORLD.buildHeroRig(hero, isGold);
    heroRig.position.set(player.x, player.y, 0);
    scene.add(heroRig);
    updateHudHero();
  }

  function clearAllEntities(){
    const lists = [playerShots, enemyShots, enemies, rings, coins, particles, novaWaves];
    lists.forEach(arr => {
      arr.forEach(o => scene.remove(o.mesh));
      arr.length = 0;
    });
    if (activeBoss) {
      scene.remove(activeBoss.mesh);
      activeBoss = null;
    }
    if (!coopActive) {
      clearRemotePeerRigs();
    }
    if (bossDying) {
      if (bossDying.mesh) scene.remove(bossDying.mesh);
      bossDying = null;
    }
    bossActive = false;
    document.getElementById('bossBarWrap').classList.add('hidden');
    const comms = document.getElementById('bossDefeatComms');
    if (comms) comms.classList.add('hidden');
  }

  function calcHeroStats(hero){
    const isGold = save.goldenHeroes.includes(hero.id);
    const dmgMult = (1 + (save.upgrades.weapon - 1) * 0.24) * (isGold ? 1.55 : 1.0);
    const maxHp = Math.round((hero.baseHp + (save.upgrades.armor - 1) * 30) * (isGold ? 1.25 : 1.0));
    const magnetRange = 6.5 + (save.upgrades.turbo - 1) * 2.8;
    const novaMult = 1 + (save.upgrades.nova - 1) * 0.25;
    return { dmgMult, maxHp, magnetRange, novaMult, isGold };
  }

  // Particle Explosions & Sparks
  function spawnExplosion(x, y, z, colorInt, count=14, speed=26){
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : colorInt,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending
      });
      const m = new THREE.Mesh(sharedGeo.part, mat);
      m.position.set(x, y, z);
      const s = 0.4 + Math.random() * 1.1;
      m.scale.set(s, s, s);
      scene.add(m);
      const ang1 = Math.random() * Math.PI * 2;
      const ang2 = (Math.random() - 0.5) * Math.PI;
      const spd = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        mesh: m,
        vx: Math.cos(ang1) * Math.cos(ang2) * spd,
        vy: Math.sin(ang2) * spd,
        vz: Math.sin(ang1) * Math.cos(ang2) * spd,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8
      });
    }
  }

  // Floating HUD Toast Banner
  let toastTimeout = null;
  function showBanner(text, color='#ffd54f'){
    const el = document.getElementById('hudBanner');
    el.textContent = text;
    el.style.color = color;
    el.classList.remove('hidden');
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.classList.add('hidden'), 1800);
  }

  // Movie Cutscene Player (Real Animated Season 1 Movie Clips!)
  let cutsceneDoneCb = null;
  function playCutscene(videoPath, title, subtitle, maxSec, onDone){
    const overlay = document.getElementById('movieOverlay');
    const vid = document.getElementById('moviePlayer');
    const url = WORLD.resolveAssetUrl(videoPath);

    mode = 'cutscene';
    cutsceneDoneCb = onDone;
    document.getElementById('movieTitle').textContent = title;
    document.getElementById('movieSub').textContent = subtitle || '';
    overlay.classList.remove('hidden');

    vid.src = url;
    vid.currentTime = 0;
    vid.muted = SFX.isMuted();
    const playPromise = vid.play();
    if (playPromise && playPromise.catch) {
      playPromise.catch(() => {
        vid.muted = true;
        vid.play().catch(() => finishCutscene());
      });
    }

    clearTimeout(vid._autoEnd);
    vid.onended = () => finishCutscene();
    if (maxSec && maxSec > 0) {
      vid._autoEnd = setTimeout(() => finishCutscene(), maxSec * 1000);
    }
  }

  function finishCutscene(){
    const overlay = document.getElementById('movieOverlay');
    const vid = document.getElementById('moviePlayer');
    clearTimeout(vid._autoEnd);
    vid.onended = null;
    try { vid.pause(); } catch (e) {}
    overlay.classList.add('hidden');
    const cb = cutsceneDoneCb;
    cutsceneDoneCb = null;
    if (cb) cb();
  }

  // Start Mission
  function startMission(missionId){
    SFX.unlock();
    const mission = DATA.getMission(missionId);
    loadSceneEnvironment(mission);
    clearAllEntities();

    const hero = DATA.getHero(save.selectedHero);
    const stats = calcHeroStats(hero);
    player.x = 0; player.y = 1.5;
    player.targetX = 0; player.targetY = 1.5;
    player.vx = 0; player.vy = 0;
    player.maxHp = stats.maxHp;
    player.hp = stats.maxHp;
    player.nova = 15;
    player.secondaryEnergy = 50;
    player.boostEnergy = 100;
    player.boosting = false;
    player.dodgeTimer = 0;
    player.dodgeCd = 0;
    player.invulnTimer = 0;
    player.fireTimer = 0;
    player.specialPoseTimer = 0;
    player.frontGlanceTimer = 0;
    player.freezeTimer = 0;
    player.rollAngle = 0;

    mountHeroRig(hero);

    runScore = 0;
    runCoins = 0;
    lives = 3;
    revivesUsed = 0;
    scoreSubmittedThisRun = false;
    combo = 1;
    comboTimer = 0;
    missionElapsed = 0;
    spawnTimer = 1.2;
    robotTimer = 4.2;
    ringTimer = 2.4;
    coinClusterTimer = 1.8;
    bossDefeatedCount = 0;
    endlessBossTimer = 40;
    screenShake = 0;

    hideAllScreens();
    document.getElementById('hud').classList.remove('hidden');
    if (coopActive && Object.keys(remotePeers).length > 0) {
      Object.keys(remotePeers).forEach(pid => mountRemotePeerRig(pid));
      updateCoopHudBadge();
      document.getElementById('coopHudBadge').classList.remove('hidden');
      if (!window._cgDisableChat) document.getElementById('coopEmoteBar').classList.remove('hidden');
    } else {
      document.getElementById('coopHudBadge').classList.add('hidden');
      document.getElementById('coopEmoteBar').classList.add('hidden');
    }
    updateHudAll();

    const beginAction = () => {
      mode = 'playing';
      SFX.startMusic(false);
      SFX.announcerSpeak('Mission start! Defend Chicago!');
      showBanner(mission.name + ' — LAUNCH!', mission.buildingAccent);
    };

    // Play the Mission's Real Animated Episode Movie Scene on launch (skip anytime with SKIP button!)
    if (!window._skipPreviewCutscenes && mission.introVideo) {
      playCutscene(mission.introVideo, mission.introTitle || mission.name, 'Gods, Goddesses & Kings — Animated Movie Scene', 6.2, beginAction);
    } else {
      beginAction();
    }
  }

  // Hero Firing Engine (scales visually with Weapon Upgrade Lv 1–5 + unique Hero signature shots!)
  function fireHeroWeapons(){
    const stats = calcHeroStats(currentHero);
    const lv = save.upgrades.weapon;
    const dmg = Math.round(currentHero.damage * stats.dmgMult);
    const boltColor = stats.isGold ? 0xffd700 : currentHero.colorInt;
    const accColor = stats.isGold ? 0xfff59d : currentHero.accentInt;

    const offsets = [];
    if (lv === 1) {
      offsets.push({ dx: -1.1, dy: 0, vx: 0, vy: 0 }, { dx: 1.1, dy: 0, vx: 0, vy: 0 });
    } else if (lv === 2) {
      offsets.push({ dx: 0, dy: 0.4, vx: 0, vy: 0 }, { dx: -1.5, dy: -0.2, vx: -3, vy: 0 }, { dx: 1.5, dy: -0.2, vx: 3, vy: 0 });
    } else if (lv === 3) {
      offsets.push({ dx: -0.9, dy: 0.3, vx: 0, vy: 0 }, { dx: 0.9, dy: 0.3, vx: 0, vy: 0 }, { dx: -2.1, dy: -0.2, vx: -7, vy: 0 }, { dx: 2.1, dy: -0.2, vx: 7, vy: 0 });
    } else {
      // Lv 4 & 5 Hyper Barrage!
      const spread = lv >= 5 ? 11 : 8;
      offsets.push(
        { dx: 0, dy: 0.5, vx: 0, vy: 0 },
        { dx: -1.2, dy: 0.1, vx: -2.5, vy: 0 },
        { dx: 1.2, dy: 0.1, vx: 2.5, vy: 0 },
        { dx: -2.4, dy: -0.2, vx: -spread, vy: 0 },
        { dx: 2.4, dy: -0.2, vx: spread, vy: 0 }
      );
    }

    offsets.forEach((o, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? boltColor : accColor,
        blending: THREE.AdditiveBlending
      });
      const m = new THREE.Mesh(sharedGeo.bolt, mat);
      m.position.set(player.x + o.dx, player.y + o.dy, -2.5);
      if (lv >= 4) m.scale.set(1.25, 1.25, 1.35);
      scene.add(m);
      playerShots.push({
        mesh: m,
        vx: o.vx,
        vy: o.vy,
        vz: -185,
        damage: dmg,
        homing: (currentHero.shotPattern === 'homing7' || currentHero.shotPattern === 'starlight' || (currentHero.shotPattern === 'prism' && idx > 1)),
        color: boltColor
      });
    });

    // Primary auto-fire keeps the hero facing forward (BACK-VIEW!) so you see their back the majority of the time!
    if (coopActive && window.SKY_NET) {
      window.SKY_NET.send({ type: 'shoot', x: player.x, y: player.y, col: boltColor }, 120);
    }
    SFX.shoot(currentHero.id);
  }

  // Signature Heavy SECONDARY WEAPON (R / X / Right-Click on PC, BLAST button on Phone!)
  function fireSecondaryWeapon(){
    if (mode !== 'playing' || player.secondaryEnergy < 100) return;
    player.secondaryEnergy = 0;
    player.frontGlanceTimer = 0.42; // Brief dramatic turn-back flash when firing heavy signature weapon!

    const stats = calcHeroStats(currentHero);
    const type = currentHero.secondaryType || 'rail';
    const baseDmg = Math.round(68 * stats.dmgMult);
    const mainCol = stats.isGold ? 0xffd700 : currentHero.colorInt;
    const accCol = stats.isGold ? 0xfff59d : currentHero.accentInt;

    SFX.secondary(type);
    screenShake = Math.max(screenShake, 0.55);
    showBanner('💥 ' + (currentHero.secondaryName || 'HEAVY BLAST') + '!', currentHero.colorHex);

    if (type === 'rail') {
      // THE KING JR.: Giant piercing Golden Titan Rail-Cannon Beam!
      const beamGeo = new THREE.CylinderGeometry(0.95, 0.95, 18, 10);
      beamGeo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: mainCol, blending: THREE.AdditiveBlending }));
      m.position.set(player.x, player.y, -10);
      scene.add(m);
      playerShots.push({ mesh: m, vx: 0, vy: 0, vz: -220, damage: Math.round(baseDmg * 1.45), homing: false, pierce: true, splash: 9, color: mainCol });
    } else if (type === 'missiles' || type === 'lucky7') {
      // RAKESHA (5 Prism Cyclone Missiles) / BABY GOD LUCKY #7 (7 Crown Star Missiles!)
      const count = type === 'lucky7' ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const ang = (i - (count - 1) / 2) * 0.24;
        const m = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.95, 0),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? mainCol : accCol, blending: THREE.AdditiveBlending })
        );
        m.position.set(player.x + Math.sin(ang) * 3.5, player.y + Math.cos(ang) * 1.4, -3);
        scene.add(m);
        playerShots.push({
          mesh: m,
          vx: Math.sin(ang) * 34,
          vy: (Math.abs(ang) * 10) - 2,
          vz: -145,
          damage: Math.round(baseDmg * 0.55),
          homing: true,
          splash: 6,
          color: mainCol
        });
      }
    } else if (type === 'cluster') {
      // THE GODDESS TT: Giant Violet-Silver Star-Bomb that bursts into 6 homing star-lightning bolts on hit!
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.65, 0),
        new THREE.MeshBasicMaterial({ color: mainCol, blending: THREE.AdditiveBlending })
      );
      m.position.set(player.x, player.y, -4);
      scene.add(m);
      playerShots.push({ mesh: m, vx: 0, vy: 0, vz: -148, damage: Math.round(baseDmg * 1.15), homing: true, cluster: true, splash: 11, color: mainCol });
    } else if (type === 'freeze') {
      // KID ICE GOD ELI: Giant Cryo-Freeze Shock-Lance + Freezes/Slows all enemies & enemy lasers!
      player.freezeTimer = 2.8;
      const spearGeo = new THREE.ConeGeometry(1.3, 12, 6);
      spearGeo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(spearGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, blending: THREE.AdditiveBlending }));
      m.position.set(player.x, player.y, -8);
      scene.add(m);
      playerShots.push({ mesh: m, vx: 0, vy: 0, vz: -210, damage: Math.round(baseDmg * 1.35), homing: false, pierce: true, splash: 12, color: 0x38bdf8 });
    } else {
      // SUPER GOD ELIAS: Triple Violet Star-Fire Meteor Cannon (huge splash detonations!)
      [-1, 0, 1].forEach(side => {
        const m = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.35, 0),
          new THREE.MeshBasicMaterial({ color: side === 0 ? accCol : mainCol, blending: THREE.AdditiveBlending })
        );
        m.position.set(player.x + side * 2.8, player.y, -4);
        scene.add(m);
        playerShots.push({ mesh: m, vx: side * 8, vy: 0, vz: -158, damage: Math.round(baseDmg * 0.85), homing: false, splash: 12, color: mainCol });
      });
    }
    updateHudLive();
  }

  // Barrel-Roll 360° Dodge + Enemy Shot Reflection!
  function triggerDodge(){
    if (mode !== 'playing' || player.dodgeCd > 0) return;
    player.dodgeTimer = 0.55;
    player.dodgeCd = Math.max(0.75, 1.35 - (save.upgrades.turbo - 1) * 0.14);
    player.invulnTimer = Math.max(player.invulnTimer, 0.62);
    SFX.dodge();

    // Reflect nearby enemy shots right back at enemies/boss!
    let reflected = 0;
    for (let i = enemyShots.length - 1; i >= 0; i--) {
      const s = enemyShots[i];
      const dist = s.mesh.position.distanceTo(heroRig.position);
      if (dist < 11) {
        s.mesh.material.color.setHex(0xffd700);
        scene.remove(s.mesh);
        enemyShots.splice(i, 1);

        const rm = new THREE.Mesh(sharedGeo.orb, new THREE.MeshBasicMaterial({ color: 0xffd700 }));
        rm.position.copy(s.mesh.position);
        scene.add(rm);
        playerShots.push({
          mesh: rm, vx: 0, vy: 0, vz: -210, damage: 75, homing: true, color: 0xffd700
        });
        reflected++;
      }
    }
    if (reflected > 0) {
      SFX.reflect();
      addScore(350 * reflected);
      showBanner('COUNTER REFLECT x' + reflected + '!', '#ffd700');
    }
  }

  // Ultimate Movie Supernova!
  function triggerNova(){
    if (mode !== 'playing' || player.nova < 100) return;
    player.nova = 0;
    player.invulnTimer = 2.6;
    updateHudAll();

    const executeBlast = () => {
      mode = 'playing';
      SFX.nova();
      SFX.heroSpeak(currentHero.id);
      screenShake = 1.4;
      showBanner(currentHero.novaName + '!!', currentHero.colorHex);

      // Expanding 3D Supernova Shockwave Sphere
      const stats = calcHeroStats(currentHero);
      const waveMat = new THREE.MeshBasicMaterial({
        color: stats.isGold ? 0xffd700 : currentHero.colorInt,
        transparent: true,
        opacity: 0.78,
        wireframe: false,
        blending: THREE.AdditiveBlending
      });
      const waveMesh = new THREE.Mesh(sharedGeo.novaSphere, waveMat);
      waveMesh.position.set(player.x, player.y, -4);
      scene.add(waveMesh);
      novaWaves.push({ mesh: waveMesh, radius: 2, maxRadius: 120 });

      // Obliterate all enemy shots & drones!
      enemyShots.forEach(s => scene.remove(s.mesh));
      enemyShots.length = 0;

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        spawnExplosion(e.mesh.position.x, e.mesh.position.y, e.mesh.position.z, currentHero.colorInt, 16, 30);
        spawnCoin(e.mesh.position.x, e.mesh.position.y, e.mesh.position.z);
        addScore(300);
        scene.remove(e.mesh);
        enemies.splice(i, 1);
      }

      // Massive damage to active 3D Boss!
      if (activeBoss) {
        const novaDmg = Math.round(280 * stats.novaMult * (stats.isGold ? 1.35 : 1));
        damageBoss(novaDmg);
        spawnExplosion(activeBoss.mesh.position.x, activeBoss.mesh.position.y, activeBoss.mesh.position.z, currentHero.colorInt, 28, 38);
      }
    };

    // Play the Hero's Real Animated Movie Rage Scene!
    playCutscene(currentHero.rageVideo, currentHero.name, currentHero.novaName, 2.7, executeBlast);
  }

  // Mid-Flight Hero Swap!
  function swapHero(heroIdOrNext){
    if (mode !== 'playing') return;
    const unlocked = save.unlockedHeroes;
    if (unlocked.length <= 1) return;
    let nextId = heroIdOrNext;
    if (!nextId) {
      const idx = unlocked.indexOf(currentHero.id);
      nextId = unlocked[(idx + 1) % unlocked.length];
    }
    if (!unlocked.includes(nextId)) {
      const lockedHero = DATA.getHero(nextId);
      showBanner('🔒 UNLOCK ' + lockedHero.name + ' IN SHOP (' + lockedHero.unlockCost + ' COINS)!', '#ffd54f');
      return;
    }
    if (nextId === currentHero.id) return;

    const oldRatio = player.hp / player.maxHp;
    save.selectedHero = nextId;
    DATA.writeSave(save);
    const nextHero = DATA.getHero(nextId);
    const stats = calcHeroStats(nextHero);
    player.maxHp = stats.maxHp;
    player.hp = Math.max(10, Math.round(stats.maxHp * oldRatio));
    mountHeroRig(nextHero);
    if (coopActive && window.SKY_NET) {
      window.SKY_NET.send({ type: 'hero', heroId: nextHero.id, isGold: save.goldenHeroes.includes(nextHero.id) });
    }
    spawnExplosion(player.x, player.y, 0, nextHero.colorInt, 14, 22);
    SFX.swap();
    SFX.heroSpeak(nextHero.id);
    showBanner('TAG IN: ' + nextHero.name + '!', nextHero.colorHex);
    updateHudAll();
  }

  // Spawn 3D Shadow Drone / Interceptor / Laser Gate
  function spawnEnemy(){
    const roll = Math.random();
    if (roll < 0.22) {
      // Sweeping 3D Crimson Laser Gate between Chicago buildings!
      const high = Math.random() > 0.5;
      const g = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(44, 1.4, 1.4),
        new THREE.MeshBasicMaterial({ color: 0xff1e56 })
      );
      g.add(beam);
      [-22, 22].forEach(ox => {
        const node = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.9, 0),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xff1e56, emissiveIntensity: 0.6 })
        );
        node.position.x = ox;
        g.add(node);
      });
      const yPos = high ? 6.5 : -4.2;
      g.position.set(0, yPos, -240);
      scene.add(g);
      enemies.push({
        type: 'gate', mesh: g, hp: 9999, maxHp: 9999,
        vx: 0, vy: 0, vz: currentMission.speed * 1.05,
        fireCd: 999, score: 0
      });
      return;
    }

    // 3D Shadow Armada Drone Fighter!
    const isElite = Math.random() < 0.38;
    const g = new THREE.Group();
    const col = isElite ? 0xff3b5c : currentMission.boss.glow;
    const body = new THREE.Mesh(
      sharedGeo.droneCore,
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 })
    );
    const wing = new THREE.Mesh(
      sharedGeo.droneWing,
      new THREE.MeshBasicMaterial({ color: col })
    );
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    eye.position.z = 1.4;
    g.add(body, wing, eye);
    if (isElite) g.scale.set(1.35, 1.35, 1.35);

    const sx = (Math.random() - 0.5) * 32;
    const sy = -3 + Math.random() * 14;
    g.position.set(sx, sy, -225);
    scene.add(g);

    const hpScale = 1 + (currentMission.id - 1) * 0.35 + bossDefeatedCount * 0.28;
    const hp = Math.round((isElite ? 105 : 52) * hpScale);
    enemies.push({
      type: isElite ? 'elite' : 'drone',
      mesh: g,
      hp, maxHp: hp,
      baseX: sx, baseY: sy,
      phase: Math.random() * Math.PI * 2,
      vz: currentMission.speed * (isElite ? 0.68 : 0.88),
      fireCd: 0.85 + Math.random() * 0.95,
      score: isElite ? 450 : 200,
      color: col
    });
  }

  // Spawn an Articulated 3D Walking Shadow Robot patrolling Chicago streets below (max 2 at once!)
  function spawnWalkingRobot(){
    const currentRobots = enemies.filter(e => e.type === 'robot').length;
    if (currentRobots >= 2) return;
    const g = WORLD.buildStreetRobot(currentMission.boss.glow);
    const laneX = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 10);
    g.position.set(laneX, -19, -220);
    scene.add(g);
    const hp = Math.round(165 * (1 + (currentMission.id - 1) * 0.3));
    enemies.push({
      type: 'robot',
      mesh: g,
      hp, maxHp: hp,
      baseX: laneX,
      baseY: -19,
      walkPhase: Math.random() * Math.PI * 2,
      vz: currentMission.speed * 0.72,
      fireCd: 1.45 + Math.random() * 0.85,
      score: 650,
      color: currentMission.boss.glow
    });
  }

  function spawnBoostRing(){
    const m = new THREE.Mesh(
      sharedGeo.ring,
      new THREE.MeshBasicMaterial({ color: 0xffd54f })
    );
    const x = (Math.random() - 0.5) * 26;
    const y = -3 + Math.random() * 13;
    m.position.set(x, y, -250);
    scene.add(m);
    rings.push({ mesh: m, passed: false });
  }

  function spawnCoin(x, y, z, isHeal=false){
    const m = isHeal
      ? new THREE.Mesh(sharedGeo.heal, new THREE.MeshBasicMaterial({ color: 0x22c55e }))
      : new THREE.Mesh(sharedGeo.coin, new THREE.MeshBasicMaterial({ color: 0xffd700 }));
    m.position.set(x, y, z);
    scene.add(m);
    coins.push({ mesh: m, isHeal });
  }

  function spawnCoinLine(){
    const x = (Math.random() - 0.5) * 26;
    const y = -3 + Math.random() * 13;
    const dropHeal = (player.hp < player.maxHp * 0.65 && Math.random() < 0.35);
    if (dropHeal) {
      spawnCoin(x, y, -225, true);
      return;
    }
    for (let i = 0; i < 5; i++) {
      spawnCoin(x + Math.sin(i * 0.6) * 2.5, y, -210 - i * 11, false);
    }
  }

  // Launch Colossal 3D Spaceship Boss Battle + Pre-Fight Villain Talking Scene!
  function triggerBossBattle(){
    bossActive = true;
    SFX.siren();
    const bData = currentMission.boss;
    const hpMult = currentMission.endless ? (1 + bossDefeatedCount * 0.45) : 1;

    const launchBoss = () => {
      mode = 'playing';
      SFX.startMusic(true);

      const mesh = WORLD.buildBossMesh(bData);
      mesh.position.set(0, 14, -220);
      scene.add(mesh);

      const introText = bData.introLine || ('PREPARE FOR BATTLE, HEROES OF CHICAGO!');
      const isFemale = (bData.pilot || '').toLowerCase().includes('empress');

      activeBoss = {
        data: bData,
        mesh,
        hp: Math.round(bData.hp * hpMult),
        maxHp: Math.round(bData.hp * hpMult),
        t: 0,
        introTimer: 4.8, // 4.8-second cinematic arrival + boss talking before weapons open fire!
        fireTimer: 1.1,
        escortTimer: 6.5,
        hitFlash: 0,
        phase: 1,
        phase2: false,
        phase3: false
      };

      document.getElementById('bossPortrait').src = WORLD.resolveAssetUrl(bData.portrait);
      document.getElementById('bossName').textContent = bData.name + ' — PHASE 1/3';
      document.getElementById('bossBarFill').style.width = '100%';
      document.getElementById('bossBarWrap').classList.remove('hidden');

      // Show Villain Pre-Fight Talking Comms & Speak Out Loud!
      document.getElementById('bossDefeatPortrait').src = WORLD.resolveAssetUrl(bData.portrait);
      document.getElementById('bossDefeatName').textContent = '📡 INCOMING TRANSMISSION — ' + (bData.pilot || bData.name).toUpperCase();
      document.getElementById('bossDefeatQuote').textContent = '"' + introText + '"';
      document.getElementById('bossDefeatComms').classList.remove('hidden');
      SFX.bossSpeak(introText, isFemale);
      showBanner('🛸 WARSHIP DETECTED: ' + bData.name + '!', '#ff3b5c');
    };

    playCutscene(bData.video, 'WARNING: BOSS WARSHIP APPROACHING!', bData.name + ' (' + bData.pilot + ')', 3.6, launchBoss);
  }

  function damageBoss(dmg, fromRemote=false){
    if (!activeBoss || bossDying) return;
    if (activeBoss.introTimer > 0) return; // Protected during pre-fight talking entrance!
    activeBoss.hp -= dmg;
    if (!fromRemote && coopActive && window.SKY_NET) {
      window.SKY_NET.send({ type: 'bossDmg', dmg });
    }
    activeBoss.hitFlash = 0.08;
    const pct = Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100);
    document.getElementById('bossBarFill').style.width = pct + '%';

    // 3-PHASE EXTENDED BOSS BATTLE PROGRESSION!
    if (!activeBoss.phase2 && activeBoss.hp < activeBoss.maxHp * 0.66) {
      activeBoss.phase2 = true;
      activeBoss.phase = 2;
      document.getElementById('bossName').textContent = activeBoss.data.name + ' — PHASE 2/3 (OVERDRIVE)';
      showBanner('⚡ ' + activeBoss.data.name + ' — PHASE 2 OVERDRIVE!', '#ff9900');
      SFX.siren();
    }
    if (!activeBoss.phase3 && activeBoss.hp < activeBoss.maxHp * 0.33) {
      activeBoss.phase3 = true;
      activeBoss.phase = 3;
      document.getElementById('bossName').textContent = activeBoss.data.name + ' — PHASE 3/3 (FINAL FURY!)';
      const p3 = activeBoss.data.phase3Line || 'FULL REACTOR POWER! DESTROY THEM ALL!';
      const isFemale = (activeBoss.data.pilot || '').toLowerCase().includes('empress');
      document.getElementById('bossDefeatPortrait').src = WORLD.resolveAssetUrl(activeBoss.data.portrait);
      document.getElementById('bossDefeatName').textContent = '🔥 FINAL PHASE — ' + (activeBoss.data.pilot || activeBoss.data.name).toUpperCase();
      document.getElementById('bossDefeatQuote').textContent = '"' + p3 + '"';
      document.getElementById('bossDefeatComms').classList.remove('hidden');
      SFX.bossSpeak(p3, isFemale);
      setTimeout(() => {
        if (!bossDying && (!activeBoss || activeBoss.introTimer <= 0)) {
          document.getElementById('bossDefeatComms').classList.add('hidden');
        }
      }, 3200);
      showBanner('🔥 FINAL PHASE! FULL WARSHIP BARRAGE!', '#ff1e56');
      SFX.siren();
    }

    if (activeBoss.hp <= 0) {
      startBossDestructionScene(activeBoss);
      activeBoss = null;
    }
  }

  // EPIC 4.2-Second Slow-Motion Boss Blow-Up + Villain Screaming "NOOOOO!!" Scene!
  function startBossDestructionScene(boss){
    // Clear enemy bullets so the hero watches safely in victory!
    enemyShots.forEach(s => scene.remove(s.mesh));
    enemyShots.length = 0;
    player.invulnTimer = 5.0;

    const line = boss.data.defeatLine || 'NOOOOO!! IMPOSSIBLE!!';
    const isFemale = (boss.data.pilot || '').toLowerCase().includes('empress');

    document.getElementById('bossBarFill').style.width = '0%';
    document.getElementById('bossDefeatPortrait').src = WORLD.resolveAssetUrl(boss.data.portrait);
    document.getElementById('bossDefeatName').textContent = (boss.data.pilot || boss.data.name).toUpperCase() + ' — REACTOR MELTDOWN!';
    document.getElementById('bossDefeatQuote').textContent = '"' + line + '"';
    document.getElementById('bossDefeatComms').classList.remove('hidden');

    SFX.stopMusic();
    SFX.explode(true);
    SFX.bossSpeak(line, isFemale);
    screenShake = 1.6;

    bossDying = {
      data: boss.data,
      mesh: boss.mesh,
      timer: 0,
      nextBoom: 0.14,
      finalBlown: false
    };
  }

  function updateBossDestructionScene(dt){
    if (!bossDying) return;
    bossDying.timer += dt;
    const bm = bossDying.mesh;

    if (!bossDying.finalBlown && bm) {
      // Boss violently shakes, tilts, sparks, and spirals downward while exploding!
      const t = bossDying.timer;
      bm.position.x += Math.sin(t * 52) * 0.55;
      bm.position.y += Math.cos(t * 46) * 0.35 - dt * 1.6;
      bm.rotation.z += dt * (0.9 + t * 0.7);
      bm.rotation.x += dt * 0.45;
      if (bm.userData && bm.userData.hullMat) {
        const flashOn = Math.floor(t * 16) % 2 === 0;
        bm.userData.hullMat.emissive.setHex(flashOn ? 0xff4500 : 0xffffff);
        bm.userData.hullMat.emissiveIntensity = flashOn ? 0.95 : 0.65;
      }

      // Chain-reaction fireballs tearing across the boss ship!
      bossDying.nextBoom -= dt;
      if (bossDying.nextBoom <= 0) {
        const ox = (Math.random() - 0.5) * 20;
        const oy = (Math.random() - 0.5) * 10;
        const oz = (Math.random() - 0.5) * 10;
        const col = Math.random() > 0.45 ? 0xff5500 : (Math.random() > 0.5 ? 0xffd700 : bossDying.data.glow);
        spawnExplosion(bm.position.x + ox, bm.position.y + oy, bm.position.z + oz, col, 22, 36);
        SFX.explode(Math.random() > 0.45);
        screenShake = Math.max(screenShake, 1.15);
        bossDying.nextBoom = Math.max(0.11, 0.34 - t * 0.07);
      }

      // CLIMAX AT 3.1s: MASSIVE SUPERNOVA SHATTER + FLAMING 3D DEBRIS + WHITE FLASH!
      if (t >= 3.1) {
        bossDying.finalBlown = true;
        const bx = bm.position.x, by = bm.position.y, bz = bm.position.z;
        SFX.megaBoom();
        screenShake = 2.6;

        // Blinding white flash
        const wf = document.getElementById('whiteFlash');
        if (wf) {
          wf.style.opacity = '0.88';
          setTimeout(() => { wf.style.opacity = '0'; }, 180);
        }

        // Giant expanding 3D orange-gold fireball shockwave sphere!
        const waveMat = new THREE.MeshBasicMaterial({
          color: 0xff7b00,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending
        });
        const waveMesh = new THREE.Mesh(sharedGeo.novaSphere, waveMat);
        waveMesh.position.set(bx, by, bz);
        scene.add(waveMesh);
        novaWaves.push({ mesh: waveMesh, radius: 4, maxRadius: 115 });

        // Massive layered fireball & flaming debris explosion!
        spawnExplosion(bx, by, bz, 0xff4500, 48, 52);
        spawnExplosion(bx, by, bz, 0xffd700, 36, 42);
        spawnExplosion(bx, by, bz, bossDying.data.glow, 28, 46);

        // Shattered 3D ship hull debris chunks flying outward!
        for (let k = 0; k < 18; k++) {
          const chunk = new THREE.Mesh(
            new THREE.BoxGeometry(1.4 + Math.random() * 2.4, 0.9 + Math.random() * 1.6, 1.2 + Math.random() * 2.0),
            new THREE.MeshStandardMaterial({ color: bossDying.data.color, emissive: 0xff5500, emissiveIntensity: 0.75, metalness: 0.8 })
          );
          chunk.position.set(bx, by, bz);
          scene.add(chunk);
          const a = (k / 18) * Math.PI * 2;
          particles.push({
            mesh: chunk,
            vx: Math.cos(a) * (24 + Math.random() * 34),
            vy: (Math.random() - 0.35) * 38,
            vz: (Math.random() - 0.5) * 40 + 18,
            life: 1.35,
            maxLife: 1.35
          });
        }

        scene.remove(bm);
        bossDying.mesh = null;
        document.getElementById('bossBarWrap').classList.add('hidden');
        showBanner('💥 ' + bossDying.data.name + ' OBLITERATED! 💥', '#ffd700');
      }
    }

    // Finish scene at 4.35 seconds and proceed to Victory / Endless continuation!
    if (bossDying.timer >= 4.35) {
      document.getElementById('bossDefeatComms').classList.add('hidden');
      bossDying = null;
      bossActive = false;
      bossDefeatedCount++;
      addScore(4000);
      runCoins += 160;

      if (currentMission.endless) {
        endlessBossTimer = 46;
        SFX.startMusic(false);
        showBanner('BOSS DESTROYED! +160 COINS — KEEP FLYING!', '#ffd54f');
        updateHudAll();
      } else {
        completeMission();
      }
    }
  }

  function addScore(pts){
    runScore += Math.round(pts * combo);
  }

  function hurtPlayer(dmg){
    if (player.invulnTimer > 0 || player.dodgeTimer > 0) return;
    player.hp -= dmg;
    player.invulnTimer = 0.72;
    combo = 1;
    screenShake = 0.9;
    SFX.damage();
    spawnExplosion(player.x, player.y, 0, 0xff3b5c, 12, 20);
    updateHudAll();

    if (player.hp <= 0) {
      lives--;
      SFX.explode(true);
      spawnExplosion(player.x, player.y, 0, 0xff5500, 26, 32);

      if (lives > 0) {
        // Still have lives left (3 lives total!) — auto-respawn right in the fight!
        player.hp = player.maxHp;
        player.invulnTimer = 2.6;
        enemyShots.forEach(s => scene.remove(s.mesh));
        enemyShots.length = 0;
        showBanner(lives === 1 ? '⚠️ FINAL LIFE! STAY SHARP!' : '💥 LIFE LOST! ' + lives + ' LIVES LEFT!', '#ff5500');
        updateHudAll();
      } else {
        // Died 3 times -> Offer Coin Revive right where they fell (saves progress!)
        player.hp = 0;
        updateHudAll();
        openRevivePrompt();
      }
    }
  }

  function getReviveCost(){
    return revivesUsed === 0 ? 300 : (revivesUsed === 1 ? 500 : 800);
  }

  function openRevivePrompt(){
    SFX.stopMusic();
    mode = 'revive';
    // Bank run coins into saved wallet immediately so progress is NEVER lost!
    if (runCoins > 0) {
      save.coins += runCoins;
      runCoins = 0;
      DATA.writeSave(save);
    }
    const cost = getReviveCost();
    document.getElementById('revScore').textContent = runScore.toLocaleString();
    document.getElementById('revWallet').textContent = save.coins.toLocaleString() + ' 🪙';
    document.getElementById('revCost').textContent = cost.toLocaleString() + ' 🪙';
    const btn = document.getElementById('btnReviveCoins');
    btn.disabled = save.coins < cost;
    btn.textContent = save.coins >= cost
      ? ('🪙 REVIVE WITH ' + cost.toLocaleString() + ' COINS (+3 LIVES)')
      : ('🪙 NEED ' + cost.toLocaleString() + ' COINS TO REVIVE');
    document.getElementById('reviveScreen').classList.remove('hidden');
  }

  function performCoinRevive(){
    const cost = getReviveCost();
    if (save.coins < cost) return;
    save.coins -= cost;
    revivesUsed++;
    lives = 3;
    player.hp = player.maxHp;
    player.invulnTimer = 3.2;
    player.secondaryEnergy = 100;
    DATA.writeSave(save); // Save progress immediately!

    // Clear enemy bullets so revive is 100% fair!
    enemyShots.forEach(s => scene.remove(s.mesh));
    enemyShots.length = 0;

    document.getElementById('reviveScreen').classList.add('hidden');
    mode = 'playing';
    SFX.shopBuy();
    SFX.startMusic(bossActive);
    spawnExplosion(player.x, player.y, 0, 0xffd700, 24, 30);
    showBanner('⚡ REVIVED! +3 FRESH LIVES & PROGRESS SAVED!', '#ffd700');
    updateHudAll();
  }

  function completeMission(){
    SFX.stopMusic();
    SFX.victory();

    // Calculate stars & payouts
    let stars = 1;
    if (runScore >= currentMission.starScores[1]) stars = 2;
    if (runScore >= currentMission.starScores[2]) stars = 3;
    const totalCoinsEarned = runCoins + currentMission.rewardCoins + stars * 60;

    save.coins += totalCoinsEarned;
    save.unlockedMission = Math.max(save.unlockedMission, Math.min(5, currentMission.id + 1));
    save.missionStars[currentMission.id] = Math.max(save.missionStars[currentMission.id] || 0, stars);
    save.bestScores[currentMission.id] = Math.max(save.bestScores[currentMission.id] || 0, runScore);
    DATA.writeSave(save);

    const showWinModal = () => {
      mode = 'victory';
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('vicTitle').textContent = currentMission.id === 5
        ? 'CHICAGO SAVED! FIVE RELICS TRIUMPH!'
        : currentMission.name + ' CLEARED!';
      document.getElementById('vicStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      document.getElementById('vicScore').textContent = runScore.toLocaleString();
      document.getElementById('vicCoins').textContent = '+' + totalCoinsEarned + ' Coins';
      document.getElementById('vicNextBtn').style.display = currentMission.id < 5 ? 'inline-flex' : 'none';
      const vInp = document.getElementById('vicInitials');
      const vMsg = document.getElementById('vicSavedMsg');
      if (vInp) { vInp.value = save.lastInitials || 'KNG'; vInp.disabled = false; }
      if (vMsg) { vMsg.classList.add('hidden'); vMsg.textContent = ''; }
      document.getElementById('vicSaveScoreBtn').disabled = false;
      document.getElementById('victoryScreen').classList.remove('hidden');
    };

    if (currentMission.winVideo) {
      const winTitle = currentMission.id === 5 ? 'CHICAGO IS SAVED! FIVE RELICS TRIUMPH!' : (currentMission.name + ' — VICTORY SCENE!');
      playCutscene(currentMission.winVideo, winTitle, 'Gods, Goddesses & Kings — Animated Movie Scene', 5.8, showWinModal);
    } else {
      showWinModal();
    }
  }

  function endGameOver(){
    SFX.stopMusic();
    SFX.explode(true);
    mode = 'gameover';

    const earned = Math.max(40, runCoins);
    save.coins += earned;
    runCoins = 0;
    if (currentMission.endless) {
      save.endlessBest = Math.max(save.endlessBest || 0, runScore);
    } else {
      save.bestScores[currentMission.id] = Math.max(save.bestScores[currentMission.id] || 0, runScore);
    }
    DATA.writeSave(save);

    document.getElementById('reviveScreen').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('goScore').textContent = runScore.toLocaleString();
    document.getElementById('goCoins').textContent = '+' + earned + ' Coins Saved';
    const gInp = document.getElementById('goInitials');
    const gMsg = document.getElementById('goSavedMsg');
    if (gInp) { gInp.value = save.lastInitials || 'KNG'; gInp.disabled = false; }
    if (gMsg) { gMsg.classList.add('hidden'); gMsg.textContent = ''; }
    document.getElementById('goSaveScoreBtn').disabled = false;
    document.getElementById('gameOverScreen').classList.remove('hidden');
  }

  function submitRunHighScore(inputId, msgId, btnId){
    if (scoreSubmittedThisRun) return;
    const inp = document.getElementById(inputId);
    const msg = document.getElementById(msgId);
    const btn = document.getElementById(btnId);
    const prevTop = (save.highScores && save.highScores.length > 0) ? save.highScores[0].score : 0;
    const isNewWinner = runScore > prevTop;
    const clean = DATA.addHighScore(save, inp ? inp.value : 'AAA', runScore, currentHero.id, currentMission.code);
    scoreSubmittedThisRun = true;
    if (inp) { inp.value = clean; inp.disabled = true; }
    if (btn) btn.disabled = true;
    if (msg) {
      msg.style.color = isNewWinner ? '#ffd700' : '#86efac';
      msg.textContent = isNewWinner
        ? ('👑 NEW #1 LEADERBOARD WINNER! "' + clean + '" TAKES THE CROWN WITH ' + runScore.toLocaleString() + ' PTS!!')
        : ('★ SAVED TO HIGH SCORES AS "' + clean + '"!');
      msg.classList.remove('hidden');
    }
    if (isNewWinner) {
      SFX.victory();
      SFX.announcerSpeak('New number one leaderboard champion!');
    } else SFX.shopBuy();
  }

  // Main 60 FPS Simulation & 3D Render Loop
  function tick(){
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // 1. Live 3D Chicago Flyover even on Title Menu! (Smooth heroic cruise speed)
    const activeSpeed = mode === 'playing'
      ? currentMission.speed * (player.boosting ? 1.58 : 1.0)
      : 32;

    if (worldCtrl && mode !== 'paused' && mode !== 'cutscene' && mode !== 'revive') {
      worldCtrl.update(dt, activeSpeed);
    }

    if (mode === 'menu' || mode === 'victory' || mode === 'gameover') {
      if (heroRig) {
        heroRig.position.x = Math.sin(t * 0.9) * 5.2;
        heroRig.position.y = 2.0 + Math.cos(t * 1.4) * 1.6;
        heroRig.rotation.z = -Math.cos(t * 0.9) * 0.25;
        animateHeroRig(dt, t);
      }
      camera.position.x += (Math.sin(t * 0.45) * 4 - camera.position.x) * dt * 2;
      camera.position.y += (5.8 + Math.cos(t * 0.6) * 0.9 - camera.position.y) * dt * 2;
      camera.fov += (62 - camera.fov) * dt * 4;
      camera.updateProjectionMatrix();
      camera.lookAt(0, 2.2, -55);
      renderer.render(scene, camera);
      return;
    }

    if (mode !== 'playing') {
      renderer.render(scene, camera);
      return;
    }

    // 2. Player Flight Controls (WASD/Arrows + Mouse/Touch seamlessly blended!)
    const moveSpd = 25 * currentHero.speed;
    let kx = 0, ky = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) kx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) kx += 1;
    if (keys['ArrowUp'] || keys['KeyW']) ky += 1;
    if (keys['ArrowDown'] || keys['KeyS']) ky -= 1;

    if (kx !== 0 || ky !== 0) {
      pointerSteerActive = false;
      player.targetX = clamp(player.x + kx * moveSpd * dt * 1.9, -19.5, 19.5);
      player.targetY = clamp(player.y + ky * moveSpd * dt * 1.9, -8.5, 13.5);
    }

    const oldX = player.x;
    const oldY = player.y;
    const lerpRate = pointerSteerActive ? 11.5 : 13;
    player.x += (player.targetX - player.x) * Math.min(1, dt * lerpRate);
    player.y += (player.targetY - player.y) * Math.min(1, dt * lerpRate);
    player.vx = (player.x - oldX) / Math.max(dt, 0.001);
    player.vy = (player.y - oldY) / Math.max(dt, 0.001);

    // Boost logic
    const wantsBoost = !!(keys['KeyB'] || keys['ShiftLeft'] || keys['ShiftRight'] || player._touchBoost);
    if (wantsBoost && player.boostEnergy > 8) {
      if (!player.boosting) SFX.boost();
      player.boosting = true;
      player.boostEnergy = Math.max(0, player.boostEnergy - dt * (34 - (save.upgrades.turbo - 1) * 3.5));
    } else {
      player.boosting = false;
      player.boostEnergy = Math.min(100, player.boostEnergy + dt * (18 + (save.upgrades.turbo - 1) * 3));
    }

    // Armor Passive Shield Regen (Lv 2+)
    if (save.upgrades.armor >= 2 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + dt * (save.upgrades.armor - 1) * 0.85);
    }

    // Timers & Secondary Weapon Recharge (scales faster with Weapon upgrades!)
    const secChargeRate = 17 + (save.upgrades.weapon - 1) * 3.0;
    player.secondaryEnergy = Math.min(100, player.secondaryEnergy + dt * secChargeRate);
    if (player.freezeTimer > 0) player.freezeTimer = Math.max(0, player.freezeTimer - dt);
    if (player.frontGlanceTimer > 0) player.frontGlanceTimer = Math.max(0, player.frontGlanceTimer - dt);
    if (player.dodgeTimer > 0) {
      player.dodgeTimer -= dt;
      player.rollAngle += dt * Math.PI * 6.5;
    } else {
      player.rollAngle *= 0.8;
    }
    if (player.dodgeCd > 0) player.dodgeCd = Math.max(0, player.dodgeCd - dt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.specialPoseTimer > 0) player.specialPoseTimer = Math.max(0, player.specialPoseTimer - dt);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    // Apply 3D Hero Position & Dramatic Banking Roll
    heroRig.position.set(player.x, player.y, 0);
    const targetBank = clamp(-player.vx * 0.016, -0.52, 0.52);
    const targetPitch = clamp(player.vy * 0.012, -0.35, 0.35);
    player.bankAngle += (targetBank - player.bankAngle) * Math.min(1, dt * 10);
    player.pitchAngle += (targetPitch - player.pitchAngle) * Math.min(1, dt * 10);
    heroRig.rotation.z = player.bankAngle + player.rollAngle;
    heroRig.rotation.x = player.pitchAngle;
    animateHeroRig(dt, t);

    // Dynamic 3D Chase Camera + Boost FOV Warp + Explosion Shake
    const targetFov = player.boosting ? 77 : 62;
    camera.fov += (targetFov - camera.fov) * dt * 6;
    camera.updateProjectionMatrix();
    let shakeX = 0, shakeY = 0;
    if (screenShake > 0) {
      shakeX = (Math.random() - 0.5) * screenShake * 1.4;
      shakeY = (Math.random() - 0.5) * screenShake * 1.4;
      screenShake = Math.max(0, screenShake - dt * 2.8);
    }
    camera.position.x += (player.x * 0.52 + shakeX - camera.position.x) * dt * 6;
    camera.position.y += (player.y * 0.45 + 4.4 + shakeY - camera.position.y) * dt * 6;
    camera.rotation.z = -player.bankAngle * 0.14;
    camera.lookAt(player.x * 0.35, player.y * 0.3 + 1.2, -55);

    // 3. Auto-Fire / Rapid Fire
    player.fireTimer -= dt;
    if ((autoFire || firingHeld) && player.fireTimer <= 0) {
      fireHeroWeapons();
      player.fireTimer = currentHero.fireRate * (firingHeld ? 0.85 : 1.0);
    }

    // 4. Mission Progress & Spawning
    missionElapsed += dt;
    if (!bossActive) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        spawnTimer = currentMission.enemyRate * (0.85 + Math.random() * 0.55);
      }
      robotTimer -= dt;
      if (robotTimer <= 0) {
        spawnWalkingRobot();
        robotTimer = 7.5 + Math.random() * 3.5; // Occasional walking street robots (not too many!)
      }
      ringTimer -= dt;
      if (ringTimer <= 0) {
        spawnBoostRing();
        ringTimer = 5.4 + Math.random() * 2.4;
      }
      coinClusterTimer -= dt;
      if (coinClusterTimer <= 0) {
        spawnCoinLine();
        coinClusterTimer = 3.8 + Math.random() * 1.8;
      }

      if (!currentMission.endless && missionElapsed >= currentMission.durationSec) {
        triggerBossBattle();
      } else if (currentMission.endless) {
        endlessBossTimer -= dt;
        if (endlessBossTimer <= 0) triggerBossBattle();
      }
    }

    // 5. Update Player Shots (including Homing Bolts!)
    for (let i = playerShots.length - 1; i >= 0; i--) {
      const s = playerShots[i];
      if (s.homing) {
        let tgt = activeBoss ? activeBoss.mesh.position : null;
        if (!tgt && enemies.length > 0) {
          let bestD = 9999;
          for (const e of enemies) {
            if (e.type === 'gate' || e.mesh.position.z > 2) continue;
            const d = e.mesh.position.distanceTo(s.mesh.position);
            if (d < bestD) { bestD = d; tgt = e.mesh.position; }
          }
        }
        if (tgt) {
          s.vx += clamp((tgt.x - s.mesh.position.x) * 6, -45, 45) * dt;
          s.vy += clamp((tgt.y - s.mesh.position.y) * 6, -45, 45) * dt;
        }
      }
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;

      let hit = false;
      // Check Boss collision
      if (activeBoss && s.mesh.position.z < activeBoss.mesh.position.z + 11 && s.mesh.position.z > activeBoss.mesh.position.z - 14) {
        const dx = s.mesh.position.x - activeBoss.mesh.position.x;
        const dy = s.mesh.position.y - activeBoss.mesh.position.y;
        if (dx * dx + dy * dy < 145) {
          hit = true;
          damageBoss(s.damage);
          addScore(30);
          player.nova = Math.min(100, player.nova + 0.85 * (1 + (save.upgrades.nova - 1) * 0.18));
          SFX.hit();
          spawnExplosion(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, s.color, 4, 15);
        }
      }

      // Check Enemy Drones & Walking Street Robots collision
      if (!hit) {
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (e.type === 'gate') continue;
          const hitCenter = e.type === 'robot'
            ? new THREE.Vector3(e.mesh.position.x, e.mesh.position.y + 7.2, e.mesh.position.z)
            : e.mesh.position;
          const hitRad = e.type === 'robot' ? 6.5 : (e.type === 'elite' ? 4.8 : 3.6);
          const dist = s.mesh.position.distanceTo(hitCenter);
          if (dist < hitRad) {
            hit = true;
            e.hp -= s.damage;
            SFX.hit();
            spawnExplosion(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, s.color, 5, 16);
            if (e.hp <= 0) {
              SFX.explode(e.type === 'elite' || e.type === 'robot');
              spawnExplosion(hitCenter.x, hitCenter.y, hitCenter.z, e.color, e.type === 'robot' ? 24 : (e.type === 'elite' ? 18 : 12), 28);
              spawnCoin(hitCenter.x, Math.max(-5, hitCenter.y), hitCenter.z);
              if (e.type === 'robot') {
                spawnCoin(hitCenter.x - 2, Math.max(-5, hitCenter.y + 1), hitCenter.z);
                spawnCoin(hitCenter.x + 2, Math.max(-5, hitCenter.y + 1), hitCenter.z);
              }
              addScore(e.score);
              player.nova = Math.min(100, player.nova + (e.type === 'robot' ? 12 : (e.type === 'elite' ? 9 : 4.5)) * (1 + (save.upgrades.nova - 1) * 0.18));
              scene.remove(e.mesh);
              enemies.splice(j, 1);
            }
            break;
          }
        }
      }

      if (hit) {
        // Heavy Secondary Weapon Splash & Cluster Effects!
        if (s.splash) {
          spawnExplosion(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, s.color, 18, 32);
          for (let k = enemies.length - 1; k >= 0; k--) {
            const ek = enemies[k];
            if (ek.type === 'gate') continue;
            if (ek.mesh.position.distanceTo(s.mesh.position) < s.splash) {
              ek.hp -= Math.round(s.damage * 0.65);
              if (ek.hp <= 0) {
                SFX.explode(ek.type === 'elite');
                spawnExplosion(ek.mesh.position.x, ek.mesh.position.y, ek.mesh.position.z, ek.color, 14, 26);
                spawnCoin(ek.mesh.position.x, ek.mesh.position.y, ek.mesh.position.z);
                addScore(ek.score);
                scene.remove(ek.mesh);
                enemies.splice(k, 1);
              }
            }
          }
        }
        if (s.cluster) {
          s.cluster = false;
          for (let c = 0; c < 6; c++) {
            const a = (c / 6) * Math.PI * 2;
            const cm = new THREE.Mesh(sharedGeo.orb, new THREE.MeshBasicMaterial({ color: 0xe2e8f0, blending: THREE.AdditiveBlending }));
            cm.position.copy(s.mesh.position);
            scene.add(cm);
            playerShots.push({ mesh: cm, vx: Math.cos(a) * 28, vy: Math.sin(a) * 24, vz: -120, damage: Math.round(s.damage * 0.35), homing: true, color: s.color });
          }
        }
      }

      if ((hit && !s.pierce) || s.mesh.position.z < -260) {
        scene.remove(s.mesh);
        playerShots.splice(i, 1);
      }
    }

    // 6. Update Enemies & Laser Gates (slowed 60% when frozen by Kid Ice God Eli's Cryo-Freeze Lance!)
    const timeSlow = player.freezeTimer > 0 ? 0.38 : 1.0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.mesh.position.z += e.vz * dt * timeSlow * (player.boosting ? 1.45 : 1.0);

      if (e.type === 'robot') {
        // Articulated 3D Walking Stride Animation down the Chicago street!
        e.walkPhase += dt * 4.8 * timeSlow;
        const sw = Math.sin(e.walkPhase) * 0.62;
        const ud = e.mesh.userData;
        if (ud && ud.leftLeg) {
          ud.leftLeg.rotation.x = sw;
          ud.rightLeg.rotation.x = -sw;
          ud.leftArm.rotation.x = -sw * 0.7;
          ud.rightArm.rotation.x = sw * 0.7;
          ud.core.rotation.y += dt * 2.5;
        }
        e.mesh.position.y = -19 + Math.abs(Math.sin(e.walkPhase)) * 0.55;

        e.fireCd -= dt;
        if (e.fireCd <= 0 && e.mesh.position.z < -28 && e.mesh.position.z > -185) {
          const origin = new THREE.Vector3(e.mesh.position.x, e.mesh.position.y + 9.5, e.mesh.position.z + 2);
          // 3-shot upward fan salvo from shoulder laser pods!
          [-6, 0, 6].forEach(ox => fireEnemyOrb(origin, 58, 0xff2a55, ox, 22));
          e.fireCd = 2.1;
        }
      } else if (e.type !== 'gate') {
        e.phase += dt * 2.1 * timeSlow;
        e.mesh.position.x = e.baseX + Math.sin(e.phase) * 5.4;
        e.mesh.position.y = e.baseY + Math.cos(e.phase * 1.1) * 2.4;
        e.mesh.rotation.z = Math.sin(e.phase) * 0.30;

        // Aggressive Elite twin bursts & faster aimed plasma orbs!
        e.fireCd -= dt;
        if (e.fireCd <= 0 && e.mesh.position.z < -25 && e.mesh.position.z > -195) {
          if (e.type === 'elite') {
            fireEnemyOrb(e.mesh.position, 64, 0xff2a55, -3.5, 24);
            fireEnemyOrb(e.mesh.position, 64, 0xff2a55, 3.5, 24);
            e.fireCd = 1.35;
          } else {
            fireEnemyOrb(e.mesh.position, 60, 0xff2a55, 0, 20);
            e.fireCd = 1.95;
          }
        }

        // Player collision
        if (e.mesh.position.distanceTo(heroRig.position) < 3.8) {
          if (player.boosting || player.dodgeTimer > 0) {
            SFX.explode(false);
            spawnExplosion(e.mesh.position.x, e.mesh.position.y, e.mesh.position.z, currentHero.colorInt, 14, 24);
            addScore(e.score);
            scene.remove(e.mesh);
            enemies.splice(i, 1);
            continue;
          } else {
            hurtPlayer(28);
            spawnExplosion(e.mesh.position.x, e.mesh.position.y, e.mesh.position.z, 0xff3b5c, 12, 22);
            scene.remove(e.mesh);
            enemies.splice(i, 1);
            continue;
          }
        }
      } else {
        // Laser Gate hit check
        if (Math.abs(e.mesh.position.z) < 2.2 && Math.abs(e.mesh.position.y - player.y) < 2.5) {
          hurtPlayer(32);
        }
      }

      if (e.mesh.position.z > 24) {
        scene.remove(e.mesh);
        enemies.splice(i, 1);
      }
    }

    // 7. Update Colossal 3D Boss AI (or 4.2s Boss Meltdown Explosion Scene!)
    if (bossDying) {
      updateBossDestructionScene(dt);
    }
    if (activeBoss) {
      activeBoss.t += dt;
      const bm = activeBoss.mesh;
      const targetZ = -68;
      bm.position.z += (targetZ - bm.position.z) * Math.min(1, dt * 1.9);
      const speedMult = activeBoss.phase3 ? 1.75 : (activeBoss.phase2 ? 1.35 : 0.95);
      bm.position.x = activeBoss.introTimer > 0
        ? bm.position.x * 0.94
        : Math.sin(activeBoss.t * 0.78 * speedMult) * 15.5;
      bm.position.y = activeBoss.introTimer > 0
        ? (5.2 + Math.sin(activeBoss.t * 2.2) * 0.8)
        : (4.4 + Math.cos(activeBoss.t * 1.05 * speedMult) * 4.8);
      bm.rotation.z = activeBoss.introTimer > 0 ? 0 : -Math.cos(activeBoss.t * 0.78 * speedMult) * 0.14;

      // Animate 3D Spaceship Reactor Rings & Wings!
      const ud = bm.userData;
      ud.ring1.rotation.z += dt * 1.8 * speedMult;
      ud.ring1.rotation.x += dt * 0.9;
      ud.ring2.rotation.y -= dt * 1.2 * speedMult;
      ud.core.rotation.y += dt * 2.4;
      ud.wings.forEach(w => {
        w.mesh.rotation.z = Math.sin(activeBoss.t * 4.2) * 0.22 * w.side;
      });
      if (activeBoss.hitFlash > 0) {
        activeBoss.hitFlash -= dt;
        ud.hullMat.emissive.setHex(0xffffff);
        ud.hullMat.emissiveIntensity = 0.55;
      } else {
        ud.hullMat.emissive.setHex(0x000000);
        ud.hullMat.emissiveIntensity = 0;
      }

      // Pre-Fight Villain Talking Entrance (weapons stay held until speech finishes!)
      if (activeBoss.introTimer > 0) {
        activeBoss.introTimer -= dt;
        if (activeBoss.introTimer <= 0) {
          document.getElementById('bossDefeatComms').classList.add('hidden');
          showBanner('⚔️ ENGAGE THE WARSHIP! BATTLE START!', '#ffd54f');
          SFX.siren();
          SFX.announcerSpeak('Engage the warship! Battle start!');
        }
      } else {
        // Intense 3-Phase Boss Multi-Pattern Attacks + Escort Drones!
        activeBoss.fireTimer -= dt;
        if (activeBoss.fireTimer <= 0 && bm.position.z > -90) {
          const volley = activeBoss.phase3 ? 9 : (activeBoss.phase2 ? 7 : 5);
          for (let v = 0; v < volley; v++) {
            const spreadX = (v - (volley - 1) / 2) * (activeBoss.phase3 ? 4.4 : 5.2);
            const spreadY = activeBoss.phase2 ? ((v % 2 === 0 ? 1 : -1) * 2.4) : 0;
            const origin = new THREE.Vector3(bm.position.x + spreadX * 0.55, bm.position.y - 1.2 + spreadY, bm.position.z + 8);
            const orbSpd = activeBoss.phase3 ? 76 : (activeBoss.phase2 ? 68 : 58);
            const orbDmg = activeBoss.phase3 ? 28 : (activeBoss.phase2 ? 24 : 20);
            fireEnemyOrb(origin, orbSpd, activeBoss.data.glow, spreadX * 0.9, orbDmg);
          }
          activeBoss.fireTimer = activeBoss.phase3 ? 0.92 : (activeBoss.phase2 ? 1.18 : 1.50);
        }
        // Spawn Boss Escort Drones periodically so extended boss fights stay thrilling!
        activeBoss.escortTimer = (activeBoss.escortTimer || 6) - dt;
        if (activeBoss.escortTimer <= 0 && enemies.length < 4) {
          spawnEnemy();
          activeBoss.escortTimer = activeBoss.phase3 ? 3.8 : (activeBoss.phase2 ? 5.0 : 6.8);
        }
      }
    }

    // 8. Update Enemy Shots (slowed when Cryo-Freeze active!)
    for (let i = enemyShots.length - 1; i >= 0; i--) {
      const s = enemyShots[i];
      s.mesh.position.x += s.vx * dt * timeSlow;
      s.mesh.position.y += s.vy * dt * timeSlow;
      s.mesh.position.z += s.vz * dt * timeSlow;
      if (s.mesh.position.distanceTo(heroRig.position) < 2.75) {
        hurtPlayer(s.damage || 22);
        scene.remove(s.mesh);
        enemyShots.splice(i, 1);
        continue;
      }
      if (s.mesh.position.z > 24) {
        scene.remove(s.mesh);
        enemyShots.splice(i, 1);
      }
    }

    // 9. Update 3D Boost Rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.mesh.position.z += activeSpeed * dt;
      r.mesh.rotation.z += dt * 1.8;
      if (!r.passed && Math.abs(r.mesh.position.z) < 4.5) {
        const dx = r.mesh.position.x - player.x;
        const dy = r.mesh.position.y - player.y;
        if (dx * dx + dy * dy < 34) {
          r.passed = true;
          combo = Math.min(8, combo + 1);
          comboTimer = 7.5;
          runCoins += 35;
          addScore(650);
          player.nova = Math.min(100, player.nova + 16);
          player.boostEnergy = Math.min(100, player.boostEnergy + 35);
          SFX.ring();
          spawnExplosion(player.x, player.y, 0, 0xffd54f, 12, 22);
          showBanner('BOOST RING! COMBO x' + combo + ' (+35 COINS)', '#ffd54f');
        }
      }
      if (r.mesh.position.z > 24) {
        scene.remove(r.mesh);
        rings.splice(i, 1);
      }
    }

    // 10. Update 3D Sky Coins & Shield Orbs (with Magnetic Pull!)
    const magnetRange = calcHeroStats(currentHero).magnetRange;
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.mesh.position.z += activeSpeed * dt;
      c.mesh.rotation.y += dt * 4.5;
      const dist = c.mesh.position.distanceTo(heroRig.position);
      if (dist < magnetRange) {
        c.mesh.position.lerp(heroRig.position, Math.min(1, dt * 14));
      }
      if (dist < 3.0) {
        if (c.isHeal) {
          player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.28));
          SFX.ring();
          showBanner('SHIELD RESTORED!', '#22c55e');
        } else {
          runCoins += 15;
          addScore(100);
          SFX.coin();
        }
        scene.remove(c.mesh);
        coins.splice(i, 1);
        continue;
      }
      if (c.mesh.position.z > 24) {
        scene.remove(c.mesh);
        coins.splice(i, 1);
      }
    }

    // 11. Update Particles & Nova Shockwaves
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.geometry && p.mesh.geometry.type === 'BoxGeometry') {
        p.mesh.rotation.x += dt * 6;
        p.mesh.rotation.y += dt * 5;
      }
      if (p.mesh.material && p.mesh.material.transparent) {
        p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
      }
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }
    for (let i = novaWaves.length - 1; i >= 0; i--) {
      const w = novaWaves[i];
      w.radius += dt * 155;
      w.mesh.scale.set(w.radius, w.radius, w.radius);
      w.mesh.material.opacity = Math.max(0, 1 - w.radius / w.maxRadius);
      if (w.radius >= w.maxRadius) {
        scene.remove(w.mesh);
        novaWaves.splice(i, 1);
      }
    }

    // Score ticks for flying distance + Online 6-Player Squad Real-Time 3D Wingmen Sync!
    if (coopActive && window.SKY_NET && window.SKY_NET.isConnected()) {
      window.SKY_NET.send({ type: 'pos', x: player.x, y: player.y, b: player.bankAngle }, 45);
      let idx = 0;
      Object.values(remotePeers).forEach(rp => {
        idx++;
        if (!rp.rig) return;
        rp.x += (rp.targetX - rp.x) * Math.min(1, dt * 12);
        rp.y += (rp.targetY - rp.y) * Math.min(1, dt * 12);
        rp.rig.position.set(rp.x, rp.y, -2.2 - idx * 0.9);
        rp.rig.rotation.z = rp.bank || 0;
        const pud = rp.rig.userData;
        if (pud) {
          pud.auraRing.rotation.z += dt * 2.2;
          if (pud.crown) pud.crown.rotation.y += dt * 2.8;
          if (pud.starHalo) pud.starHalo.rotation.z -= dt * 1.65;
          if (pud.spriteMat && pud.backTex && pud.spriteMat.map !== pud.backTex) {
            pud.spriteMat.map = pud.backTex;
            pud.spriteMat.needsUpdate = true;
          }
        }
      });
    }
    runScore += Math.round(dt * 45 * combo);
    updateHudLive();
    renderer.render(scene, camera);
  }

  function fireEnemyOrb(origin, speed, colorInt, extraX=0, dmg=22){
    const m = new THREE.Mesh(sharedGeo.orb, new THREE.MeshBasicMaterial({ color: colorInt }));
    m.position.copy(origin);
    scene.add(m);
    const dir = new THREE.Vector3(player.x + extraX - origin.x, player.y - origin.y, -origin.z).normalize();
    enemyShots.push({
      mesh: m,
      vx: dir.x * speed,
      vy: dir.y * speed,
      vz: Math.max(45, dir.z * speed),
      damage: dmg
    });
  }

  function animateHeroRig(dt, t){
    if (!heroRig) return;
    const ud = heroRig.userData;
    ud.auraRing.rotation.z += dt * 2.2;
    const thScale = player.boosting ? 2.1 : 1.0 + Math.sin(t * 28) * 0.18;
    ud.thrusters.forEach(c => c.scale.set(1, thScale, 1));

    // Show BACK-VIEW the majority of the time during gameplay (true 3rd-person superhero flight!),
    // turning briefly to front action pose on Heavy Secondary Blast or Title Screen showcase!
    let targetTex = ud.backTex || ud.idleTex;
    if (mode === 'menu' || mode === 'victory') {
      targetTex = ud.idleTex;
    } else if (player.frontGlanceTimer > 0) {
      targetTex = ud.specTex;
    }
    if (ud.spriteMat.map !== targetTex) {
      ud.spriteMat.map = targetTex;
      ud.spriteMat.needsUpdate = true;
    }

    // Animate Rakesha's 3D Prism Wings or Lucky #7's Floating 3D Golden Crown!
    if (ud.wingsGroup && ud.wingsGroup.children.length > 0) {
      ud.wingsGroup.children.forEach(w => {
        if (w.userData.side) {
          w.rotation.y = Math.sin(t * 9) * 0.32 * w.userData.side;
        }
      });
    }
    if (ud.crown) {
      ud.crown.rotation.y += dt * 2.8;
      ud.crown.position.y = 3.25 + Math.sin(t * 5) * 0.2;
    }
    if (ud.starHalo) {
      ud.starHalo.rotation.z -= dt * 1.65;
    }

    // Shield Dome lights up ONLY during Barrel-Roll Dodge or Hit Invulnerability!
    const shieldAlpha = player.dodgeTimer > 0 ? 0.85 : (player.invulnTimer > 0 ? 0.42 : 0);
    ud.shieldDome.material.opacity = shieldAlpha;
    ud.shieldDome.rotation.y += dt * 3;
    ud.shieldDome.rotation.x += dt * 1.8;
  }

  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

  // HUD Updaters
  function renderHeroSwitchers(){
    // 1. Title Screen 6-Hero Instant Picker Strip (shows Lock + Coin Cost for Eli, Elias & Lucky #7 until unlocked!)
    const tStrip = document.getElementById('titleHeroStrip');
    if (tStrip) {
      tStrip.innerHTML = '<span class="hero-strip-label">CHOOSE HERO:</span>';
      DATA.HEROES.forEach((h) => {
        const owned = save.unlockedHeroes.includes(h.id);
        const btn = document.createElement('button');
        btn.className = 'hs-btn' + (save.selectedHero === h.id ? ' active' : '') + (owned ? '' : ' locked');
        const shortName = h.id === 'king' ? 'King Jr.' : h.id === 'rakesha' ? 'Rakesha' : h.id === 'goddess_tt' ? 'Goddess TT' : h.id === 'ice_eli' ? 'Eli' : h.id === 'super_eli' ? 'Elias' : 'Lucky #7';
        btn.innerHTML = `<img src="${WORLD.resolveAssetUrl(h.portrait)}" alt="${h.name}"><span>${shortName}</span>${owned ? '' : '<span class="hs-lock">🔒 ' + h.unlockCost.toLocaleString() + '</span>'}`;
        btn.onclick = () => {
          if (!owned) {
            SFX.swap();
            showShop();
            return;
          }
          save.selectedHero = h.id;
          DATA.writeSave(save);
          SFX.swap();
          mountHeroRig(h);
          renderHeroSwitchers();
        };
        tStrip.appendChild(btn);
      });
    }

    // 2. In-Game Clickable 6-Hero Tag-In Switcher Bar (Click OR Press 1-6!)
    const hStrip = document.getElementById('hudSwitcher');
    if (hStrip) {
      hStrip.innerHTML = '';
      DATA.HEROES.forEach((h, idx) => {
        const owned = save.unlockedHeroes.includes(h.id);
        const btn = document.createElement('button');
        btn.className = 'hud-sw-btn' + (currentHero.id === h.id ? ' active' : '') + (owned ? '' : ' locked');
        btn.title = owned ? ('Switch to ' + h.name + ' (Key ' + (idx + 1) + ')') : ('Unlock ' + h.name + ' in Shop (' + h.unlockCost + ' Coins)');
        btn.innerHTML = `<img src="${WORLD.resolveAssetUrl(h.portrait)}" alt="${h.name}"><span class="sw-num">${owned ? (idx + 1) : '🔒'}</span>`;
        btn.onclick = (e) => { e.stopPropagation(); swapHero(h.id); };
        hStrip.appendChild(btn);
      });
    }
  }

  function updateHudHero(){
    document.getElementById('hudPortrait').src = WORLD.resolveAssetUrl(currentHero.portrait);
    const goldTag = save.goldenHeroes.includes(currentHero.id) ? ' ★GOLD' : '';
    document.getElementById('hudHeroName').textContent = currentHero.name + goldTag;
    document.getElementById('hudHeroName').style.color = save.goldenHeroes.includes(currentHero.id) ? '#ffd700' : currentHero.colorHex;
    renderHeroSwitchers();
  }

  function updateHudAll(){
    updateHudHero();
    updateHudLive();
  }

  function updateHudLive(){
    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    document.getElementById('hpFill').style.width = hpPct + '%';
    const livesEl = document.getElementById('hudLives');
    if (livesEl) livesEl.textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
    const secFill = document.getElementById('secFill');
    if (secFill) secFill.style.width = Math.min(100, player.secondaryEnergy) + '%';
    document.getElementById('novaFill').style.width = Math.min(100, player.nova) + '%';
    document.getElementById('boostFill').style.width = Math.min(100, player.boostEnergy) + '%';
    const bSec = document.getElementById('btnTouchSec');
    if (bSec) bSec.classList.toggle('ready', player.secondaryEnergy >= 100);
    const secPill = document.getElementById('secReadyPill');
    if (secPill) secPill.classList.toggle('hidden', player.secondaryEnergy < 100 || player.nova >= 100);
    document.getElementById('hudScore').textContent = runScore.toLocaleString();
    document.getElementById('hudCoins').textContent = (save.coins + runCoins).toLocaleString();
    document.getElementById('hudCombo').textContent = 'x' + combo;
    document.getElementById('hudCombo').style.opacity = combo > 1 ? '1' : '0.45';

    const progPct = currentMission.endless
      ? 100
      : Math.min(100, (missionElapsed / currentMission.durationSec) * 100);
    document.getElementById('missionProgFill').style.width = progPct + '%';
    document.getElementById('missionProgLabel').textContent = bossActive
      ? 'BOSS BATTLE!'
      : (currentMission.endless ? 'ENDLESS SKY-RUSH' : currentMission.code + ' • ' + Math.round(progPct) + '%');

    const novaBtn = document.getElementById('btnTouchNova');
    if (novaBtn) novaBtn.classList.toggle('ready', player.nova >= 100);
    const novaHint = document.getElementById('novaReadyPill');
    if (novaHint) novaHint.classList.toggle('hidden', player.nova < 100);
  }

  // UI Screen Navigation & Renderers
  function hideAllScreens(){
    ['titleScreen', 'coopScreen', 'missionScreen', 'shopScreen', 'highScoresScreen', 'theaterScreen', 'pauseScreen', 'reviveScreen', 'victoryScreen', 'gameOverScreen']
      .forEach(id => document.getElementById(id).classList.add('hidden'));
  }

  // Online 6-Player Co-Op Wingmen Builder & Lobby Controller (Supports 1-6 Players + CrazyGames Instant Multiplayer!)
  function clearRemotePeerRigs(){
    Object.values(remotePeers).forEach(rp => {
      if (rp.rig) scene.remove(rp.rig);
      rp.rig = null;
    });
  }

  function mountRemotePeerRig(pid){
    const rp = remotePeers[pid];
    if (!rp) return;
    if (rp.rig) scene.remove(rp.rig);
    const ph = DATA.getHero(rp.heroId);
    rp.rig = WORLD.buildHeroRig(ph, !!rp.isGold);
    rp.rig.position.set(rp.x || 5, rp.y || 2, -3);
    scene.add(rp.rig);
  }

  function updateCoopHudBadge(){
    const ids = Object.keys(remotePeers);
    const badge = document.getElementById('coopHudBadge');
    const emoteBar = document.getElementById('coopEmoteBar');
    if (ids.length === 0) {
      if (badge) badge.classList.add('hidden');
      if (emoteBar) emoteBar.classList.add('hidden');
      return;
    }
    const first = DATA.getHero(remotePeers[ids[0]].heroId);
    const pImg = document.getElementById('coopHudImg');
    const pName = document.getElementById('coopHudName');
    if (pImg) pImg.src = WORLD.resolveAssetUrl(first.portrait);
    if (pName) pName.textContent = (ids.length + 1) + 'P SQUAD LIVE (' + ids.length + ' WINGMEN)';
  }

  function renderCoopSquadList(){
    const wrap = document.getElementById('coopSquadList');
    const cntLbl = document.getElementById('coopCountLabel');
    if (!wrap) return;
    const peerList = Object.entries(remotePeers);
    const total = 1 + peerList.length;
    if (cntLbl) cntLbl.textContent = total + ' / 6';

    wrap.innerHTML = '';
    const myH = DATA.getHero(save.selectedHero);
    const meSlot = document.createElement('div');
    meSlot.className = 'coop-slot';
    meSlot.innerHTML = `<img src="${WORLD.resolveAssetUrl(myH.portrait)}" alt="${myH.name}"><div><div style="font-size:10px;color:var(--gold);font-weight:900">P1 (YOU)</div><div style="font-size:12px;font-weight:900">${myH.name}</div></div>`;
    wrap.appendChild(meSlot);

    peerList.forEach(([pid, rp], i) => {
      const ph = DATA.getHero(rp.heroId);
      const sl = document.createElement('div');
      sl.className = 'coop-slot';
      sl.innerHTML = `<img src="${WORLD.resolveAssetUrl(ph.portrait)}" alt="${ph.name}"><div><div style="font-size:10px;color:var(--cyan);font-weight:900">P${i + 2} (ONLINE)</div><div style="font-size:12px;font-weight:900;color:${ph.colorHex}">${ph.name}</div></div>`;
      wrap.appendChild(sl);
    });

    if (total < 6) {
      const waitSlot = document.createElement('div');
      waitSlot.className = 'coop-slot';
      waitSlot.style.opacity = '0.55';
      waitSlot.innerHTML = `<div><div style="font-size:10px;color:#94a3b8;font-weight:900">OPEN SLOTS (${6 - total} LEFT)</div><div style="font-size:12px;color:#cbd5e1">Share Room Code or Invite Link!</div></div>`;
      wrap.appendChild(waitSlot);
    }
  }

  function showCoopLobby(){
    hideAllScreens();
    renderCoopSquadList();
    document.getElementById('coopScreen').classList.remove('hidden');
  }

  let crazyLobbyChecked = false;
  function handleCrazyGamesLobby(){
    if (crazyLobbyChecked || !window.SKY_NET) return;
    const autoRoom = window.SKY_NET.checkAutoInviteRoom();
    if (autoRoom) {
      crazyLobbyChecked = true;
      document.getElementById('coopJoinInput').value = autoRoom;
      showCoopLobby();
      window.SKY_NET.joinRoom(autoRoom);
    } else if (window.SKY_NET.isInstantMultiplayer()) {
      crazyLobbyChecked = true;
      showCoopLobby();
      window.SKY_NET.createRoom();
    }
  }

  function setupCoopNetworking(){
    if (!window.SKY_NET) return;
    const setStatus = (txt, col='#e0f2fe') => {
      const el = document.getElementById('coopStatusBar');
      if (el) { el.textContent = txt; el.style.color = col; }
    };

    window.SKY_NET.setHandlers({
      status: ({ text }) => setStatus(text, '#38bdf8'),
      roomReady: ({ roomCode }) => {
        coopActive = true;
        document.getElementById('coopRoomDisplay').textContent = roomCode;
        document.getElementById('btnCopyRoom').disabled = false;
        document.getElementById('btnLaunchCoop').disabled = false;
        setStatus('PRIVATE LOBBY READY (' + roomCode + ')! Share Invite Link for up to 6 Players — or Launch Now!', '#ffd54f');
        renderCoopSquadList();
      },
      peerJoined: ({ peerId, count, roomCode }) => {
        coopActive = true;
        if (!remotePeers[peerId]) {
          remotePeers[peerId] = { heroId: 'rakesha', isGold: false, x: 5, y: 2, targetX: 5, targetY: 2, bank: 0, rig: null };
        }
        SFX.shopBuy();
        setStatus('★ ' + count + '/6 PLAYERS IN ROOM ' + roomCode + '! Invite more friends or click Launch!', '#86efac');
        document.getElementById('btnLaunchCoop').disabled = false;
        renderCoopSquadList();
        window.SKY_NET.send({
          type: 'hello',
          heroId: save.selectedHero,
          isGold: save.goldenHeroes.includes(save.selectedHero)
        });
      },
      joinedRoom: ({ roomCode }) => {
        coopActive = true;
        SFX.shopBuy();
        document.getElementById('coopRoomDisplay').textContent = roomCode;
        document.getElementById('btnCopyRoom').disabled = false;
        document.getElementById('btnLaunchCoop').disabled = true;
        setStatus('★ JOINED PRIVATE ROOM ' + roomCode + '! Waiting for Host to launch flight...', '#86efac');
        window.SKY_NET.send({
          type: 'hello',
          heroId: save.selectedHero,
          isGold: save.goldenHeroes.includes(save.selectedHero)
        });
      },
      peerLeft: ({ peerId }) => {
        if (remotePeers[peerId]) {
          if (remotePeers[peerId].rig) scene.remove(remotePeers[peerId].rig);
          delete remotePeers[peerId];
        }
        renderCoopSquadList();
        updateCoopHudBadge();
        if (mode === 'playing') showBanner('A wingman left the squad!', '#ffd54f');
      },
      message: (msg) => {
        const pid = msg.from || 'host';
        if (msg.type === 'hello' || msg.type === 'hero') {
          if (!remotePeers[pid]) {
            remotePeers[pid] = { heroId: msg.heroId || 'rakesha', isGold: !!msg.isGold, x: 5, y: 2, targetX: 5, targetY: 2, bank: 0, rig: null };
          } else {
            remotePeers[pid].heroId = msg.heroId || remotePeers[pid].heroId;
            remotePeers[pid].isGold = !!msg.isGold;
          }
          renderCoopSquadList();
          if (mode === 'playing') {
            mountRemotePeerRig(pid);
            updateCoopHudBadge();
          }
        } else if (msg.type === 'start') {
          coopActive = true;
          startMission(msg.missionId || 1);
        } else if (msg.type === 'pos') {
          if (!remotePeers[pid]) {
            remotePeers[pid] = { heroId: 'rakesha', isGold: false, x: msg.x || 5, y: msg.y || 2, targetX: msg.x || 5, targetY: msg.y || 2, bank: 0, rig: null };
            if (mode === 'playing') mountRemotePeerRig(pid);
          }
          remotePeers[pid].targetX = clamp(msg.x || 0, -19.5, 19.5);
          remotePeers[pid].targetY = clamp(msg.y || 0, -8.5, 13.5);
          remotePeers[pid].bank = msg.b || 0;
        } else if (msg.type === 'shoot' && mode === 'playing') {
          const m = new THREE.Mesh(sharedGeo.bolt, new THREE.MeshBasicMaterial({ color: msg.col || 0x00f0ff, blending: THREE.AdditiveBlending }));
          m.position.set(msg.x || 0, msg.y || 0, -4.5);
          scene.add(m);
          playerShots.push({ mesh: m, vx: 0, vy: 0, vz: -185, damage: 14, homing: false, color: msg.col || 0x00f0ff });
        } else if (msg.type === 'bossDmg' && activeBoss) {
          damageBoss(msg.dmg || 20, true);
        } else if (msg.type === 'emote' && mode === 'playing') {
          SFX.swap();
          showBanner('🌐 SQUAD: ' + msg.text, '#00f0ff');
        }
      },
      disconnected: () => {
        coopActive = false;
        clearRemotePeerRigs();
        remotePeers = {};
        renderCoopSquadList();
        updateCoopHudBadge();
        if (mode === 'playing') showBanner('Host disconnected — continuing Solo!', '#ffd54f');
        else setStatus('Disconnected from room. Create or join a room anytime!', '#fda4af');
      },
      error: ({ message }) => setStatus(message, '#fda4af')
    });

    handleCrazyGamesLobby();
  }

  function showHighScores(){
    hideAllScreens();
    const tbody = document.getElementById('highScoresBody');
    tbody.innerHTML = '';
    const list = (save.highScores || []).slice(0, 10);
    const banner = document.getElementById('champBanner');
    if (banner && list.length > 0) {
      const top = list[0];
      const th = DATA.getHero(top.heroId);
      banner.innerHTML = `
        <div class="champ-banner-left">
          <img src="${WORLD.resolveAssetUrl(th.portrait)}" alt="${th.name}">
          <div>
            <div class="champ-banner-tag">👑 CURRENT #1 LEADERBOARD WINNER (HIGHEST POINTS)</div>
            <div class="champ-banner-name">${top.name} <span style="font-size:13px;letter-spacing:0;color:#cbd5e1">• ${th.name} (${top.mission || 'M1'})</span></div>
          </div>
        </div>
        <div class="champ-banner-score">${(top.score || 0).toLocaleString()} PTS</div>
      `;
    }
    list.forEach((entry, i) => {
      const h = DATA.getHero(entry.heroId);
      const tr = document.createElement('tr');
      if (i === 0) tr.className = 'winner-row';
      const rankCls = i === 0 ? 'top1' : (i === 1 ? 'top2' : (i === 2 ? 'top3' : ''));
      const rankTxt = i === 0 ? '👑 #1' : ('#' + (i + 1));
      tr.innerHTML = `
        <td class="hs-rank ${rankCls}">${rankTxt}</td>
        <td class="hs-name">${entry.name}</td>
        <td><div class="hs-hero-cell"><img src="${WORLD.resolveAssetUrl(h.portrait)}" alt="${h.name}"><span>${h.name}</span></div></td>
        <td style="color:#38bdf8">${entry.mission || 'M1'}</td>
        <td class="hs-score">${(entry.score || 0).toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    });
    document.getElementById('highScoresScreen').classList.remove('hidden');
  }

  function showTitle(){
    SFX.stopMusic();
    clearAllEntities();
    mode = 'menu';
    hideAllScreens();
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('titleCoins').textContent = save.coins.toLocaleString();
    const champEl = document.getElementById('titleChamp');
    if (champEl && save.highScores && save.highScores.length > 0) {
      champEl.textContent = save.highScores[0].name + ' — ' + save.highScores[0].score.toLocaleString() + ' PTS';
    }
    document.getElementById('titleScreen').classList.remove('hidden');
    loadSceneEnvironment(DATA.getMission(1));
    mountHeroRig(DATA.getHero(save.selectedHero));
  }

  function showMissions(){
    hideAllScreens();
    document.getElementById('missionCoins').textContent = save.coins.toLocaleString();
    const grid = document.getElementById('missionGrid');
    grid.innerHTML = '';
    DATA.MISSIONS.forEach(m => {
      const unlocked = m.endless || m.id <= save.unlockedMission;
      const stars = save.missionStars[m.id] || 0;
      const best = m.endless ? (save.endlessBest || 0) : (save.bestScores[m.id] || 0);
      const card = document.createElement('div');
      card.className = 'card mission-card' + (unlocked ? '' : ' locked');
      card.innerHTML = `
        <div class="m-top">
          <span class="m-code" style="background:${m.buildingAccent};color:#050814">${m.code}</span>
          <span class="m-stars">${m.endless ? '∞' : ('★'.repeat(stars) + '☆'.repeat(3 - stars))}</span>
        </div>
        <h3>${m.name}</h3>
        <div class="m-sub">${m.subtitle}</div>
        <div class="m-loc">📍 ${m.location}</div>
        <div class="m-boss">Boss: <b>${m.boss.name}</b></div>
        <div class="m-foot">
          <span>Best: ${best.toLocaleString()}</span>
          <button class="btn sm ${unlocked ? 'gold' : ''}" ${unlocked ? '' : 'disabled'}>
            ${unlocked ? 'LAUNCH ▶' : 'LOCKED'}
          </button>
        </div>
      `;
      if (unlocked) {
        card.querySelector('button').onclick = () => startMission(m.id);
      }
      grid.appendChild(card);
    });
    document.getElementById('missionScreen').classList.remove('hidden');
  }

  function showShop(){
    hideAllScreens();
    renderShop();
    document.getElementById('shopScreen').classList.remove('hidden');
  }

  function renderShop(){
    document.getElementById('shopCoins').textContent = save.coins.toLocaleString();

    // 1. Hero Roster & Golden Forms
    const hGrid = document.getElementById('shopHeroGrid');
    hGrid.innerHTML = '';
    DATA.HEROES.forEach(h => {
      const owned = save.unlockedHeroes.includes(h.id);
      const isSelected = save.selectedHero === h.id;
      const isGold = save.goldenHeroes.includes(h.id);
      const card = document.createElement('div');
      card.className = 'card hero-card' + (isSelected ? ' active' : '');
      card.innerHTML = `
        <img class="h-img" src="${WORLD.resolveAssetUrl(h.portrait)}" alt="${h.name}">
        <div class="h-name" style="color:${isGold ? '#ffd700' : h.colorHex}">${h.name}${isGold ? ' ★' : ''}</div>
        <div class="h-tag">${h.tagline}</div>
        <div class="h-actions"></div>
      `;
      const act = card.querySelector('.h-actions');
      if (!owned) {
        const b = document.createElement('button');
        b.className = 'btn sm gold';
        b.textContent = 'UNLOCK (' + h.unlockCost.toLocaleString() + ' 🪙)';
        b.disabled = save.coins < h.unlockCost;
        b.onclick = () => {
          if (save.coins < h.unlockCost) return;
          save.coins -= h.unlockCost;
          save.unlockedHeroes.push(h.id);
          save.selectedHero = h.id;
          DATA.writeSave(save);
          SFX.shopBuy();
          mountHeroRig(h);
          renderShop();
        };
        act.appendChild(b);
      } else {
        const sel = document.createElement('button');
        sel.className = 'btn sm ' + (isSelected ? 'cyan' : 'ghost');
        sel.textContent = isSelected ? 'ACTIVE ✓' : 'SELECT';
        sel.onclick = () => {
          save.selectedHero = h.id;
          DATA.writeSave(save);
          SFX.swap();
          mountHeroRig(h);
          renderShop();
        };
        act.appendChild(sel);

        if (!isGold) {
          const gb = document.createElement('button');
          gb.className = 'btn sm gold';
          gb.textContent = 'GOLD FORM (' + h.goldenCost + ' 🪙)';
          gb.disabled = save.coins < h.goldenCost;
          gb.onclick = () => {
            if (save.coins < h.goldenCost) return;
            save.coins -= h.goldenCost;
            save.goldenHeroes.push(h.id);
            DATA.writeSave(save);
            SFX.shopBuy();
            if (save.selectedHero === h.id) mountHeroRig(h);
            renderShop();
          };
          act.appendChild(gb);
        } else {
          const badge = document.createElement('span');
          badge.className = 'gold-badge';
          badge.textContent = '★ ULTIMATE GOLD';
          act.appendChild(badge);
        }
      }
      hGrid.appendChild(card);
    });

    // 2. Ship/Power Upgrades
    const uGrid = document.getElementById('shopUpgradeGrid');
    uGrid.innerHTML = '';
    DATA.UPGRADES.forEach(u => {
      const lv = save.upgrades[u.id] || 1;
      const maxed = lv >= u.maxLv;
      const cost = maxed ? 0 : u.costs[lv - 1];
      const card = document.createElement('div');
      card.className = 'card upg-card';
      card.innerHTML = `
        <div class="u-head"><b>${u.name}</b><span class="u-lv">LV ${lv}/${u.maxLv}</span></div>
        <div class="u-desc">${u.desc}</div>
        <div class="u-pips">${'■'.repeat(lv)}<span style="opacity:.25">${'■'.repeat(u.maxLv - lv)}</span></div>
        <button class="btn sm ${maxed ? 'cyan' : 'gold'}" ${maxed || save.coins < cost ? 'disabled' : ''}>
          ${maxed ? 'MAXED OUT ★' : 'UPGRADE (' + cost + ' 🪙)'}
        </button>
      `;
      if (!maxed) {
        card.querySelector('button').onclick = () => {
          if (save.coins < cost) return;
          save.coins -= cost;
          save.upgrades[u.id] = lv + 1;
          DATA.writeSave(save);
          SFX.shopBuy();
          renderShop();
        };
      }
      uGrid.appendChild(card);
    });

    // 3. Real-Money VIP Upgrade Store (Powered by itch.io Paid Add-On Files + Instant Code Redemption!)
    const vipGrid = document.getElementById('shopVipGrid');
    if (vipGrid) {
      vipGrid.innerHTML = '';
      DATA.VIP_PACKS.forEach(vp => {
        const redeemed = (save.redeemedCodes || []).includes(vp.code);
        const card = document.createElement('div');
        card.className = 'card vip-card';
        card.innerHTML = `
          <div class="u-head"><b style="color:#ffd54f">${vp.name}</b><span class="vip-price">${vp.price}</span></div>
          <div class="u-desc">${vp.desc}</div>
          <div class="vip-foot">
            <span class="vip-badge">${vp.badge}</span>
            <button class="btn sm ${redeemed ? 'cyan' : 'gold'}">${redeemed ? 'OWNED ★' : 'BUY ON ITCH.IO 💳'}</button>
          </div>
        `;
        card.querySelector('button').onclick = () => {
          if (redeemed) return;
          window.open(vp.storeUrl, '_blank', 'noopener');
          const msg = document.getElementById('vipRedeemMsg');
          if (msg) {
            msg.style.color = '#38bdf8';
            msg.textContent = 'After purchasing "' + vp.name + '" on itch.io, enter your Unlock Code below!';
          }
        };
        vipGrid.appendChild(card);
      });
    }
  }

  function redeemVipCode(){
    const inp = document.getElementById('vipCodeInput');
    const msg = document.getElementById('vipRedeemMsg');
    if (!inp || !msg) return;
    const raw = (inp.value || '').trim().toUpperCase();
    const pack = DATA.VIP_PACKS.find(p => p.code === raw);
    if (!pack) {
      msg.style.color = '#fda4af';
      msg.textContent = 'Invalid code. Buy a VIP Pack on itch.io to receive your unlock code!';
      return;
    }
    save.redeemedCodes = save.redeemedCodes || [];
    if (save.redeemedCodes.includes(pack.code)) {
      msg.style.color = '#ffd54f';
      msg.textContent = 'Already redeemed: ' + pack.name + '!';
      return;
    }
    save.redeemedCodes.push(pack.code);
    if (pack.id === 'coins_vault') {
      save.coins += 3000;
    } else if (pack.id === 'all_heroes') {
      save.coins += 2000;
      DATA.HEROES.forEach(h => { if (!save.unlockedHeroes.includes(h.id)) save.unlockedHeroes.push(h.id); });
    } else if (pack.id === 'gold_gods') {
      save.coins += 15000;
      DATA.HEROES.forEach(h => {
        if (!save.unlockedHeroes.includes(h.id)) save.unlockedHeroes.push(h.id);
        if (!save.goldenHeroes.includes(h.id)) save.goldenHeroes.push(h.id);
      });
      save.upgrades = { weapon: 5, armor: 5, turbo: 5, nova: 5 };
    }
    DATA.writeSave(save);
    SFX.victory();
    inp.value = '';
    msg.style.color = '#86efac';
    msg.textContent = '★ UNLOCKED: ' + pack.name + '! Everything saved!';
    mountHeroRig(DATA.getHero(save.selectedHero));
    renderShop();
  }

  function showTheater(){
    hideAllScreens();
    const list = document.getElementById('theaterGrid');
    list.innerHTML = '';
    DATA.MOVIES.forEach(mv => {
      const btn = document.createElement('button');
      btn.className = 'card theater-card';
      btn.innerHTML = `<div class="th-icon">🎬</div><div class="th-title">${mv.title}</div>`;
      btn.onclick = () => {
        playCutscene(mv.file, mv.title, 'Gods, Goddesses & Kings — Movie Theater', 0, () => {
          mode = 'menu';
          showTheater();
        });
      };
      list.appendChild(btn);
    });
    document.getElementById('theaterScreen').classList.remove('hidden');
  }

  function togglePause(){
    if (mode === 'playing') {
      mode = 'paused';
      SFX.stopMusic();
      document.getElementById('pauseScreen').classList.remove('hidden');
    } else if (mode === 'paused') {
      mode = 'playing';
      SFX.startMusic(bossActive);
      document.getElementById('pauseScreen').classList.add('hidden');
    }
  }

  // Bind Keyboard, Mouse & Multi-Touch Controls
  function bindInputs(){
    window.addEventListener('keydown', e => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      keys[e.code] = true;
      if (e.code === 'Space') { e.preventDefault(); triggerDodge(); }
      if (e.code === 'KeyR' || e.code === 'KeyX') fireSecondaryWeapon();
      if (e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'KeyF') triggerNova();
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (mode === 'cutscene') finishCutscene();
        else if (mode === 'playing' || mode === 'paused') togglePause();
      }
      if (e.code === 'KeyM') {
        SFX.setMuted(!SFX.isMuted());
        document.getElementById('btnMute').textContent = SFX.isMuted() ? '🔇' : '🔊';
      }
      const numMap = { Digit1: 'king', Digit2: 'rakesha', Digit3: 'goddess_tt', Digit4: 'ice_eli', Digit5: 'super_eli', Digit6: 'lucky7' };
      if (numMap[e.code]) swapHero(numMap[e.code]);
    });
    window.addEventListener('keyup', e => { keys[e.code] = false; });

    const canvas = document.getElementById('gameCanvas');
    // Desktop smooth mouse-follow steering & click burst fire
    canvas.addEventListener('mousemove', e => {
      if (mode !== 'playing' || isTouchDevice) return;
      pointerSteerActive = true;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      player.targetX = clamp(nx * 20.5, -19.5, 19.5);
      player.targetY = clamp(ny * 12.5 + 2.2, -8.5, 13.5);
    });
    canvas.addEventListener('mousedown', e => {
      if (mode !== 'playing') return;
      SFX.unlock();
      if (e.button === 2) fireSecondaryWeapon();
      else firingHeld = true;
    });
    window.addEventListener('mouseup', () => { firingHeld = false; player._touchBoost = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    // Mobile / Tablet Anywhere-Thumb Drag Flight Steering (silky 1:1 flight!)
    canvas.addEventListener('touchstart', e => {
      detectPlatform();
      SFX.unlock();
      if (mode !== 'playing') return;
      const t0 = e.changedTouches[0];
      touchDragId = t0.identifier;
      touchLastX = t0.clientX;
      touchLastY = t0.clientY;
      pointerSteerActive = true;
      e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('touchmove', e => {
      if (mode !== 'playing' || touchDragId === null) return;
      for (const t of e.changedTouches) {
        if (t.identifier === touchDragId) {
          const dx = t.clientX - touchLastX;
          const dy = t.clientY - touchLastY;
          touchLastX = t.clientX;
          touchLastY = t.clientY;
          const sensX = 44 / Math.max(320, window.innerWidth);
          const sensY = 30 / Math.max(320, window.innerHeight);
          player.targetX = clamp(player.targetX + dx * sensX, -19.5, 19.5);
          player.targetY = clamp(player.targetY - dy * sensY, -8.5, 13.5);
          e.preventDefault();
          break;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === touchDragId) touchDragId = null;
      }
    });

    // Touch 2-Row Action Buttons
    const bSec = document.getElementById('btnTouchSec');
    if (bSec) {
      bSec.addEventListener('touchstart', e => { e.preventDefault(); fireSecondaryWeapon(); }, { passive: false });
      bSec.addEventListener('click', fireSecondaryWeapon);
    }

    const bBoost = document.getElementById('btnTouchBoost');
    bBoost.addEventListener('touchstart', e => { e.preventDefault(); player._touchBoost = true; }, { passive: false });
    bBoost.addEventListener('touchend', e => { e.preventDefault(); player._touchBoost = false; }, { passive: false });
    bBoost.addEventListener('mousedown', () => { player._touchBoost = true; });
    bBoost.addEventListener('mouseup', () => { player._touchBoost = false; });

    const bDodge = document.getElementById('btnTouchDodge');
    bDodge.addEventListener('touchstart', e => { e.preventDefault(); triggerDodge(); }, { passive: false });
    bDodge.addEventListener('click', triggerDodge);

    const bNova = document.getElementById('btnTouchNova');
    bNova.addEventListener('touchstart', e => { e.preventDefault(); triggerNova(); }, { passive: false });
    bNova.addEventListener('click', triggerNova);

    const bSwap = document.getElementById('btnTouchSwap');
    bSwap.addEventListener('touchstart', e => { e.preventDefault(); swapHero(); }, { passive: false });
    bSwap.addEventListener('click', () => swapHero());

    // Clicking/tapping the Hero Portrait box in HUD also cycles heroes instantly!
    const hudHeroBox = document.querySelector('.hud-hero');
    if (hudHeroBox) {
      hudHeroBox.addEventListener('click', () => swapHero());
    }

    // Menu Buttons
    document.getElementById('btnPlayNow').onclick = () => { coopActive = false; startMission(Math.min(5, save.unlockedMission)); };
    document.getElementById('btnCoop').onclick = showCoopLobby;
    document.getElementById('btnBackFromCoop').onclick = () => { if (!coopActive && window.SKY_NET) window.SKY_NET.cleanup(); showTitle(); };
    document.getElementById('btnCreateRoom').onclick = () => window.SKY_NET && window.SKY_NET.createRoom();
    document.getElementById('btnJoinRoom').onclick = () => window.SKY_NET && window.SKY_NET.joinRoom(document.getElementById('coopJoinInput').value);
    document.getElementById('btnCopyRoom').onclick = () => {
      if (!window.SKY_NET) return;
      const toCopy = window.SKY_NET.getInviteUrl() || window.SKY_NET.getRoomCode();
      try { navigator.clipboard.writeText(toCopy); } catch (e) {}
      document.getElementById('coopStatusBar').textContent = '📋 COPIED! Send "' + window.SKY_NET.getRoomCode() + '" (or the link) to your friend!';
      SFX.shopBuy();
    };
    document.getElementById('btnLaunchCoop').onclick = () => {
      const mid = parseInt(document.getElementById('coopMissionSelect').value, 10) || 1;
      if (window.SKY_NET && window.SKY_NET.isConnected()) {
        window.SKY_NET.send({ type: 'start', missionId: mid });
      }
      startMission(mid);
    };
    document.querySelectorAll('.emote-btn').forEach(eb => {
      eb.onclick = () => {
        const txt = eb.getAttribute('data-emote') || 'CHI-TOWN!!';
        if (window.SKY_NET) window.SKY_NET.send({ type: 'emote', text: txt });
        showBanner('YOU: ' + txt, '#ffd54f');
      };
    });
    document.getElementById('btnMissions').onclick = showMissions;
    document.getElementById('btnShop').onclick = showShop;
    document.getElementById('btnHighScores').onclick = showHighScores;
    document.getElementById('btnTheater').onclick = showTheater;
    document.getElementById('btnBackFromMissions').onclick = showTitle;
    document.getElementById('btnBackFromShop').onclick = showTitle;
    document.getElementById('btnBackFromScores').onclick = showTitle;
    const redeemBtn = document.getElementById('btnRedeemVip');
    if (redeemBtn) redeemBtn.onclick = redeemVipCode;
    document.getElementById('btnBackFromTheater').onclick = showTitle;
    document.getElementById('btnReviveCoins').onclick = performCoinRevive;
    document.getElementById('btnGiveUp').onclick = endGameOver;
    document.getElementById('vicSaveScoreBtn').onclick = () => submitRunHighScore('vicInitials', 'vicSavedMsg', 'vicSaveScoreBtn');
    document.getElementById('goSaveScoreBtn').onclick = () => submitRunHighScore('goInitials', 'goSavedMsg', 'goSaveScoreBtn');
    document.getElementById('vicScoresBtn').onclick = showHighScores;
    document.getElementById('goScoresBtn').onclick = showHighScores;
    document.getElementById('btnPause').onclick = togglePause;
    document.getElementById('btnResume').onclick = togglePause;
    document.getElementById('btnPauseShop').onclick = () => { clearAllEntities(); mode = 'menu'; showShop(); };
    document.getElementById('btnPauseExit').onclick = showTitle;
    document.getElementById('btnMute').onclick = () => {
      SFX.setMuted(!SFX.isMuted());
      document.getElementById('btnMute').textContent = SFX.isMuted() ? '🔇' : '🔊';
    };
    const bMus = document.getElementById('btnMusic');
    if (bMus) {
      bMus.onclick = () => {
        const next = !SFX.isMusicOn();
        SFX.setMusic(next);
        bMus.textContent = next ? '🎵' : '🔕';
        if (next && mode === 'playing') SFX.startMusic(bossActive);
      };
    }
    document.getElementById('btnSkipMovie').onclick = finishCutscene;
    document.getElementById('vicNextBtn').onclick = () => {
      const nextId = Math.min(5, currentMission.id + 1);
      if (coopActive && window.SKY_NET && window.SKY_NET.isConnected() && window.SKY_NET.getRole() === 'host') {
        window.SKY_NET.send({ type: 'start', missionId: nextId });
      }
      startMission(nextId);
    };
    document.getElementById('vicShopBtn').onclick = showShop;
    document.getElementById('vicMenuBtn').onclick = showTitle;
    document.getElementById('goRetryBtn').onclick = () => {
      if (coopActive && window.SKY_NET && window.SKY_NET.isConnected() && window.SKY_NET.getRole() === 'host') {
        window.SKY_NET.send({ type: 'start', missionId: currentMission.id });
      }
      startMission(currentMission.id);
    };
    document.getElementById('goShopBtn').onclick = showShop;
    document.getElementById('goMenuBtn').onclick = showTitle;
  }

  // Expose debug/screenshot hook so we can test & capture HD screenshots cleanly
  window.SKY_APP = {
    startMission,
    showShop,
    showMissions,
    showTitle,
    triggerBossBattle,
    triggerNova,
    swapHero,
    reloadSave(){
      save = DATA.loadSave();
      mountHeroRig(DATA.getHero(save.selectedHero));
      if (mode === 'menu') showTitle();
    },
    handleCrazyGamesLobby,
    applyCrazyUsername(uname){
      const clean = ((uname || '').toUpperCase().replace(/[^A-Z0-9]/g, '') + 'AAA').slice(0, 3);
      if (clean && (!save.lastInitials || save.lastInitials === 'KNG')) {
        save.lastInitials = clean;
        DATA.writeSave(save);
      }
    },
    setHero(id){
      if (!save.unlockedHeroes.includes(id)) save.unlockedHeroes.push(id);
      save.selectedHero = id;
      DATA.writeSave(save);
      mountHeroRig(DATA.getHero(id));
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    initThree();
    bindInputs();
    setupCoopNetworking();
    showTitle();
    tick();

    // Optional visual verification preview modes (no effect in normal play)
    const params = new URLSearchParams(window.location.search);
    const pv = params.get('preview');
    if (pv) window._skipPreviewCutscenes = true;
    if (pv === 'shop') {
      save.coins = 1250;
      showShop();
    } else if (pv === 'coop') {
      remotePeers = {
        p2: { heroId: 'rakesha', isGold: false, x: 5, y: 2, targetX: 5, targetY: 2, bank: 0, rig: null },
        p3: { heroId: 'goddess_tt', isGold: false, x: -5, y: 2, targetX: -5, targetY: 2, bank: 0, rig: null },
        p4: { heroId: 'lucky7', isGold: false, x: 8, y: 4, targetX: 8, targetY: 4, bank: 0, rig: null }
      };
      showCoopLobby();
      document.getElementById('coopRoomDisplay').textContent = 'CHI-7429';
      document.getElementById('btnLaunchCoop').disabled = false;
      document.getElementById('coopStatusBar').textContent = '★ 4/6 PLAYERS IN PRIVATE ROOM CHI-7429! Ready to soar over Chicago!';
    } else if (pv === 'scores') {
      showHighScores();
    } else if (pv === 'revive') {
      save.seenIntro = true;
      save.coins = 650;
      startMission(1);
      setTimeout(() => {
        runScore = 14820;
        lives = 0;
        openRevivePrompt();
      }, 600);
    } else if (pv === 'flight') {
      save.seenIntro = true;
      save.unlockedHeroes = ['king','rakesha','goddess_tt','ice_eli','super_eli','lucky7'];
      save.selectedHero = 'goddess_tt';
      startMission(1);
      setTimeout(() => {
        for (let i = 0; i < 3; i++) spawnEnemy();
        // Place 2 articulated 3D walking robots visibly striding down the Chicago avenue!
        const r1 = WORLD.buildStreetRobot(0xff2255);
        r1.position.set(-10, -19, -56);
        r1.userData.leftLeg.rotation.x = 0.55;
        r1.userData.rightLeg.rotation.x = -0.55;
        scene.add(r1);
        const r2 = WORLD.buildStreetRobot(0x00f0ff);
        r2.position.set(11, -19, -92);
        r2.userData.leftLeg.rotation.x = -0.5;
        r2.userData.rightLeg.rotation.x = 0.5;
        scene.add(r2);
        spawnBoostRing();
        spawnCoinLine();
        fireHeroWeapons();
        player.secondaryEnergy = 100;
        player.nova = 85;
        runScore = 8450;
        combo = 4;
      }, 600);
    } else if (pv === 'boss') {
      save.seenIntro = true;
      save.unlockedHeroes = ['king','rakesha','goddess_tt','ice_eli','super_eli','lucky7'];
      save.selectedHero = 'lucky7';
      startMission(5);
      setTimeout(() => {
        const bData = currentMission.boss;
        const mesh = WORLD.buildBossMesh(bData);
        mesh.position.set(0, 4.8, -66);
        scene.add(mesh);
        activeBoss = { data: bData, mesh, hp: bData.hp, maxHp: bData.hp, t: 1.2, introTimer: 4.5, fireTimer: 2, hitFlash: 0, phase: 1, phase2: false, phase3: false };
        bossActive = true;
        document.getElementById('bossPortrait').src = WORLD.resolveAssetUrl(bData.portrait);
        document.getElementById('bossName').textContent = bData.name + ' — PHASE 1/3';
        document.getElementById('bossBarFill').style.width = '100%';
        document.getElementById('bossBarWrap').classList.remove('hidden');
        document.getElementById('bossDefeatPortrait').src = WORLD.resolveAssetUrl(bData.portrait);
        document.getElementById('bossDefeatName').textContent = '📡 INCOMING TRANSMISSION — ' + bData.pilot.toUpperCase();
        document.getElementById('bossDefeatQuote').textContent = '"' + bData.introLine + '"';
        document.getElementById('bossDefeatComms').classList.remove('hidden');
        runScore = 24650;
        combo = 6;
      }, 650);
    } else if (pv === 'boss_explode') {
      save.seenIntro = true;
      save.selectedHero = 'goddess_tt';
      startMission(5);
      setTimeout(() => {
        const bData = currentMission.boss;
        const mesh = WORLD.buildBossMesh(bData);
        mesh.position.set(0, 5.2, -55);
        scene.add(mesh);
        const fakeBoss = { data: bData, mesh, hp: 0, maxHp: 1900 };
        bossActive = true;
        document.getElementById('bossPortrait').src = WORLD.resolveAssetUrl(bData.portrait);
        document.getElementById('bossName').textContent = bData.name;
        document.getElementById('bossBarWrap').classList.remove('hidden');
        startBossDestructionScene(fakeBoss);
        spawnExplosion(0, 5.2, -50, 0xff5500, 34, 34);
        spawnExplosion(-8, 6, -54, 0xffd700, 26, 28);
        spawnExplosion(9, 4, -52, 0xff1e56, 26, 30);
        runScore = 31200;
        combo = 7;
      }, 650);
    } else if (pv === 'phone') {
      isTouchDevice = true;
      document.body.classList.add('is-touch');
      document.body.classList.remove('is-desktop');
      save.seenIntro = true;
      save.selectedHero = 'king';
      startMission(2);
      setTimeout(() => {
        spawnBoostRing();
        spawnEnemy();
        fireHeroWeapons();
        player.nova = 100;
      }, 600);
    }
  });
})();
