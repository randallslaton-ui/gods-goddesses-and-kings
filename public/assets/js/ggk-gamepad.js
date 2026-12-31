// Gods, Goddesses & Kings — Universal Plug-and-Play HTML5 Gamepad Controller Engine
// Supports Xbox, PlayStation (PS4/PS5), Nintendo Switch Pro & standard USB/Bluetooth controllers across ALL 17 games!
(function () {
  if (window.GGKGamepad) return;

  const path = (window.location.pathname || '').toLowerCase();
  const DEADZONE = 0.24;

  function detectGameId() {
    const m = path.match(/\/games\/([^/]+)/);
    return m ? m[1] : 'portal';
  }
  const GAME_ID = detectGameId();

  const POINTER_GAMES = new Set([
    'bean-defense',
    'starlight-match',
    'hero-memory-match',
    'chicago-hero-wheel'
  ]);
  const IS_POINTER_GAME = POINTER_GAMES.has(GAME_ID);

  // Per-game human-readable controller legend for the quick help popup
  const LEGENDS = {
    'lakefront-runner': [
      ['Left Stick / D-Pad ◀ ▶', 'Steer Hypercar (or Walk Superhero on Foot)'],
      ['RT (R2) / A (✕) / RB', 'Turbo Nitro Boost (or Walk Forward on Foot)'],
      ['LT (L2) / B (○)', 'Brake / Drift (or Walk Back on Foot)'],
      ['Y (△) / LB (L1)', 'Zoom Camera (Close / Wide / Far Sky)'],
      ['X (□) / Select', 'Exit Car / Pit Stop (Gas & Nitrous Shop)'],
      ['Start / Options', 'Start / Race Again']
    ],
    'kombat-arena': [
      ['Left Stick / D-Pad', 'Move / Jump / Crouch (2P: Pad 1 = P1, Pad 2 = P2)'],
      ['X (□) / Y (△)', 'Fast Punch / Heavy Punch'],
      ['A (✕) / B (○)', 'Fast Kick / Heavy Kick (or Air Launcher)'],
      ['RB (R1) / RT (R2)', 'Comic Superpower / RAGE ART'],
      ['LB (L1) / LT (L2)', 'Hold Block Shield • Back/Select = Counter Parry'],
      ['Start / Options', 'Skip Cutscene / Start Match']
    ],
    'chicago-fps-3d': [
      ['Left Stick / D-Pad ▲ ▼', 'Move Forward / Back'],
      ['Right Stick ◀ ▶ (or Left Stick)', 'Turn Camera Left / Right'],
      ['RT (R2) / A (✕) / RB', 'Fire Weapon'],
      ['Y (△) / X (□) / LB', 'Cycle Weapons (1 / 2 / 3)'],
      ['Start / Options', 'Start / Restart Siege']
    ],
    'sky-hero-3d': [
      ['Left Stick / D-Pad', 'Fly Up / Down / Left / Right'],
      ['RT (R2) / LB (L1)', 'Hyper-Speed Turbo Boost'],
      ['A (✕) / RB (R1)', 'Dodge / Barrel Roll'],
      ['X (□)', 'Fire Secondary Weapon'],
      ['Y (△) / B (○)', 'Cosmic Nova Ultimate'],
      ['Start / Options', 'Pause / Start Mission']
    ],
    'super-elias-3d-brawler': [
      ['Left Stick / D-Pad', 'Move Super God Elias'],
      ['A (✕) / X (□) / RT', 'Star-Shield Smash'],
      ['B (○) / Y (△) / RB', 'Cosmic Nova Blast'],
      ['Start / Options', 'Enter Arena / Play Again']
    ],
    'ice-eli-3d-freeze-run': [
      ['Left Stick / D-Pad ◀ ▶', 'Switch Highway Lanes'],
      ['A (✕) / D-Pad ▲', 'Jump Over Obstacles'],
      ['X (□) / RT / B (○)', 'Fire Cryo Freeze Blast'],
      ['Start / Options', 'Start / Retry Run']
    ],
    'prism-wing-dash': [
      ['A (✕) / RT / D-Pad ▲', 'Flap Prism Wings'],
      ['X (□) / B (○) / RB', 'Prism Dash Boost'],
      ['Start / Options', 'Start / Fly Again']
    ],
    'umbra-space-invaders': [
      ['Left Stick / D-Pad ◀ ▶', 'Move Laser Cannon'],
      ['A (✕) / RT / X (□)', 'Fire Cosmic Laser'],
      ['Start / Options', 'Start / Play Again']
    ],
    'chicago-obby-3d': [
      ['Left Stick / D-Pad', 'Run & Steer Across 3D Obby'],
      ['A (✕) / RT (R2)', 'Jump Platforms'],
      ['Start / Options', 'Start / Respawn']
    ],
    'hero-tycoon-3d': [
      ['Left Stick / D-Pad', 'Walk Around Superhero HQ & Step on Green Pads'],
      ['A (✕) / RT (R2)', 'Jump / Interact'],
      ['Right Stick + A', 'Click Upgrade Buttons']
    ],
    'blocky-survival-3d': [
      ['Left Stick / D-Pad', 'Run to Safe High Ground'],
      ['A (✕) / RT (R2)', 'Jump Over Lava & Meteors'],
      ['Start / Options', 'Start / Play Again']
    ],
    'lucky-sky-jump': [
      ['Left Stick / D-Pad ◀ ▶', 'Steer Lucky #7 in Mid-Air'],
      ['A (✕) / Start', 'Start / Jump Again']
    ],
    'king-jr-brick-breaker': [
      ['Left Stick / D-Pad ◀ ▶', 'Move Golden Gauntlet Paddle'],
      ['A (✕) / Start', 'Start / Launch Again']
    ],
    'bean-defense': [
      ['Left or Right Stick', 'Aim Glowing Controller Cursor'],
      ['A (✕) / RT (R2)', 'Select Hero Tower / Place on Map / Click Buttons'],
      ['Start / Options', 'Start Next Wave']
    ],
    'starlight-match': [
      ['Left or Right Stick', 'Move Glowing Controller Cursor'],
      ['A (✕) / RT (R2)', 'Select & Swap Starlight Gems']
    ],
    'hero-memory-match': [
      ['Left or Right Stick', 'Move Glowing Controller Cursor'],
      ['A (✕) / RT (R2)', 'Flip Superhero Cards']
    ],
    'chicago-hero-wheel': [
      ['A (✕) / Start', 'Spin the Cosmic Relic Wheel!'],
      ['Left or Right Stick', 'Move Glowing Controller Cursor']
    ]
  };

  // --- Synthetic Keyboard Event Bridge ---
  const KEY_TO_CHAR = {
    ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown',
    Space: ' ', Enter: 'Enter', Escape: 'Escape',
    ShiftLeft: 'Shift', ShiftRight: 'Shift',
    Digit1: '1', Digit2: '2', Digit3: '3',
    KeyA: 'a', KeyB: 'b', KeyC: 'c', KeyD: 'd', KeyE: 'e', KeyF: 'f',
    KeyI: 'i', KeyJ: 'j', KeyK: 'k', KeyL: 'l', KeyM: 'm', KeyO: 'o',
    KeyP: 'p', KeyQ: 'q', KeyR: 'r', KeyS: 's', KeyV: 'v', KeyW: 'w',
    KeyX: 'x', KeyZ: 'z'
  };

  const heldKeys = new Set();

  function fireKey(type, code) {
    const key = KEY_TO_CHAR[code] || code;
    try {
      const ev = new KeyboardEvent(type, {
        code,
        key,
        bubbles: true,
        cancelable: true
      });
      window.dispatchEvent(ev);
      if (document.activeElement && document.activeElement !== document.body) {
        document.activeElement.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true }));
      }
    } catch (_) {}
  }

  function setVirtualKey(code, pressed) {
    const was = heldKeys.has(code);
    if (pressed && !was) {
      heldKeys.add(code);
      fireKey('keydown', code);
    } else if (!pressed && was) {
      heldKeys.delete(code);
      fireKey('keyup', code);
    }
  }

  function tapVirtualKey(code) {
    fireKey('keydown', code);
    setTimeout(() => fireKey('keyup', code), 45);
  }

  function releaseAllVirtualKeys() {
    Array.from(heldKeys).forEach(code => {
      heldKeys.delete(code);
      fireKey('keyup', code);
    });
  }

  // --- Virtual Gamepad Cursor for Menus & Pointer Games ---
  let curX = window.innerWidth * 0.5;
  let curY = window.innerHeight * 0.5;
  let cursorEl = null;
  let cursorVisible = false;
  let cursorLastMoved = 0;

  function ensureCursor() {
    if (cursorEl) return cursorEl;
    cursorEl = document.createElement('div');
    cursorEl.id = 'ggkGamepadCursor';
    cursorEl.style.cssText = 'position:fixed;left:0;top:0;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;border:3px solid #00f0ff;background:radial-gradient(circle,rgba(255,213,79,.95) 0 4px,rgba(0,240,255,.22) 5px,transparent 100%);box-shadow:0 0 14px rgba(0,240,255,.9),0 0 6px rgba(255,213,79,.9);pointer-events:none;z-index:2147483640;display:none;transition:transform .08s';
    document.body.appendChild(cursorEl);
    return cursorEl;
  }

  function showCursor() {
    const el = ensureCursor();
    el.style.display = 'block';
    el.style.left = curX + 'px';
    el.style.top = curY + 'px';
    cursorVisible = true;
    cursorLastMoved = performance.now();
  }

  function hideCursor() {
    if (cursorEl) cursorEl.style.display = 'none';
    cursorVisible = false;
  }

  function clickAtCursor() {
    if (!cursorVisible) return false;
    const el = ensureCursor();
    el.style.transform = 'scale(0.75)';
    setTimeout(() => { if (cursorEl) cursorEl.style.transform = 'scale(1)'; }, 90);
    const target = document.elementFromPoint(curX, curY);
    if (!target) return false;
    const opts = { bubbles: true, cancelable: true, clientX: curX, clientY: curY, button: 0, buttons: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    try { target.dispatchEvent(new PointerEvent('pointerdown', opts)); } catch (_) {}
    try { target.dispatchEvent(new MouseEvent('mousedown', opts)); } catch (_) {}
    try { target.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, opts, { buttons: 0 }))); } catch (_) {}
    try { target.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, opts, { buttons: 0 }))); } catch (_) {}
    try { target.click(); } catch (_) {
      try { target.dispatchEvent(new MouseEvent('click', opts)); } catch (__) {}
    }
    return true;
  }

  function hasVisibleMenuOverlay() {
    const overlays = document.querySelectorAll('.overlay, #titleScreen, #menuOv, #finishOv, #overOv, #startOv, #startScreen, #gameOverScreen');
    for (const el of overlays) {
      if (el.classList.contains('hidden')) continue;
      const st = window.getComputedStyle(el);
      if (st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity || '1') > 0.1) {
        const r = el.getBoundingClientRect();
        if (r.width > 120 && r.height > 120) return true;
      }
    }
    return false;
  }

  function clickPrimaryButton() {
    const selectors = [
      '#btnStart', '#btnAgain', '#btnPlay', '#btnRestart', '#btnSpin', '#btnNew',
      '#playBtn', '#startBtn', '.overlay:not(.hidden) .btn', '.overlay:not(.hidden) button',
      '#titleScreen .btn', '#titleScreen button', 'button.btn'
    ];
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const n of nodes) {
        if (n.id === 'ggkVoiceToggle' || n.id === 'ggkPadBadge' || n.closest('#ggkPadHelp')) continue;
        const st = window.getComputedStyle(n);
        if (st.display === 'none' || st.visibility === 'hidden' || n.disabled) continue;
        const r = n.getBoundingClientRect();
        if (r.width > 20 && r.height > 16) {
          n.click();
          return true;
        }
      }
    }
    return false;
  }

  function rumble(gp, ms = 90, strong = 0.35, weak = 0.45) {
    try {
      if (gp && gp.vibrationActuator && typeof gp.vibrationActuator.playEffect === 'function') {
        gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
      }
    } catch (_) {}
  }

  // --- Floating Controller Status Badge & Help Modal ---
  let badgeEl = null;
  let helpEl = null;
  let connectedCount = 0;
  let connectedNames = [];

  function buildHelpPopup() {
    if (helpEl) return helpEl;
    helpEl = document.createElement('div');
    helpEl.id = 'ggkPadHelp';
    helpEl.style.cssText = 'position:fixed;right:12px;bottom:48px;z-index:2147483635;width:min(330px,92vw);background:rgba(5,9,24,.95);border:2px solid #00f0ff;border-radius:14px;padding:12px 14px;color:#fff;font-family:Segoe UI,system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.7);display:none;text-align:left';
    const rows = (LEGENDS[GAME_ID] || [
      ['Left Stick / D-Pad', 'Move / Steer'],
      ['A (✕) / RT (R2)', 'Primary Action / Jump / Fire'],
      ['B (○) / X (□)', 'Special Power / Secondary'],
      ['Right Stick + A', 'Aim & Click Menus'],
      ['Start / Options', 'Start / Restart']
    ]).map(([btn, desc]) =>
      `<div style="display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,.18);font-size:11.5px"><span style="color:#ffd54f;font-weight:800">${btn}</span><span style="color:#cbd5e1;text-align:right">${desc}</span></div>`
    ).join('');
    helpEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <div style="font-weight:900;color:#00f0ff;font-size:13px">🎮 CONTROLLER CONTROLS</div>
        <button id="ggkPadHelpClose" style="background:none;border:none;color:#fda4af;font-weight:900;cursor:pointer;font-size:15px">✕</button>
      </div>
      <div id="ggkPadHelpStatus" style="font-size:11px;color:#86efac;margin-bottom:6px"></div>
      ${rows}
      <div style="font-size:10.5px;color:#94a3b8;margin-top:6px">Works with Xbox, PlayStation (PS4/PS5), Nintendo Switch Pro &amp; USB/Bluetooth gamepads.</div>
    `;
    document.body.appendChild(helpEl);
    helpEl.querySelector('#ggkPadHelpClose').onclick = (e) => { e.stopPropagation(); helpEl.style.display = 'none'; };
    return helpEl;
  }

  function updateBadge() {
    if (!badgeEl) {
      badgeEl = document.createElement('button');
      badgeEl.id = 'ggkPadBadge';
      badgeEl.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:2147483630;background:rgba(5,9,24,.86);color:#86efac;border:1.5px solid rgba(0,240,255,.65);border-radius:99px;padding:5px 11px;font-size:11px;font-weight:900;cursor:pointer;backdrop-filter:blur(5px);font-family:Segoe UI,system-ui,sans-serif;display:none';
      badgeEl.onclick = (e) => {
        e.stopPropagation();
        const h = buildHelpPopup();
        h.style.display = h.style.display === 'none' ? 'block' : 'none';
        const st = h.querySelector('#ggkPadHelpStatus');
        if (st) st.textContent = connectedCount > 0 ? `Connected (${connectedCount}): ${connectedNames[0] || 'Gamepad'}` : 'Plug in or press any button on your controller to connect.';
      };
      document.body.appendChild(badgeEl);
    }
    if (connectedCount > 0) {
      badgeEl.style.display = 'block';
      badgeEl.textContent = connectedCount > 1 ? `🎮 ${connectedCount} Controllers Ready` : '🎮 Controller Ready';
      badgeEl.style.borderColor = '#34d399';
      badgeEl.style.color = '#86efac';
    } else {
      badgeEl.style.display = 'none';
    }
  }

  // --- Polling & Button State Tracking ---
  let prevButtons = {};
  let prevAxesEdge = {};
  let fpsWeaponIdx = 0;

  function btnPressed(gp, idx) {
    if (!gp || !gp.buttons || !gp.buttons[idx]) return false;
    const b = gp.buttons[idx];
    return !!(b.pressed || (typeof b.value === 'number' && b.value > 0.28));
  }

  function justPressed(gpId, idx, isDown) {
    const k = gpId + ':' + idx;
    const was = !!prevButtons[k];
    prevButtons[k] = isDown;
    return isDown && !was;
  }

  function axisEdge(key, active) {
    const was = !!prevAxesEdge[key];
    prevAxesEdge[key] = active;
    return active && !was;
  }

  function readGamepads() {
    try {
      const raw = navigator.getGamepads ? navigator.getGamepads() : [];
      const list = [];
      for (let i = 0; i < raw.length; i++) {
        if (raw[i] && raw[i].connected) list.push(raw[i]);
      }
      return list;
    } catch (_) {
      return [];
    }
  }

  function applyStandardGame(gp, allPads) {
    const id = 'p0';
    const ax0 = (gp.axes && gp.axes[0]) || 0;
    const ax1 = (gp.axes && gp.axes[1]) || 0;
    const ax2 = (gp.axes && gp.axes[2]) || 0;
    const ax3 = (gp.axes && gp.axes[3]) || 0;

    const bA = btnPressed(gp, 0);
    const bB = btnPressed(gp, 1);
    const bX = btnPressed(gp, 2);
    const bY = btnPressed(gp, 3);
    const bLB = btnPressed(gp, 4);
    const bRB = btnPressed(gp, 5);
    const bLT = btnPressed(gp, 6);
    const bRT = btnPressed(gp, 7);
    const bBack = btnPressed(gp, 8);
    const bStart = btnPressed(gp, 9);
    const dUp = btnPressed(gp, 12);
    const dDown = btnPressed(gp, 13);
    const dLeft = btnPressed(gp, 14);
    const dRight = btnPressed(gp, 15);

    const aJust = justPressed(id, 0, bA);
    const bJust = justPressed(id, 1, bB);
    const xJust = justPressed(id, 2, bX);
    const yJust = justPressed(id, 3, bY);
    const lbJust = justPressed(id, 4, bLB);
    const rbJust = justPressed(id, 5, bRB);
    const rtJust = justPressed(id, 7, bRT);
    const backJust = justPressed(id, 8, bBack);
    const startJust = justPressed(id, 9, bStart);

    const menuOpen = hasVisibleMenuOverlay();

    // Virtual cursor control (pointer games, menu overlays, or right-stick in non-FPS games)
    const useLeftForCursor = IS_POINTER_GAME || menuOpen;
    const cxAxis = useLeftForCursor && (Math.abs(ax0) > DEADZONE || Math.abs(ax1) > DEADZONE)
      ? ax0 : (GAME_ID !== 'chicago-fps-3d' ? ax2 : 0);
    const cyAxis = useLeftForCursor && (Math.abs(ax0) > DEADZONE || Math.abs(ax1) > DEADZONE)
      ? ax1 : (GAME_ID !== 'chicago-fps-3d' ? ax3 : 0);

    if (Math.abs(cxAxis) > DEADZONE || Math.abs(cyAxis) > DEADZONE) {
      curX = Math.max(4, Math.min(window.innerWidth - 4, curX + cxAxis * 13));
      curY = Math.max(4, Math.min(window.innerHeight - 4, curY + cyAxis * 13));
      showCursor();
    } else if (cursorVisible && !IS_POINTER_GAME && !menuOpen && performance.now() - cursorLastMoved > 3500) {
      hideCursor();
    }

    // Start button launches/restarts visible menu OR pauses Sky-Hero / skips Kombat movie
    if (startJust) {
      if (GAME_ID === 'kombat-arena') {
        tapVirtualKey('Enter');
        clickPrimaryButton();
      } else if (GAME_ID === 'sky-hero-3d' && !menuOpen) {
        tapVirtualKey('KeyP');
      } else if (!clickPrimaryButton()) {
        tapVirtualKey('Enter');
      }
      return;
    }

    // If on a menu overlay or pointer-only game, A/RT clicks under cursor (or primary button)
    if (IS_POINTER_GAME || menuOpen) {
      releaseAllVirtualKeys();
      if (aJust || rtJust) {
        if (cursorVisible) clickAtCursor();
        else clickPrimaryButton();
      }
      return;
    }

    const left = ax0 < -DEADZONE || dLeft;
    const right = ax0 > DEADZONE || dRight;
    const up = ax1 < -DEADZONE || dUp;
    const down = ax1 > DEADZONE || dDown;

    // --- Game-Specific Console Bindings ---
    if (GAME_ID === 'lakefront-runner') {
      setVirtualKey('ArrowLeft', left);
      setVirtualKey('ArrowRight', right);
      setVirtualKey('ArrowDown', bLT || bB || down);
      setVirtualKey('Space', bRT || bA || bRB || up);
      if (yJust || lbJust) tapVirtualKey('KeyC');
      if (xJust || backJust) tapVirtualKey('KeyE');
      return;
    }

    if (GAME_ID === 'chicago-fps-3d') {
      const turnL = ax2 < -DEADZONE || left;
      const turnR = ax2 > DEADZONE || right;
      setVirtualKey('KeyW', up);
      setVirtualKey('KeyS', down);
      setVirtualKey('ArrowLeft', turnL);
      setVirtualKey('ArrowRight', turnR);
      setVirtualKey('Space', bRT || bA || bRB);
      if (yJust || xJust || lbJust) {
        fpsWeaponIdx = (fpsWeaponIdx + 1) % 3;
        tapVirtualKey(['Digit1', 'Digit2', 'Digit3'][fpsWeaponIdx]);
      }
      return;
    }

    if (GAME_ID === 'kombat-arena') {
      const twoPads = allPads.length >= 2;
      if (twoPads) {
        // 2-Player Local Controller Mode! Pad 1 -> P1 (Z/X/C/V + A/S/D/Q/W/Space/E)
        setVirtualKey('KeyZ', left);
        setVirtualKey('KeyX', right);
        setVirtualKey('KeyC', up);
        setVirtualKey('KeyV', down);
        setVirtualKey('Space', bLB || bLT);
        if (xJust) tapVirtualKey('KeyA');
        if (yJust) tapVirtualKey('KeyS');
        if (aJust || bJust) tapVirtualKey('KeyD');
        if (rbJust) tapVirtualKey('KeyQ');
        if (rtJust) tapVirtualKey('KeyW');
        if (backJust) tapVirtualKey('KeyE');

        // Pad 2 -> P2 (Arrows + K/L/J/I/O/P/M)
        const gp2 = allPads[1];
        const p2ax0 = (gp2.axes && gp2.axes[0]) || 0;
        const p2ax1 = (gp2.axes && gp2.axes[1]) || 0;
        setVirtualKey('ArrowLeft', p2ax0 < -DEADZONE || btnPressed(gp2, 14));
        setVirtualKey('ArrowRight', p2ax0 > DEADZONE || btnPressed(gp2, 15));
        setVirtualKey('ArrowUp', p2ax1 < -DEADZONE || btnPressed(gp2, 12));
        setVirtualKey('ArrowDown', p2ax1 > DEADZONE || btnPressed(gp2, 13));
        setVirtualKey('KeyP', btnPressed(gp2, 4) || btnPressed(gp2, 6));
        if (justPressed('p1', 2, btnPressed(gp2, 2))) tapVirtualKey('KeyK');
        if (justPressed('p1', 3, btnPressed(gp2, 3))) tapVirtualKey('KeyL');
        if (justPressed('p1', 0, btnPressed(gp2, 0)) || justPressed('p1', 1, btnPressed(gp2, 1))) tapVirtualKey('KeyJ');
        if (justPressed('p1', 5, btnPressed(gp2, 5))) tapVirtualKey('KeyI');
        if (justPressed('p1', 7, btnPressed(gp2, 7))) tapVirtualKey('KeyO');
        if (justPressed('p1', 8, btnPressed(gp2, 8))) tapVirtualKey('KeyM');
      } else {
        // 1-Player Full Tekken-Style Console Layout!
        setVirtualKey('ArrowLeft', left);
        setVirtualKey('ArrowRight', right);
        setVirtualKey('ArrowUp', up);
        setVirtualKey('ArrowDown', down);
        setVirtualKey('Space', bLB || bLT);
        if (xJust) tapVirtualKey('KeyA'); // Fast Punch
        if (yJust) tapVirtualKey('KeyS'); // Heavy Punch
        if (aJust) tapVirtualKey('KeyK'); // Fast Kick
        if (bJust) tapVirtualKey('KeyL'); // Heavy Kick
        if (rbJust) tapVirtualKey('KeyQ'); // Superpower
        if (rtJust) tapVirtualKey('KeyW'); // Rage Art
        if (backJust) tapVirtualKey('KeyM'); // Counter Parry
      }
      return;
    }

    if (GAME_ID === 'sky-hero-3d') {
      setVirtualKey('ArrowLeft', left);
      setVirtualKey('ArrowRight', right);
      setVirtualKey('ArrowUp', up);
      setVirtualKey('ArrowDown', down);
      setVirtualKey('ShiftLeft', bRT || bLB);
      if (aJust || rbJust) tapVirtualKey('Space');
      if (xJust) tapVirtualKey('KeyR');
      if (yJust || bJust) tapVirtualKey('KeyQ');
      return;
    }

    if (GAME_ID === 'ice-eli-3d-freeze-run') {
      // Edge-triggered lane switching so stick taps move 1 lane cleanly!
      if (axisEdge('ice_l', left)) tapVirtualKey('ArrowLeft');
      if (axisEdge('ice_r', right)) tapVirtualKey('ArrowRight');
      if (aJust || axisEdge('ice_u', up)) tapVirtualKey('Space');
      if (xJust || bJust || rtJust || rbJust) tapVirtualKey('KeyF');
      return;
    }

    if (GAME_ID === 'super-elias-3d-brawler') {
      setVirtualKey('KeyA', left);
      setVirtualKey('KeyD', right);
      setVirtualKey('KeyW', up);
      setVirtualKey('KeyS', down);
      if (aJust || xJust || rtJust) tapVirtualKey('Space');
      if (bJust || yJust || rbJust) tapVirtualKey('KeyE');
      return;
    }

    if (GAME_ID === 'prism-wing-dash') {
      if (aJust || rtJust || axisEdge('pw_u', up)) tapVirtualKey('Space');
      if (xJust || bJust || rbJust) tapVirtualKey('ShiftLeft');
      return;
    }

    if (GAME_ID === 'umbra-space-invaders') {
      setVirtualKey('ArrowLeft', left);
      setVirtualKey('ArrowRight', right);
      setVirtualKey('Space', bA || bRT || bX || bRB);
      return;
    }

    if (GAME_ID === 'lucky-sky-jump' || GAME_ID === 'king-jr-brick-breaker') {
      setVirtualKey('ArrowLeft', left);
      setVirtualKey('ArrowRight', right);
      return;
    }

    // Default (chicago-obby-3d, blocky-survival-3d, hero-tycoon-3d, & any future game)
    setVirtualKey('KeyA', left);
    setVirtualKey('KeyD', right);
    setVirtualKey('KeyW', up);
    setVirtualKey('KeyS', down);
    setVirtualKey('Space', bA || bRT);
    if ((bJust || xJust) && cursorVisible) clickAtCursor();
  }

  let rafRunning = false;
  function pollLoop() {
    const pads = readGamepads();
    if (pads.length !== connectedCount) {
      const prevCount = connectedCount;
      connectedCount = pads.length;
      connectedNames = pads.map(p => (p.id || 'Controller').slice(0, 42));
      updateBadge();
      if (connectedCount > prevCount && pads[0]) {
        rumble(pads[0], 100, 0.35, 0.45);
        if (window.GGKVoice && !window.__ggkPadAnnounced) {
          window.__ggkPadAnnounced = true;
          window.GGKVoice.sfx('powerup');
        }
      }
      if (connectedCount === 0) {
        releaseAllVirtualKeys();
        hideCursor();
      }
    }

    if (pads.length > 0) {
      applyStandardGame(pads[0], pads);
    }

    requestAnimationFrame(pollLoop);
  }

  function startEngine() {
    if (rafRunning) return;
    rafRunning = true;
    updateBadge();
    requestAnimationFrame(pollLoop);
  }

  window.addEventListener('gamepadconnected', (e) => {
    if (e.gamepad) rumble(e.gamepad, 110, 0.4, 0.5);
    startEngine();
  });
  window.addEventListener('gamepaddisconnected', () => {
    releaseAllVirtualKeys();
  });
  window.addEventListener('blur', () => {
    releaseAllVirtualKeys();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startEngine);
  } else {
    startEngine();
  }

  window.GGKGamepad = {
    gameId: GAME_ID,
    isConnected: () => connectedCount > 0,
    getCount: () => connectedCount,
    getNames: () => connectedNames.slice(),
    showHelp: () => {
      const h = buildHelpPopup();
      h.style.display = 'block';
    }
  };
})();
