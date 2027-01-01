// Gods, Goddesses & Kings — Live Site Visitor Presence & Direct Creator Concierge Chat
// Allows the Founder (/admin -> Watch & Talk Live) to see & chat live with ANY visitor browsing the site,
// and lets visitors tap "👑 Chat with Creator" anytime to ask questions or share feedback!
(function () {
  if (window.GGKSiteLive) return;
  const p = (window.location.pathname || '/').toLowerCase();
  if (p.startsWith('/admin') || p.startsWith('/games/') || p.startsWith('/casino')) return;

  const PAGE_MAP = {
    '/': 'site:home',
    '/comics': 'site:comics',
    '/lore': 'site:lore',
    '/news': 'site:news',
    '/downloads': 'site:downloads',
    '/about': 'site:about',
    '/directions': 'site:directions',
    '/privacy': 'site:privacy',
  };
  const SITE_ID = PAGE_MAP[p] || ('site:' + (p.replace(/^\/+|\/+$/g, '').slice(0, 24) || 'home'));

  let peerId = localStorage.getItem('ggk_visitor_peer');
  if (!peerId) {
    peerId = 'v_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem('ggk_visitor_peer', peerId);
  }
  let visitorName = localStorage.getItem('ggk_mp_name') || ('Visitor_' + peerId.slice(-4).toUpperCase());
  let msgs = [];
  let lastMsgId = 0;
  let open = false;
  let unread = 0;
  let btnEl = null, boxEl = null;

  function playChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(587, ac.currentTime);
      o.frequency.exponentialRampToValueAtTime(880, ac.currentTime + 0.14);
      g.gain.setValueAtTime(0.09, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.18);
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.19);
    } catch (_) {}
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function currentSectionLabel() {
    const h = (window.location.hash || '').toLowerCase();
    if (h.includes('merch')) return '🛍️ Browsing Merch Store';
    if (h.includes('episode')) return '🎬 Watching Episodes';
    if (h.includes('arcade')) return '🎮 Browsing 40-Game Arcade';
    if (h.includes('hero-studio')) return '📸 Using Superhero Photo Forge';
    if (h.includes('chat')) return '💬 In Community Chat';
    if (h.includes('vip')) return '👑 Viewing Royal VIP';
    return document.title.split('—')[0].trim().slice(0, 48);
  }

  function sendReply(txt) {
    const clean = String(txt || '').trim().slice(0, 240);
    if (!clean) return;
    fetch('/api/mp/founder-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game_id: SITE_ID, peer_id: peerId, name: visitorName, text: clean })
    }).then(() => syncOnce()).catch(() => {});
  }

  function mountUi() {
    if (btnEl || !document.body) return;
    btnEl = document.createElement('button');
    btnEl.id = 'ggkCreatorChatBtn';
    btnEl.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9990;background:linear-gradient(135deg,#fde047,#f59e0b);color:#050814;border:2px solid #fff;border-radius:99px;padding:9px 15px;font-size:12.5px;font-weight:900;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.55),0 0 18px rgba(250,204,21,.45);font-family:Segoe UI,system-ui,sans-serif;display:flex;align-items:center;gap:6px';
    btnEl.textContent = '👑 Chat with Creator';
    btnEl.onclick = () => {
      open = !open;
      if (open) unread = 0;
      renderBox();
    };
    document.body.appendChild(btnEl);

    boxEl = document.createElement('div');
    boxEl.id = 'ggkCreatorChatDrawer';
    boxEl.style.cssText = 'position:fixed;right:14px;bottom:62px;width:min(340px,92vw);z-index:9995;background:linear-gradient(180deg,rgba(24,10,48,.98),rgba(8,13,32,.99));border:2.5px solid #ffd54f;border-radius:18px;padding:12px;color:#fff;font-family:Segoe UI,system-ui,sans-serif;box-shadow:0 16px 44px rgba(0,0,0,.85),0 0 24px rgba(255,213,79,.4);display:none;flex-direction:column;gap:8px';
    boxEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
        <div>
          <b style="color:#ffd54f;font-size:13px">👑 LIVE CHAT WITH THE CREATOR</b>
          <div style="font-size:10.5px;color:#86efac">Gods, Goddesses &amp; Kings • Chicago HQ</div>
        </div>
        <button id="ggkSCClose" style="background:none;border:none;color:#94a3b8;font-size:17px;cursor:pointer;font-weight:900">✕</button>
      </div>
      <div id="ggkSCLog" style="background:#050816;border:1px solid rgba(255,213,79,.28);border-radius:11px;padding:8px;min-height:90px;max-height:175px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;font-size:12px"></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="ggk-sq" style="background:#1e1b4b;border:1px solid #ffd54f;color:#fde047;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:800;cursor:pointer">🔥 Love the site!</button>
        <button class="ggk-sq" style="background:#1e1b4b;border:1px solid #38bdf8;color:#7dd3fc;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:800;cursor:pointer">🎮 Playing games!</button>
        <button class="ggk-sq" style="background:#1e1b4b;border:1px solid #4ade80;color:#86efac;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:800;cursor:pointer">🛍️ Merch question</button>
        <button class="ggk-sq" style="background:#1e1b4b;border:1px solid #f472b6;color:#fbcfe8;border-radius:8px;padding:4px 7px;font-size:11px;font-weight:800;cursor:pointer">🎬 Episodes question</button>
      </div>
      <form id="ggkSCForm" style="display:flex;gap:6px">
        <input id="ggkSCInp" maxlength="220" placeholder="Say hi or ask the Creator anything..." style="flex:1;background:#0f172a;border:1.5px solid #475569;border-radius:10px;padding:8px 10px;color:#fff;font-size:12px">
        <button type="submit" style="background:linear-gradient(135deg,#fde047,#f59e0b);color:#050814;border:none;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:900;cursor:pointer">Send</button>
      </form>
    `;
    document.body.appendChild(boxEl);
    boxEl.querySelector('#ggkSCClose').onclick = () => { open = false; renderBox(); };
    boxEl.querySelectorAll('.ggk-sq').forEach(b => { b.onclick = () => sendReply(b.textContent); });
    boxEl.querySelector('#ggkSCForm').onsubmit = (e) => {
      e.preventDefault();
      const inp = boxEl.querySelector('#ggkSCInp');
      if (inp.value.trim()) { sendReply(inp.value); inp.value = ''; }
    };
  }

  function renderBox() {
    if (!btnEl || !boxEl) return;
    // Hide floating button while fullscreen game modal is open (games have their own live creator popup)
    const gm = document.getElementById('gameModal');
    const gameOpen = gm && !gm.classList.contains('hidden');
    btnEl.style.display = gameOpen ? 'none' : 'flex';
    boxEl.style.display = (open && !gameOpen) ? 'flex' : 'none';
    btnEl.textContent = unread > 0 ? `👑 Creator Message (${unread})` : '👑 Chat with Creator';

    const log = boxEl.querySelector('#ggkSCLog');
    if (log) {
      log.innerHTML = msgs.length ? msgs.map(m => {
        const isF = m.sender === 'founder';
        return `<div style="align-self:${isF ? 'flex-start' : 'flex-end'};max-width:92%;background:${isF ? 'rgba(255,213,79,.16)' : 'rgba(0,240,255,.16)'};border:1px solid ${isF ? 'rgba(255,213,79,.45)' : 'rgba(0,240,255,.45)'};border-radius:9px;padding:6px 8px">
          <div style="font-size:10px;font-weight:900;color:${isF ? '#ffd54f' : '#00f0ff'}">${isF ? '👑 Creator (The King Jr.)' : '🙋 You'}</div>
          <div style="color:#fff;line-height:1.35">${esc(m.text)}</div>
        </div>`;
      }).join('') : `<div style="color:#cbd5e1;font-size:11.5px;line-height:1.45">👋 Welcome to <b>Gods, Goddesses &amp; Kings</b>! Tap a quick reply or type a message below to chat directly with the Creator!</div>`;
      log.scrollTop = log.scrollHeight;
    }
  }

  let busy = false;
  function syncOnce() {
    if (busy || document.hidden) return;
    // Skip site presence while inside an open game modal so we don't duplicate sessions
    const gm = document.getElementById('gameModal');
    if (gm && !gm.classList.contains('hidden')) { renderBox(); return; }
    busy = true;
    fetch('/api/mp/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game_id: SITE_ID,
        peer_id: peerId,
        name: visitorName,
        score: 0,
        status: currentSectionLabel()
      })
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data || !data.ok) return;
        if (data.you) visitorName = data.you;
        msgs = data.founder_msgs || [];
        if (msgs.length) {
          const newest = msgs[msgs.length - 1];
          if (newest.id > lastMsgId) {
            lastMsgId = newest.id;
            if (newest.sender === 'founder') {
              open = true;
              unread = 0;
              playChime();
            }
          }
        }
        renderBox();
      })
      .catch(() => {})
      .finally(() => { busy = false; });
  }

  function start() {
    mountUi();
    renderBox();
    syncOnce();
    setInterval(syncOnce, 3000);
    window.addEventListener('hashchange', syncOnce);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  window.GGKSiteLive = { peerId, siteId: SITE_ID, openChat: () => { open = true; renderBox(); } };
})();
