(() => {
  let state = { user: null, is_vip: false, heroes: {}, episodes: [], games: [], logos: [], merch: [], channels: [], plans: [], vip_game_codes: [] };
  let activeEp = 1;
  let activeGame = null;
  let activeMerchCat = 'all';
  let activeLogoId = '';
  let cart = JSON.parse(localStorage.getItem('ggk_merch_cart') || '[]');
  let activeChannel = 'chicago-heroes';
  let activeDmFriend = null;
  let chatMode = 'rooms';
  let currentShare = { title: 'Gods, Goddesses & Kings — Chicago Superhero Hub', text: '', url: '' };
  let sse = null;
  let dmSse = null;
  let authMode = 'register';
  let pickedAvatar = 'king';

  async function api(url, opts = {}) {
    const r = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data: j };
  }

  function tierBadge(tier) {
    if (tier === 'founder') return '<span class="founder-tag">👑 FOUNDING KING</span>';
    if (tier === 'vip_lifetime' || tier === 'vip_monthly') return '<span class="vip-tag">👑 ROYAL VIP</span>';
    return '';
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }

  async function bootstrap() {
    // Check if returning from Stripe Checkout success!
    const qs = new URLSearchParams(location.search);
    const reqEp = parseInt(qs.get('ep') || '0', 10);
    if (reqEp >= 1 && reqEp <= 50) activeEp = reqEp;
    if (qs.get('stripe_session')) {
      const vr = await api('/api/billing/verify-session?session_id=' + encodeURIComponent(qs.get('stripe_session')));
      if (vr.ok && vr.data.ok) {
        history.replaceState({}, '', '/');
        alert('🎉 Welcome to Royal VIP! All Episodes, Gold Crown Chat & VIP Game Codes are now unlocked!');
      }
    }
    if (qs.get('merch_paid') && qs.get('session_id')) {
      const mr = await api('/api/store/verify-order?session_id=' + encodeURIComponent(qs.get('session_id')));
      history.replaceState({}, '', '/#merch');
      cart = [];
      saveCart();
      if (mr.ok && mr.data.ok) {
        const pf = mr.data.printful || {};
        alert(pf.ok
          ? `🎉 Order ${mr.data.order_code} confirmed & sent straight to Printful (#${pf.printful_order_id}) for printing and shipping to your house!`
          : `🎉 Payment received for Order ${mr.data.order_code}! Your Chicago Superhero merch order is confirmed and queued for Printful shipping!`);
      }
    }

    const bParams = new URLSearchParams();
    if (document.referrer) bParams.set('ref', document.referrer);
    ['utm_source', 'utm_term', 'utm_campaign', 'q', 'query', 'kw', 'keyword'].forEach(k => {
      if (qs.get(k)) bParams.set(k, qs.get(k));
    });
    const res = await api('/api/bootstrap' + (bParams.toString() ? '?' + bParams.toString() : ''));
    if (!res.ok) return;
    state = res.data;
    const vp = document.getElementById('liveVisitorPill');
    if (vp && state.visit_stats) {
      const vs = state.visit_stats;
      vp.textContent = `🟢 ${vs.online} Online Now • 👀 ${vs.total.toLocaleString()} Total Visits (${vs.unique.toLocaleString()} Unique Visitors)`;
    }
    renderNav();
    renderEpisodes();
    renderGames();
    renderLogoGallery();
    renderMerch();
    updateCartBadge();
    renderChannels();
    renderPlans();
    renderAvatarPicker();
    selectEpisode(activeEp, false);
    if (chatMode === 'rooms') selectChannel(activeChannel);
    loadHeroWall();
    if (state.user) { loadFriends(); connectDmStream(); }
    loadLeaderboard();
    loadMissions();
  }

  async function doLogout() {
    if (dmSse) { try { dmSse.close(); } catch (e) {} dmSse = null; }
    activeDmFriend = null;
    await api('/api/auth/logout', { method: 'POST' });
    const pm = document.getElementById('profileModal');
    if (pm) pm.classList.add('hidden');
    bootstrap();
  }

  let profPickedAv = 'king';
  let profSwitchFamily = false;

  async function openProfileModal() {
    const pm = document.getElementById('profileModal');
    if (!pm) return;
    pm.classList.remove('hidden');
    document.getElementById('profMsg').textContent = '';
    const r = await api('/api/profile/me');
    if (!r.ok) { pm.classList.add('hidden'); openAuth('login'); return; }
    const d = r.data;
    const u = d.user;
    profPickedAv = u.hero_avatar || 'king';
    profSwitchFamily = false;
    const av = u.custom_avatar || (state.heroes[u.hero_avatar] || state.heroes.king).img;
    const joined = u.created_at ? new Date(u.created_at * 1000).toLocaleDateString() : 'Today';
    document.getElementById('profileHeader').innerHTML = `
      <img src="${av}" style="width:68px;height:68px;border-radius:50%;object-fit:cover;object-position:top;border:3px solid ${d.is_vip ? '#ffd54f' : '#00f0ff'}">
      <div style="flex:1">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <b style="font-size:18px;color:#ffd54f">${escapeHtml(u.username)}</b>
          ${tierBadge(u.tier)}
        </div>
        <div style="font-size:12px;color:#00f0ff">${escapeHtml(u.hero_title || 'Chicago Superhero Member')}</div>
        <div style="font-size:11px;color:#94a3b8">${escapeHtml(u.email)} • Member since ${escapeHtml(joined)}</div>
      </div>
    `;
    const topScore = (d.best_scores && d.best_scores.length) ? d.best_scores[0].best_score : 0;
    const rk = u.rank || { level: 1, title: 'Rookie Hero', icon: '🌱' };
    document.getElementById('profileStats').innerHTML = `
      <div style="background:#111a36;border-radius:10px;padding:8px"><b style="color:#ffd54f;font-size:15px">${rk.icon} LVL ${rk.level}</b><div style="font-size:10px;color:#94a3b8">${u.xp || 0} XP • ${escapeHtml(rk.title)}</div></div>
      <div style="background:#111a36;border-radius:10px;padding:8px"><b style="color:#00f0ff;font-size:16px">${Number(topScore).toLocaleString()}</b><div style="font-size:10px;color:#94a3b8">TOP SCORE</div></div>
      <div style="background:#111a36;border-radius:10px;padding:8px"><b style="color:#c084fc;font-size:16px">${d.friends_count || 0}</b><div style="font-size:10px;color:#94a3b8">FRIENDS</div></div>
      <div style="background:#111a36;border-radius:10px;padding:8px"><b style="color:#86efac;font-size:16px">${(d.custom_heroes || []).length}</b><div style="font-size:10px;color:#94a3b8">HERO CARDS</div></div>
    `;
    document.getElementById('profTitle').value = u.hero_title || '';
    document.getElementById('profPower').value = u.superpower || '';
    document.getElementById('profBio').value = u.bio || '';

    const avBox = document.getElementById('profAvPick');
    avBox.innerHTML = '';
    Object.entries(state.heroes).forEach(([k, h]) => {
      const btn = document.createElement('div');
      btn.className = 'av-opt' + (!u.custom_avatar && profPickedAv === k ? ' sel' : '');
      btn.innerHTML = `<img src="${h.img}" alt="${h.name}"><span>${h.name}</span>`;
      btn.onclick = () => {
        profPickedAv = k;
        profSwitchFamily = true;
        avBox.querySelectorAll('.av-opt').forEach(x => x.classList.remove('sel'));
        btn.classList.add('sel');
      };
      avBox.appendChild(btn);
    });

    const sb = document.getElementById('profileScoresBox');
    const gameNames = {};
    (state.games || []).forEach(g => gameNames[g.id] = g.title);
    sb.innerHTML = `<b style="color:#ffd54f;font-size:13px;display:block;margin-bottom:6px">🏆 My Personal High Scores</b>` +
      ((d.best_scores && d.best_scores.length)
        ? d.best_scores.map(sc => `<div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,.12)"><span>${escapeHtml(gameNames[sc.game_id] || sc.game_id)} (${sc.plays}x)</span><b style="color:#00f0ff">${Number(sc.best_score).toLocaleString()}</b></div>`).join('')
        : '<div style="font-size:12px;color:#94a3b8">Play any of the 5 games while logged in to save your personal best scores here!</div>');

    const hb = document.getElementById('profileHeroesBox');
    hb.innerHTML = `<b style="color:#ffd54f;font-size:13px;display:block;margin-bottom:6px">🦸 My Saved Superhero Cards</b>` +
      ((d.custom_heroes && d.custom_heroes.length)
        ? `<div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px">` + d.custom_heroes.map(ch => `<div style="min-width:92px;text-align:center"><img src="${ch.image_url}" style="width:86px;height:110px;object-fit:cover;border-radius:10px;border:2px solid #00f0ff"><div style="font-size:10px;font-weight:800;color:#ffd54f;margin-top:2px">${escapeHtml(ch.hero_name)}</div></div>`).join('') + `</div>`
        : '<div style="font-size:12px;color:#94a3b8">No custom superhero card yet — tap <b>📸 Upload Custom Photo</b> above to forge yours!</div>');
  }

  function renderNav() {
    const nav = document.getElementById('navUser');
    const badge = document.getElementById('vipStatusBadge');
    if (state.user) {
      const av = state.user.custom_avatar || (state.heroes[state.user.hero_avatar] || state.heroes.king).img;
      const heroLabel = state.user.hero_title ? ` <span style="font-size:11px;color:#00f0ff">(${escapeHtml(state.user.hero_title)})</span>` : '';
      nav.innerHTML = `
        <button class="btn sm ghost" id="btnOpenProfile" style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-color:rgba(0,240,255,.45)">
          <img src="${av}" style="width:28px;height:28px;border-radius:50%;object-fit:cover;object-position:top;border:2px solid ${state.is_vip ? '#ffd54f' : '#00f0ff'}">
          <span style="font-weight:800;font-size:13px">${escapeHtml(state.user.username)}${heroLabel}</span>
          ${tierBadge(state.user.tier)}
          <span style="font-size:11px;color:#ffd54f">👤 Profile</span>
        </button>
        <button class="btn sm ghost" id="btnLogout" style="border-color:rgba(239,68,68,.55);color:#fda4af">🚪 Log Out</button>
      `;
      document.getElementById('btnOpenProfile').onclick = openProfileModal;
      document.getElementById('btnLogout').onclick = doLogout;
    } else {
      nav.innerHTML = `
        <button class="btn sm ghost" id="btnOpenLogin">🔑 Log In</button>
        <button class="btn sm cyan" id="btnOpenAuth">🦸 Join Free</button>
      `;
      document.getElementById('btnOpenLogin').onclick = () => openAuth('login');
      document.getElementById('btnOpenAuth').onclick = () => openAuth('register');
    }

    if (state.is_vip) {
      badge.className = 'badge vip';
      badge.textContent = state.user.tier === 'founder' ? '👑 FOUNDING KING UNLOCKED' : '👑 ROYAL VIP UNLOCKED';
      const vb = document.getElementById('vipVaultBox');
      vb.style.display = 'flex';
      document.getElementById('vipCodesList').innerHTML = state.vip_game_codes
        .map(c => `<div>• <b>${escapeHtml(c.label)}:</b> <code style="color:#00f0ff;font-weight:900">${escapeHtml(c.code)}</code></div>`)
        .join('');
    } else {
      badge.className = 'badge free';
      badge.textContent = 'FREE ACCOUNT (EP 1–2 UNLOCKED)';
      document.getElementById('vipVaultBox').style.display = 'none';
    }
  }

  function renderEpisodes() {
    const grid = document.getElementById('epGrid');
    grid.innerHTML = '';
    state.episodes.forEach(ep => {
      const card = document.createElement('div');
      card.className = 'ep-card' + (ep.ep === activeEp ? ' active' : '');
      card.innerHTML = `
        <div class="ep-thumb">
          <img src="${ep.thumb}" alt="Episode ${ep.ep}">
          <span class="badge ${ep.free ? 'free' : 'vip'}">${ep.unlocked ? (ep.free ? 'FREE' : '👑 UNLOCKED') : '🔒 ' + ep.badge}</span>
        </div>
        <div class="ep-body">
          <h3>Ep ${ep.ep}: ${escapeHtml(ep.title)}</h3>
          <p>${escapeHtml(ep.synopsis)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#00f0ff;font-weight:800;gap:6px">
            <span>⏱ ${ep.duration} • HD MP4</span>
            <span style="display:inline-flex;align-items:center;gap:6px">
              <button type="button" class="ep-share-btn" data-ep="${ep.ep}" style="background:rgba(124,58,237,.35);border:1px solid rgba(196,181,253,.45);color:#f5f3ff;border-radius:8px;padding:3px 8px;font-size:11px;font-weight:800;cursor:pointer">📣 Share</button>
              <span>${ep.unlocked ? '▶ WATCH NOW' : '👑 VIP ONLY'}</span>
            </span>
          </div>
        </div>
      `;
      card.onclick = (ev) => {
        if (ev.target && ev.target.closest('.ep-share-btn')) {
          ev.stopPropagation();
          window.open(location.origin + '/episodes/' + ep.ep, '_blank', 'noopener');
          return;
        }
        selectEpisode(ep.ep, true);
      };
      grid.appendChild(card);
    });
  }

  function selectEpisode(epNum, autoplay = false) {
    activeEp = epNum;
    const ep = state.episodes.find(e => e.ep === epNum) || state.episodes[0];
    if (!ep) return;
    document.querySelectorAll('.ep-card').forEach((c, idx) => c.classList.toggle('active', state.episodes[idx].ep === epNum));
    document.getElementById('nowPlayingTitle').textContent = `Episode ${ep.ep}: ${ep.title}`;
    document.getElementById('nowPlayingDesc').textContent = ep.synopsis;

    const vid = document.getElementById('epVideo');
    const lock = document.getElementById('epLockOverlay');
    if (ep.unlocked && ep.video_url) {
      lock.classList.add('hidden');
      if (vid.getAttribute('src') !== ep.video_url) {
        vid.src = ep.video_url;
        vid.poster = ep.thumb;
      }
      if (autoplay) vid.play().catch(() => {});
    } else {
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
      document.getElementById('lockEpTitle').textContent = `🔒 Episode ${ep.ep}: ${ep.title}`;
      lock.classList.remove('hidden');
    }
  }

  document.getElementById('btnNextEp').onclick = () => {
    const next = activeEp >= state.episodes.length ? 1 : activeEp + 1;
    selectEpisode(next, true);
  };
  document.getElementById('btnLockSignIn').onclick = () => openAuth('login');

  function renderGames() {
    const grid = document.getElementById('gameGrid');
    const sw = document.getElementById('modalGameSwitch');
    grid.innerHTML = '';
    sw.innerHTML = '';
    state.games.forEach(g => {
      const card = document.createElement('div');
      card.className = 'game-card';
      card.innerHTML = `
        <div class="ep-thumb">
          <img src="${g.thumb}" alt="${escapeHtml(g.title)}">
          <span class="badge ${g.badge.includes('NEW') ? 'new' : 'vip'}">${escapeHtml(g.badge)}</span>
          <span class="mp-live-tag" data-mp-game="${escapeHtml(g.id)}" style="position:absolute;left:8px;bottom:8px;background:rgba(5,9,24,.86);border:1px solid #22c55e;color:#86efac;border-radius:99px;padding:2px 8px;font-size:10px;font-weight:900">🌐 OPEN MULTIPLAYER</span>
        </div>
        <div class="ep-body">
          <h3>${escapeHtml(g.title)}</h3>
          <div style="font-size:11px;color:#00f0ff;font-weight:800">${escapeHtml(g.genre)}</div>
          <p>${escapeHtml(g.desc)}</p>
          <div style="display:flex;gap:6px;margin-top:6px">
            <button class="btn sm play-btn" style="flex:1;justify-content:center">🎮 PLAY NOW</button>
            <button class="btn sm ghost share-g-btn" title="Share Game">📣</button>
          </div>
        </div>
      `;
      card.querySelector('.play-btn').onclick = () => openGame(g);
      card.querySelector('.share-g-btn').onclick = () => openShareModal({
        title: `Play ${g.title}!`,
        text: `🎮 Play "${g.title}" FREE right in your browser (PC, Phone & Controller) — ${g.desc} #GodsGoddessesAndKings #Chicago`,
        url: getGameShareUrl(g)
      });
      grid.appendChild(card);

      const opt = document.createElement('option');
      opt.value = g.id; opt.textContent = g.title;
      sw.appendChild(opt);
    });
    sw.onchange = () => {
      sw.blur();
      const found = state.games.find(x => x.id === sw.value);
      if (found) openGame(found);
    };
    refreshMpCounts();
  }

  function refreshMpCounts() {
    fetch('/api/mp/counts').then(r => r.ok ? r.json() : null).then(d => {
      if (!d || !d.counts) return;
      document.querySelectorAll('.mp-live-tag').forEach(el => {
        const gid = el.getAttribute('data-mp-game');
        const c = d.counts[gid] || 0;
        if (c > 0) {
          el.textContent = `🟢 ${c} PLAYING LIVE`;
          el.style.background = 'rgba(22,163,74,.92)';
          el.style.color = '#fff';
        } else {
          el.textContent = '🌐 OPEN MULTIPLAYER';
          el.style.background = 'rgba(5,9,24,.86)';
          el.style.color = '#86efac';
        }
      });
    }).catch(() => {});
  }
  setInterval(refreshMpCounts, 8000);

  function focusGameFrame() {
    const frame = document.getElementById('gameFrame');
    if (!frame) return;
    try {
      frame.focus();
      if (frame.contentWindow) frame.contentWindow.focus();
    } catch (_) {}
  }

  function openGame(g) {
    activeGame = g;
    document.getElementById('modalGameTitle').textContent = '🎮 ' + g.title;
    document.getElementById('modalGameSwitch').value = g.id;
    const frame = document.getElementById('gameFrame');
    frame.setAttribute('tabindex', '0');
    frame.onload = () => {
      focusGameFrame();
      setTimeout(focusGameFrame, 120);
    };
    frame.src = g.url + (g.url.includes('?') ? '&' : '?') + 'v=' + Date.now();
    document.getElementById('gameModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    focusGameFrame();
  }
  document.getElementById('btnCloseGame').onclick = () => {
    const frame = document.getElementById('gameFrame');
    frame.onload = null;
    frame.src = 'about:blank';
    document.getElementById('gameModal').classList.add('hidden');
    document.body.style.overflow = '';
    loadLeaderboard();
  };
  document.getElementById('btnGameFullscreen').onclick = () => {
    const f = document.getElementById('gameFrame');
    if (f.requestFullscreen) f.requestFullscreen();
    focusGameFrame();
  };
  window.addEventListener('keydown', (e) => {
    const modal = document.getElementById('gameModal');
    if (!modal || modal.classList.contains('hidden')) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key) || ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
      focusGameFrame();
    }
  });

  function renderChannels() {
    const list = document.getElementById('channelList');
    list.innerHTML = '';
    state.channels.forEach(ch => {
      const b = document.createElement('button');
      b.className = 'ch-btn' + (ch.id === activeChannel ? ' active' : '');
      b.innerHTML = `<span>${escapeHtml(ch.name)}</span>${ch.vip_only ? '<span>👑</span>' : ''}`;
      b.onclick = () => selectChannel(ch.id);
      list.appendChild(b);
    });
  }

  function appendChatMessage(m) {
    const feed = document.getElementById('chatFeed');
    const av = m.custom_avatar || (state.heroes[m.hero_avatar] || state.heroes.king || { img:'/assets/heroes/king.jpg' }).img;
    const isVip = m.tier === 'vip_monthly' || m.tier === 'vip_lifetime' || m.tier === 'founder';
    const d = new Date((m.created_at || 0) * 1000);
    const ts = d.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    const row = document.createElement('div');
    row.className = 'msg' + (isVip ? ' vip' : '');
    row.innerHTML = `
      <img src="${av}" alt="">
      <div>
        <div class="msg-meta">
          <span class="msg-name">${escapeHtml(m.username)}</span>
          ${tierBadge(m.tier)}
          <span style="color:#64748b">${ts}</span>
        </div>
        <div class="msg-txt">${escapeHtml(m.text)}</div>
      </div>
    `;
    feed.appendChild(row);
    feed.scrollTop = feed.scrollHeight;
  }

  async function selectChannel(chId) {
    activeChannel = chId;
    renderChannels();
    const ch = state.channels.find(c => c.id === chId);
    document.getElementById('chatChannelName').textContent = ch ? ch.name : chId;
    document.getElementById('chatChannelDesc').textContent = ch ? ch.desc : '';
    const feed = document.getElementById('chatFeed');
    feed.innerHTML = '<div style="color:#94a3b8;font-size:13px">Loading live room...</div>';
    if (sse) { sse.close(); sse = null; }

    const res = await api('/api/chat/history?channel=' + encodeURIComponent(chId));
    feed.innerHTML = '';
    if (!res.ok) {
      feed.innerHTML = `<div style="padding:24px;text-align:center;color:#ffd54f"><b>👑 ${escapeHtml(res.data.error || 'VIP Required')}</b><br><br><a href="#vip" class="btn sm">Upgrade to Royal VIP</a></div>`;
      return;
    }
    res.data.messages.forEach(appendChatMessage);
    sse = new EventSource('/api/chat/stream?channel=' + encodeURIComponent(chId));
    sse.onmessage = ev => {
      try { appendChatMessage(JSON.parse(ev.data)); } catch (e) {}
    };
  }

  document.querySelectorAll('.em-btn').forEach(b => {
    b.onclick = () => {
      const inp = document.getElementById('chatInput');
      inp.value = (inp.value + ' ' + b.dataset.em).trim();
      inp.focus();
    };
  });

  document.getElementById('chatForm').onsubmit = async e => {
    e.preventDefault();
    const inp = document.getElementById('chatInput');
    const txt = inp.value.trim();
    if (!txt) return;
    if (!state.user) { openAuth('register'); return; }
    inp.value = '';
    if (chatMode === 'dm' && activeDmFriend) {
      const res = await api('/api/dm/send', {
        method: 'POST',
        body: JSON.stringify({ friend_id: activeDmFriend.id, text: txt }),
      });
      if (!res.ok) alert(res.data.error || 'Could not send private message');
      return;
    }
    const res = await api('/api/chat/send', {
      method: 'POST',
      body: JSON.stringify({ channel: activeChannel, text: txt }),
    });
    if (!res.ok) alert(res.data.error || 'Could not send message');
  };

  // --- FRIENDS LIST & PRIVATE 1-ON-1 DMs ---
  function userAvatarUrl(u) {
    return (u && u.custom_avatar) || (state.heroes[u && u.hero_avatar] || state.heroes.king || { img:'/assets/heroes/king.jpg' }).img;
  }

  function connectDmStream() {
    if (dmSse) { dmSse.close(); dmSse = null; }
    if (!state.user) return;
    dmSse = new EventSource('/api/dm/stream');
    dmSse.onmessage = ev => {
      try {
        const m = JSON.parse(ev.data);
        if (chatMode === 'dm' && activeDmFriend && (m.sender_id === activeDmFriend.id || m.receiver_id === activeDmFriend.id)) {
          appendChatMessage(m);
        }
      } catch (e) {}
    };
  }

  function setChatSidebarTab(tab) {
    const chList = document.getElementById('channelList');
    const frPane = document.getElementById('friendsPane');
    const tR = document.getElementById('tabRooms');
    const tF = document.getElementById('tabFriends');
    if (tab === 'friends') {
      chList.style.display = 'none';
      frPane.style.display = 'flex';
      tR.className = 'btn sm ghost';
      tF.className = 'btn sm cyan';
      loadFriends();
    } else {
      chatMode = 'rooms';
      activeDmFriend = null;
      document.getElementById('btnInviteCoopDm').style.display = 'none';
      chList.style.display = 'flex';
      frPane.style.display = 'none';
      tR.className = 'btn sm cyan';
      tF.className = 'btn sm ghost';
      selectChannel(activeChannel);
    }
  }
  document.getElementById('tabRooms').onclick = () => setChatSidebarTab('rooms');
  document.getElementById('tabFriends').onclick = () => setChatSidebarTab('friends');

  async function loadFriends() {
    const reqBox = document.getElementById('friendRequestsBox');
    const frBox = document.getElementById('friendsListBox');
    const disBox = document.getElementById('discoverFriendsBox');
    if (!state.user) {
      reqBox.innerHTML = '';
      frBox.innerHTML = `<div style="padding:12px;text-align:center;font-size:12px;color:#94a3b8">Sign in to add friends &amp; send private 1-on-1 messages!<br><br><button class="btn sm cyan" id="btnFrSign">🦸 Sign In / Join Free</button></div>`;
      disBox.innerHTML = '';
      const bs = document.getElementById('btnFrSign');
      if (bs) bs.onclick = () => openAuth('register');
      return;
    }
    const q = (document.getElementById('friendSearchInput').value || '').trim();
    const res = await api('/api/friends' + (q ? '?q=' + encodeURIComponent(q) : ''));
    if (!res.ok) return;
    const { friends, incoming, outgoing, discover } = res.data;
    const badge = document.getElementById('reqBadge');
    badge.textContent = incoming.length ? `(${incoming.length})` : '';

    reqBox.innerHTML = incoming.length ? '<div class="fr-sec-title">🔔 Friend Requests</div>' : '';
    incoming.forEach(r => {
      const row = document.createElement('div');
      row.className = 'fr-row';
      row.innerHTML = `<img src="${userAvatarUrl(r)}"><div style="flex:1;min-width:0"><b style="font-size:12px">${escapeHtml(r.username)}</b></div><button class="btn sm cyan acc-b">✓</button><button class="btn sm ghost dec-b">✕</button>`;
      row.querySelector('.acc-b').onclick = async () => { await api('/api/friends/respond', { method:'POST', body:JSON.stringify({ req_id:r.req_id, action:'accept' }) }); loadFriends(); };
      row.querySelector('.dec-b').onclick = async () => { await api('/api/friends/respond', { method:'POST', body:JSON.stringify({ req_id:r.req_id, action:'decline' }) }); loadFriends(); };
      reqBox.appendChild(row);
    });

    frBox.innerHTML = `<div class="fr-sec-title">👥 My Friends (${friends.length})</div>` + (friends.length ? '' : '<div style="font-size:11px;color:#94a3b8">No friends yet — search or add heroes below!</div>');
    friends.forEach(f => {
      const row = document.createElement('div');
      row.className = 'fr-row' + (activeDmFriend && activeDmFriend.id === f.id ? ' active' : '');
      row.style.cursor = 'pointer';
      row.innerHTML = `<img src="${userAvatarUrl(f)}"><div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:900">${escapeHtml(f.username)}</div><div style="font-size:10px;color:#00f0ff">${escapeHtml(f.hero_title || 'Chicago Hero')}</div></div><span style="font-size:12px">💬</span>`;
      row.onclick = () => openDmWith(f);
      frBox.appendChild(row);
    });

    const friendIds = new Set(friends.map(f => f.id));
    const pendingIds = new Set([...incoming.map(x => x.id), ...outgoing.map(x => x.id)]);
    const people = discover.filter(u => !friendIds.has(u.id));
    disBox.innerHTML = people.length ? '<div class="fr-sec-title">🌟 Find Chicago Heroes</div>' : '';
    people.forEach(u => {
      const isPend = pendingIds.has(u.id);
      const row = document.createElement('div');
      row.className = 'fr-row';
      row.innerHTML = `<img src="${userAvatarUrl(u)}"><div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:800">${escapeHtml(u.username)}</div><div style="font-size:10px;color:#94a3b8">${escapeHtml(u.hero_title || 'Hero Member')}</div></div><button class="btn sm ${isPend ? 'ghost' : 'cyan'} add-b" ${isPend ? 'disabled' : ''}>${isPend ? 'Pending' : '+ Add'}</button>`;
      if (!isPend) {
        row.querySelector('.add-b').onclick = async () => {
          const r = await api('/api/friends/request', { method:'POST', body:JSON.stringify({ friend_id:u.id }) });
          if (r.ok) loadFriends();
          else alert(r.data.error || 'Could not send request');
        };
      }
      disBox.appendChild(row);
    });
  }
  document.getElementById('btnFriendSearch').onclick = loadFriends;
  document.getElementById('friendSearchInput').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); loadFriends(); } };

  async function openDmWith(friend) {
    chatMode = 'dm';
    activeDmFriend = friend;
    if (sse) { sse.close(); sse = null; }
    document.getElementById('chatChannelName').textContent = `💬 Private DM with ${friend.username}`;
    document.getElementById('chatChannelDesc').textContent = friend.hero_title ? `(${friend.hero_title})` : 'Private 1-on-1 Hero Chat';
    document.getElementById('btnInviteCoopDm').style.display = 'inline-flex';
    document.getElementById('chatInput').placeholder = `Message ${friend.username} privately...`;
    const feed = document.getElementById('chatFeed');
    feed.innerHTML = '<div style="color:#94a3b8;font-size:13px">Loading private chat...</div>';
    const res = await api('/api/dm/history?friend_id=' + friend.id);
    feed.innerHTML = '';
    if (!res.ok) {
      feed.innerHTML = `<div style="padding:18px;color:#fda4af">${escapeHtml(res.data.error || 'Cannot load DM')}</div>`;
      return;
    }
    if (!res.data.messages.length) {
      feed.innerHTML = `<div style="padding:18px;text-align:center;color:#94a3b8">Say hi to <b>${escapeHtml(friend.username)}</b>! Share a CHI-XXXX co-op code or talk episodes! ⚡</div>`;
    } else {
      res.data.messages.forEach(appendChatMessage);
    }
    loadFriends();
  }
  document.getElementById('btnInviteCoopDm').onclick = async () => {
    if (!activeDmFriend) return;
    const code = 'CHI-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    await api('/api/dm/send', { method:'POST', body:JSON.stringify({ friend_id:activeDmFriend.id, text:`🎮 Squad up! Join my Windy City Heroes 3D Online Co-Op room: ${code} ⚡🏙️` }) });
  };

  // --- BECOME A CHICAGO SUPERHERO — CANVAS PHOTO FORGE ---
  const POWER_THEMES = {
    golden:   { label:'Golden Sovereign', bg1:'#1a1004', bg2:'#451a03', glow:'#ffd54f', accent:'#f59e0b', badge:'👑', bolt:'#fde047' },
    starlight:{ label:'Cosmic Starlight', bg1:'#190630', bg2:'#4c1d95', glow:'#c084fc', accent:'#e2e8f0', badge:'⭐', bolt:'#d8b4fe' },
    prism:    { label:'Prism Wings',      bg1:'#062030', bg2:'#500724', glow:'#00f0ff', accent:'#ec4899', badge:'🦋', bolt:'#22d3ee' },
    cryo:     { label:'Cryo-Lightning',   bg1:'#03152e', bg2:'#0c4a6e', glow:'#38bdf8', accent:'#e0f2fe', badge:'❄️', bolt:'#7dd3fc' },
    violet:   { label:'Violet Star-Shield',bg1:'#13072e', bg2:'#3b0764', glow:'#a855f7', accent:'#ffd54f', badge:'☄️', bolt:'#c084fc' },
    emerald:  { label:'Lucky #7 Crown',   bg1:'#022014', bg2:'#065f46', glow:'#10b981', accent:'#ffd54f', badge:'🍀', bolt:'#34d399' },
  };
  let forgePower = 'golden';
  let uploadedHeroImg = null;
  const defaultPreviewImg = new Image();
  defaultPreviewImg.crossOrigin = 'anonymous';
  defaultPreviewImg.src = '/assets/heroes/king.jpg';
  defaultPreviewImg.onload = () => drawHeroCard();

  function drawHeroCard() {
    const c = document.getElementById('heroCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    const th = POWER_THEMES[forgePower] || POWER_THEMES.golden;
    const heroName = (document.getElementById('forgeHeroName').value || 'CHICAGO HERO').toUpperCase();
    const tagline = document.getElementById('forgeTagline').value || 'Protector of Chicago';
    const zoom = Number(document.getElementById('forgeZoom').value || 115) / 100;
    const comicAmt = Number(document.getElementById('forgeComic').value || 72) / 100;

    // 1. Cosmic Chicago Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, th.bg1);
    bg.addColorStop(0.55, th.bg2);
    bg.addColorStop(1, '#050814');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Radiant superhero energy sunburst
    ctx.save();
    ctx.translate(W / 2, H * 0.41);
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.fillStyle = th.glow + '1c';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -340); ctx.lineTo(22, -340); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Subtle Chicago Willis Tower skyline behind hero
    ctx.fillStyle = 'rgba(5,8,20,0.68)';
    const sb = H * 0.72;
    [[24,48,130],[80,44,180],[135,54,115],[205,58,255],[274,46,165],[332,52,215],[396,50,150],[458,56,190]].forEach(([x,w,h]) => {
      ctx.fillRect(x, sb - h, w, h);
    });
    ctx.fillStyle = th.glow;
    ctx.fillRect(222, sb - 305, 3, 52);
    ctx.fillRect(244, sb - 305, 3, 52);

    // 2. Hero Portrait Circle / Shield with Comic Pop Filter & Energy Ring
    const cx = W / 2, cy = H * 0.41, R = 178;
    ctx.save();
    ctx.shadowColor = th.glow;
    ctx.shadowBlur = 28 + comicAmt * 26;
    ctx.strokeStyle = th.glow;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(cx, cy, R + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 10]);
    ctx.beginPath(); ctx.arc(cx, cy, R + 24, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    const img = uploadedHeroImg || defaultPreviewImg;
    if (img && img.complete && img.naturalWidth) {
      const s = Math.max((R * 2) / img.naturalWidth, (R * 2) / img.naturalHeight) * zoom;
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      ctx.filter = `contrast(${1 + comicAmt * 0.28}) saturate(${1 + comicAmt * 0.48}) brightness(${1 + comicAmt * 0.06})`;
      ctx.drawImage(img, cx - dw / 2, cy - dh * 0.44, dw, dh);
      ctx.filter = 'none';
    }
    const rim = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R);
    rim.addColorStop(0, 'rgba(0,0,0,0)');
    rim.addColorStop(1, th.glow + '55');
    ctx.fillStyle = rim;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();

    // 3. Electric Lightning Arcs around frame
    ctx.strokeStyle = th.bolt;
    ctx.lineWidth = 3.5;
    [[55, 190, 95, 240, 72, 290, 118, 330], [485, 180, 445, 235, 470, 285, 422, 335]].forEach(pts => {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i+1]);
      ctx.stroke();
    });

    // 4. Official Trading Card Header & Footer Banners
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, W - 28, H - 28);

    ctx.fillStyle = 'rgba(5,8,20,0.88)';
    ctx.fillRect(28, 28, W - 56, 48);
    ctx.strokeStyle = th.glow;
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, 48);
    ctx.fillStyle = '#ffd54f';
    ctx.font = '900 18px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑 GODS, GODDESSES & KINGS • CHICAGO HERO', W / 2, 59);

    ctx.font = '38px Segoe UI Emoji, sans-serif';
    ctx.fillText(th.badge, W / 2, cy - R - 12);

    ctx.fillStyle = 'rgba(5,8,20,0.92)';
    ctx.fillRect(26, H - 178, W - 52, 148);
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, H - 178, W - 52, 148);

    ctx.fillStyle = th.glow;
    ctx.font = '900 14px Segoe UI, sans-serif';
    ctx.fillText(`⚡ POWER: ${th.label.toUpperCase()} ⚡`, W / 2, H - 146);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px Segoe UI, sans-serif';
    ctx.fillText(heroName.slice(0, 22), W / 2, H - 100);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 16px Segoe UI, sans-serif';
    ctx.fillText(tagline.slice(0, 42), W / 2, H - 64);

    ctx.fillStyle = '#ffd54f';
    ctx.font = '800 12px Segoe UI, sans-serif';
    ctx.fillText('OFFICIAL COLLECTOR HERO CARD • CHICAGO, ILLINOIS', W / 2, H - 38);
  }

  document.getElementById('heroPhotoInput').onchange = e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const im = new Image();
      im.onload = () => {
        uploadedHeroImg = im;
        drawHeroCard();
        const m = document.getElementById('forgeMsg');
        m.style.color = '#86efac';
        m.textContent = '✨ Photo transformed! Customize your Power & Name, then click "Save as My Superhero Profile"!';
      };
      im.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };
  document.querySelectorAll('#powerGrid .pw-btn').forEach(b => {
    b.onclick = () => {
      forgePower = b.dataset.pw;
      document.querySelectorAll('#powerGrid .pw-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      drawHeroCard();
    };
  });
  ['forgeHeroName', 'forgeTagline', 'forgeZoom', 'forgeComic'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', drawHeroCard);
  });

  document.getElementById('btnDownloadHeroCard').onclick = () => {
    drawHeroCard();
    const a = document.createElement('a');
    a.download = (document.getElementById('forgeHeroName').value || 'chicago_hero').replace(/[^a-z0-9]/gi, '_') + '_card.png';
    a.href = document.getElementById('heroCanvas').toDataURL('image/png');
    a.click();
  };

  document.getElementById('btnShareHeroCard').onclick = () => {
    const hn = document.getElementById('forgeHeroName').value || 'My Chicago Superhero';
    openShareModal({
      title: `Meet ${hn} — Official Chicago Superhero!`,
      text: `🦸⚡ I just turned myself into "${hn}" on the Gods, Goddesses & Kings Chicago Superhero Hub! Upload your photo & become a hero too! 👑🏙️ #GodsGoddessesAndKings #Chicago`,
      url: getShareBaseUrl() + '#hero-studio'
    });
  };

  const movieOptCb = document.getElementById('forgeMovieOptIn');
  const movieNoteInp = document.getElementById('forgeMovieNote');
  if (movieOptCb && movieNoteInp) {
    movieOptCb.onchange = () => movieNoteInp.classList.toggle('hidden', !movieOptCb.checked);
  }

  document.getElementById('btnSaveHeroProfile').onclick = async () => {
    const msg = document.getElementById('forgeMsg');
    if (!state.user) {
      msg.style.color = '#ffd54f';
      msg.textContent = 'Create a free Hero Account or Sign In first to save your Superhero Avatar!';
      openAuth('register');
      return;
    }
    drawHeroCard();
    const dataUrl = document.getElementById('heroCanvas').toDataURL('image/jpeg', 0.88);
    const th = POWER_THEMES[forgePower] || POWER_THEMES.golden;
    const inGameRoster = !!(document.getElementById('forgeGameRoster') && document.getElementById('forgeGameRoster').checked);
    const movieOptIn = !!(movieOptCb && movieOptCb.checked);
    const movieRoleNote = movieNoteInp ? movieNoteInp.value.trim() : '';
    const consentOk = !!(document.getElementById('forgeConsent') && document.getElementById('forgeConsent').checked);
    if (!consentOk) {
      msg.style.color = '#fda4af';
      msg.textContent = '⚠️ Please check the Privacy Policy & Likeness Consent box above before saving your Superhero!';
      return;
    }
    const res = await api('/api/hero-studio/save', {
      method: 'POST',
      body: JSON.stringify({
        hero_name: document.getElementById('forgeHeroName').value.trim(),
        power_theme: th.label,
        tagline: document.getElementById('forgeTagline').value.trim(),
        image_data: dataUrl,
        in_game_roster: inGameRoster,
        movie_opt_in: movieOptIn,
        movie_role_note: movieRoleNote,
        consent_accepted: true,
      })
    });
    if (res.ok) {
      msg.style.color = '#86efac';
      const extras = [];
      if (res.data.in_game_roster) extras.push('🎮 LIVE in the Global Playable Game Roster');
      if (res.data.movie_opt_in) extras.push('🎬 Entered into the Official Movie Casting Pool');
      msg.textContent = `🎉 Saved "${res.data.hero_name}"! ${extras.length ? extras.join(' + ') + '!' : 'Your Superhero Card is live on the Hero Wall!'}`;
      bootstrap();
    } else {
      msg.style.color = '#fda4af';
      msg.textContent = res.data.error || 'Could not save Superhero Card';
    }
  };

  async function loadHeroWall() {
    const grid = document.getElementById('heroWallGrid');
    if (!grid) return;
    const res = await api('/api/hero-studio/wall');
    if (!res.ok) return;
    const list = res.data.heroes || [];
    if (!list.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:18px;color:#94a3b8;background:#0b1126;border-radius:12px">Be the FIRST fan to upload your photo above and appear on the Chicago Community Hero Wall! 🦸⚡</div>';
      return;
    }
    grid.innerHTML = '';
    list.forEach(h => {
      const card = document.createElement('div');
      card.className = 'wall-card';
      const isMe = state.user && state.user.id === h.user_id;
      card.innerHTML = `
        <img src="${h.image_url}" alt="${escapeHtml(h.hero_name)}">
        <div class="wb">
          <b style="color:#ffd54f;font-size:13px">${escapeHtml(h.hero_name)}</b>
          <div style="font-size:11px;color:#00f0ff">${escapeHtml(h.username)} ${tierBadge(h.tier)}</div>
          <div style="font-size:10px;color:#94a3b8">${escapeHtml(h.power_theme)}</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">
            ${h.in_game_roster ? '<span style="font-size:9px;font-weight:900;background:rgba(0,240,255,.18);border:1px solid #00f0ff;color:#00f0ff;padding:2px 6px;border-radius:99px">🎮 IN GAMES</span>' : ''}
            ${h.movie_opt_in ? '<span style="font-size:9px;font-weight:900;background:rgba(255,213,79,.22);border:1px solid #ffd54f;color:#ffd54f;padding:2px 6px;border-radius:99px">🎬 MOVIE CASTING</span>' : ''}
          </div>
          ${(!isMe && h.user_id) ? '<button class="btn sm cyan add-wall-fr" style="justify-content:center;margin-top:4px">+ Add Friend</button>' : ''}
        </div>
      `;
      const btn = card.querySelector('.add-wall-fr');
      if (btn) {
        btn.onclick = async () => {
          if (!state.user) { openAuth('register'); return; }
          const r = await api('/api/friends/request', { method:'POST', body:JSON.stringify({ friend_id:h.user_id }) });
          if (r.ok) { btn.textContent = '✓ Sent!'; btn.disabled = true; loadFriends(); }
          else alert(r.data.error || 'Could not add friend');
        };
      }
      grid.appendChild(card);
    });
  }
  document.getElementById('btnRefreshWall').onclick = loadHeroWall;

  function renderPlans() {
    const grid = document.getElementById('planGrid');
    grid.innerHTML = '';
    state.plans.forEach(p => {
      const isPop = p.id === 'vip_lifetime';
      const card = document.createElement('div');
      card.className = 'plan-card' + (isPop ? ' pop' : '');
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center">
          <b style="font-size:18px;color:#fff">${escapeHtml(p.name)}</b>
          ${isPop ? '<span class="vip-tag">MOST POPULAR</span>' : ''}
        </div>
        <div class="plan-price">${escapeHtml(p.price_display)}</div>
        <ul class="plan-perks">${p.perks.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        <button class="btn ${isPop ? '' : 'cyan'}" style="justify-content:center">👑 Choose ${escapeHtml(p.name)}</button>
      `;
      card.querySelector('button').onclick = () => startCheckout(p.id);
      grid.appendChild(card);
    });
  }

  async function startCheckout(planId) {
    if (!state.user) { openAuth('register'); return; }
    const msg = document.getElementById('vipMsg');
    const res = await api('/api/billing/create-checkout', {
      method: 'POST',
      body: JSON.stringify({ plan_id: planId }),
    });
    if (res.ok && res.data.stripe_configured && res.data.checkout_url) {
      location.href = res.data.checkout_url;
      return;
    }
    if (res.ok && !res.data.stripe_configured) {
      msg.style.color = '#ffd54f';
      msg.innerHTML = `${escapeHtml(res.data.message)} <a href="${res.data.itch_url}" target="_blank" rel="noopener" style="text-decoration:underline;margin-left:6px">Open 50%-Off itch.io VIP Store →</a>`;
    } else {
      msg.style.color = '#fda4af';
      msg.textContent = res.data.error || 'Checkout error';
    }
  }

  document.getElementById('btnRedeemCode').onclick = async () => {
    if (!state.user) { openAuth('register'); return; }
    const code = document.getElementById('vipCodeInput').value.trim();
    const msg = document.getElementById('vipMsg');
    const res = await api('/api/membership/redeem', { method: 'POST', body: JSON.stringify({ code }) });
    if (res.ok) {
      msg.style.color = '#86efac';
      msg.textContent = `🎉 Activated ${res.data.label}! All Episodes, VIP Lounge & Game Codes are now unlocked!`;
      document.getElementById('vipCodeInput').value = '';
      bootstrap();
    } else {
      msg.style.color = '#fda4af';
      msg.textContent = res.data.error || 'Invalid code';
    }
  };

  async function loadLeaderboard() {
    const filter = document.getElementById('lbFilter').value;
    const url = '/api/scores' + (filter ? '?game_id=' + encodeURIComponent(filter) : '');
    const res = await api(url);
    const body = document.getElementById('lbBody');
    if (!res.ok) return;
    const gameMap = {};
    state.games.forEach(g => gameMap[g.id] = g.title);
    body.innerHTML = res.data.scores.map((s, i) => `
      <tr class="${s.tier && s.tier !== 'free' ? 'lb-vip' : ''}">
        <td><b>${i === 0 ? '👑 #1' : '#' + (i + 1)}</b></td>
        <td><b>${escapeHtml(s.username)}</b> ${tierBadge(s.tier)}</td>
        <td style="color:#00f0ff">${escapeHtml(gameMap[s.game_id] || s.game_id)}</td>
        <td>${escapeHtml(s.hero)}</td>
        <td style="color:#ffd54f;font-weight:900">${Number(s.score).toLocaleString()}</td>
      </tr>
    `).join('');
  }
  document.getElementById('lbFilter').onchange = loadLeaderboard;

  // Auth Modal
  function renderAvatarPicker() {
    const box = document.getElementById('avPick');
    box.innerHTML = '';
    Object.entries(state.heroes).forEach(([k, h]) => {
      const img = document.createElement('img');
      img.src = h.img; img.title = h.name;
      if (k === pickedAvatar) img.classList.add('sel');
      img.onclick = () => {
        pickedAvatar = k;
        box.querySelectorAll('img').forEach(x => x.classList.remove('sel'));
        img.classList.add('sel');
      };
      box.appendChild(img);
    });
  }

  function resetAuthPassVisibility() {
    const passEl = document.getElementById('authPass');
    const togBtn = document.getElementById('btnToggleAuthPass');
    if (passEl) passEl.type = 'password';
    if (togBtn) {
      togBtn.textContent = '👁️ Show';
      togBtn.setAttribute('aria-label', 'Show password');
      togBtn.setAttribute('aria-pressed', 'false');
    }
  }

  function openAuth(mode = 'register') {
    authMode = mode;
    document.getElementById('authModal').classList.remove('hidden');
    document.getElementById('regOnly').style.display = mode === 'register' ? 'block' : 'none';
    document.getElementById('authTitle').textContent = mode === 'register' ? '🦸 Create Free Hero Account' : '🔑 Sign In to Chicago HQ';
    document.getElementById('btnAuthSubmit').textContent = mode === 'register' ? '🚀 Create Free Account' : '🔑 Sign In';
    document.getElementById('tabReg').className = 'btn sm ' + (mode === 'register' ? 'cyan' : 'ghost');
    document.getElementById('tabLogin').className = 'btn sm ' + (mode === 'login' ? 'cyan' : 'ghost');
    document.getElementById('authErr').textContent = '';
    resetAuthPassVisibility();
  }
  document.getElementById('tabReg').onclick = () => openAuth('register');
  document.getElementById('tabLogin').onclick = () => openAuth('login');
  document.getElementById('btnCloseAuth').onclick = () => {
    resetAuthPassVisibility();
    document.getElementById('authModal').classList.add('hidden');
  };
  const btnToggleAuthPass = document.getElementById('btnToggleAuthPass');
  if (btnToggleAuthPass) {
    btnToggleAuthPass.onclick = () => {
      const passEl = document.getElementById('authPass');
      const showing = passEl.type === 'text';
      passEl.type = showing ? 'password' : 'text';
      btnToggleAuthPass.textContent = showing ? '👁️ Show' : '🙈 Hide';
      btnToggleAuthPass.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      btnToggleAuthPass.setAttribute('aria-pressed', showing ? 'false' : 'true');
      passEl.focus();
    };
  }
  ['authUser', 'authEmail', 'authPass'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('btnAuthSubmit').click();
      }
    });
  });
  document.getElementById('btnAuthSubmit').onclick = async () => {
    const err = document.getElementById('authErr');
    const payload = {
      username: document.getElementById('authUser').value.trim(),
      email: document.getElementById('authEmail').value.trim(),
      password: document.getElementById('authPass').value,
      hero_avatar: pickedAvatar,
    };
    const ep = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const res = await api(ep, { method: 'POST', body: JSON.stringify(payload) });
    if (!res.ok) {
      err.textContent = res.data.error || 'Authentication failed';
      return;
    }
    resetAuthPassVisibility();
    document.getElementById('authModal').classList.add('hidden');
    bootstrap();
  };

  // --- OFFICIAL MERCH STORE & CART ---
  function saveCart() {
    localStorage.setItem('ggk_merch_cart', JSON.stringify(cart));
    updateCartBadge();
  }
  function updateCartBadge() {
    const cnt = cart.reduce((a, b) => a + (b.qty || 1), 0);
    const el = document.getElementById('cartCount');
    if (el) el.textContent = String(cnt);
  }
  function fmtUsd(cents) { return '$' + (cents / 100).toFixed(2); }

  function renderLogoGallery() {
    const strip = document.getElementById('logoStrip');
    if (!strip) return;
    strip.innerHTML = '';
    (state.logos || []).forEach(lg => {
      const tile = document.createElement('div');
      tile.className = 'logo-tile' + (activeLogoId === lg.id ? ' sel' : '');
      tile.innerHTML = `
        <img src="${lg.img}" alt="${escapeHtml(lg.name)}">
        <div class="lt-name">${escapeHtml(lg.tag)}</div>
        <a href="${lg.png}" download="${lg.id}_transparent.png" onclick="event.stopPropagation()">⬇ Print PNG</a>
      `;
      tile.onclick = () => {
        activeLogoId = (activeLogoId === lg.id) ? '' : lg.id;
        const hint = document.getElementById('selectedLogoHint');
        if (hint) hint.textContent = activeLogoId ? `Customizing all merch with: ${lg.name} — pick any Hoodie, Tee or Coffee Cup below!` : 'Currently previewing: All Official Logos (click any emblem below to customize store items & download Printful PNGs!)';
        renderLogoGallery();
        renderMerch();
      };
      strip.appendChild(tile);
    });
  }
  const resetLogoBtn = document.getElementById('btnResetLogo');
  if (resetLogoBtn) resetLogoBtn.onclick = () => {
    activeLogoId = '';
    const hint = document.getElementById('selectedLogoHint');
    if (hint) hint.textContent = 'Currently previewing: All Official Logos (click any emblem below to customize store items & download Printful PNGs!)';
    renderLogoGallery();
    renderMerch();
  };

  function renderMerch() {
    const grid = document.getElementById('merchGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const logos = state.logos || [];
    const list = (state.merch || []).filter(p => activeMerchCat === 'all' || p.category === activeMerchCat);
    list.forEach(p => {
      const card = document.createElement('div');
      card.className = 'merch-card';
      const vipPrice = Math.round(p.price_cents * 0.85);
      const chosenLogoId = activeLogoId || p.default_logo || (logos[0] ? logos[0].id : '');
      const chosenLogo = logos.find(l => l.id === chosenLogoId) || logos[0];
      const isSoon = !!p.coming_soon;
      card.innerHTML = `
        <div class="merch-img">
          <img src="${p.img}" alt="${escapeHtml(p.name)}">
          <span class="badge ${isSoon ? 'new' : 'vip'}">${escapeHtml(p.badge)}</span>
          ${isSoon ? '<div class="coming-ribbon">COMING SOON</div>' : ''}
          ${chosenLogo ? `<img class="merch-logo-pill" src="${chosenLogo.img}" title="Print Logo: ${escapeHtml(chosenLogo.name)}">` : ''}
        </div>
        <div class="merch-body">
          <div class="merch-price-row">
            <b style="font-size:15px;color:#fff">${escapeHtml(p.name)}</b>
          </div>
          <div class="merch-price-row">
            <span class="merch-price">${fmtUsd(p.price_cents)}</span>
            <span style="font-size:11px;color:${isSoon ? '#c084fc' : '#86efac'};font-weight:800">${isSoon ? '🚀 COMING SOON' : '👑 VIP: ' + fmtUsd(vipPrice) + ' (15% OFF)'}</span>
          </div>
          <p style="font-size:12px;color:#94a3b8;flex:1">${escapeHtml(p.desc)}</p>
          ${isSoon ? '' : `
          <select class="sel-logo" title="Choose Movie / Hero Logo">
            ${logos.map(l => `<option value="${l.id}" ${l.id === chosenLogoId ? 'selected' : ''}>🎨 Logo: ${escapeHtml(l.tag)}</option>`).join('')}
          </select>
          <div class="merch-selects">
            <select class="sel-size">${p.sizes.map(s => `<option>${escapeHtml(s)}</option>`).join('')}</select>
            <select class="sel-color">${p.colors.map(c => `<option>${escapeHtml(c)}</option>`).join('')}</select>
          </div>`}
          <div style="display:flex;gap:6px;margin-top:4px">
            ${isSoon
              ? '<button class="btn sm purple notify-btn" style="flex:1;justify-content:center">🔔 Coming Soon — Notify Me</button>'
              : '<button class="btn sm add-cart-btn" style="flex:1;justify-content:center">🛒 Add to Cart</button>'}
            <button class="btn sm ghost share-m-btn" title="Share Merch">📣</button>
          </div>
        </div>
      `;
      if (isSoon) {
        const nb = card.querySelector('.notify-btn');
        nb.onclick = async () => {
          const email = (state.user && state.user.email) || prompt(`Get notified first when "${p.name}" drops! Enter your email:`);
          if (!email) return;
          const r = await api('/api/store/notify', { method:'POST', body:JSON.stringify({ product_id:p.id, product_name:p.name, email }) });
          if (r.ok) { nb.textContent = '✓ On VIP Drop List!'; nb.disabled = true; alert(r.data.message); }
          else alert(r.data.error || 'Please enter a valid email.');
        };
      } else {
        const logoSel = card.querySelector('.sel-logo');
        logoSel.onchange = () => {
          const lg = logos.find(l => l.id === logoSel.value);
          const pill = card.querySelector('.merch-logo-pill');
          if (lg && pill) { pill.src = lg.img; pill.title = 'Print Logo: ' + lg.name; }
        };
        card.querySelector('.add-cart-btn').onclick = () => {
          const size = card.querySelector('.sel-size').value;
          const color = card.querySelector('.sel-color').value;
          const lgObj = logos.find(l => l.id === logoSel.value) || logos[0];
          const logoLabel = lgObj ? lgObj.tag : 'Main Movie Logo';
          const existing = cart.find(x => x.id === p.id && x.size === size && x.color === color && x.logo === logoLabel);
          if (existing) existing.qty++;
          else cart.push({ id: p.id, name: p.name, img: p.img, size, color, logo: logoLabel, qty: 1, unit_cents: p.price_cents + (size.includes('15oz') ? 300 : 0) });
          saveCart();
          openCart();
        };
      }
      card.querySelector('.share-m-btn').onclick = () => openShareModal({
        title: `Official Merch: ${p.name}`,
        text: `🛍️ Check out the official Gods, Goddesses & Kings "${p.name}" (${fmtUsd(p.price_cents)}) — Chicago Superhero Movie Merch! 👑🏙️ #GodsGoddessesAndKings #Chicago`,
        url: getShareBaseUrl() + '#merch'
      });
      grid.appendChild(card);
    });
  }

  document.querySelectorAll('#merchTabs button').forEach(b => {
    b.onclick = () => {
      activeMerchCat = b.dataset.cat;
      document.querySelectorAll('#merchTabs button').forEach(x => x.className = 'btn sm ' + (x === b ? 'cyan' : 'ghost'));
      renderMerch();
    };
  });

  function renderCartModal() {
    const box = document.getElementById('cartItems');
    const tot = document.getElementById('cartTotals');
    if (cart.length === 0) {
      box.innerHTML = '<div style="text-align:center;padding:20px;color:#94a3b8">Your merch cart is empty — add a Hoodie, Tee, or Gold-Rim Coffee Mug!</div>';
      tot.innerHTML = '';
      return;
    }
    let subtotal = 0;
    box.innerHTML = '';
    cart.forEach((it, idx) => {
      subtotal += it.unit_cents * it.qty;
      const row = document.createElement('div');
      row.className = 'cart-row';
      row.innerHTML = `
        <img src="${it.img}">
        <div style="flex:1">
          <b style="font-size:13px">${escapeHtml(it.name)}</b>
          <div style="font-size:11px;color:#94a3b8">${escapeHtml(it.size)} • ${escapeHtml(it.color)}${it.logo ? ' • 🎨 ' + escapeHtml(it.logo) : ''}</div>
          <div style="font-size:12px;color:#ffd54f;font-weight:800">${fmtUsd(it.unit_cents)} × ${it.qty}</div>
        </div>
        <div style="display:flex;gap:4px">
          <button class="btn sm ghost minus-b">-</button>
          <button class="btn sm ghost plus-b">+</button>
          <button class="btn sm ghost del-b">🗑</button>
        </div>
      `;
      row.querySelector('.minus-b').onclick = () => { if (it.qty > 1) it.qty--; else cart.splice(idx, 1); saveCart(); renderCartModal(); };
      row.querySelector('.plus-b').onclick = () => { it.qty++; saveCart(); renderCartModal(); };
      row.querySelector('.del-b').onclick = () => { cart.splice(idx, 1); saveCart(); renderCartModal(); };
      box.appendChild(row);
    });
    const discount = state.is_vip ? Math.round(subtotal * 0.15) : 0;
    const finalTotal = subtotal - discount;
    tot.innerHTML = `
      <div style="display:flex;justify-content:space-between"><span>Subtotal</span><b>${fmtUsd(subtotal)}</b></div>
      <div style="display:flex;justify-content:space-between;color:#86efac;font-size:12.5px"><span>Sales Tax</span><b>Included in price ($0.00 extra)</b></div>
      ${discount ? `<div style="display:flex;justify-content:space-between;color:#86efac"><span>👑 Royal VIP Discount (15% OFF)</span><b>-${fmtUsd(discount)}</b></div>` : `<div style="font-size:11px;color:#ffd54f;margin-top:4px">💡 Tip: Royal VIP Members save 15% automatically on all Merch!</div>`}
      <div style="display:flex;justify-content:space-between;font-size:18px;margin-top:6px;color:#ffd54f"><b>Total (Tax Included)</b><b>${fmtUsd(finalTotal)}</b></div>
    `;
  }

  function openCart() {
    document.getElementById('cartMsg').textContent = '';
    if (state.user) {
      if (!document.getElementById('shipName').value) document.getElementById('shipName').value = state.user.username;
      if (!document.getElementById('shipEmail').value) document.getElementById('shipEmail').value = state.user.email;
    }
    renderCartModal();
    document.getElementById('cartModal').classList.remove('hidden');
  }
  document.getElementById('btnOpenCart').onclick = openCart;
  document.getElementById('btnCloseCart').onclick = () => document.getElementById('cartModal').classList.add('hidden');

  document.getElementById('btnMerchCheckout').onclick = async () => {
    const msg = document.getElementById('cartMsg');
    if (cart.length === 0) { msg.style.color = '#fda4af'; msg.textContent = 'Add an item to your cart first!'; return; }
    const res = await api('/api/store/checkout', {
      method: 'POST',
      body: JSON.stringify({
        items: cart,
        name: document.getElementById('shipName').value.trim(),
        email: document.getElementById('shipEmail').value.trim(),
        address: document.getElementById('shipAddr').value.trim(),
      })
    });
    if (res.ok && res.data.stripe_configured && res.data.checkout_url) {
      location.href = res.data.checkout_url;
      return;
    }
    if (res.ok) {
      cart = [];
      saveCart();
      renderCartModal();
      msg.style.color = '#86efac';
      msg.textContent = `🎉 ${res.data.message}`;
    } else {
      msg.style.color = '#fda4af';
      msg.textContent = res.data.error || 'Checkout error';
    }
  };

  // --- SOCIAL MEDIA SHARING ENGINE ---
  function getShareBaseUrl() {
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      return 'https://godsgoddessesandkings.com/';
    }
    return location.origin + location.pathname;
  }

  function getGameShareUrl(g) {
    const origin = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
      ? 'https://godsgoddessesandkings.com'
      : location.origin;
    return origin + (g && g.url ? g.url : '/');
  }

  function showShareToast(msg) {
    const t = document.getElementById('shareToast');
    if (t) { t.textContent = msg; clearTimeout(t._tm); t._tm = setTimeout(() => t.textContent = '', 3000); }
  }

  async function copyToClipboard(txt, okMsg) {
    try {
      await navigator.clipboard.writeText(txt);
      showShareToast(okMsg || '✅ Copied to clipboard!');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
      showShareToast(okMsg || '✅ Copied to clipboard!');
    }
  }

  function openShareModal(opts) {
    const url = opts.url || getShareBaseUrl();
    const title = opts.title || 'Gods, Goddesses & Kings — Chicago Superhero Hub';
    const text = opts.text || '🏙️⚡ Watch Gods, Goddesses & Kings episodes & play 5 FREE Chicago superhero games (3D Flight, Racing, Fighting, Tower Defense & Match-3)! #GodsGoddessesAndKings #ChicagoSkyHero3D';
    currentShare = { title, text, url };
    document.getElementById('shareModalTitle').textContent = '📣 ' + title;
    document.getElementById('sharePreviewTxt').textContent = text;
    document.getElementById('shareUrlBox').value = url;
    document.getElementById('shareToast').textContent = '';
    const natBtn = document.getElementById('shNative');
    natBtn.style.display = navigator.share ? 'inline-flex' : 'none';
    document.getElementById('shareModal').classList.remove('hidden');
  }

  function launchSocial(net, shareObj = currentShare) {
    const u = encodeURIComponent(shareObj.url);
    const t = encodeURIComponent(shareObj.text);
    const ti = encodeURIComponent(shareObj.title);
    if (net === 'facebook') window.open(`https://www.facebook.com/sharer/sharer.php?u=${u}&quote=${t}`, '_blank', 'noopener,width=640,height=560');
    else if (net === 'twitter') window.open(`https://twitter.com/intent/tweet?text=${t}&url=${u}`, '_blank', 'noopener,width=640,height=460');
    else if (net === 'whatsapp') window.open(`https://api.whatsapp.com/send?text=${t}%20${u}`, '_blank', 'noopener');
    else if (net === 'reddit') window.open(`https://www.reddit.com/submit?url=${u}&title=${ti}`, '_blank', 'noopener');
    else if (net === 'email') location.href = `mailto:?subject=${ti}&body=${t}%0A%0A${u}`;
    else if (net === 'tiktok') copyToClipboard(`${shareObj.text}\n👉 ${shareObj.url}\n#ChicagoSkyHero3D #GodsGoddessesAndKings #IndieGame #Chicago #Superhero`, '🎵 TikTok / Instagram caption + hashtags copied! Paste right into your Reel or post!');
    else if (net === 'copy') copyToClipboard(shareObj.url, '🔗 Link copied! Paste it anywhere!');
  }

  document.getElementById('btnHeroShare').onclick = () => openShareModal({
    title: 'Share Gods, Goddesses & Kings',
    text: '🏙️⚡ Watch Gods, Goddesses & Kings episodes & play 40 FREE Chicago superhero games (Lake Shore Turbo 3D, Chicago Tower Blitz 3D, Store Tycoon 3D & more)! #GodsGoddessesAndKings #Chicago',
    url: getShareBaseUrl()
  });
  document.getElementById('btnShareEp').onclick = () => {
    const ep = state.episodes.find(e => e.ep === activeEp) || state.episodes[0];
    openShareModal({
      title: `Share Episode ${ep.ep}: ${ep.title}`,
      text: `🎬 Watch Episode ${ep.ep}: "${ep.title}" from Gods, Goddesses & Kings (Chicago Family Superhero Series)! ⚡👑 #GodsGoddessesAndKings`,
      url: getShareBaseUrl() + '#episodes'
    });
  };
  document.getElementById('btnShareGame').onclick = () => {
    const g = activeGame || state.games[0];
    openShareModal({
      title: `Play ${g.title}!`,
      text: `🎮 Come play "${g.title}" with me FREE right now (no download, live multiplayer)! ${g.desc} #GodsGoddessesAndKings #Chicago`,
      url: getGameShareUrl(g)
    });
  };
  document.getElementById('btnCloseShare').onclick = () => document.getElementById('shareModal').classList.add('hidden');
  document.getElementById('shFb').onclick = () => launchSocial('facebook');
  document.getElementById('shTw').onclick = () => launchSocial('twitter');
  document.getElementById('shWa').onclick = () => launchSocial('whatsapp');
  document.getElementById('shRd').onclick = () => launchSocial('reddit');
  document.getElementById('shEm').onclick = () => launchSocial('email');
  document.getElementById('shTt').onclick = () => launchSocial('tiktok');
  document.getElementById('shCopy').onclick = () => launchSocial('copy');
  document.getElementById('shNative').onclick = async () => {
    try { await navigator.share(currentShare); showShareToast('✅ Shared!'); } catch (e) {}
  };
  document.querySelectorAll('#footerSocials .soc-btn').forEach(b => {
    b.onclick = () => {
      const def = {
        title: 'Gods, Goddesses & Kings — Chicago Superhero Hub',
        text: '🏙️⚡ Watch Gods, Goddesses & Kings episodes & play 5 FREE Chicago superhero games on PC or phone!',
        url: getShareBaseUrl()
      };
      if (b.dataset.net === 'copy' || b.dataset.net === 'tiktok') {
        openShareModal(def);
        launchSocial(b.dataset.net, def);
      } else {
        launchSocial(b.dataset.net, def);
      }
    };
  });

  // --- INSTALLABLE PHONE APP (PWA) ---
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  let pwaPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    pwaPrompt = e;
    const b = document.getElementById('btnInstallPwa');
    if (b) b.style.display = 'inline-flex';
  });
  const pwaBtn = document.getElementById('btnInstallPwa');
  if (pwaBtn) {
    pwaBtn.onclick = async () => {
      if (!pwaPrompt) return;
      pwaPrompt.prompt();
      pwaPrompt = null;
      pwaBtn.style.display = 'none';
    };
  }

  // --- PLAYER PROFILE MODAL EVENTS ---
  const btnCloseProf = document.getElementById('btnCloseProfile');
  if (btnCloseProf) btnCloseProf.onclick = () => document.getElementById('profileModal').classList.add('hidden');
  const btnProfLogout = document.getElementById('btnProfileLogout');
  if (btnProfLogout) btnProfLogout.onclick = doLogout;
  const btnProfForge = document.getElementById('btnProfileToForge');
  if (btnProfForge) btnProfForge.onclick = () => {
    document.getElementById('profileModal').classList.add('hidden');
    location.hash = '#hero-studio';
  };
  const btnSaveProf = document.getElementById('btnSaveProfile');
  if (btnSaveProf) btnSaveProf.onclick = async () => {
    const msg = document.getElementById('profMsg');
    msg.style.color = '#00f0ff';
    msg.textContent = 'Saving profile...';
    const r = await api('/api/profile/update', {
      method: 'POST',
      body: JSON.stringify({
        hero_title: document.getElementById('profTitle').value.trim(),
        superpower: document.getElementById('profPower').value.trim(),
        bio: document.getElementById('profBio').value.trim(),
        hero_avatar: profPickedAv,
        use_family_avatar: profSwitchFamily,
      }),
    });
    if (r.ok) {
      msg.style.color = '#86efac';
      msg.textContent = '✅ Profile updated!';
      await bootstrap();
      openProfileModal();
    } else {
      msg.style.color = '#fda4af';
      msg.textContent = r.data.error || 'Could not update profile';
    }
  };

  // --- DAILY MISSIONS & CHICAGO SUPERHERO TRIVIA QUIZ ---
  async function loadMissions() {
    const ml = document.getElementById('missionsList');
    const rp = document.getElementById('missionRankPill');
    if (!ml) return;
    const r = await api('/api/missions');
    if (!r.ok) return;
    const d = r.data;
    if (rp && d.rank) rp.textContent = `${d.rank.icon} LVL ${d.rank.level} ${d.rank.title} • ${d.xp} XP`;
    ml.innerHTML = '';
    (d.missions || []).forEach(m => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;background:#111a36;border:1px solid rgba(148,163,184,.2);border-radius:10px;padding:9px 12px';
      row.innerHTML = `<div><b style="font-size:13px;color:#e2e8f0">${escapeHtml(m.title)}</b><div style="font-size:11px;color:#94a3b8">${escapeHtml(m.desc)}</div></div>
        <button class="btn sm ${m.claimed ? 'ghost' : 'cyan'}" ${m.claimed ? 'disabled' : ''}>${m.claimed ? '✅ Done' : '+' + m.xp + ' XP'}</button>`;
      const btn = row.querySelector('button');
      if (!m.claimed) {
        btn.onclick = async () => {
          const cr = await api('/api/missions/claim', { method: 'POST', body: JSON.stringify({ mission_id: m.id }) });
          const mt = document.getElementById('missionToast');
          if (cr.ok) {
            mt.style.color = '#86efac';
            mt.textContent = `🎉 Claimed +${cr.data.xp_earned || m.xp} XP! Rank: ${cr.data.rank.icon} LVL ${cr.data.rank.level} ${cr.data.rank.title}`;
            loadMissions();
          } else {
            mt.style.color = '#fda4af';
            mt.textContent = cr.data.error || 'Log in or Join Free to earn Hero XP!';
            openAuth('login');
          }
        };
      }
      ml.appendChild(row);
    });
  }

  const TRIVIA = [
    { q: 'Which city are the Gods, Goddesses & Kings family superheroes protecting?', opts: ['New York', 'Chicago, Illinois', 'Los Angeles', 'Miami'], ans: 1 },
    { q: 'Which hero was chosen by the legendary floating golden Crown of Stars in Episode 2?', opts: ['Lord Umbra', 'Baby God Lucky #7', 'Shadow Titan', 'Magma Colossus'], ans: 1 },
    { q: 'What are Rakesha\'s signature superpowers?', opts: ['Magma & Lava', 'Wind & Cyan-Magenta Prism Wings', 'Mirror Illusions', 'Laser Beams'], ans: 1 },
    { q: 'Which iconic Chicago landmark do you defend in Cosmic Tower Defense?', opts: ['Millennium Park (The Chrome Bean)', 'Golden Gate Bridge', 'Statue of Liberty', 'Space Needle'], ans: 0 },
    { q: 'What is The Goddess TT\'s royal superhero power?', opts: ['Cosmic Starlight & 5-Point Star Halo', 'Ice Skates', 'Sandstorms', 'Earthquakes'], ans: 0 },
    { q: 'Which brother duo teams up with Cryo-Lightning Speed & Violet Star-Shields?', opts: ['Umbra & Titan', 'Kid Ice God Eli & Super God Elias', 'King Jr. & Obsidian', 'Lucky #7 & Magma'], ans: 1 },
  ];
  let trIdx = 0, trCorrect = 0;

  function renderTrivia() {
    const box = document.getElementById('triviaBox');
    const prog = document.getElementById('triviaProgress');
    if (!box) return;
    if (trIdx >= TRIVIA.length) {
      prog.textContent = 'COMPLETE!';
      box.innerHTML = `<div style="text-align:center;padding:10px 0">
        <div style="font-size:32px">🏆</div>
        <b style="color:#ffd54f;font-size:18px">You scored ${trCorrect} / ${TRIVIA.length}!</b>
        <p style="font-size:12px;color:#cbd5e1;margin:6px 0 12px">Claim your +120 Daily Trivia XP bonus and show off your Chicago superhero knowledge!</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button class="btn sm" id="btnTriviaXp" style="background:linear-gradient(135deg,#10b981,#00f0ff);color:#050814">⚡ Claim +120 Trivia XP</button>
          <button class="btn sm ghost" id="btnTriviaRestart">🔄 Play Quiz Again</button>
        </div>
        <div id="triviaXpMsg" style="font-size:12px;color:#86efac;font-weight:800;margin-top:8px"></div>
      </div>`;
      box.querySelector('#btnTriviaRestart').onclick = () => { trIdx = 0; trCorrect = 0; renderTrivia(); };
      box.querySelector('#btnTriviaXp').onclick = async () => {
        const cr = await api('/api/missions/claim', { method: 'POST', body: JSON.stringify({ mission_id: 'daily_trivia' }) });
        const m = box.querySelector('#triviaXpMsg');
        if (cr.ok) {
          m.textContent = cr.data.already_claimed ? '✅ Already claimed today! Come back tomorrow!' : `🎉 +${cr.data.xp_earned} XP added to your Hero Profile!`;
          loadMissions();
        } else {
          m.style.color = '#fda4af';
          m.textContent = cr.data.error || 'Log in to save your Trivia XP!';
          openAuth('login');
        }
      };
      return;
    }
    const item = TRIVIA[trIdx];
    prog.textContent = `Q ${trIdx + 1}/${TRIVIA.length}`;
    box.innerHTML = `<div style="font-size:14px;font-weight:800;color:#fff;margin-bottom:10px;line-height:1.45">${escapeHtml(item.q)}</div>
      <div id="trOpts" style="display:flex;flex-direction:column;gap:7px"></div>
      <div id="trFeed" style="font-size:12px;font-weight:800;margin-top:8px;min-height:16px"></div>`;
    const optBox = box.querySelector('#trOpts');
    item.opts.forEach((op, i) => {
      const b = document.createElement('button');
      b.className = 'btn sm ghost';
      b.style.cssText = 'justify-content:flex-start;text-align:left;padding:9px 12px';
      b.textContent = op;
      b.onclick = () => {
        const fb = box.querySelector('#trFeed');
        if (i === item.ans) { trCorrect++; fb.style.color = '#86efac'; fb.textContent = '✅ Correct! Chicago Hero Power!'; }
        else { fb.style.color = '#fda4af'; fb.textContent = '❌ Answer: ' + item.opts[item.ans]; }
        optBox.querySelectorAll('button').forEach(x => x.disabled = true);
        setTimeout(() => { trIdx++; renderTrivia(); }, 850);
      };
      optBox.appendChild(b);
    });
  }
  renderTrivia();

  // --- GOOGLE STAR RATING & FAN REVIEWS WIDGET ---
  let pickedStars = 5;
  function paintStars(n) {
    document.querySelectorAll('#starPicker .g-star').forEach(el => {
      const v = Number(el.dataset.v);
      el.style.color = v <= n ? '#fde047' : '#475569';
      el.style.textShadow = v <= n ? '0 0 12px rgba(250,204,21,.7)' : 'none';
    });
    const labels = ['', '1 Star — Needs Work', '2 Stars — Fair', '3 Stars — Good!', '4 Stars — Great!', '5 Stars — Legendary Chicago Portal!'];
    const lbl = document.getElementById('starPickLabel');
    if (lbl) lbl.textContent = labels[n] || '';
  }
  function renderReviewsUI(d) {
    const avgEl = document.getElementById('gRateAvg');
    const stEl = document.getElementById('gRateStars');
    const cntEl = document.getElementById('gRateCount');
    const listEl = document.getElementById('reviewsList');
    const gBtn = document.getElementById('btnOfficialGoogleReview');
    if (!avgEl || !listEl) return;
    const cnt = Number(d.count || 0);
    const avg = Number(d.avg || 0);
    avgEl.textContent = cnt > 0 ? avg.toFixed(1) + ' / 5' : '5.0 / 5';
    const full = cnt > 0 ? Math.round(avg) : 5;
    stEl.textContent = '★'.repeat(full) + '☆'.repeat(5 - full);
    cntEl.textContent = cnt > 0 ? `${cnt} Verified Rating${cnt === 1 ? '' : 's'} (Google Schema Active)` : 'Be the first to rate us for Google!';
    if (gBtn) {
      if (d.google_review_url) {
        gBtn.href = d.google_review_url;
        gBtn.classList.remove('hidden');
      } else {
        gBtn.classList.add('hidden');
      }
    }
    const revs = d.reviews || [];
    listEl.innerHTML = revs.length ? revs.slice(0, 12).map(r => `
      <div style="background:rgba(5,8,20,.78);border:1px solid rgba(255,213,79,.28);border-radius:12px;padding:10px 12px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <b style="color:#ffd54f;font-size:13px">${escapeHtml(r.reviewer_name)}</b>
          <span style="color:#fde047;font-size:13px;letter-spacing:1px">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
        </div>
        ${r.comment ? `<div style="font-size:12.5px;color:#e2e8f0;margin-top:4px;line-height:1.4">${escapeHtml(r.comment)}</div>` : ''}
      </div>
    `).join('') : '<div style="background:rgba(5,8,20,.6);border:1px dashed rgba(255,213,79,.3);border-radius:12px;padding:14px;font-size:12.5px;color:#cbd5e1">No ratings yet — tap 5 stars on the left to post the very first verified Google Schema rating for Gods, Goddesses &amp; Kings!</div>';
  }
  async function loadSiteReviews() {
    const r = await api('/api/reviews');
    if (r.ok && r.data) renderReviewsUI(r.data);
  }
  document.querySelectorAll('#starPicker .g-star').forEach(el => {
    el.onmouseenter = () => paintStars(Number(el.dataset.v));
    el.onclick = () => { pickedStars = Number(el.dataset.v); paintStars(pickedStars); };
  });
  const spBox = document.getElementById('starPicker');
  if (spBox) spBox.onmouseleave = () => paintStars(pickedStars);
  paintStars(5);
  const subRevBtn = document.getElementById('btnSubmitReview');
  if (subRevBtn) {
    subRevBtn.onclick = async () => {
      const nameEl = document.getElementById('revName');
      const comEl = document.getElementById('revComment');
      const msgEl = document.getElementById('revMsg');
      subRevBtn.disabled = true;
      msgEl.style.color = '#fde047';
      msgEl.textContent = 'Saving your rating...';
      const r = await api('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          rating: pickedStars,
          name: (nameEl && nameEl.value.trim()) || (state.user && state.user.username) || 'Chicago Fan',
          comment: (comEl && comEl.value.trim()) || ''
        })
      });
      subRevBtn.disabled = false;
      if (r.ok && r.data) {
        msgEl.style.color = '#86efac';
        msgEl.textContent = `⭐ Thank you! Your ${pickedStars}-star rating is live & included in our Google Rating Schema!`;
        if (comEl) comEl.value = '';
        renderReviewsUI(r.data);
      } else {
        msgEl.style.color = '#fda4af';
        msgEl.textContent = (r.data && r.data.error) || 'Could not save rating.';
      }
    };
  }
  // --- GOOGLE & FACEBOOK SOCIAL SIGN-IN BUTTONS ---
  const gSignInBtn = document.getElementById('btnGoogleSignIn');
  const fSignInBtn = document.getElementById('btnFacebookSignIn');
  if (gSignInBtn) {
    gSignInBtn.onclick = () => {
      if (state.google_oauth_enabled) {
        window.location.href = '/api/auth/google/start';
      } else {
        const errEl = document.getElementById('authErr');
        if (errEl) {
          errEl.style.color = '#fde047';
          errEl.textContent = 'Google Sign-In is ready once GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET are added on Render — you can sign in with Email & Password right below!';
        }
      }
    };
  }
  if (fSignInBtn) {
    fSignInBtn.onclick = () => {
      if (state.facebook_oauth_enabled) {
        window.location.href = '/api/auth/facebook/start';
      } else {
        const errEl = document.getElementById('authErr');
        if (errEl) {
          errEl.style.color = '#fde047';
          errEl.textContent = 'Facebook Sign-In is ready once FACEBOOK_APP_ID & FACEBOOK_APP_SECRET are added on Render — you can sign in with Email & Password right below!';
        }
      }
    };
  }
  try {
    const up = new URLSearchParams(window.location.search);
    if (up.get('auth') === 'google_ok' || up.get('auth') === 'facebook_ok') {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, '', cleanUrl);
    }
  } catch (_) {}

  async function loadHomeSocialHub() {
    const followWrap = document.getElementById('homeFollowHub');
    const prevWrap = document.getElementById('homeSocialPreview');
    const toastEl = document.getElementById('homeFollowToast');
    if (!followWrap && !prevWrap) return;
    const esc = s => String(s || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
    try {
      const r = await api('/api/social/feed?limit=3');
      if (!r.ok || !r.data) return;
      const links = r.data.official_links || {};
      const posts = r.data.posts || [];
      if (followWrap) {
        const shareUrl = encodeURIComponent('https://godsgoddessesandkings.com/social');
        const shareTxt = encodeURIComponent('Join Gods, Goddesses & Kings — Chicago Superhero 3D Series, 40 Free Games & GGK Social!');
        const plats = [
          { key: 'tiktok', ico: '🎵', name: 'TikTok', bg: 'linear-gradient(135deg,#0f172a,#ec4899 160%)', sub: 'Follow Official Page', fbSub: 'Copy TikTok Caption' },
          { key: 'instagram', ico: '📸', name: 'Instagram', bg: 'linear-gradient(135deg,#833ab4,#fd1d1d,#fcb045)', sub: 'Follow Official Page', fbSub: 'Copy IG Caption' },
          { key: 'facebook', ico: '📘', name: 'Facebook', bg: 'linear-gradient(135deg,#1877f2,#1d4ed8)', sub: 'Follow Official Page', fbSub: 'Share on Facebook', fbUrl: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}` },
          { key: 'youtube', ico: '▶️', name: 'YouTube', bg: 'linear-gradient(135deg,#dc2626,#991b1b)', sub: 'Subscribe & Watch', fbSub: 'Watch 3D Episodes', fbUrl: '#episodes' },
          { key: 'twitter', ico: '𝕏', name: 'X / Twitter', bg: 'linear-gradient(135deg,#111827,#334155)', sub: 'Follow Official X', fbSub: 'Post on X', fbUrl: `https://twitter.com/intent/tweet?url=${shareUrl}&text=${shareTxt}` },
          { key: 'itchio', ico: '🎮', name: 'itch.io Studio', bg: 'linear-gradient(135deg,#fa5c5c,#b91c1c)', sub: 'Play & Follow', fbSub: 'Visit itch.io', fbUrl: 'https://jojoicry.itch.io/chicago-sky-hero-3d-rise-of-the-heroes' },
        ];
        followWrap.innerHTML = plats.map(p => {
          const u = links[p.key] || '';
          const style = `display:flex;align-items:center;gap:10px;padding:11px 13px;border-radius:14px;color:#fff;font-weight:900;font-size:13px;text-decoration:none;border:1.5px solid rgba(255,255,255,.16);background:${p.bg};cursor:pointer`;
          if (u) {
            return `<a href="${esc(u)}" target="_blank" rel="noopener" style="${style}"><span style="font-size:19px">${p.ico}</span><span>${p.name}<span style="display:block;font-size:10.5px;font-weight:700;opacity:.85">✓ ${p.sub} →</span></span></a>`;
          }
          if (p.fbUrl) {
            const ext = p.fbUrl.startsWith('http') ? 'target="_blank" rel="noopener"' : '';
            return `<a href="${p.fbUrl}" ${ext} style="${style}"><span style="font-size:19px">${p.ico}</span><span>${p.name}<span style="display:block;font-size:10.5px;font-weight:700;opacity:.85">${p.fbSub} →</span></span></a>`;
          }
          return `<button type="button" class="hm-soc-cap" data-net="${p.name}" style="${style}"><span style="font-size:19px">${p.ico}</span><span style="text-align:left">${p.name}<span style="display:block;font-size:10.5px;font-weight:700;opacity:.85">${p.fbSub}</span></span></button>`;
        }).join('');
        followWrap.querySelectorAll('.hm-soc-cap').forEach(b => b.onclick = () => {
          const cap = '🔥 Check out Gods, Goddesses & Kings — Chicago family superhero 3D series, 40 FREE games & GGK Social! https://godsgoddessesandkings.com/social #GodsGoddessesAndKings #ChicagoSuperheroes #GGKSocial';
          navigator.clipboard?.writeText(cap).catch(() => {});
          if (toastEl) {
            toastEl.textContent = `✅ Copied ${b.dataset.net} caption & link! Paste straight into ${b.dataset.net}!`;
            setTimeout(() => { toastEl.textContent = ''; }, 4000);
          }
        });
      }
      if (prevWrap) {
        const heroAvMap = { king:'/assets/heroes/king.jpg', rakesha:'/assets/heroes/rakesha.jpg', goddess_tt:'/assets/heroes/goddess_tt.jpg', ice_eli:'/assets/heroes/ice_eli.jpg', super_elias:'/assets/heroes/super_elias.jpg', lucky7:'/assets/heroes/lucky7.jpg' };
        prevWrap.innerHTML = posts.length ? posts.map(p => {
          const av = p.custom_avatar || heroAvMap[p.hero_avatar] || '/assets/heroes/king.jpg';
          const shortBody = (p.body || '').length > 135 ? p.body.slice(0, 135) + '...' : (p.body || '');
          return `<a href="/social#post-${p.id}" style="display:flex;flex-direction:column;gap:8px;background:rgba(5,8,20,.85);border:1.5px solid ${p.pinned ? 'rgba(255,213,79,.55)' : 'rgba(148,163,184,.25)'};border-radius:16px;padding:13px;text-decoration:none;color:#f1f5f9">
            <div style="display:flex;align-items:center;gap:9px">
              <img src="${esc(av)}" alt="" style="width:36px;height:36px;border-radius:50%;object-fit:cover;border:1.5px solid #ffd54f">
              <div style="min-width:0">
                <div style="font-weight:900;font-size:13.5px;color:#ffd54f">${esc(p.username)} ${p.tier === 'founder' ? '👑' : ''}</div>
                <div style="font-size:11px;color:#94a3b8">${esc(p.category || 'General')} ${p.pinned ? '• 📌 Pinned' : ''}</div>
              </div>
            </div>
            ${p.image_url ? `<img src="${esc(p.image_url)}" alt="" style="width:100%;height:135px;object-fit:cover;border-radius:10px;border:1px solid rgba(148,163,184,.2)">` : ''}
            <div style="font-size:13px;color:#e2e8f0;line-height:1.45;flex:1">${esc(shortBody)}</div>
            <div style="display:flex;justify-content:space-between;font-size:12px;color:#94a3b8;font-weight:800;padding-top:6px;border-top:1px solid rgba(148,163,184,.16)">
              <span>❤️🔥 ${p.total_reactions || 0} Reactions</span>
              <span>💬 ${p.comments_count || 0} Comments</span>
            </div>
          </a>`;
        }).join('') : '<div style="color:#94a3b8;font-size:13px">Be the first hero to post on GGK Social!</div>';
      }
    } catch (_) {}
  }

  loadSiteReviews();
  loadHomeSocialHub();

  bootstrap();
})();
