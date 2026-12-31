// Gods, Goddesses & Kings — Universal Next-Gen "PS5 ULTRA" WebGL & HDR Graphics Engine
// Automatically injects real-time IBL reflections (PMREM), 2K soft shadows, ACES Filmic HDR,
// atmospheric 3D weather/light motes, and cinematic post-grading across ALL 17 games!
(function () {
  if (window.GGKUltraGfx) return;

  const path = (window.location.pathname || '').toLowerCase();
  const mGame = path.match(/\/games\/([^/]+)/);
  const GAME_ID = mGame ? mGame[1] : 'portal';

  const TIERS = ['ultra', 'high', 'fast'];
  let tier = localStorage.getItem('ggk_gfx_tier') || 'ultra';
  if (!TIERS.includes(tier)) tier = 'ultra';

  const DAYLIGHT_GAMES = new Set(['bean-defense', 'chicago-obby-3d', 'hero-tycoon-3d']);
  const VOLCANIC_GAMES = new Set(['blocky-survival-3d', 'chicago-fps-3d']);
  const CRYO_GAMES = new Set(['ice-eli-3d-freeze-run']);

  // --- Procedural HDR Environment Reflection Dome (Real-Time IBL Reflections!) ---
  function buildEnvCanvas() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');

    if (DAYLIGHT_GAMES.has(GAME_ID)) {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0.0, '#0284c7');
      gr.addColorStop(0.42, '#7dd3fc');
      gr.addColorStop(0.54, '#fef08a');
      gr.addColorStop(0.62, '#22c55e');
      gr.addColorStop(1.0, '#064e3b');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      // Bright sun specular hotspot for metallic highlights
      const sun = g.createRadialGradient(360, 68, 4, 360, 68, 62);
      sun.addColorStop(0, 'rgba(255,255,245,1)');
      sun.addColorStop(0.35, 'rgba(254,240,138,0.85)');
      sun.addColorStop(1, 'rgba(254,240,138,0)');
      g.fillStyle = sun; g.fillRect(0, 0, 512, 256);
    } else if (VOLCANIC_GAMES.has(GAME_ID)) {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0.0, '#0f0826');
      gr.addColorStop(0.45, '#4c1d95');
      gr.addColorStop(0.56, '#f97316');
      gr.addColorStop(0.70, '#ef4444');
      gr.addColorStop(1.0, '#1c0a0a');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    } else if (CRYO_GAMES.has(GAME_ID)) {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0.0, '#020617');
      gr.addColorStop(0.35, '#0369a1');
      gr.addColorStop(0.52, '#38bdf8');
      gr.addColorStop(0.65, '#00f0ff');
      gr.addColorStop(1.0, '#082f49');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      // Crisp overhead ice light strips for glossy car reflections
      g.fillStyle = 'rgba(224,242,254,0.88)';
      for (let x = 32; x < 512; x += 96) g.fillRect(x, 42, 42, 10);
    } else {
      // Cyber-Chicago Night Neon Skyline Studio Reflection Map!
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0.0, '#03071e');
      gr.addColorStop(0.38, '#1e1b4b');
      gr.addColorStop(0.50, '#0284c7');
      gr.addColorStop(0.58, '#f59e0b');
      gr.addColorStop(0.70, '#0f172a');
      gr.addColorStop(1.0, '#020617');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      // Overhead neon studio softboxes so car hoods & armor gleam like PS5 ray-tracing!
      const strips = [
        [40, 34, 110, 14, 'rgba(0,240,255,0.92)'],
        [200, 26, 120, 14, 'rgba(255,213,79,0.95)'],
        [365, 36, 105, 14, 'rgba(236,72,153,0.88)'],
        [90, 118, 85, 8, 'rgba(255,255,255,0.85)'],
        [300, 116, 95, 8, 'rgba(56,189,248,0.85)']
      ];
      strips.forEach(([x, y, w, h, col]) => { g.fillStyle = col; g.fillRect(x, y, w, h); });
    }
    return c;
  }

  // --- Atmospheric 3D Particles (Cryo Snow / Embers / Neon Chicago Starlight) ---
  function createAtmosphericMotes(THREE) {
    const count = DAYLIGHT_GAMES.has(GAME_ID) ? 75 : 130;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 70;
      pos[i * 3 + 1] = 1 + Math.random() * 26;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = CRYO_GAMES.has(GAME_ID) ? 0xe0f2fe
      : VOLCANIC_GAMES.has(GAME_ID) ? 0xfb923c
      : DAYLIGHT_GAMES.has(GAME_ID) ? 0xfef9c3
      : 0x38bdf8;
    const mat = new THREE.PointsMaterial({
      color: col,
      size: CRYO_GAMES.has(GAME_ID) ? 0.34 : 0.26,
      transparent: true,
      opacity: DAYLIGHT_GAMES.has(GAME_ID) ? 0.45 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.userData.__ggkMotes = true;
    return pts;
  }

  function animateMotes(pts) {
    if (!pts || !pts.visible) return;
    const attr = pts.geometry && pts.geometry.attributes && pts.geometry.attributes.position;
    if (!attr) return;
    const arr = attr.array;
    const fall = CRYO_GAMES.has(GAME_ID) ? -0.055 : VOLCANIC_GAMES.has(GAME_ID) ? 0.045 : 0.015;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] += fall;
      if (arr[i + 1] < 0.5) arr[i + 1] = 26;
      if (arr[i + 1] > 27) arr[i + 1] = 1;
    }
    attr.needsUpdate = true;
  }

  // --- Track Upgraded Three.js Renderers & Scenes ---
  const upgradedRenderers = new Set();
  const upgradedScenes = new WeakMap();

  function applyRendererQuality(renderer) {
    if (!renderer || typeof THREE === 'undefined') return;
    try {
      const maxDpr = tier === 'ultra' ? 2 : tier === 'high' ? 1.5 : 1;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = DAYLIGHT_GAMES.has(GAME_ID)
        ? (tier === 'ultra' ? 1.18 : 1.12)
        : (tier === 'ultra' ? 1.28 : 1.18);
      if (renderer.shadowMap) {
        renderer.shadowMap.enabled = tier !== 'fast';
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
    } catch (_) {}
  }

  function upgradeSceneMaterials(scene, envIntensity) {
    if (!scene || !scene.traverse) return;
    scene.traverse(obj => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) {
            if (m.envMapIntensity === undefined || m.envMapIntensity < envIntensity) {
              m.envMapIntensity = envIntensity;
              m.needsUpdate = true;
            }
          }
        }
      }
      if (obj.isDirectionalLight && obj.castShadow && obj.shadow && obj.shadow.mapSize) {
        const sz = tier === 'ultra' ? 2048 : 1024;
        if (obj.shadow.mapSize.width < sz && tier === 'ultra') {
          obj.shadow.mapSize.set(sz, sz);
          if (obj.shadow.map) { obj.shadow.map.dispose(); obj.shadow.map = null; }
        }
      }
    });
  }

  function ensureSceneUpgraded(renderer, scene) {
    if (!renderer || !scene || typeof THREE === 'undefined') return;
    if (!upgradedRenderers.has(renderer)) {
      upgradedRenderers.add(renderer);
      applyRendererQuality(renderer);
    }

    let state = upgradedScenes.get(scene);
    if (!state) {
      state = { envRT: null, motes: null, frame: 0 };
      try {
        if (typeof THREE.PMREMGenerator === 'function') {
          const pmrem = new THREE.PMREMGenerator(renderer);
          pmrem.compileEquirectangularShader();
          const envTex = new THREE.CanvasTexture(buildEnvCanvas());
          envTex.encoding = THREE.sRGBEncoding;
          envTex.mapping = THREE.EquirectangularReflectionMapping;
          state.envRT = pmrem.fromEquirectangular(envTex);
          scene.environment = state.envRT.texture;
          envTex.dispose();
          pmrem.dispose();
        }
      } catch (_) {}

      try {
        const motes = createAtmosphericMotes(THREE);
        motes.visible = tier !== 'fast';
        scene.add(motes);
        state.motes = motes;
      } catch (_) {}

      upgradeSceneMaterials(scene, tier === 'ultra' ? 1.5 : 1.15);
      upgradedScenes.set(scene, state);
    }

    state.frame++;
    if (state.motes) {
      state.motes.visible = tier !== 'fast';
      if (tier !== 'fast') animateMotes(state.motes);
    }
    // Periodically refresh newly spawned meshes (cars, turrets, enemies, buildings) so they also get IBL reflections!
    if (state.frame % 90 === 0 && tier !== 'fast') {
      upgradeSceneMaterials(scene, tier === 'ultra' ? 1.45 : 1.15);
    }
  }

  function hookThree() {
    if (typeof THREE === 'undefined' || !THREE.WebGLRenderer || THREE.WebGLRenderer.prototype.__ggkUltraHooked) return;
    const origRender = THREE.WebGLRenderer.prototype.render;
    THREE.WebGLRenderer.prototype.__ggkUltraHooked = true;
    THREE.WebGLRenderer.prototype.render = function (scene, camera) {
      if (tier !== 'fast') {
        ensureSceneUpgraded(this, scene);
      } else {
        if (!upgradedRenderers.has(this)) { upgradedRenderers.add(this); applyRendererQuality(this); }
        const st = upgradedScenes.get(scene);
        if (st && st.motes) st.motes.visible = false;
      }
      return origRender.apply(this, arguments);
    };
  }

  // --- Screen-Space HDR Grading & Cinematic Vignette Overlay (Applies to ALL 17 3D + 2D Games!) ---
  let vigEl = null;
  function syncPostOverlay() {
    let styleEl = document.getElementById('ggkUltraStyle');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'ggkUltraStyle';
      document.head.appendChild(styleEl);
    }
    if (tier === 'ultra') {
      styleEl.textContent = `
        canvas { filter: contrast(1.07) saturate(1.16) brightness(1.03); }
      `;
    } else if (tier === 'high') {
      styleEl.textContent = `
        canvas { filter: contrast(1.03) saturate(1.08); }
      `;
    } else {
      styleEl.textContent = '';
    }

    if (!vigEl && document.body) {
      vigEl = document.createElement('div');
      vigEl.id = 'ggkUltraVignette';
      vigEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 64%,rgba(2,6,23,0.34) 100%),linear-gradient(180deg,rgba(56,189,248,0.06) 0%,rgba(0,0,0,0) 18%);transition:opacity .25s';
      document.body.appendChild(vigEl);
    }
    if (vigEl) vigEl.style.opacity = tier === 'ultra' ? '1' : tier === 'high' ? '0.55' : '0';
  }

  // --- Live Graphics Quality Pill Mounted Cleanly Beside Voice Toggle ---
  function mountGfxToggle() {
    if (!document.body || document.getElementById('ggkGfxToggle')) return;
    let bar = document.getElementById('ggkTopPillBar');
    const voiceBtn = document.getElementById('ggkVoiceToggle');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ggkTopPillBar';
      bar.style.cssText = path.includes('/casino')
        ? 'position:fixed;bottom:10px;left:12px;z-index:9999;display:flex;align-items:center;gap:6px;pointer-events:none'
        : 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:6px;pointer-events:none';
      document.body.appendChild(bar);
    }
    if (voiceBtn && voiceBtn.parentNode !== bar) {
      voiceBtn.style.position = 'static';
      voiceBtn.style.transform = 'none';
      voiceBtn.style.pointerEvents = 'auto';
      bar.appendChild(voiceBtn);
    }

    const btn = document.createElement('button');
    btn.id = 'ggkGfxToggle';
    btn.style.cssText = 'pointer-events:auto;background:rgba(5,8,20,.86);color:#00f0ff;border:1.5px solid rgba(0,240,255,.65);border-radius:99px;padding:4px 11px;font-size:11px;font-weight:900;cursor:pointer;backdrop-filter:blur(4px);font-family:Segoe UI,system-ui,sans-serif;white-space:nowrap';
    const syncLabel = () => {
      if (tier === 'ultra') {
        btn.textContent = '⚡ GFX: PS5 ULTRA';
        btn.style.color = '#00f0ff';
        btn.style.borderColor = 'rgba(0,240,255,.75)';
      } else if (tier === 'high') {
        btn.textContent = '✨ GFX: HIGH HD';
        btn.style.color = '#ffd54f';
        btn.style.borderColor = 'rgba(255,213,79,.65)';
      } else {
        btn.textContent = '🚀 GFX: FAST';
        btn.style.color = '#cbd5e1';
        btn.style.borderColor = 'rgba(148,163,184,.5)';
      }
    };
    syncLabel();
    btn.onclick = (e) => {
      e.stopPropagation();
      tier = TIERS[(TIERS.indexOf(tier) + 1) % TIERS.length];
      localStorage.setItem('ggk_gfx_tier', tier);
      syncLabel();
      syncPostOverlay();
      upgradedRenderers.forEach(applyRendererQuality);
      if (window.GGKVoice) GGKVoice.sfx('powerup');
    };
    bar.appendChild(btn);
  }

  function init() {
    hookThree();
    syncPostOverlay();
    mountGfxToggle();
  }

  hookThree();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  setTimeout(init, 250);

  window.GGKUltraGfx = {
    getTier: () => tier,
    setTier: (t) => {
      if (!TIERS.includes(t)) return;
      tier = t;
      localStorage.setItem('ggk_gfx_tier', tier);
      syncPostOverlay();
      upgradedRenderers.forEach(applyRendererQuality);
    }
  };
})();
