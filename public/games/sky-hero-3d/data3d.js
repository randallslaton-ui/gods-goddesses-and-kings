// 3D Chicago Sky-Hero: Rise of the Five — Heroes, Missions, Bosses, Shop & Save Data
(function(){
  const HEROES = [
    {
      id: 'king',
      name: 'THE KING JR.',
      title: 'Armored Leader of Chicago',
      tagline: 'Golden Kinetic Beams & Titan Shield',
      colorHex: '#ffd54f',
      colorInt: 0xffd54f,
      accentHex: '#3b82f6',
      accentInt: 0x3b82f6,
      unlockCost: 0,
      goldenCost: 900,
      baseHp: 110,
      speed: 1.0,
      fireRate: 0.18,
      damage: 14,
      shotPattern: 'twin',
      novaName: 'GOLDEN CROWN MEGA-BEAM',
      secondaryName: 'GOLDEN TITAN RAIL-CANNON',
      secondaryType: 'rail',
      portrait: 'assets/f_king.jpg',
      spriteBack: 'assets/sprites/king/back.png',
      spriteIdle: 'assets/sprites/king/idle.png',
      spriteSpecial: 'assets/sprites/king/special.png',
      rageVideo: 'assets/scenes/rage_king.mp4',
      rigType: 'cape'
    },
    {
      id: 'rakesha',
      name: 'RAKESHA',
      title: 'Goddess of Wind & Wings',
      tagline: '3D Prism Wings & Homing Cyclone Blades',
      colorHex: '#00f0ff',
      colorInt: 0x00f0ff,
      accentHex: '#ff3bd4',
      accentInt: 0xff3bd4,
      unlockCost: 0,
      goldenCost: 900,
      baseHp: 100,
      speed: 1.18,
      fireRate: 0.16,
      damage: 13,
      shotPattern: 'prism',
      novaName: 'CELESTIAL PRISM HURRICANE',
      secondaryName: 'PRISM CYCLONE MISSILES',
      secondaryType: 'missiles',
      portrait: 'assets/f_rakesha.jpg',
      spriteBack: 'assets/sprites/rakesha/back.png',
      spriteIdle: 'assets/sprites/rakesha/idle.png',
      spriteSpecial: 'assets/sprites/rakesha/special.png',
      rageVideo: 'assets/scenes/rage_rakesha.mp4',
      rigType: 'wings'
    },
    {
      id: 'goddess_tt',
      name: 'THE GODDESS TT',
      title: 'Royal Starlight Sovereign',
      tagline: 'Cosmic Star-Lightning & 3D Star Halo',
      colorHex: '#d946ef',
      colorInt: 0xd946ef,
      accentHex: '#e2e8f0',
      accentInt: 0xe2e8f0,
      unlockCost: 0,
      goldenCost: 950,
      baseHp: 108,
      speed: 1.16,
      fireRate: 0.16,
      damage: 15,
      shotPattern: 'starlight',
      novaName: 'ROYAL STARLIGHT TEMPEST',
      secondaryName: 'STARLIGHT CLUSTER BOMB',
      secondaryType: 'cluster',
      portrait: 'assets/f_goddess_tt.jpg',
      spriteBack: 'assets/sprites/goddess_tt/back.png',
      spriteIdle: 'assets/sprites/goddess_tt/idle.png',
      spriteSpecial: 'assets/sprites/goddess_tt/special.png',
      rageVideo: 'assets/scenes/rage_super_eli.mp4',
      rigType: 'goddess_star'
    },
    {
      id: 'ice_eli',
      name: 'KID ICE GOD ELI',
      title: 'Cryo-Lightning Speedster',
      tagline: 'Supersonic Cryo Bolts & Hyper-Agility',
      colorHex: '#38bdf8',
      colorInt: 0x38bdf8,
      accentHex: '#ffffff',
      accentInt: 0xffffff,
      unlockCost: 2500,
      goldenCost: 3500,
      baseHp: 110,
      speed: 1.28,
      fireRate: 0.12,
      damage: 13,
      shotPattern: 'rapid',
      novaName: 'SUB-ZERO THUNDERSTORM',
      secondaryName: 'CRYO-FREEZE SHOCK-LANCE',
      secondaryType: 'freeze',
      portrait: 'assets/f_ice_eli.jpg',
      spriteBack: 'assets/sprites/ice_eli/back.png',
      spriteIdle: 'assets/sprites/ice_eli/idle.png',
      spriteSpecial: 'assets/sprites/ice_eli/special.png',
      rageVideo: 'assets/scenes/rage_ice_eli.mp4',
      rigType: 'lightning'
    },
    {
      id: 'super_eli',
      name: 'SUPER GOD ELIAS',
      title: 'Star-Shield Cosmic Striker',
      tagline: 'Violet Star-Fire Spread & Star-Shield',
      colorHex: '#c084fc',
      colorInt: 0xc084fc,
      accentHex: '#f472b6',
      accentInt: 0xf472b6,
      unlockCost: 5000,
      goldenCost: 4000,
      baseHp: 125,
      speed: 1.08,
      fireRate: 0.18,
      damage: 18,
      shotPattern: 'spread',
      novaName: 'VIOLET SUPERNOVA BARRAGE',
      secondaryName: 'VIOLET METEOR CANNON',
      secondaryType: 'meteors',
      portrait: 'assets/f_super_eli.jpg',
      spriteBack: 'assets/sprites/super_eli/back.png',
      spriteIdle: 'assets/sprites/super_eli/idle.png',
      spriteSpecial: 'assets/sprites/super_eli/special.png',
      rageVideo: 'assets/scenes/rage_super_eli.mp4',
      rigType: 'star'
    },
    {
      id: 'lucky7',
      name: 'BABY GOD LUCKY #7',
      title: 'Braided Heir of the Crown of Stars',
      tagline: 'Homing Emerald "7" Stars & Floating 3D Crown',
      colorHex: '#22c55e',
      colorInt: 0x22c55e,
      accentHex: '#ffd54f',
      accentInt: 0xffd54f,
      unlockCost: 8500,
      goldenCost: 5000,
      baseHp: 120,
      speed: 1.22,
      fireRate: 0.15,
      damage: 19,
      shotPattern: 'homing7',
      novaName: 'CROWN OF STARS LUCKY NOVA',
      secondaryName: 'LUCKY 7 CROWN BARRAGE',
      secondaryType: 'lucky7',
      portrait: 'assets/f_lucky7.jpg',
      spriteBack: 'assets/sprites/lucky7/back.png',
      spriteIdle: 'assets/sprites/lucky7/idle.png',
      spriteSpecial: 'assets/sprites/lucky7/special.png',
      rageVideo: 'assets/scenes/rage_lucky7.mp4',
      rigType: 'crown'
    }
  ];

  const MISSIONS = [
    {
      id: 1,
      code: 'M1',
      name: 'THE LOOP SKYLINE',
      subtitle: 'Golden Sunset Over Willis Tower',
      location: 'Downtown Chicago, IL',
      durationSec: 54,
      skyTop: 0x120a2e,
      skyHorizon: 0xff6b35,
      fogColor: 0x261438,
      fogDensity: 0.0042,
      sunColor: 0xffb347,
      ambientColor: 0x6a5590,
      buildingAccent: '#ffd54f',
      buildingAccentInt: 0xffb703,
      waterColor: 0x162447,
      landmark: 'willis',
      speed: 56,
      enemyRate: 1.28,
      rewardCoins: 260,
      starScores: [6500, 12500, 19500],
      introVideo: 'assets/scenes/ep1_story.mp4',
      introTitle: 'EPISODE 1: AN EPIC TURN OF EVENTS — CHICAGO UNDER ATTACK!',
      winVideo: 'assets/scenes/mission_win_1.mp4',
      boss: {
        name: 'MIRROR CLONE STAR-CRUISER',
        pilot: 'Mirror Clone King',
        hp: 2650,
        style: 'cruiser',
        color: 0xcbd5e1,
        glow: 0x38bdf8,
        portrait: 'assets/f_mirror.jpg',
        sprite: 'assets/sprites/mirror/idle.png',
        video: 'assets/scenes/vs_mirror.mp4',
        introLine: 'FOOLISH HEROES OF CHICAGO! BEHOLD MY MIRROR STAR-CRUISER! YOU CANNOT DEFEAT YOUR OWN REFLECTION!',
        phase3Line: 'ENOUGH! DIVERTING ALL REACTOR POWER TO MAIN CANNONS!',
        defeatLine: 'NOOOOO!! MY CRUISER IS BLOWING UP!! HOW ARE YOU THIS STRONG?!'
      }
    },
    {
      id: 2,
      code: 'M2',
      name: 'LAKE MICHIGAN & NAVY PIER',
      subtitle: 'Neon Twilight Drawbridges',
      location: 'Chicago Lakefront, IL',
      durationSec: 58,
      skyTop: 0x050b24,
      skyHorizon: 0x00c2ff,
      fogColor: 0x0a1c3d,
      fogDensity: 0.0040,
      sunColor: 0x00f0ff,
      ambientColor: 0x4869a8,
      buildingAccent: '#00f0ff',
      buildingAccentInt: 0x00f0ff,
      waterColor: 0x072d59,
      landmark: 'navypier',
      speed: 60,
      enemyRate: 1.12,
      rewardCoins: 340,
      starScores: [8500, 16000, 24000],
      introVideo: 'assets/scenes/ep2_story.mp4',
      introTitle: 'EPISODE 2: THE CROWN OF STARS — DEFEND LAKE MICHIGAN!',
      winVideo: 'assets/scenes/mission_win_1.mp4',
      boss: {
        name: 'SILVER EMPRESS STAR-CARRIER',
        pilot: 'Silver Empress',
        hp: 3650,
        style: 'carrier',
        color: 0xd8b4fe,
        glow: 0xff3bd4,
        portrait: 'assets/f_empress.jpg',
        sprite: 'assets/sprites/empress/idle.png',
        video: 'assets/scenes/vs_empress.mp4',
        introLine: 'BOW BEFORE MY SILVER STAR-CARRIER! LAKE MICHIGAN AND ALL OF CHICAGO BELONG TO ME!',
        phase3Line: 'INSOLENT HEROES! LAUNCH FULL PRISM HYPER-BARRAGE!',
        defeatLine: 'NOOOOO!! IMPOSSIBLE!! CHICAGO HEROES CANNOT DEFEAT ME!!'
      }
    },
    {
      id: 3,
      code: 'M3',
      name: 'CRYSTAL CITADEL STORM',
      subtitle: 'Aurora Ice Spires Over Chicago',
      location: 'Millennium Park Sector, IL',
      durationSec: 62,
      skyTop: 0x031326,
      skyHorizon: 0x22d3ee,
      fogColor: 0x0b2540,
      fogDensity: 0.0044,
      sunColor: 0x7dd3fc,
      ambientColor: 0x5699c4,
      buildingAccent: '#38bdf8',
      buildingAccentInt: 0x38bdf8,
      waterColor: 0x0d3b5c,
      landmark: 'crystals',
      speed: 64,
      enemyRate: 0.98,
      rewardCoins: 420,
      starScores: [11000, 19500, 29000],
      introVideo: 'assets/scenes/ep3_story.mp4',
      introTitle: 'EPISODE 3: THE CRYSTAL CITADEL — STORM OVER CHICAGO!',
      winVideo: 'assets/scenes/mission_win_2.mp4',
      boss: {
        name: 'SHADOW TITAN SKY-FORTRESS',
        pilot: 'Shadow Titan',
        hp: 4850,
        style: 'fortress',
        color: 0x475569,
        glow: 0x22d3ee,
        portrait: 'assets/f_titan.jpg',
        sprite: 'assets/sprites/titan/idle.png',
        video: 'assets/scenes/vs_titan.mp4',
        introLine: 'MY TITAN WARSHIP WILL CRUSH CHICAGO TO DUST! PREPARE FOR TOTAL OBLIVION!',
        phase3Line: 'MAXIMUM THRUST! CRUSH THEM UNDER MY FORTRESS CANNONS!',
        defeatLine: 'NOOOOO!! MY SKY-FORTRESS IS FALLING!! AAAAARGH!!'
      }
    },
    {
      id: 4,
      code: 'M4',
      name: 'VOLCANO OF THUNDER',
      subtitle: 'Crimson Lightning Storm Over Chi-Town',
      location: 'Chicago River Canyon, IL',
      durationSec: 66,
      skyTop: 0x1e050b,
      skyHorizon: 0xff4500,
      fogColor: 0x320d12,
      fogDensity: 0.0046,
      sunColor: 0xff6a00,
      ambientColor: 0x993d2e,
      buildingAccent: '#ff6a00',
      buildingAccentInt: 0xff5500,
      waterColor: 0x45120a,
      landmark: 'volcano',
      speed: 68,
      enemyRate: 0.86,
      rewardCoins: 520,
      starScores: [14000, 24000, 35000],
      introVideo: 'assets/scenes/ep4_story.mp4',
      introTitle: 'EPISODE 4: THE VOLCANO OF THUNDER — FIRE IN THE SKY!',
      winVideo: 'assets/scenes/mission_win_2.mp4',
      boss: {
        name: 'MAGMA DRAGON BATTLECRUISER',
        pilot: 'Magma Dragon',
        hp: 6200,
        style: 'dragon',
        color: 0x7f1d1d,
        glow: 0xff7b00,
        portrait: 'assets/f_magma.jpg',
        sprite: 'assets/sprites/magma/idle.png',
        video: 'assets/scenes/vs_magma.mp4',
        introLine: 'ROAAAR!! FEEL THE WRATH OF THE MAGMA STARSHIP! CHICAGO SHALL BURN TONIGHT!',
        phase3Line: 'ROAAAR!! UNLEASH THE MOLTEN SUPER-CORE!!',
        defeatLine: 'ROAAAR!! NOOOOO!! MY VOLCANIC FLAMES... GOING OUT!!'
      }
    },
    {
      id: 5,
      code: 'M5',
      name: 'ECLIPSE OVER WILLIS TOWER',
      subtitle: 'Final Battle for Chicago & The Crown',
      location: 'Willis Tower Spire, Chicago, IL',
      durationSec: 72,
      skyTop: 0x090216,
      skyHorizon: 0xb91c1c,
      fogColor: 0x1b0729,
      fogDensity: 0.0042,
      sunColor: 0xff2255,
      ambientColor: 0x6b21a8,
      buildingAccent: '#ff2266',
      buildingAccentInt: 0xff2266,
      waterColor: 0x1e0836,
      landmark: 'eclipse',
      speed: 72,
      enemyRate: 0.76,
      rewardCoins: 850,
      starScores: [18000, 30000, 44000],
      introVideo: 'assets/scenes/ep5_story.mp4',
      introTitle: 'EPISODE 5: THE SHADOW FORTRESS — ECLIPSE OVER WILLIS TOWER!',
      climaxVideo: 'assets/scenes/ep6_climax.mp4',
      winVideo: 'assets/scenes/victory.mp4',
      boss: {
        name: 'LORD UMBRA SHADOW DREADNOUGHT',
        pilot: 'Lord Umbra',
        hp: 8400,
        style: 'dreadnought',
        color: 0x1e1b4b,
        glow: 0xff1e56,
        portrait: 'assets/f_umbra.jpg',
        sprite: 'assets/sprites/umbra/idle.png',
        video: 'assets/scenes/vs_umbra.mp4',
        introLine: 'WELCOME TO THE ECLIPSE, HEROES! MY SHADOW DREADNOUGHT WILL CLAIM THE CROWN OF STARS AND CONQUER CHICAGO FOREVER!',
        phase3Line: 'IMPOSSIBLE!! OVERCLOCK THE ECLIPSE REACTOR — DESTROY THEM ALL!!',
        defeatLine: 'NOOOOO!! MY DREADNOUGHT!! THIS IS NOT THE END!! CHICAGO WILL— AAAAARGH!!'
      }
    },
    {
      id: 6,
      code: '∞',
      name: 'ENDLESS CHI-TOWN SKY-RUSH',
      subtitle: 'Infinite High-Speed Coin & Score Run',
      location: 'All Chicago Sectors',
      durationSec: 99999,
      endless: true,
      skyTop: 0x090d2c,
      skyHorizon: 0xa855f7,
      fogColor: 0x16113a,
      fogDensity: 0.0038,
      sunColor: 0xffd54f,
      ambientColor: 0x5b4c9e,
      buildingAccent: '#ffd54f',
      buildingAccentInt: 0xffd54f,
      waterColor: 0x0c1e45,
      landmark: 'willis',
      speed: 60,
      enemyRate: 1.42,
      rewardCoins: 0,
      starScores: [15000, 35000, 65000],
      boss: {
        name: 'OBSIDIAN VANGUARD DESTROYER',
        pilot: 'General Obsidian',
        hp: 4200,
        style: 'fortress',
        color: 0x1f2937,
        glow: 0xf59e0b,
        portrait: 'assets/f_obsidian.jpg',
        sprite: 'assets/sprites/obsidian/idle.png',
        video: 'assets/scenes/vs_obsidian.mp4',
        introLine: 'ALL PLASMA CANNONS LOCKED! NO CHICAGO HERO SURVIVES THE OBSIDIAN VANGUARD!',
        phase3Line: 'RED ALERT! FULL BATTERY BARRAGE!',
        defeatLine: 'NOOOOO!! THE VANGUARD IS DESTROYED!! FALL BACK!!'
      }
    }
  ];

  const UPGRADES = [
    {
      id: 'weapon',
      name: 'PLASMA FIREPOWER',
      desc: 'Adds extra beams & boosts shot damage per level',
      maxLv: 5,
      costs: [180, 340, 560, 880, 1300]
    },
    {
      id: 'armor',
      name: 'SKY-SHIELD ARMOR',
      desc: '+30 Max Shield HP & faster shield regeneration',
      maxLv: 5,
      costs: [160, 300, 490, 760, 1100]
    },
    {
      id: 'turbo',
      name: 'TURBO & COIN MAGNET',
      desc: 'Wider coin pull, faster barrel-roll & longer boost',
      maxLv: 5,
      costs: [150, 280, 450, 700, 1000]
    },
    {
      id: 'nova',
      name: 'CROWN NOVA CORE',
      desc: 'Charges Ultimate Movie Nova faster & boosts blast damage',
      maxLv: 5,
      costs: [200, 380, 620, 920, 1400]
    }
  ];

  const VIP_PACKS = [
    {
      id: 'coins_vault',
      name: 'STARTER COIN VAULT',
      price: '$1.99',
      desc: 'Instant +3,000 Sky Coins — enough to unlock Kid Ice God Eli & Upgrades!',
      code: 'CHITOWN-COINS2500',
      storeUrl: 'https://jojoicry.itch.io/chicago-sky-hero-3d-rise-of-the-heroes',
      badge: 'POPULAR'
    },
    {
      id: 'all_heroes',
      name: 'UNLOCK ALL 6 HEROES PACK',
      price: '$2.99',
      desc: 'Instantly unlocks Eli (2,500), Elias (5,000) & Lucky #7 (8,500) + 2,000 Coins!',
      code: 'CHITOWN-ALLHEROES',
      storeUrl: 'https://jojoicry.itch.io/chicago-sky-hero-3d-rise-of-the-heroes',
      badge: 'FAMILY PACK'
    },
    {
      id: 'gold_gods',
      name: 'ULTIMATE GOLDEN GODS BUNDLE',
      price: '$4.99',
      desc: 'ALL 6 Heroes + ALL 6 Ultimate Gold Forms + MAX Lv5 Upgrades + 15,000 Coins!',
      code: 'CHITOWN-GOLDGODS',
      storeUrl: 'https://jojoicry.itch.io/chicago-sky-hero-3d-rise-of-the-heroes',
      badge: 'BEST VALUE'
    }
  ];

  const MOVIES = [
    { id: 'ep1', title: 'Episode 1: An Epic Turn of Events', file: 'assets/scenes/ep1_story.mp4' },
    { id: 'ep2', title: 'Episode 2: The Crown of Stars', file: 'assets/scenes/ep2_story.mp4' },
    { id: 'ep3', title: 'Episode 3: The Crystal Citadel', file: 'assets/scenes/ep3_story.mp4' },
    { id: 'ep4', title: 'Episode 4: The Volcano of Thunder', file: 'assets/scenes/ep4_story.mp4' },
    { id: 'ep5', title: 'Episode 5: The Shadow Fortress', file: 'assets/scenes/ep5_story.mp4' },
    { id: 'ep6', title: 'Episode 6: The Five Relics Unite', file: 'assets/scenes/ep6_climax.mp4' },
    { id: 'intro', title: 'Series Launch: Heroes Over Chicago', file: 'assets/scenes/intro.mp4' },
    { id: 'king', title: 'The King Jr. — Golden Rage', file: 'assets/scenes/rage_king.mp4' },
    { id: 'rakesha', title: 'Rakesha — Prism Wings Unleashed', file: 'assets/scenes/rage_rakesha.mp4' },
    { id: 'ice_eli', title: 'Kid Ice God Eli — Cryo Lightning', file: 'assets/scenes/rage_ice_eli.mp4' },
    { id: 'super_eli', title: 'Super God Elias — Violet Star-Fire', file: 'assets/scenes/rage_super_eli.mp4' },
    { id: 'lucky7', title: 'Baby God Lucky #7 — Crown of Stars', file: 'assets/scenes/rage_lucky7.mp4' },
    { id: 'umbra', title: 'Lord Umbra — The Eclipse Threat', file: 'assets/scenes/vs_umbra.mp4' },
    { id: 'win1', title: 'Triumph Over The Lakefront', file: 'assets/scenes/mission_win_1.mp4' },
    { id: 'victory', title: 'Season Finale: Chicago Is Saved!', file: 'assets/scenes/victory.mp4' }
  ];

  const DEFAULT_LEADERBOARD = [
    { name: 'KNG', score: 28500, heroId: 'king', mission: 'M5' },
    { name: 'RAK', score: 21400, heroId: 'rakesha', mission: 'M4' },
    { name: 'GTT', score: 17200, heroId: 'goddess_tt', mission: 'M3' },
    { name: 'ELI', score: 12800, heroId: 'ice_eli', mission: 'M2' },
    { name: 'L07', score: 9400, heroId: 'lucky7', mission: 'M1' }
  ];

  const SAVE_KEY = 'ggk_chicago_sky_hero_3d_v2';

  function defaultSave(){
    return {
      coins: 2000,
      selectedHero: 'king',
      unlockedHeroes: ['king', 'rakesha', 'goddess_tt'],
      goldenHeroes: [],
      upgrades: { weapon: 1, armor: 1, turbo: 1, nova: 1 },
      unlockedMission: 1,
      missionStars: {},
      bestScores: {},
      endlessBest: 0,
      seenIntro: false,
      redeemedCodes: [],
      starter2000Granted: true,
      lastInitials: 'KNG',
      highScores: DEFAULT_LEADERBOARD.slice()
    };
  }

  function loadSave(){
    try {
      let raw = (window.CG_BRIDGE && window.CG_BRIDGE.loadCloudData) ? window.CG_BRIDGE.loadCloudData(SAVE_KEY) : null;
      if (!raw) raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const def = defaultSave();
      const merged = Object.assign(def, parsed, {
        upgrades: Object.assign(def.upgrades, parsed.upgrades || {})
      });
      if (!parsed.starter2000Granted) {
        merged.coins = Math.max(2000, merged.coins || 0);
        merged.starter2000Granted = true;
      }
      if (!Array.isArray(merged.highScores) || merged.highScores.length === 0) {
        merged.highScores = DEFAULT_LEADERBOARD.slice();
      }
      // Always keep the 3 starter adult heroes unlocked; Eli, Elias & Lucky #7 are earned with Sky Coins!
      ['king', 'rakesha', 'goddess_tt'].forEach(hid => {
        if (!merged.unlockedHeroes.includes(hid)) merged.unlockedHeroes.push(hid);
      });
      if (!merged.unlockedHeroes.includes(merged.selectedHero)) {
        merged.selectedHero = 'king';
      }
      return merged;
    } catch (e) {
      return defaultSave();
    }
  }

  function addHighScore(saveObj, initials, score, heroId, missionCode){
    const clean = ((initials || 'AAA').toUpperCase().replace(/[^A-Z0-9]/g, '') + 'AAA').slice(0, 3);
    saveObj.lastInitials = clean;
    saveObj.highScores = Array.isArray(saveObj.highScores) ? saveObj.highScores : DEFAULT_LEADERBOARD.slice();
    saveObj.highScores.push({
      name: clean,
      score: Math.max(0, Math.round(score)),
      heroId: heroId || 'king',
      mission: missionCode || 'M1'
    });
    saveObj.highScores.sort((a, b) => b.score - a.score);
    saveObj.highScores = saveObj.highScores.slice(0, 10);
    writeSave(saveObj);
    return clean;
  }

  function writeSave(s){
    try {
      const str = JSON.stringify(s);
      localStorage.setItem(SAVE_KEY, str);
      if (window.CG_BRIDGE && window.CG_BRIDGE.saveCloudData) {
        window.CG_BRIDGE.saveCloudData(SAVE_KEY, str);
      }
    } catch (e) {}
  }

  window.SKY_DATA = {
    HEROES,
    MISSIONS,
    UPGRADES,
    VIP_PACKS,
    MOVIES,
    loadSave,
    writeSave,
    addHighScore,
    getHero(id){ return HEROES.find(h => h.id === id) || HEROES[0]; },
    getMission(id){ return MISSIONS.find(m => m.id === id) || MISSIONS[0]; }
  };
})();
