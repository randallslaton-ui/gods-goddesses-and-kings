// 3D Chicago Sky-Hero — Real-Time 6-Player Online Co-Op WebRTC Engine (Host-Star PeerJS P2P + CrazyGames Invite & Instant Multiplayer!)
(function(){
  const PREFIX = 'ggk-chi3d-';
  const MAX_PLAYERS = 6;
  let peer = null;
  let hostConn = null;        // Guest's single connection to Host
  let guestConns = {};        // Host's map: peerId -> DataConnection (up to 5 guests = 6 total players!)
  let myId = 'p1';
  let role = null;            // 'host' | 'guest' | null
  let roomCode = '';
  let roomDigits = '';
  let connected = false;
  let handlers = {};
  let lastSendTs = 0;

  function setHandlers(h){ handlers = h || {}; }
  function emit(name, payload){ if (handlers[name]) handlers[name](payload); }

  function showCgInvite(digits){
    try {
      if (window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.game && typeof window.CrazyGames.SDK.game.showInviteButton === 'function') {
        window.CrazyGames.SDK.game.showInviteButton({ roomId: digits });
      }
    } catch (e) {}
  }

  function hideCgInvite(){
    try {
      if (window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.game && typeof window.CrazyGames.SDK.game.hideInviteButton === 'function') {
        window.CrazyGames.SDK.game.hideInviteButton();
      }
    } catch (e) {}
  }

  function cleanup(){
    hideCgInvite();
    connected = false;
    role = null;
    roomCode = '';
    roomDigits = '';
    try { if (hostConn) hostConn.close(); } catch (e) {}
    Object.values(guestConns).forEach(c => { try { c.close(); } catch (e) {} });
    guestConns = {};
    hostConn = null;
    try { if (peer) peer.destroy(); } catch (e) {}
    peer = null;
  }

  function getPlayerCount(){
    if (!role) return 1;
    if (role === 'host') return 1 + Object.keys(guestConns).length;
    return connected ? 2 : 1;
  }

  function broadcastFromHost(msg, excludePeerId=null){
    Object.entries(guestConns).forEach(([pid, c]) => {
      if (pid === excludePeerId) return;
      try { if (c && c.open) c.send(msg); } catch (e) {}
    });
  }

  function createRoom(){
    cleanup();
    if (typeof window.Peer === 'undefined') {
      emit('error', { message: 'Online multiplayer requires an internet connection.' });
      return;
    }
    roomDigits = String(Math.floor(1000 + Math.random() * 9000));
    roomCode = 'CHI-' + roomDigits;
    role = 'host';
    myId = 'host';
    emit('status', { text: 'Creating 6-Player Private Room ' + roomCode + '...' });

    try {
      peer = new window.Peer(PREFIX + roomDigits, { debug: 0 });
      peer.on('open', () => {
        connected = true;
        showCgInvite(roomDigits);
        emit('roomReady', { roomCode, digits: roomDigits });
      });
      peer.on('connection', (incoming) => {
        const currentGuests = Object.keys(guestConns).length;
        if (currentGuests >= MAX_PLAYERS - 1) {
          try { incoming.close(); } catch (e) {}
          return;
        }
        const pid = incoming.peer || ('g' + Math.floor(Math.random() * 99999));
        incoming.on('open', () => {
          guestConns[pid] = incoming;
          if (Object.keys(guestConns).length >= MAX_PLAYERS - 1) hideCgInvite();
          emit('peerJoined', { peerId: pid, count: getPlayerCount(), roomCode });
        });
        incoming.on('data', (msg) => {
          if (!msg || !msg.type) return;
          msg.from = pid;
          emit('message', msg);
          // Relay guest's message to all other connected guests!
          broadcastFromHost(msg, pid);
        });
        incoming.on('close', () => {
          delete guestConns[pid];
          if (Object.keys(guestConns).length < MAX_PLAYERS - 1) showCgInvite(roomDigits);
          emit('peerLeft', { peerId: pid, count: getPlayerCount() });
          broadcastFromHost({ type: 'peerLeft', from: pid });
        });
        incoming.on('error', () => {
          delete guestConns[pid];
          emit('peerLeft', { peerId: pid, count: getPlayerCount() });
        });
      });
      peer.on('error', (err) => {
        emit('error', { message: 'Could not reach online signaling server: ' + (err.type || err.message || 'offline') });
      });
    } catch (e) {
      emit('error', { message: 'Failed to start online room.' });
    }
  }

  function joinRoom(rawInput){
    cleanup();
    if (typeof window.Peer === 'undefined') {
      emit('error', { message: 'Online multiplayer requires an internet connection.' });
      return;
    }
    const digits = String(rawInput || '').replace(/[^0-9]/g, '').slice(0, 4);
    if (digits.length < 4) {
      emit('error', { message: 'Enter a valid 4-digit Room Code (e.g. CHI-4829).' });
      return;
    }
    roomDigits = digits;
    roomCode = 'CHI-' + digits;
    role = 'guest';
    emit('status', { text: 'Joining 6-Player Room ' + roomCode + '...' });

    try {
      peer = new window.Peer(undefined, { debug: 0 });
      peer.on('open', (id) => {
        myId = id || ('guest-' + Math.floor(Math.random() * 9999));
        const c = peer.connect(PREFIX + digits, { reliable: false });
        hostConn = c;
        c.on('open', () => {
          connected = true;
          showCgInvite(roomDigits);
          emit('joinedRoom', { roomCode, role: 'guest' });
        });
        c.on('data', (msg) => {
          if (!msg || !msg.type) return;
          if (msg.type === 'peerLeft') {
            emit('peerLeft', { peerId: msg.from });
            return;
          }
          emit('message', msg);
        });
        c.on('close', () => {
          connected = false;
          hideCgInvite();
          emit('disconnected', {});
        });
        c.on('error', (err) => {
          emit('error', { message: 'Connection interrupted: ' + ((err && err.message) || 'error') });
        });
      });
      peer.on('error', (err) => {
        emit('error', { message: 'Room ' + roomCode + ' not found or host offline (' + (err.type || 'error') + ').' });
      });
    } catch (e) {
      emit('error', { message: 'Failed to join room.' });
    }
  }

  function send(msg, throttleMs=0){
    if (!connected) return;
    if (throttleMs > 0) {
      const now = performance.now();
      if (now - lastSendTs < throttleMs) return;
      lastSendTs = now;
    }
    msg.from = myId;
    if (role === 'host') {
      broadcastFromHost(msg);
    } else if (hostConn && hostConn.open) {
      try { hostConn.send(msg); } catch (e) {}
    }
  }

  function getInviteUrl(){
    if (!roomDigits) return '';
    try {
      if (window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.game && typeof window.CrazyGames.SDK.game.inviteLink === 'function') {
        return window.CrazyGames.SDK.game.inviteLink({ roomId: roomDigits });
      }
    } catch (e) {}
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('room', roomDigits);
      return u.toString();
    } catch (e) {
      return roomCode;
    }
  }

  function checkAutoInviteRoom(){
    try {
      if (window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.game) {
        const g = window.CrazyGames.SDK.game;
        if (g.inviteParams && g.inviteParams.roomId) return String(g.inviteParams.roomId);
        if (typeof g.getInviteParam === 'function') {
          const rid = g.getInviteParam('roomId');
          if (rid) return String(rid);
        }
      }
    } catch (e) {}
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('room') || params.get('roomId') || '';
    } catch (e) {
      return '';
    }
  }

  function isInstantMultiplayer(){
    try {
      if (window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.game) {
        return !!window.CrazyGames.SDK.game.isInstantMultiplayer;
      }
    } catch (e) {}
    return false;
  }

  window.SKY_NET = {
    MAX_PLAYERS,
    setHandlers,
    createRoom,
    joinRoom,
    send,
    cleanup,
    showCgInvite,
    hideCgInvite,
    getInviteUrl,
    checkAutoInviteRoom,
    isInstantMultiplayer,
    isConnected(){ return connected; },
    hasPeers(){ return role === 'host' ? Object.keys(guestConns).length > 0 : connected; },
    getRole(){ return role; },
    getRoomCode(){ return roomCode; },
    getPlayerCount
  };
})();
