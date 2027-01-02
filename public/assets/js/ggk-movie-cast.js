// Gods, Goddesses & Kings — Universal Movie Cast Sprite & 3D Cutout Engine (All 40 Games)
// Provides studio-quality transparent full-body movie heroes & villains for both 3D Three.js and 2D Canvas/DOM games.
(function () {
  if (window.GGKMovieCast) return;

  const HEROES = [
    { id: 'king', name: 'The King Jr.', sprite: '/assets/heroes/king_sprite.png', portrait: '/assets/heroes/king.jpg', color: '#ffd54f', hex: 0xffd54f, role: 'Golden Sovereign' },
    { id: 'rakesha', name: 'Rakesha', sprite: '/assets/heroes/rakesha_sprite.png', portrait: '/assets/heroes/rakesha.jpg', color: '#22d3ee', hex: 0x22d3ee, role: 'Wind & Wings' },
    { id: 'goddess_tt', name: 'The Goddess TT', sprite: '/assets/heroes/goddess_tt_sprite.png', portrait: '/assets/heroes/goddess_tt.jpg', color: '#c084fc', hex: 0xc084fc, role: 'Cosmic Starlight' },
    { id: 'ice_eli', name: 'Kid Ice God Eli', sprite: '/assets/heroes/ice_eli_sprite.png', portrait: '/assets/heroes/ice_eli.jpg', color: '#38bdf8', hex: 0x38bdf8, role: 'Cryo-Lightning' },
    { id: 'super_elias', name: 'Super God Elias', sprite: '/assets/heroes/super_eli_sprite.png', portrait: '/assets/heroes/super_elias.jpg', color: '#a855f7', hex: 0xa855f7, role: 'Violet Star-Shield' },
    { id: 'lucky7', name: 'Baby God Lucky #7', sprite: '/assets/heroes/lucky7_sprite.png', portrait: '/assets/heroes/lucky7.jpg', color: '#10b981', hex: 0x10b981, role: 'Crown of Stars' }
  ];

  const VILLAINS = [
    { id: 'umbra', name: 'Lord Umbra', sprite: '/assets/heroes/villain_umbra.png', portrait: '/assets/heroes/villain_umbra.png', color: '#ef4444', hex: 0xef4444, role: 'Shadow Overlord' },
    { id: 'empress', name: 'Shadow Empress', sprite: '/assets/heroes/villain_empress.png', portrait: '/assets/heroes/villain_empress.png', color: '#38bdf8', hex: 0x38bdf8, role: 'Frost Tyrant' },
    { id: 'magma', name: 'Magma Crusher', sprite: '/assets/heroes/villain_magma.png', portrait: '/assets/heroes/villain_magma.png', color: '#f97316', hex: 0xf97316, role: 'Volcanic Brute' },
    { id: 'obsidian', name: 'Obsidian Knight', sprite: '/assets/heroes/villain_obsidian.png', portrait: '/assets/heroes/villain_obsidian.png', color: '#a855f7', hex: 0xa855f7, role: 'Dark Vanguard' },
    { id: 'titan', name: 'Shadow Titan', sprite: '/assets/heroes/villain_titan.png', portrait: '/assets/heroes/villain_titan.png', color: '#f43f5e', hex: 0xf43f5e, role: 'Colossus Boss' }
  ];

  const imgCache = new Map();
  const texCache = new Map();

  function getImg(url) {
    if (!url) return null;
    let im = imgCache.get(url);
    if (!im) {
      im = new Image();
      im.crossOrigin = 'anonymous';
      im.src = url;
      imgCache.set(url, im);
    }
    return im;
  }

  // Preload core sprites immediately so first frame draws cleanly
  HEROES.forEach(h => { getImg(h.sprite); getImg(h.portrait); });
  VILLAINS.forEach(v => { getImg(v.sprite); });

  function getHero(idOrIdx) {
    if (typeof idOrIdx === 'number') return HEROES[((idOrIdx % HEROES.length) + HEROES.length) % HEROES.length];
    const k = String(idOrIdx || '').toLowerCase();
    return HEROES.find(h => h.id === k || h.name.toLowerCase().includes(k)) || HEROES[0];
  }

  function getVillain(idOrIdx) {
    if (typeof idOrIdx === 'number') return VILLAINS[((idOrIdx % VILLAINS.length) + VILLAINS.length) % VILLAINS.length];
    const k = String(idOrIdx || '').toLowerCase();
    return VILLAINS.find(v => v.id === k || v.name.toLowerCase().includes(k)) || VILLAINS[0];
  }

  function getActiveHero(fallbackId) {
    try {
      const saved = JSON.parse(localStorage.getItem('ggk_active_roster_hero') || 'null');
      if (saved && saved.hero_name) {
        const lower = saved.hero_name.toLowerCase();
        const match = HEROES.find(h => lower.includes(h.id.replace('_', ' ')) || h.name.toLowerCase() === lower || (h.id === 'goddess_tt' && lower.includes('goddess')) || (h.id === 'lucky7' && lower.includes('lucky')) || (h.id === 'ice_eli' && lower.includes('ice')) || (h.id === 'super_elias' && lower.includes('elias')));
        if (match) return match;
        if (saved.image_url) {
          return { id: 'fan', name: saved.hero_name, sprite: saved.image_url, portrait: saved.image_url, color: '#4ade80', hex: 0x4ade80, isFan: true };
        }
      }
    } catch (_) {}
    return getHero(fallbackId || 'king');
  }

  function drawSprite(ctx, url, cx, cy, w, h, opts) {
    opts = opts || {};
    const im = getImg(url);
    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts.glow) {
      ctx.shadowColor = opts.glow;
      ctx.shadowBlur = opts.glowBlur || 16;
    }
    if (im && im.complete && im.naturalWidth > 0) {
      const aspect = im.naturalWidth / im.naturalHeight;
      let dw = w, dh = h;
      if (w && !h) dh = w / aspect;
      else if (h && !w) dw = h * aspect;
      else if (opts.fit !== false) {
        if (dw / dh > aspect) dw = dh * aspect;
        else dh = dw / aspect;
      }
      ctx.translate(cx, cy);
      if (opts.rot) ctx.rotate(opts.rot);
      if (opts.flipX) ctx.scale(-1, 1);
      if (opts.filter) ctx.filter = opts.filter;
      ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
      ctx.filter = 'none';
      if (opts.ring) {
        ctx.strokeStyle = opts.ring;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, dh * 0.44, dw * 0.42, Math.max(4, dh * 0.12), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = opts.fallback || '#ffd54f';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(w || 28, h || 28) * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMedallion(ctx, url, cx, cy, r, borderCol, badgeText) {
    const im = getImg(url);
    ctx.save();
    ctx.shadowColor = borderCol || '#ffd54f';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0b1126';
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (im && im.complete && im.naturalWidth > 0) {
      const iw = im.naturalWidth, ih = im.naturalHeight;
      const sc = Math.max((r * 2) / iw, (r * 2) / ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(im, cx - dw / 2, cy - r, dw, dh);
    }
    ctx.restore();
    ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.strokeStyle = borderCol || '#ffd54f';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    if (badgeText) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#050814';
      ctx.beginPath();
      ctx.arc(cx + r * 0.65, cy - r * 0.65, Math.max(7, r * 0.36), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = `900 ${Math.max(9, Math.round(r * 0.48))}px Segoe UI, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, cx + r * 0.65, cy - r * 0.65);
    }
    ctx.restore();
  }

  function getTex(THREE, url) {
    if (!THREE || !url) return null;
    if (texCache.has(url)) return texCache.get(url);
    const loader = new THREE.TextureLoader();
    const tx = loader.load(url);
    if (THREE.sRGBEncoding !== undefined) tx.encoding = THREE.sRGBEncoding;
    texCache.set(url, tx);
    return tx;
  }

  function make3DCharacter(THREE, url, opts) {
    opts = opts || {};
    const h = opts.height || 3.2;
    const w = opts.width || (h * 0.74);
    const yOff = opts.yOffset !== undefined ? opts.yOffset : (h * 0.52);
    const glowHex = opts.glowHex !== undefined ? opts.glowHex : 0xffd54f;
    const g = new THREE.Group();

    // Soft ground shadow disc
    if (opts.shadow !== false) {
      const sh = new THREE.Mesh(
        new THREE.CircleGeometry(w * 0.42, 20),
        new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.42, depthWrite: false })
      );
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.04;
      g.add(sh);
    }

    // Glowing movie aura ring at feet
    if (opts.ring !== false) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(w * 0.34, w * 0.48, 28),
        new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.07;
      g.add(ring);
      g.userData.auraRing = ring;
    }

    // Crisp transparent Movie Character Sprite
    const tx = getTex(THREE, url);
    const spMat = new THREE.SpriteMaterial({ map: tx, transparent: true, alphaTest: 0.06 });
    const sp = new THREE.Sprite(spMat);
    sp.scale.set(w, h, 1);
    sp.position.y = yOff;
    g.add(sp);

    g.userData.sprite = sp;
    g.userData.baseY = yOff;
    return g;
  }

  // Optional crisp Matchup VS Strip helper for board/puzzle/card games
  function mountCastBanner(opts) {
    opts = opts || {};
    if (!document.body || document.getElementById('ggkMovieCastStrip')) return;
    const h = getActiveHero(opts.heroId || 'king');
    const v = getVillain(opts.villainId || 'umbra');
    const bar = document.createElement('div');
    bar.id = 'ggkMovieCastStrip';
    bar.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:12px;margin:4px auto 8px;padding:5px 14px;background:rgba(10,15,35,.88);border:1.5px solid rgba(255,213,79,.45);border-radius:99px;max-width:min(95vw,520px);box-shadow:0 6px 20px rgba(0,0,0,.45)';
    bar.innerHTML = `
      <div style="display:flex;align-items:center;gap:7px">
        <img src="${h.sprite}" alt="${h.name}" style="width:36px;height:36px;object-fit:contain;filter:drop-shadow(0 0 6px ${h.color})">
        <div style="text-align:left;line-height:1.15"><div style="font-size:11.5px;font-weight:900;color:${h.color}">${h.name}</div><div style="font-size:9.5px;color:#94a3b8;font-weight:800">${opts.heroLabel || 'MOVIE HERO'}</div></div>
      </div>
      <div style="font-weight:900;font-size:12px;color:#fde047;padding:2px 8px;border-radius:99px;background:rgba(255,213,79,.15);border:1px solid rgba(255,213,79,.45)">VS</div>
      <div style="display:flex;align-items:center;gap:7px">
        <div style="text-align:right;line-height:1.15"><div style="font-size:11.5px;font-weight:900;color:${v.color}">${v.name}</div><div style="font-size:9.5px;color:#fda4af;font-weight:800">${opts.villainLabel || 'MOVIE VILLAIN'}</div></div>
        <img src="${v.sprite}" alt="${v.name}" style="width:36px;height:36px;object-fit:contain;filter:drop-shadow(0 0 6px ${v.color})">
      </div>
    `;
    const hud = document.querySelector('.hud');
    if (hud && hud.parentNode) hud.parentNode.insertBefore(bar, hud);
    else {
      const h1 = document.querySelector('h1');
      if (h1 && h1.parentNode) h1.parentNode.insertBefore(bar, h1.nextSibling);
      else document.body.insertBefore(bar, document.body.firstChild);
    }
  }

  window.GGKMovieCast = {
    HEROES,
    VILLAINS,
    getHero,
    getVillain,
    getActiveHero,
    getImg,
    getTex,
    drawSprite,
    drawMedallion,
    make3DCharacter,
    mountCastBanner
  };
})();
