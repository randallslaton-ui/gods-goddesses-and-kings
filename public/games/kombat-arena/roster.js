// Complete 12-Fighter Roster (5 Family Heroes + 7 Bad Guy Variations!) + 5 Iconic 2.5D Arenas!

window.FIGHTERS = [
  // ================= THE 5 FAMILY HEROES =================
  {
    id: 'king', team: 'HERO', name: 'THE KING JR.', subtitle: 'Sovereign of the Gauntlet',
    img: 'assets/f_king.jpg',
    primary: '#1E3A8A', secondary: '#FACC15', trim: '#0F172A', skin: '#7C4A2D', aura: '#FACC15',
    scale: 1.08, speed: 5.3, power: 1.18, weight: 1.15, maxHp: 1120,
    isBaby: false, hasCape: true, hasWings: false,
    specialName: 'GAUNTLET OF STORMS',
    specialDesc: 'Golden lightning ground-slam shockwave!',
    rageName: 'TRUE ROYAL AWAKENING',
    rageQuote: '"TRUE POWER COMES FROM FAMILY!!"',
    specialType: 'groundWave'
  },
  {
    id: 'rakesha', team: 'HERO', name: 'RAKESHA', subtitle: 'Goddess of Wind & Wings',
    img: 'assets/f_rakesha.jpg',
    primary: '#F8FAFC', secondary: '#06B6D4', trim: '#EC4899', skin: '#8B5A3C', aura: '#22D3EE',
    scale: 1.03, speed: 6.4, power: 1.02, weight: 0.94, maxHp: 1000,
    isBaby: false, hasCape: false, hasWings: true,
    specialName: 'PRISM CYCLONE GUST',
    specialDesc: 'Cyan-magenta tornado that launches foes for air juggles!',
    rageName: 'CELESTIAL PHOENIX TEMPEST',
    rageQuote: '"FEEL THE WRATH OF THE SKY!!"',
    specialType: 'cycloneLaunch'
  },
  {
    id: 'ice_eli', team: 'HERO', name: 'KID ICE GOD ELI', subtitle: 'Cryo-Lightning Speedster',
    img: 'assets/f_ice_eli.jpg',
    primary: '#2563EB', secondary: '#38BDF8', trim: '#E0F2FE', skin: '#8D5B3E', aura: '#38BDF8',
    scale: 0.92, speed: 7.2, power: 0.96, weight: 0.90, maxHp: 960,
    isBaby: false, hasCape: false, hasWings: false,
    specialName: 'SUB-ZERO CRYO FREEZE',
    specialDesc: 'Freezes opponents solid in ice for free Tekken combos!',
    rageName: 'STARLIGHT BOOTS BLITZ',
    rageQuote: '"TOO FAST TO EVEN SEE ME!!"',
    specialType: 'freezeShard'
  },
  {
    id: 'super_eli', team: 'HERO', name: 'KID SUPER GOD ELI', subtitle: 'Violet Star-Fire Striker',
    img: 'assets/f_super_eli.jpg',
    primary: '#6D28D9', secondary: '#C084FC', trim: '#E2E8F0', skin: '#8D5B3E', aura: '#C084FC',
    scale: 0.92, speed: 6.0, power: 1.15, weight: 0.96, maxHp: 1020,
    isBaby: false, hasCape: false, hasWings: false,
    specialName: 'VIOLET STAR-FIRE BLAST',
    specialDesc: 'Guard-crushing violet star-fire meteor!',
    rageName: 'SUPERNOVA STAR-BREAKER',
    rageQuote: '"TIME TO LIGHT UP THE GALAXY!!"',
    specialType: 'starBlast'
  },
  {
    id: 'lucky7', team: 'HERO', name: 'BABY GOD LUCKY #7', subtitle: 'Keeper of the Crown of Stars',
    img: 'assets/f_lucky7.jpg',
    primary: '#059669', secondary: '#FACC15', trim: '#FDE047', skin: '#7A492C', aura: '#4ADE80',
    scale: 0.78, speed: 6.6, power: 1.08, weight: 0.85, maxHp: 980,
    isBaby: true, hasCape: true, hasWings: false,
    specialName: 'LUCKY "7" MIRACLE WAVE',
    specialDesc: 'Bouncing emerald "7" energy burst that crushes guard!',
    rageName: 'GRAND LUCKY "7" SUPERNOVA',
    rageQuote: '"SEVEN!! *GIGGLES* 🍀👑"',
    specialType: 'luckySeven'
  },

  // ================= 7 BAD GUY VARIATIONS =================
  {
    id: 'mirror', team: 'VILLAIN', name: 'MIRROR CLONE KING', subtitle: 'Crystal Labyrinth Evil Twin (Ep 3)',
    img: 'assets/f_mirror.jpg',
    primary: '#64748B', secondary: '#67E8F9', trim: '#E2E8F0', skin: '#94A3B8', aura: '#67E8F9',
    scale: 1.06, speed: 5.8, power: 1.06, weight: 1.04, maxHp: 1020,
    isBaby: false, hasCape: true, hasWings: false,
    specialName: 'MIRROR PRISM COUNTER',
    specialDesc: 'Shards of silver crystal burst across the arena!',
    rageName: 'SHATTERED REFLECTION BLITZ',
    rageQuote: '"I COPY EVERY MOVE YOU MAKE!"',
    specialType: 'crystalSpike'
  },
  {
    id: 'empress', team: 'VILLAIN', name: 'SILVER EMPRESS', subtitle: 'Crystal Citadel Challenger (Ep 3)',
    img: 'assets/f_empress.jpg',
    primary: '#CBD5E1', secondary: '#38BDF8', trim: '#818CF8', skin: '#94A3B8', aura: '#A5F3FC',
    scale: 1.04, speed: 6.2, power: 1.08, weight: 0.98, maxHp: 1040,
    isBaby: false, hasCape: true, hasWings: false,
    specialName: 'MIRROR CRYSTAL LANCE',
    specialDesc: 'Summons razor diamond spikes straight under the foe!',
    rageName: 'CITADEL PRISM SHATTER',
    rageQuote: '"PROVE YOU ARE WORTHY!!"',
    specialType: 'crystalSpike'
  },
  {
    id: 'titan', team: 'VILLAIN', name: 'SHADOW TITAN', subtitle: 'Colossal Space Golem (Ep 2)',
    img: 'assets/f_titan.jpg',
    primary: '#3B0764', secondary: '#A855F7', trim: '#1E1B4B', skin: '#4C1D95', aura: '#A855F7',
    scale: 1.18, speed: 4.5, power: 1.24, weight: 1.32, maxHp: 1180,
    isBaby: false, hasCape: false, hasWings: false,
    specialName: 'GRAVITY VOID SLAM',
    specialDesc: 'Massive dark gravity shockwave shakes the floor!',
    rageName: 'COSMIC TITAN METEOR CRUSH',
    rageQuote: '"CRUSHED BY THE VOID!!"',
    specialType: 'groundWave'
  },
  {
    id: 'magma', team: 'VILLAIN', name: 'MAGMA DRAGON', subtitle: 'Volcanic Beast of Mount Pyre (Ep 4)',
    img: 'assets/f_magma.jpg',
    primary: '#991B1B', secondary: '#FACC15', trim: '#EA580C', skin: '#7F1D1D', aura: '#F97316',
    scale: 1.15, speed: 5.4, power: 1.22, weight: 1.22, maxHp: 1140,
    isBaby: false, hasCape: false, hasWings: true,
    specialName: 'MOLTEN LAVA FIREBALL',
    specialDesc: 'Scorching volcano fireball that melts right through blocks!',
    rageName: 'MOUNT PYRE ERUPTION NOVA',
    rageQuote: '"ROOOAAAR!! BURN IN MAGMA!!"',
    specialType: 'fireball'
  },
  {
    id: 'obsidian', team: 'VILLAIN', name: 'GENERAL OBSIDIAN', subtitle: 'Shadow Fortress Heavy (Ep 5)',
    img: 'assets/f_obsidian.jpg',
    primary: '#18181B', secondary: '#F97316', trim: '#DC2626', skin: '#27272A', aura: '#F97316',
    scale: 1.14, speed: 4.9, power: 1.25, weight: 1.26, maxHp: 1170,
    isBaby: false, hasCape: false, hasWings: false,
    specialName: 'OBSIDIAN EARTHQUAKE',
    specialDesc: 'Armor-clad seismic slam launches opponents sky-high!',
    rageName: 'DARK MATTER CRUSHER',
    rageQuote: '"NOTHING BREAKS MY ARMOR!!"',
    specialType: 'groundWave'
  },
  {
    id: 'malakor', team: 'VILLAIN', name: 'LORD MALAKOR', subtitle: 'Crimson Shadow-Dragon (Season 2)',
    img: 'assets/f_malakor.jpg',
    primary: '#450A0A', secondary: '#F43F5E', trim: '#FACC15', skin: '#7F1D1D', aura: '#F43F5E',
    scale: 1.13, speed: 6.1, power: 1.20, weight: 1.12, maxHp: 1130,
    isBaby: false, hasCape: false, hasWings: true,
    specialName: 'CRIMSON DRAGON BREATH',
    specialDesc: 'Blazing crimson shadow-flame stream across the stage!',
    rageName: 'DRAGON THRONE INFERNO',
    rageQuote: '"THE DRAGON THRONE IS MINE!!"',
    specialType: 'fireball'
  },
  {
    id: 'umbra', team: 'VILLAIN', name: 'LORD UMBRA', subtitle: 'Supreme Boss of the Shadow Armada',
    img: 'assets/f_umbra.jpg',
    primary: '#1E1B4B', secondary: '#EF4444', trim: '#7C3AED', skin: '#312E81', aura: '#EF4444',
    scale: 1.14, speed: 5.8, power: 1.22, weight: 1.16, maxHp: 1160,
    isBaby: false, hasCape: true, hasWings: false,
    specialName: 'SHADOW RIFT SLASH',
    specialDesc: 'Piercing crimson-violet shadow rift energy beam!',
    rageName: 'ECLIPSE COLOSSUS CANNON',
    rageQuote: '"BOW BEFORE ETERNAL SHADOW!!"',
    specialType: 'shadowBeam'
  }
];

window.ARENAS = [
  {
    id: 'rooftop', name: 'Chicago Skyline Rooftop', ep: 'Chicago, IL • Ep 1',
    skyTop: '#0F172A', skyMid: '#312E81', skyBot: '#EA580C',
    floorA: '#1E293B', floorB: '#334155', lineCol: '#FACC15', theme: 'city'
  },
  {
    id: 'space', name: 'Crown of Stars Orbit', ep: 'Episode 2',
    skyTop: '#020617', skyMid: '#1E1B4B', skyBot: '#581C87',
    floorA: '#1E1B4B', floorB: '#312E81', lineCol: '#38BDF8', theme: 'space'
  },
  {
    id: 'citadel', name: 'The Crystal Citadel', ep: 'Episode 3',
    skyTop: '#082F49', skyMid: '#0E7490', skyBot: '#67E8F9',
    floorA: '#0C4A6E', floorB: '#155E75', lineCol: '#A5F3FC', theme: 'crystal'
  },
  {
    id: 'volcano', name: 'Mount Pyre Volcano', ep: 'Episode 4',
    skyTop: '#2B0606', skyMid: '#7F1D1D', skyBot: '#EA580C',
    floorA: '#1C1917', floorB: '#292524', lineCol: '#F97316', theme: 'volcano'
  },
  {
    id: 'fortress', name: 'Shadow Fortress Sky-Deck', ep: 'Episodes 5 & 6',
    skyTop: '#09090B', skyMid: '#4C0519', skyBot: '#9F1239',
    floorA: '#18181B', floorB: '#27272A', lineCol: '#F43F5E', theme: 'fortress'
  }
];
