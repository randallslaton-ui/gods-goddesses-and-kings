// Gods, Goddesses & Kings — Universal Global Playable Superhero Roster across ALL 17 Games!
// Loads every community-forged Superhero from /api/global-roster into EVERY game, lets any player
// pick & play as any Founding Family Hero OR Global Fan Superhero, and tags leaderboard scores!
(function () {
  if (window.GGKGlobalRoster) return;

  const path = (window.location.pathname || '').toLowerCase();
  if (!path.includes('/games/')) return;

  const CORE_HEROES = [
    { id: 'core_king', hero_name: 'The King Jr.', power_theme: 'Golden Sovereign', image_url: '/assets/heroes/king.jpg', isCore: true },
    { id: 'core_rakesha', hero_name: 'Rakesha', power_theme: 'Prism Wings', image_url: '/assets/heroes/rakesha.jpg', isCore: true },
    { id: 'core_tt', hero_name: 'The Goddess TT', power_theme: 'Cosmic Starlight', image_url: '/assets/heroes/goddess_tt.jpg', isCore: true },
    { id: 'core_eli', hero_name: 'Kid Ice God Eli', power_theme: 'Cryo-Lightning', image_url: '/assets/heroes/ice_eli.jpg', isCore: true },
    { id: 'core_elias', hero_name: 'Super God Elias', power_theme: 'Violet Star-Shield', image_url: '/assets/heroes/super_elias.jpg', isCore: true },
    { id: 'core_lucky7', hero_name: 'Baby God Lucky #7', power_theme: 'Lucky #7 Crown', image_url: '/assets/heroes/lucky7.jpg', isCore: true }
  ];

  let allHeroes = CORE_HEROES.slice();
  let activeHero = null;
  try {
    const saved = JSON.parse(localStorage.getItem('ggk_active_roster_hero') || 'null');
    if (saved && saved.hero_name && saved.image_url) activeHero = saved;
  } catch (_) {}

  // Intercept /api/scores POSTs so scores automatically post under your chosen Global Roster Superhero!
  if (typeof window.fetch === 'function' && !window.__ggkRosterFetchHooked) {
    window.__ggkRosterFetchHooked = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (activeHero && url.includes('/api/scores') && init && init.body && typeof init.body === 'string') {
          const parsed = JSON.parse(init.body);
          if (parsed && typeof parsed === 'object') {
            parsed.hero = activeHero.hero_name;
            init = Object.assign({}, init, { body: JSON.stringify(parsed) });
          }
        }
      } catch (_) {}
      return origFetch(input, init);
    };
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  let pillBtn = null, modalEl = null, badgeEl = null;

  function updateActiveBadge() {
    if (!document.body) return;
    if (!badgeEl) {
      badgeEl = document.createElement('div');
      badgeEl.id = 'ggkActiveHeroBadge';
      badgeEl.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147483610;display:none;align-items:center;gap:7px;background:rgba(5,9,24,.88);border:1.5px solid #ffd54f;border-radius:99px;padding:3px 10px 3px 4px;cursor:pointer;backdrop-filter:blur(4px);font-family:Segoe UI,system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.45)';
      badgeEl.onclick = (e) => { e.stopPropagation(); toggleModal(true); };
      document.body.appendChild(badgeEl);
    }
    if (activeHero) {
      badgeEl.style.display = 'flex';
      badgeEl.innerHTML = `<img src="${esc(activeHero.image_url)}" style="width:26px;height:26px;border-radius:50%;object-fit:cover;object-position:top;border:1.5px solid #00f0ff"><div style="line-height:1.1"><div style="font-size:10.5px;font-weight:900;color:#ffd54f">${esc(activeHero.hero_name)}</div><div style="font-size:8.5px;color:#00f0ff;font-weight:800">ACTIVE ROSTER HERO</div></div>`;
    } else {
      badgeEl.style.display = 'none';
    }
    if (pillBtn) {
      const fanCnt = Math.max(0, allHeroes.length - CORE_HEROES.length);
      pillBtn.textContent = fanCnt > 0 ? `🦸 ROSTER (${allHeroes.length})` : '🦸 ROSTER';
    }
  }

  function renderGrid() {
    if (!modalEl) return;
    const grid = modalEl.querySelector('#ggkRosterGrid');
    if (!grid) return;
    grid.innerHTML = allHeroes.map((h, idx) => {
      const sel = activeHero && activeHero.hero_name === h.hero_name;
      return `<div class="ggk-rcard" data-ridx="${idx}" style="background:${sel ? '#1e1b4b' : '#0f172a'};border:2px solid ${sel ? '#ffd54f' : 'rgba(148,163,184,.3)'};border-radius:12px;padding:8px;cursor:pointer;text-align:center;transition:transform .12s">
        <img src="${esc(h.image_url)}" style="width:58px;height:58px;border-radius:50%;object-fit:cover;object-position:top;border:2px solid ${h.isCore ? '#00f0ff' : '#4ade80'}">
        <div style="font-size:11.5px;font-weight:900;color:#ffd54f;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(h.hero_name)}</div>
        <div style="font-size:9.5px;color:#94a3b8">${esc(h.power_theme || 'Hero')}</div>
        <div style="margin-top:3px;font-size:9px;font-weight:900;color:${h.isCore ? '#00f0ff' : '#4ade80'}">${h.isCore ? '👑 FAMILY HERO' : (h.movie_opt_in ? '🌐 FAN • 🎬 MOVIE' : '🌐 FAN HERO')}</div>
      </div>`;
    }).join('');
    grid.querySelectorAll('.ggk-rcard').forEach(node => {
      node.onclick = () => {
        const h = allHeroes[parseInt(node.dataset.ridx, 10)];
        if (!h) return;
        activeHero = h;
        localStorage.setItem('ggk_active_roster_hero', JSON.stringify(h));
        updateActiveBadge();
        renderGrid();
        toggleModal(false);
        if (window.GGKVoice) { GGKVoice.sfx('powerup'); GGKVoice.say(`${h.hero_name} selected from the Global Superhero Roster!`, 'hero'); }
      };
    });
  }

  function toggleModal(forceOpen) {
    if (!modalEl) return;
    const show = typeof forceOpen === 'boolean' ? forceOpen : modalEl.style.display === 'none';
    modalEl.style.display = show ? 'flex' : 'none';
    if (show) renderGrid();
  }

  function mountUi() {
    if (!document.body || document.getElementById('ggkRosterPill')) return;
    let bar = document.getElementById('ggkTopPillBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ggkTopPillBar';
      bar.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:6px;pointer-events:none';
      document.body.appendChild(bar);
    }
    pillBtn = document.createElement('button');
    pillBtn.id = 'ggkRosterPill';
    pillBtn.style.cssText = 'pointer-events:auto;background:rgba(5,8,20,.88);color:#ffd54f;border:1.5px solid rgba(255,213,79,.7);border-radius:99px;padding:4px 10px;font-size:11px;font-weight:900;cursor:pointer;backdrop-filter:blur(4px);font-family:Segoe UI,system-ui,sans-serif;white-space:nowrap';
    pillBtn.textContent = '🦸 ROSTER';
    pillBtn.onclick = (e) => { e.stopPropagation(); toggleModal(); };
    bar.appendChild(pillBtn);

    modalEl = document.createElement('div');
    modalEl.id = 'ggkRosterModal';
    modalEl.style.cssText = 'position:fixed;inset:0;z-index:2147483638;background:rgba(4,7,20,.86);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px;font-family:Segoe UI,system-ui,sans-serif';
    modalEl.innerHTML = `
      <div style="background:#0b1126;border:2px solid #ffd54f;border-radius:20px;padding:16px;width:min(640px,95vw);max-height:86vh;display:flex;flex-direction:column;gap:10px;box-shadow:0 16px 44px rgba(0,0,0,.75)">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div style="font-weight:900;color:#ffd54f;font-size:16px">🌍 GLOBAL PLAYABLE SUPERHERO ROSTER</div>
            <div style="font-size:11.5px;color:#cbd5e1">Pick ANY Founding Chicago Hero or Community Fan Hero across ALL 17 games!</div>
          </div>
          <button id="ggkRosterClose" style="background:none;border:none;color:#fda4af;font-weight:900;font-size:18px;cursor:pointer">✕</button>
        </div>
        <div id="ggkRosterGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:9px;overflow-y:auto;padding-right:4px"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;border-top:1px solid rgba(148,163,184,.2);padding-top:8px">
          <span style="font-size:11px;color:#94a3b8">Want YOUR Superhero in every game + movie casting?</span>
          <a href="/#hero-studio" target="_top" style="background:linear-gradient(135deg,#10b981,#00f0ff);color:#050814;text-decoration:none;border-radius:9px;padding:6px 12px;font-size:11.5px;font-weight:900">📸 Become a Superhero →</a>
        </div>
      </div>
    `;
    modalEl.onclick = (e) => { if (e.target === modalEl) toggleModal(false); };
    document.body.appendChild(modalEl);
    modalEl.querySelector('#ggkRosterClose').onclick = () => toggleModal(false);
    updateActiveBadge();
  }

  function loadGlobalRoster() {
    fetch('/api/global-roster').then(r => r.ok ? r.json() : null).then(d => {
      if (!d || !Array.isArray(d.heroes)) return;
      allHeroes = CORE_HEROES.concat(d.heroes);
      updateActiveBadge();
      if (modalEl && modalEl.style.display !== 'none') renderGrid();
    }).catch(() => {});
  }

  function init() {
    mountUi();
    loadGlobalRoster();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  setTimeout(mountUi, 400);

  window.GGKGlobalRoster = {
    getHeroes: () => allHeroes.slice(),
    getActiveHero: () => activeHero,
    open: () => toggleModal(true)
  };
})();
