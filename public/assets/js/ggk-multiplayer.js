// Gods, Goddesses & Kings — Zero-Room Instant Drop-In Global Multiplayer Engine
// Auto-joins every player straight into the live global lobby for their current game — NO room codes needed!
// Includes live player scoreboard, quick emotes & in-game chat, join alerts, and real-time 3D multiplayer avatars/cars!
(function () {
  if (window.GGKMultiplayer) return;

  const path = (window.location.pathname || '').toLowerCase();
  const gm = path.match(/\/games\/([^/]+)/);
  const GAME_ID = gm ? gm[1] : (path.includes('/casino') ? 'casino-lounge' : null);
  if (!GAME_ID) return;

  const CAR_GAMES = new Set(['lakefront-runner', 'ice-eli-3d-freeze-run']);
  const IS_CAR_GAME = CAR_GAMES.has(GAME_ID);

  // Persistent per-tab peer ID & display name
  let peerId = sessionStorage.getItem('ggk_mp_peer');
  if (!peerId) {
    peerId = 'p_' + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem('ggk_mp_peer', peerId);
  }
  let playerName = localStorage.getItem('ggk_mp_name') || ('Hero_' + peerId.slice(-4).toUpperCase());

  let livePlayers = [];
  let liveChats = [];
  let founderMsgs = [];
  let lastFounderMsgId = 0;
  let founderBoxEl = null;
  let founderBoxOpen = false;
  let knownPeers = new Set([peerId]);
  let lastChatId = 0;
  let localPos = { x: 0, y: 0, z: 0, ry: 0 };
  let activeScene = null;
  let panelOpen = false;

  // --- Live Founder Spectator Broadcaster (Game Canvas / Board Only, ~1 frame every 2.5s) ---
  let lastSpecFrameAt = 0;
  let latestWebGLDataUrl = '';
  let specCanvas = null, specCtx = null;

  function getSpecCanvas() {
    if (!specCanvas) {
      specCanvas = document.createElement('canvas');
      specCanvas.width = 320;
      specCanvas.height = 180;
      specCtx = specCanvas.getContext('2d');
    }
    return { cv: specCanvas, ctx: specCtx };
  }

  function readLiveStatus() {
    const ids = ['bossName', 'log', 'msg', 'slotMsg', 'bjMsg', 'rlMsg', 'pkMsg', 'uiCombo', 'status'];
    const parts = [];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.textContent) {
        const t = el.textContent.trim().replace(/\s+/g, ' ');
        if (t && !parts.includes(t)) parts.push(t.slice(0, 64));
        if (parts.length >= 2) break;
      }
    }
    return parts.join(' • ').slice(0, 130);
  }

  function captureLiveFrameDataUrl() {
    try {
      // 1. Fresh WebGL frame captured directly inside THREE.WebGLRenderer.render hook!
      if (latestWebGLDataUrl) {
        const out = latestWebGLDataUrl;
        latestWebGLDataUrl = '';
        return out;
      }
      const { cv, ctx } = getSpecCanvas();
      // 2. Find largest visible non-FX 2D game <canvas>
      const canvases = [...document.querySelectorAll('canvas')].filter(c => {
        if (c.id === 'fxCv') return false;
        const r = c.getBoundingClientRect();
        return r.width >= 140 && r.height >= 120 && c.width > 0 && c.height > 0;
      });
      if (canvases.length) {
        canvases.sort((a, b) => (b.width * b.height) - (a.width * a.height));
        const src = canvases[0];
        ctx.fillStyle = '#050814';
        ctx.fillRect(0, 0, cv.width, cv.height);
        const scale = Math.min(cv.width / src.width, cv.height / src.height);
        const dw = src.width * scale, dh = src.height * scale;
        ctx.drawImage(src, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
        return cv.toDataURL('image/jpeg', 0.56);
      }
      // 3. DOM-based board games (e.g., Shadow Titan Gem Blast, Solitaire, Mahjong, Chess, Casino)
      ctx.fillStyle = '#0b1026';
      ctx.fillRect(0, 0, cv.width, cv.height);
      const grad = ctx.createLinearGradient(0, 0, 320, 180);
      grad.addColorStop(0, '#1e1b4b'); grad.addColorStop(1, '#090d20');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 320, 180);

      // Live mini 8x8 Gem Grid preview if playing Shadow Titan Gem Blast!
      const gems = document.querySelectorAll('#board .tile');
      if (gems.length === 64) {
        const pal = { c0: '#ef4444', c1: '#f59e0b', c2: '#22c55e', c3: '#0284c7', c4: '#a855f7', c5: '#f97316' };
        const bx = 148, by = 14, cell = 19;
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.fillRect(bx - 4, by - 4, cell * 8 + 8, cell * 8 + 8);
        gems.forEach((t, i) => {
          const r = Math.floor(i / 8), c = i % 8;
          const g = t.querySelector('.gem');
          let col = '#334155';
          if (g) {
            if (g.classList.contains('sp-bomb')) col = '#fde047';
            else { for (const k in pal) if (g.classList.contains(k)) col = pal[k]; }
          }
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx + c * cell + cell / 2, by + r * cell + cell / 2, 7.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px Segoe UI';
        ctx.fillText('SHADOW TITAN BLAST', 10, 28);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Segoe UI';
        ctx.fillText('SCORE: ' + readLiveScore().toLocaleString(), 10, 56);
        const bn = (document.getElementById('bossName') || {}).textContent || '';
        const hp = (document.getElementById('bossHpTxt') || {}).textContent || '';
        const mv = (document.getElementById('uiMoves') || {}).textContent || '';
        ctx.fillStyle = '#f472b6'; ctx.font = 'bold 11px Segoe UI';
        ctx.fillText(bn.slice(0, 20), 10, 84);
        ctx.fillStyle = '#fbcfe8'; ctx.fillText('HP: ' + hp, 10, 102);
        ctx.fillStyle = '#4ade80'; ctx.fillText('MOVES: ' + mv, 10, 124);
        return cv.toDataURL('image/jpeg', 0.62);
      }

      // Generic live DOM game HUD card
      ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3; ctx.strokeRect(4, 4, 312, 172);
      ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 14px Segoe UI';
      const title = (document.title || GAME_ID).split('—')[0].trim().slice(0, 34);
      ctx.fillText(title, 14, 34);
      ctx.fillStyle = '#4ade80'; ctx.font = 'bold 20px Segoe UI';
      ctx.fillText('SCORE / CHIPS: ' + readLiveScore().toLocaleString(), 14, 72);
      ctx.fillStyle = '#00f0ff'; ctx.font = 'bold 12px Segoe UI';
      ctx.fillText('PLAYER: ' + playerName, 14, 102);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '11px Segoe UI';
      const st = readLiveStatus() || 'Playing live right now!';
      ctx.fillText(st.slice(0, 44), 14, 130);
      ctx.fillText(st.slice(44, 88), 14, 148);
      return cv.toDataURL('image/jpeg', 0.6);
    } catch (e) {
      return '';
    }
  }

  let frameBusy = false;
  function sendSpectateFrame() {
    if (frameBusy || document.hidden) return;
    frameBusy = true;
    const frame = captureLiveFrameDataUrl();
    fetch('/api/mp/frame', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game_id: GAME_ID,
        peer_id: peerId,
        name: playerName,
        score: readLiveScore(),
        status: readLiveStatus(),
        frame: frame || ''
      })
    }).catch(() => {}).finally(() => { frameBusy = false; });
  }

  function readLiveScore() {
    const ids = ['uScore', 'uiScore', 'uiChips', 'uCash', 'uiCash'];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) {
        const n = parseInt((el.textContent || '').replace(/[^\d]/g, ''), 10);
        if (!isNaN(n)) return n;
      }
    }
    return 0;
  }

  // --- Toast Notifications (Player Joined / Live Chat!) ---
  let toastEl = null, toastTimer = null;
  function showMpToast(text, color = '#4ade80') {
    if (!document.body) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'ggkMpToast';
      toastEl.style.cssText = 'position:fixed;left:12px;top:92px;z-index:2147483620;background:rgba(5,9,24,.92);border:1.5px solid #4ade80;border-radius:12px;padding:7px 12px;font-size:12px;font-weight:900;color:#fff;font-family:Segoe UI,system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .25s;max-width:300px;box-shadow:0 6px 18px rgba(0,0,0,.5)';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.style.borderColor = color;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.style.opacity = '0'; }, 3200);
  }

  // --- Live 3D Remote Player Avatars & Hypercars ---
  const remoteMeshes = new Map(); // peer_id -> { group, tx, ty, tz, try }
  const REMOTE_COLORS = [0x00f0ff, 0xf59e0b, 0xec4899, 0x22c55e, 0xa855f7, 0x38bdf8];

  function makeNameplate(THREE, label, hexCol) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(5,9,24,0.86)';
    g.fillRect(6, 8, 244, 48);
    g.strokeStyle = '#' + hexCol.toString(16).padStart(6, '0');
    g.lineWidth = 4;
    g.strokeRect(6, 8, 244, 48);
    g.fillStyle = '#ffffff';
    g.font = 'bold 26px Segoe UI, sans-serif';
    g.textAlign = 'center';
    g.fillText('🌐 ' + label.slice(0, 14), 128, 41);
    const tex = new THREE.CanvasTexture(c);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    spr.scale.set(3.4, 0.85, 1);
    return spr;
  }

  function createRemoteMesh(THREE, p, colorIdx) {
    const col = REMOTE_COLORS[colorIdx % REMOTE_COLORS.length];
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45, metalness: 0.75, roughness: 0.22 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });

    if (IS_CAR_GAME) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.56, 4.6), mat); body.position.y = 0.55; grp.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.48, 2.0), dark); cab.position.set(0, 0.95, 0.1); grp.add(cab);
      const plate = makeNameplate(THREE, p.name, col); plate.position.y = 2.4; grp.add(plate);
    } else {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 0.65), mat); torso.position.y = 1.4; grp.add(torso);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.82), new THREE.MeshStandardMaterial({ color: 0x7c4a27 })); head.position.y = 2.48; grp.add(head);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.08, 8, 20), mat); halo.rotation.x = Math.PI / 2; halo.position.y = 0.12; grp.add(halo);
      const plate = makeNameplate(THREE, p.name, col); plate.position.y = 3.5; grp.add(plate);
    }
    return grp;
  }

  function sync3DRemotePlayers() {
    if (!activeScene || typeof THREE === 'undefined') return;
    const liveIds = new Set();
    let idx = 0;
    for (const p of livePlayers) {
      if (p.peer_id === peerId) continue;
      liveIds.add(p.peer_id);
      let entry = remoteMeshes.get(p.peer_id);
      if (!entry) {
        const grp = createRemoteMesh(THREE, p, idx);
        const startX = IS_CAR_GAME ? ((idx % 2 === 0 ? -4.2 : 4.2)) : (p.x || (idx * 2.5 - 2));
        const startZ = IS_CAR_GAME ? (-12 - idx * 8) : (p.z || 0);
        grp.position.set(startX, p.y || 0, startZ);
        activeScene.add(grp);
        entry = { group: grp, tx: startX, ty: p.y || 0, tz: startZ, try: p.ry || 0 };
        remoteMeshes.set(p.peer_id, entry);
      }
      entry.tx = IS_CAR_GAME ? Math.max(-9.5, Math.min(9.5, p.x || 0)) : (p.x || 0);
      entry.ty = Math.max(0, p.y || 0);
      entry.tz = IS_CAR_GAME ? (-10 - (idx % 4) * 7) : (p.z || 0);
      entry.try = p.ry || 0;
      idx++;
    }
    // Remove players who left
    for (const [id, entry] of remoteMeshes.entries()) {
      if (!liveIds.has(id)) {
        try { activeScene.remove(entry.group); } catch (_) {}
        remoteMeshes.delete(id);
      }
    }
  }

  function hookThreeForMp() {
    if (typeof THREE === 'undefined' || !THREE.WebGLRenderer || THREE.WebGLRenderer.prototype.__ggkMpHooked) return;
    const origRender = THREE.WebGLRenderer.prototype.render;
    THREE.WebGLRenderer.prototype.__ggkMpHooked = true;
    THREE.WebGLRenderer.prototype.render = function (scene, camera) {
      if (scene && scene !== activeScene) {
        activeScene = scene;
        remoteMeshes.clear();
        sync3DRemotePlayers();
      }
      if (camera && camera.position) {
        localPos.x = camera.position.x;
        localPos.y = Math.max(0, camera.position.y - 6);
        localPos.z = camera.position.z - 10;
        localPos.ry = camera.rotation ? camera.rotation.y : 0;
      }
      // Smoothly interpolate all live remote 3D players!
      for (const entry of remoteMeshes.values()) {
        entry.group.position.x += (entry.tx - entry.group.position.x) * 0.14;
        entry.group.position.y += (entry.ty - entry.group.position.y) * 0.14;
        entry.group.position.z += (entry.tz - entry.group.position.z) * 0.14;
        entry.group.rotation.y += (entry.try - entry.group.rotation.y) * 0.14;
      }
      const ret = origRender.apply(this, arguments);
      // Capture fresh WebGL frame right after render while buffer is live (~every 2.4s)
      const nowMs = Date.now();
      if (!document.hidden && nowMs - lastSpecFrameAt >= 2400 && this.domElement && this.domElement.width > 0) {
        lastSpecFrameAt = nowMs;
        try {
          const { cv, ctx } = getSpecCanvas();
          ctx.fillStyle = '#050814';
          ctx.fillRect(0, 0, cv.width, cv.height);
          const scale = Math.min(cv.width / this.domElement.width, cv.height / this.domElement.height);
          const dw = this.domElement.width * scale, dh = this.domElement.height * scale;
          ctx.drawImage(this.domElement, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
          latestWebGLDataUrl = cv.toDataURL('image/jpeg', 0.55);
        } catch (_) {}
      }
      return ret;
    };
  }

  // --- UI: Compact Top Pill + Drop-In Live Multiplayer Lobby Panel ---
  let pillBtn = null, drawerEl = null;

  function sendChat(txt) {
    const clean = (txt || '').trim();
    if (!clean) return;
    fetch('/api/mp/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game_id: GAME_ID, name: playerName, text: clean })
    }).then(r => r.json()).then(d => {
      if (d && d.chats) { liveChats = d.chats; renderDrawer(); }
    }).catch(() => {});
  }

  function renderDrawer() {
    if (!drawerEl) return;
    const list = drawerEl.querySelector('#ggkMpList');
    const chatBox = drawerEl.querySelector('#ggkMpChatLog');
    if (list) {
      list.innerHTML = livePlayers.map((p, i) => {
        const isMe = p.peer_id === peerId;
        const badge = p.tier === 'founder' ? '👑' : (i === 0 ? '🏆' : '🟢');
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 7px;border-radius:8px;background:${isMe ? 'rgba(0,240,255,.15)' : 'rgba(255,255,255,.04)'};margin-bottom:4px;font-size:12px">
          <span style="font-weight:800;color:${isMe ? '#00f0ff' : '#fff'}">${badge} ${escapeHtml(p.name)}${isMe ? ' (You)' : ''}</span>
          <span style="font-weight:900;color:#fde047;font-family:Consolas,monospace">${Number(p.score || 0).toLocaleString()}</span>
        </div>`;
      }).join('') || '<div style="font-size:12px;color:#94a3b8">Connecting to live Chicago lobby...</div>';
    }
    if (chatBox) {
      chatBox.innerHTML = liveChats.slice(-5).map(c =>
        `<div style="font-size:11.5px;margin-bottom:3px;line-height:1.35"><b style="color:#00f0ff">${escapeHtml(c.name)}:</b> <span style="color:#e2e8f0">${escapeHtml(c.text)}</span></div>`
      ).join('') || '<div style="font-size:11px;color:#94a3b8">No messages yet — tap an emote below!</div>';
      chatBox.scrollTop = chatBox.scrollHeight;
    }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function mountUi() {
    if (!document.body || document.getElementById('ggkMpPill')) return;
    let bar = document.getElementById('ggkTopPillBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ggkTopPillBar';
      bar.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:6px;pointer-events:none';
      document.body.appendChild(bar);
    }
    // On /casino page, keep the floating pill bar cleanly at bottom-left so it never overlaps the navbar!
    if (GAME_ID === 'casino-lounge') {
      bar.style.top = 'auto';
      bar.style.bottom = '10px';
      bar.style.left = '12px';
      bar.style.transform = 'none';
    }

    pillBtn = document.createElement('button');
    pillBtn.id = 'ggkMpPill';
    pillBtn.style.cssText = 'pointer-events:auto;background:rgba(5,8,20,.88);color:#86efac;border:1.5px solid rgba(34,197,94,.75);border-radius:99px;padding:4px 11px;font-size:11px;font-weight:900;cursor:pointer;backdrop-filter:blur(4px);font-family:Segoe UI,system-ui,sans-serif;white-space:nowrap';
    pillBtn.textContent = '🌐 LIVE: 1';
    pillBtn.onclick = (e) => {
      e.stopPropagation();
      panelOpen = !panelOpen;
      drawerEl.style.display = panelOpen ? 'flex' : 'none';
      if (panelOpen) renderDrawer();
    };
    bar.appendChild(pillBtn);

    drawerEl = document.createElement('div');
    drawerEl.id = 'ggkMpDrawer';
    drawerEl.style.cssText = 'position:fixed;top:42px;left:50%;transform:translateX(-50%);z-index:2147483625;width:min(340px,94vw);background:rgba(6,11,28,.96);border:2px solid #22c55e;border-radius:16px;padding:12px;color:#fff;font-family:Segoe UI,system-ui,sans-serif;display:none;flex-direction:column;gap:8px;box-shadow:0 14px 36px rgba(0,0,0,.75);text-align:left';
    if (GAME_ID === 'casino-lounge') {
      drawerEl.style.top = 'auto'; drawerEl.style.bottom = '46px'; drawerEl.style.left = '12px'; drawerEl.style.transform = 'none';
    }
    drawerEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-weight:900;color:#4ade80;font-size:13px">🌐 OPEN MULTIPLAYER LOBBY</div>
          <div style="font-size:10px;color:#94a3b8">Auto-joined! Everyone in this game plays together — no rooms needed!</div>
        </div>
        <button id="ggkMpClose" style="background:none;border:none;color:#fda4af;font-weight:900;font-size:16px;cursor:pointer">✕</button>
      </div>
      <div style="display:flex;gap:6px;align-items:center">
        <input id="ggkMpNameInp" value="${escapeHtml(playerName)}" maxlength="20" placeholder="Your Hero Tag" style="flex:1;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:5px 8px;color:#fff;font-size:12px;font-weight:700">
        <button id="ggkMpSaveName" style="background:#0ea5e9;color:#050814;border:none;border-radius:8px;padding:5px 9px;font-size:11px;font-weight:900;cursor:pointer">Set Name</button>
      </div>
      <div style="font-size:10.5px;color:#fde047;font-weight:800;letter-spacing:.6px">LIVE PLAYERS IN THIS GAME</div>
      <div id="ggkMpList" style="max-height:140px;overflow-y:auto"></div>
      <div style="font-size:10.5px;color:#00f0ff;font-weight:800;letter-spacing:.6px">LIVE IN-GAME CHAT</div>
      <div id="ggkMpChatLog" style="background:#0b1228;border:1px solid rgba(148,163,184,.2);border-radius:8px;padding:7px;max-height:92px;overflow-y:auto"></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="ggk-em" style="background:#1e293b;border:1px solid #475569;color:#fff;border-radius:8px;padding:4px 8px;font-size:11px;cursor:pointer">👋 Yo!</button>
        <button class="ggk-em" style="background:#1e293b;border:1px solid #475569;color:#fff;border-radius:8px;padding:4px 8px;font-size:11px;cursor:pointer">🔥 Nice!</button>
        <button class="ggk-em" style="background:#1e293b;border:1px solid #475569;color:#fff;border-radius:8px;padding:4px 8px;font-size:11px;cursor:pointer">🏎️ Catch Me!</button>
        <button class="ggk-em" style="background:#1e293b;border:1px solid #475569;color:#fff;border-radius:8px;padding:4px 8px;font-size:11px;cursor:pointer">🏆 GG!</button>
      </div>
      <form id="ggkMpChatForm" style="display:flex;gap:6px">
        <input id="ggkMpChatInp" maxlength="90" placeholder="Say something to players here..." style="flex:1;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:6px 8px;color:#fff;font-size:12px">
        <button type="submit" style="background:#22c55e;color:#052e16;border:none;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:900;cursor:pointer">Send</button>
      </form>
    `;
    document.body.appendChild(drawerEl);

    drawerEl.querySelector('#ggkMpClose').onclick = () => { panelOpen = false; drawerEl.style.display = 'none'; };
    drawerEl.querySelector('#ggkMpSaveName').onclick = () => {
      const v = (drawerEl.querySelector('#ggkMpNameInp').value || '').trim();
      if (v) { playerName = v.slice(0, 20); localStorage.setItem('ggk_mp_name', playerName); showMpToast(`Name updated to ${playerName}!`, '#00f0ff'); }
    };
    drawerEl.querySelectorAll('.ggk-em').forEach(b => { b.onclick = () => sendChat(b.textContent); });
    drawerEl.querySelector('#ggkMpChatForm').onsubmit = (e) => {
      e.preventDefault();
      const inp = drawerEl.querySelector('#ggkMpChatInp');
      if (inp.value.trim()) { sendChat(inp.value); inp.value = ''; }
    };
  }

  function sendFounderReply(txt) {
    const clean = String(txt || '').trim().slice(0, 240);
    if (!clean) return;
    fetch('/api/mp/founder-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game_id: GAME_ID, peer_id: peerId, name: playerName, text: clean })
    }).then(() => {
      showMpToast('👑 Reply sent to the Creator! Thank you!', '#ffd54f');
      syncOnce();
    }).catch(() => {});
  }

  function renderFounderBox() {
    if (!document.body) return;
    if (!founderBoxEl) {
      founderBoxEl = document.createElement('div');
      founderBoxEl.id = 'ggkFounderChatBox';
      founderBoxEl.style.cssText = 'position:fixed;right:12px;bottom:14px;width:min(330px,92vw);z-index:2147483640;background:linear-gradient(180deg,rgba(24,10,48,.97),rgba(8,13,32,.98));border:2.5px solid #ffd54f;border-radius:16px;padding:11px;color:#fff;font-family:Segoe UI,system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.8),0 0 24px rgba(255,213,79,.45);display:none;flex-direction:column;gap:8px';
      founderBoxEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <b style="color:#ffd54f;font-size:12.5px">👑 LIVE MESSAGE FROM THE CREATOR</b>
          <button id="ggkFClose" style="background:none;border:none;color:#94a3b8;font-size:16px;cursor:pointer;font-weight:900">✕</button>
        </div>
        <div id="ggkFLog" style="background:#050816;border:1px solid rgba(255,213,79,.3);border-radius:10px;padding:8px;max-height:140px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;font-size:12px"></div>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <button class="ggk-fq" style="background:#1e1b4b;border:1px solid #ffd54f;color:#fde047;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:800;cursor:pointer">🔥 Love it!</button>
          <button class="ggk-fq" style="background:#1e1b4b;border:1px solid #38bdf8;color:#7dd3fc;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:800;cursor:pointer">👍 Super fun!</button>
          <button class="ggk-fq" style="background:#1e1b4b;border:1px solid #4ade80;color:#86efac;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:800;cursor:pointer">⭐ 5 Stars!</button>
          <button class="ggk-fq" style="background:#1e1b4b;border:1px solid #f472b6;color:#fbcfe8;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:800;cursor:pointer">⚡ Make it harder</button>
        </div>
        <form id="ggkFForm" style="display:flex;gap:6px">
          <input id="ggkFInp" maxlength="220" placeholder="Reply directly to the Creator..." style="flex:1;background:#0f172a;border:1.5px solid #475569;border-radius:9px;padding:7px 9px;color:#fff;font-size:12px">
          <button type="submit" style="background:linear-gradient(135deg,#fde047,#f59e0b);color:#050814;border:none;border-radius:9px;padding:7px 11px;font-size:12px;font-weight:900;cursor:pointer">Reply</button>
        </form>
      `;
      document.body.appendChild(founderBoxEl);
      founderBoxEl.querySelector('#ggkFClose').onclick = () => { founderBoxOpen = false; founderBoxEl.style.display = 'none'; };
      founderBoxEl.querySelectorAll('.ggk-fq').forEach(b => { b.onclick = () => sendFounderReply(b.textContent); });
      founderBoxEl.querySelector('#ggkFForm').onsubmit = (e) => {
        e.preventDefault();
        const inp = founderBoxEl.querySelector('#ggkFInp');
        if (inp.value.trim()) { sendFounderReply(inp.value); inp.value = ''; }
      };
    }
    const log = founderBoxEl.querySelector('#ggkFLog');
    if (log) {
      log.innerHTML = founderMsgs.map(m => {
        const isF = m.sender === 'founder';
        return `<div style="align-self:${isF ? 'flex-start' : 'flex-end'};max-width:92%;background:${isF ? 'rgba(255,213,79,.16)' : 'rgba(0,240,255,.16)'};border:1px solid ${isF ? 'rgba(255,213,79,.45)' : 'rgba(0,240,255,.45)'};border-radius:9px;padding:6px 8px">
          <div style="font-size:10px;font-weight:900;color:${isF ? '#ffd54f' : '#00f0ff'}">${isF ? '👑 Creator (The King Jr.)' : '🎮 You'}</div>
          <div style="color:#fff;line-height:1.35">${String(m.text || '').replace(/</g, '&lt;')}</div>
        </div>`;
      }).join('');
      log.scrollTop = log.scrollHeight;
    }
    if (founderBoxOpen) founderBoxEl.style.display = 'flex';
  }

  // --- Background Sync Loop (Auto-Join, Zero Rooms!) ---
  let syncing = false;
  function syncOnce() {
    if (syncing || document.hidden) return;
    syncing = true;
    fetch('/api/mp/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game_id: GAME_ID,
        peer_id: peerId,
        name: playerName,
        score: readLiveScore(),
        x: localPos.x, y: localPos.y, z: localPos.z, ry: localPos.ry
      })
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data || !data.ok) return;
        if (data.you && data.you !== playerName) {
          playerName = data.you;
          const ni = drawerEl && drawerEl.querySelector('#ggkMpNameInp');
          if (ni && document.activeElement !== ni) ni.value = playerName;
        }
        livePlayers = data.players || [];
        liveChats = data.chats || [];

        // Detect newly joined real players!
        for (const p of livePlayers) {
          if (!knownPeers.has(p.peer_id)) {
            knownPeers.add(p.peer_id);
            showMpToast(`🟢 ${p.name} joined this game!`, '#4ade80');
          }
        }
        // Detect new live chat messages!
        if (liveChats.length) {
          const newest = liveChats[liveChats.length - 1];
          if (newest.id > lastChatId) {
            if (lastChatId > 0 && newest.name !== playerName) {
              showMpToast(`💬 ${newest.name}: ${newest.text}`, '#00f0ff');
            }
            lastChatId = newest.id;
          }
        }

        // Detect new Direct Messages from the Founder/Creator!
        founderMsgs = data.founder_msgs || [];
        if (founderMsgs.length) {
          const newestF = founderMsgs[founderMsgs.length - 1];
          if (newestF.id > lastFounderMsgId) {
            const hadPrev = lastFounderMsgId > 0;
            lastFounderMsgId = newestF.id;
            if (newestF.sender === 'founder') {
              founderBoxOpen = true;
              if (window.GGKVoice) GGKVoice.sfx('powerup');
              if (!hadPrev || newestF.sender === 'founder') showMpToast('👑 Live message from the Creator!', '#ffd54f');
            }
            renderFounderBox();
          } else if (founderBoxOpen) {
            renderFounderBox();
          }
        }

        if (pillBtn) {
          const cnt = Math.max(1, data.count || 1);
          pillBtn.textContent = cnt > 1 ? `🟢 LIVE: ${cnt} Players` : '🌐 LIVE: 1 Player';
          pillBtn.style.borderColor = cnt > 1 ? '#4ade80' : 'rgba(34,197,94,.65)';
          pillBtn.style.boxShadow = cnt > 1 ? '0 0 12px rgba(74,222,128,.55)' : 'none';
        }
        sync3DRemotePlayers();
        if (panelOpen) renderDrawer();
      })
      .catch(() => {})
      .finally(() => { syncing = false; });
  }

  function start() {
    hookThreeForMp();
    mountUi();
    syncOnce();
    setInterval(syncOnce, 800);
    setTimeout(sendSpectateFrame, 1400);
    setInterval(sendSpectateFrame, 2600);
  }

  hookThreeForMp();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  setTimeout(mountUi, 350);

  window.GGKMultiplayer = {
    gameId: GAME_ID,
    peerId,
    getPlayers: () => livePlayers.slice(),
    sendChat
  };
})();
