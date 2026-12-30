// 3D Chicago Sky-Hero: Rise of the Five — Procedural Textures, 3D Chicago City, Hero Rig & 3D Boss Builders
(function(){
  const textureCache = {};

  function resolveAssetUrl(path){
    if (window.EMBEDDED_ASSETS && window.EMBEDDED_ASSETS[path]) {
      return window.EMBEDDED_ASSETS[path];
    }
    return path;
  }

  function loadImageTexture(path){
    if (textureCache[path]) return textureCache[path];
    const url = resolveAssetUrl(path);
    const loader = new THREE.TextureLoader();
    const tex = loader.load(url);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.encoding = THREE.sRGBEncoding;
    textureCache[path] = tex;
    return tex;
  }

  // Procedural Skyscraper Window Facade Texture
  function makeBuildingTexture(accentHex, variant){
    const key = 'bldg_' + accentHex + '_' + variant;
    if (textureCache[key]) return textureCache[key];
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const g = c.getContext('2d');
    const bgGrad = g.createLinearGradient(0, 0, 0, 512);
    bgGrad.addColorStop(0, variant % 2 === 0 ? '#0b1024' : '#111833');
    bgGrad.addColorStop(1, '#050814');
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, 256, 512);

    // Subtle steel framing lines
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
    }

    // Lit office windows
    const warmColors = ['#ffe599', '#ffd54f', '#fff3c4', accentHex, '#7dd3fc'];
    const cols = 8;
    const rows = 28;
    const padX = 5, padY = 4;
    const cellW = 256 / cols;
    const cellH = 512 / rows;
    let seed = (variant + 1) * 9301;
    function rnd(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

    for (let r = 1; r < rows - 1; r++) {
      const floorLit = rnd() > 0.25;
      for (let col = 0; col < cols; col++) {
        if (!floorLit && rnd() > 0.2) continue;
        if (rnd() > 0.34) {
          const wCol = warmColors[Math.floor(rnd() * warmColors.length)];
          g.fillStyle = wCol;
          g.globalAlpha = 0.45 + rnd() * 0.52;
          g.fillRect(col * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2);
        }
      }
    }
    g.globalAlpha = 1;

    // Glowing neon accent trim band near top
    g.fillStyle = accentHex;
    g.fillRect(0, 14, 256, 6);
    g.fillRect(0, 252, 256, 4);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    textureCache[key] = tex;
    return tex;
  }

  // Glowing Neon Chicago Billboard Texture
  function makeBillboardTexture(label, sublabel, accentHex){
    const key = 'sign_' + label + '_' + accentHex;
    if (textureCache[key]) return textureCache[key];
    const c = document.createElement('canvas');
    c.width = 512; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#070b1a';
    g.fillRect(0, 0, 512, 192);

    g.strokeStyle = accentHex;
    g.lineWidth = 10;
    g.strokeRect(8, 8, 496, 176);

    g.shadowColor = accentHex;
    g.shadowBlur = 18;
    g.fillStyle = '#ffffff';
    g.font = '900 56px Impact, Arial Black, sans-serif';
    g.textAlign = 'center';
    g.fillText(label, 256, 98);

    g.shadowBlur = 10;
    g.fillStyle = accentHex;
    g.font = 'bold 28px Arial, sans-serif';
    g.fillText(sublabel, 256, 148);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    textureCache[key] = tex;
    return tex;
  }

  // Shimmering Chicago Lakefront / Highway River Texture
  function makeGroundTexture(accentHex, waterHex){
    const key = 'ground_' + accentHex + '_' + waterHex;
    if (textureCache[key]) return textureCache[key];
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = waterHex;
    g.fillRect(0, 0, 512, 512);

    // Center Lakefront / Chicago River gleaming avenue + light streaks
    const grad = g.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.45)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    grad.addColorStop(0.72, 'rgba(255,255,255,0.06)');
    grad.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);

    // Glowing highway lanes & water reflection streaks
    g.fillStyle = accentHex;
    g.globalAlpha = 0.35;
    for (let y = 0; y < 512; y += 64) {
      g.fillRect(252, y, 8, 36);
      g.fillRect(140, y + 16, 4, 24);
      g.fillRect(368, y + 16, 4, 24);
    }
    // Horizontal cross-grid lines for blazing speed sense
    g.fillStyle = 'rgba(255,255,255,0.12)';
    for (let y = 0; y < 512; y += 32) {
      g.fillRect(0, y, 512, 2);
    }
    g.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 18);
    tex.encoding = THREE.sRGBEncoding;
    textureCache[key] = tex;
    return tex;
  }

  // Soft Glowing Particle / Flare Sprite Texture
  function makeGlowTexture(innerColor, outerColor){
    const key = 'glow_' + innerColor + '_' + outerColor;
    if (textureCache[key]) return textureCache[key];
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.25, innerColor);
    rg.addColorStop(0.6, outerColor);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    textureCache[key] = tex;
    return tex;
  }

  // ULTRA-CRISP 2048x1024 REAL CHICAGO, ILLINOIS SKYLINE PANORAMA BACKDROP
  // Features accurate silhouettes & lit architecture of Willis Tower, John Hancock Center (X-braced),
  // Trump Tower, Aon Center, Two Prudential Plaza, Crain Diamond Tower, Marina City & Navy Pier!
  function makeChicagoSkylinePanorama(topInt, horizonInt, isEclipse){
    const key = 'chi_pano_' + topInt + '_' + horizonInt + '_' + isEclipse;
    if (textureCache[key]) return textureCache[key];
    const W = 2048, H = 1024;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const cTop = '#' + topInt.toString(16).padStart(6, '0');
    const cHor = '#' + horizonInt.toString(16).padStart(6, '0');

    // 1. Rich Twilight Sunset / Aurora / Eclipse Sky Gradient
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, cTop);
    grad.addColorStop(0.36, cTop);
    grad.addColorStop(0.68, cHor);
    grad.addColorStop(0.84, '#1b1433');
    grad.addColorStop(1, '#070a1c');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // Stars & wispy twilight clouds
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 240; i++) {
      const sx = (i * 197) % W;
      const sy = (i * 89) % 420;
      const sz = (i % 4 === 0) ? 3 : 1.6;
      g.globalAlpha = 0.35 + (i % 5) * 0.12;
      g.fillRect(sx, sy, sz, sz);
    }
    g.globalAlpha = 1;

    // Dramatic Sunset Glow or Eclipse Moon behind Chicago Skyline
    const cx = W * 0.5, cy = H * 0.62;
    if (isEclipse) {
      const rg = g.createRadialGradient(cx, cy, 70, cx, cy, 340);
      rg.addColorStop(0, '#ff1e56');
      rg.addColorStop(0.35, 'rgba(255,30,86,0.52)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(cx, cy, 340, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#070210';
      g.beginPath(); g.arc(cx, cy, 78, 0, Math.PI * 2); g.fill();
    } else {
      const rg = g.createRadialGradient(cx, cy, 24, cx, cy, 380);
      rg.addColorStop(0, '#fff7d6');
      rg.addColorStop(0.28, cHor);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(cx, cy, 380, 0, Math.PI * 2); g.fill();
    }

    const baseY = 820;

    function drawWindows(x, y, w, h, colA, colB, seedOff){
      const cols = Math.max(2, Math.floor(w / 10));
      const rows = Math.max(3, Math.floor(h / 12));
      const cw = w / cols, ch = h / rows;
      for (let r = 1; r < rows - 1; r++) {
        for (let cl = 0; cl < cols; cl++) {
          const hash = ((r * 31 + cl * 17 + seedOff * 13) % 11);
          if (hash > 4) {
            g.fillStyle = hash % 2 === 0 ? colA : colB;
            g.globalAlpha = 0.45 + (hash % 4) * 0.14;
            g.fillRect(x + cl * cw + 2, y + r * ch + 2, Math.max(2, cw - 4), Math.max(2, ch - 4));
          }
        }
      }
      g.globalAlpha = 1;
    }

    // 2. Background Lakefront & Loop Skyscraper Layer
    const bgTowers = [
      [80, 210, 68], [160, 280, 74], [250, 240, 66], [330, 310, 72],
      [420, 270, 64], [580, 250, 72], [750, 290, 68], [890, 230, 62],
      [1130, 245, 64], [1280, 300, 72], [1480, 255, 68], [1640, 285, 76],
      [1740, 230, 68], [1830, 265, 72], [1920, 200, 76]
    ];
    bgTowers.forEach(([x, h, w], idx) => {
      g.fillStyle = '#0d142c';
      g.fillRect(x, baseY - h, w, h + 210);
      drawWindows(x, baseY - h, w, h, '#ffd54f', '#7dd3fc', idx + 3);
    });

    // 3. ICONIC REAL CHICAGO LANDMARKS ACROSS THE HORIZON!
    // (A) WILLIS TOWER (SEARS TOWER) — Left-Center Iconic 9-Tube Stepped Silhouette + Twin Tall White Spires!
    const wx = 615;
    g.fillStyle = '#090d1e';
    g.fillRect(wx - 68, baseY - 270, 136, 480); // lower 9 tubes
    g.fillRect(wx - 54, baseY - 360, 108, 360); // mid step
    g.fillRect(wx - 44, baseY - 455, 74, 455);  // upper step
    g.fillRect(wx - 34, baseY - 525, 58, 525);  // summit twin-tube block
    drawWindows(wx - 66, baseY - 265, 132, 255, '#ffe599', '#ffd54f', 11);
    drawWindows(wx - 52, baseY - 355, 104, 140, '#ffe599', '#00f0ff', 12);
    drawWindows(wx - 42, baseY - 450, 70, 110, '#ffd54f', '#ffffff', 13);
    drawWindows(wx - 32, baseY - 518, 54, 95, '#ffffff', '#ffd54f', 14);
    // Glowing Skydeck LED Band
    g.fillStyle = '#00f0ff';
    g.fillRect(wx - 34, baseY - 498, 58, 5);
    g.fillRect(wx - 44, baseY - 410, 74, 4);
    // Iconic Twin Tall White Spires + Red Aviation Lights!
    g.fillStyle = '#f8fafc';
    g.fillRect(wx - 20, baseY - 685, 6, 165);
    g.fillRect(wx + 6, baseY - 685, 6, 165);
    g.fillStyle = '#ff2255';
    g.beginPath(); g.arc(wx - 17, baseY - 688, 5.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(wx + 9, baseY - 688, 5.5, 0, Math.PI * 2); g.fill();

    // (B) TWO PRUDENTIAL PLAZA — Pointed Pyramidal Spire (Left of Center)
    const px = 835;
    g.fillStyle = '#141e3d';
    g.fillRect(px - 36, baseY - 340, 72, 540);
    g.beginPath();
    g.moveTo(px - 36, baseY - 340);
    g.lineTo(px, baseY - 435);
    g.lineTo(px + 36, baseY - 340);
    g.closePath();
    g.fill();
    g.fillStyle = '#e2e8f0';
    g.fillRect(px - 2.5, baseY - 500, 5, 70);
    drawWindows(px - 34, baseY - 335, 68, 320, '#ffd54f', '#bae6fd', 21);

    // (C) AON CENTER — Tall Bright Crisp Vertical Monolith
    const ax = 935;
    g.fillStyle = '#182442';
    g.fillRect(ax - 38, baseY - 420, 76, 620);
    g.fillStyle = 'rgba(255,245,200,0.45)';
    for (let lx = ax - 32; lx <= ax + 32; lx += 8) g.fillRect(lx, baseY - 415, 2.5, 410);
    g.fillStyle = '#ffd54f';
    g.fillRect(ax - 38, baseY - 420, 76, 6);

    // (D) TRUMP INTERNATIONAL HOTEL & TOWER — Sleek Stepped Blue-Silver Glass Spire (Center-Right)
    const tx = 1105;
    g.fillStyle = '#102545';
    g.fillRect(tx - 40, baseY - 260, 80, 460);
    g.fillRect(tx - 32, baseY - 365, 64, 365);
    g.fillRect(tx - 22, baseY - 455, 44, 455);
    drawWindows(tx - 38, baseY - 255, 76, 240, '#38bdf8', '#e0f2fe', 31);
    drawWindows(tx - 30, baseY - 360, 60, 120, '#7dd3fc', '#ffffff', 32);
    drawWindows(tx - 20, baseY - 450, 40, 100, '#bae6fd', '#00f0ff', 33);
    g.fillStyle = '#ffffff';
    g.fillRect(tx - 2.5, baseY - 565, 5, 115);

    // (E) CRAIN COMMUNICATIONS BUILDING — Slanted Glowing Diamond-Cut Roof!
    const dx = 1225;
    g.fillStyle = '#151f3b';
    g.beginPath();
    g.moveTo(dx - 34, baseY);
    g.lineTo(dx - 34, baseY - 295);
    g.lineTo(dx, baseY - 390);
    g.lineTo(dx + 34, baseY - 295);
    g.lineTo(dx + 34, baseY);
    g.closePath();
    g.fill();
    g.strokeStyle = '#ffd54f';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(dx - 32, baseY - 295);
    g.lineTo(dx, baseY - 388);
    g.lineTo(dx + 32, baseY - 295);
    g.lineTo(dx, baseY - 225);
    g.closePath();
    g.stroke();
    drawWindows(dx - 30, baseY - 220, 60, 210, '#ffd54f', '#fbbf24', 41);

    // (F) JOHN HANCOCK CENTER (875 N MICHIGAN) — Tapered Black X-Braced Icon + White Crown + Twin Spires!
    const hx = 1390;
    g.fillStyle = '#090e1f';
    g.beginPath();
    g.moveTo(hx - 62, baseY + 180);
    g.lineTo(hx - 36, baseY - 485);
    g.lineTo(hx + 36, baseY - 485);
    g.lineTo(hx + 62, baseY + 180);
    g.closePath();
    g.fill();
    drawWindows(hx - 42, baseY - 470, 84, 455, '#ffe599', '#38bdf8', 51);
    // Iconic Diagonal X-Bracing Steel Trusses!
    g.strokeStyle = '#64748b';
    g.lineWidth = 4;
    for (let tier = 0; tier < 5; tier++) {
      const y1 = baseY - tier * 95;
      const y2 = y1 - 95;
      const hw1 = 56 - tier * 4;
      const hw2 = 56 - (tier + 1) * 4;
      g.beginPath();
      g.moveTo(hx - hw1, y1); g.lineTo(hx + hw2, y2);
      g.moveTo(hx + hw1, y1); g.lineTo(hx - hw2, y2);
      g.stroke();
    }
    // Signature Bright White Glowing Rooftop Band + Twin White Spires!
    g.fillStyle = '#ffffff';
    g.fillRect(hx - 37, baseY - 485, 74, 8);
    g.fillRect(hx - 20, baseY - 645, 5.5, 162);
    g.fillRect(hx + 14, baseY - 645, 5.5, 162);
    g.fillStyle = '#ff2255';
    g.beginPath(); g.arc(hx - 17, baseY - 648, 5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(hx + 17, baseY - 648, 5, 0, Math.PI * 2); g.fill();

    // (G) MARINA CITY TWIN "CORN-COB" ROUND TOWERS (Far Left Accent)
    [485, 535].forEach((mx, mIdx) => {
      g.fillStyle = '#1c2541';
      g.fillRect(mx - 20, baseY - 260, 40, 260);
      g.fillStyle = '#ffd54f';
      for (let ry = baseY - 252; ry < baseY - 12; ry += 12) {
        g.fillRect(mx - 18, ry, 36, 3);
      }
      g.fillStyle = '#e2e8f0';
      g.fillRect(mx - 1.5, baseY - 300, 3, 40);
    });

    // (H) NAVY PIER GLOWING FERRIS WHEEL (Right Lakefront)
    const fx = 1565, fy = baseY - 82, fr = 72;
    g.strokeStyle = '#00f0ff';
    g.lineWidth = 4;
    g.beginPath(); g.arc(fx, fy, fr, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ff3bd4';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(fx, fy, fr * 0.58, 0, Math.PI * 2); g.stroke();
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      g.strokeStyle = 'rgba(255,213,79,0.55)';
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr); g.stroke();
    }

    // 4. Shimmering Lake Michigan / Grant Park Horizon Water Glow at Bottom
    const waterGrad = g.createLinearGradient(0, baseY, 0, H);
    waterGrad.addColorStop(0, 'rgba(255, 196, 80, 0.32)');
    waterGrad.addColorStop(0.4, 'rgba(0, 194, 255, 0.16)');
    waterGrad.addColorStop(1, '#060a18');
    g.fillStyle = waterGrad;
    g.fillRect(0, baseY, W, H - baseY);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    textureCache[key] = tex;
    return tex;
  }

  // Iconic Chicago WILLIS TOWER 3D Landmark (bundled 9-tube stepped silhouette + twin white antenna spires!)
  function buildWillisTower(accentInt){
    const g = new THREE.Group();
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0b1020,
      map: makeBuildingTexture('#ffd54f', 0),
      roughness: 0.35,
      metalness: 0.65
    });
    const spireMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const redLightMat = new THREE.MeshBasicMaterial({ color: 0xff2a55 });
    const glowMat = new THREE.MeshBasicMaterial({ color: accentInt });

    // 3x3 bundled tubes of stepped heights
    const heights = [
      [55, 76, 55],
      [76, 118, 96],
      [55, 118, 76]
    ];
    for (let ix = 0; ix < 3; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        const h = heights[ix][iz];
        const m = new THREE.Mesh(new THREE.BoxGeometry(6.2, h, 6.2), darkMat);
        m.position.set((ix - 1) * 6.4, h / 2, (iz - 1) * 6.4);
        g.add(m);
      }
    }
    // Glowing observation skydeck band
    const band = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 14), glowMat);
    band.position.set(0, 108, 0);
    g.add(band);

    // Twin Iconic White Broadcast Antennas
    [-3.2, 3.2].forEach(ox => {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 34, 6), spireMat);
      sp.position.set(ox, 118 + 17, 0);
      g.add(sp);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), redLightMat);
      beacon.position.set(ox, 118 + 34, 0);
      g.add(beacon);
    });
    return g;
  }

  // Iconic Chicago JOHN HANCOCK CENTER 3D Landmark (tapered X-braced tower + glowing X-struts + twin white spires)
  function buildHancockCenter(accentInt){
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x10172a,
      map: makeBuildingTexture('#00f0ff', 1),
      roughness: 0.3,
      metalness: 0.7
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 12.2, 104, 4), mat);
    body.rotation.y = Math.PI / 4;
    body.position.y = 52;
    g.add(body);

    // Signature X-bracing neon struts on the front face!
    const braceMat = new THREE.MeshBasicMaterial({ color: accentInt });
    [22, 48, 74].forEach(by => {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(14, 0.75, 0.6), braceMat);
      b1.position.set(0, by, 7.2 - by * 0.032);
      b1.rotation.z = 0.68;
      g.add(b1);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(14, 0.75, 0.6), braceMat);
      b2.position.set(0, by, 7.2 - by * 0.032);
      b2.rotation.z = -0.68;
      g.add(b2);
    });

    const ring = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 1.8, 11.2),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    ring.position.y = 100;
    g.add(ring);

    const spireMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xff2a55 });
    [-2.8, 2.8].forEach(ox => {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.5, 32, 6), spireMat);
      sp.position.set(ox, 104 + 16, 0);
      g.add(sp);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), tipMat);
      tip.position.set(ox, 104 + 32, 0);
      g.add(tip);
    });
    return g;
  }

  // Iconic Chicago Crain Communications (Smurfit-Stone) Diamond Roof Skyscraper
  function buildDiamondTower(accentInt){
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x16203a,
      map: makeBuildingTexture('#ffd54f', 2),
      roughness: 0.3,
      metalness: 0.65
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(15, 68, 12), mat);
    base.position.y = 34;
    g.add(base);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10.6, 26, 4), mat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 68 + 13;
    g.add(roof);
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.55, 6, 4),
      new THREE.MeshBasicMaterial({ color: accentInt })
    );
    trim.position.set(0, 74, 6.2);
    g.add(trim);
    return g;
  }

  // Iconic Chicago Millennium Park "The Bean" (Cloud Gate) Reflective Chrome 3D Sculpture
  function buildChicagoBean(){
    const g = new THREE.Group();
    const chrome = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.08
    });
    const bean = new THREE.Mesh(new THREE.SphereGeometry(5.5, 18, 14), chrome);
    bean.scale.set(1.7, 0.95, 1.0);
    bean.position.y = 4.2;
    g.add(bean);
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(12, 13, 1.2, 18),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.55 })
    );
    plaza.position.y = 0.6;
    g.add(plaza);
    return g;
  }

  // Overhead Glowing "CHICAGO, ILLINOIS" Neon Skyline Portal Arch!
  function buildChicagoSkyArch(accentHex, accentInt){
    const g = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8 });
    [-34, 34].forEach(ox => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 42, 2.6), pillarMat);
      p.position.set(ox, 2, 0);
      g.add(p);
    });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(72, 1.6, 2.6), pillarMat);
    topBar.position.set(0, 22, 0);
    g.add(topBar);
    const neonStrip = new THREE.Mesh(
      new THREE.BoxGeometry(72, 0.55, 2.9),
      new THREE.MeshBasicMaterial({ color: accentInt })
    );
    neonStrip.position.set(0, 21.1, 0);
    g.add(neonStrip);

    const signTex = makeBillboardTexture('CHICAGO, ILLINOIS', 'THE WINDY CITY SKYLINE', accentHex);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 6.2),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, 23.6, 1.6);
    g.add(sign);
    return g;
  }

  // Navy Pier Glowing 3D Ferris Wheel Landmark
  function buildNavyPierWheel(accentInt){
    const g = new THREE.Group();
    const wheel = new THREE.Group();
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(22, 0.9, 8, 28),
      new THREE.MeshBasicMaterial({ color: accentInt })
    );
    wheel.add(rim);
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(13, 0.5, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xff3bd4 })
    );
    wheel.add(inner);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 44, 0.45),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
      );
      spoke.rotation.z = a;
      wheel.add(spoke);
      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.4, 2.4),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd54f : 0x00f0ff })
      );
      pod.position.set(Math.cos(a) * 22, Math.sin(a) * 22, 0);
      wheel.add(pod);
    }
    wheel.position.y = 26;
    g.add(wheel);
    g.userData.spinWheel = wheel;

    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 });
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.8, 30, 1.8), legMat);
      leg.position.set(s * 8, 13, 0);
      leg.rotation.z = s * 0.25;
      g.add(leg);
    });
    return g;
  }

  // Build Hero 3D Flight Rig (Exact HD Movie Sprite + 3D Wings / Floating Golden Crown / Shield / Engine Trails / Real 3D PointLight!)
  function buildHeroRig(hero, isGolden){
    const rig = new THREE.Group();

    const mainCol = isGolden ? 0xffd700 : hero.colorInt;
    const accCol = isGolden ? 0xfff3b0 : hero.accentInt;

    // 1. Crisp HD Movie Hero Sprite Plane (BACK-VIEW default while flying forward, turning briefly for heavy blasts/glances!)
    const backTex = loadImageTexture(hero.spriteBack || hero.spriteIdle);
    const idleTex = loadImageTexture(hero.spriteIdle);
    const specTex = loadImageTexture(hero.spriteSpecial);
    const spriteMat = new THREE.MeshBasicMaterial({
      map: backTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });
    const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.2), spriteMat);
    spriteMesh.position.set(0, 0.2, 0);
    rig.add(spriteMesh);

    // 2. Backlit 3D Aura Halo Ring behind Hero
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.09, 8, 32),
      new THREE.MeshBasicMaterial({ color: mainCol, transparent: true, opacity: 0.85 })
    );
    auraRing.position.set(0, 0.2, -0.35);
    rig.add(auraRing);

    // 3. Soft Glowing Energy Core behind Hero
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(isGolden ? '#ffd700' : hero.colorHex, isGolden ? '#ff9900' : hero.accentHex),
        transparent: true,
        opacity: isGolden ? 0.85 : 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    glowSprite.scale.set(isGolden ? 8.2 : 6.4, isGolden ? 8.2 : 6.4, 1);
    glowSprite.position.set(0, 0.2, -0.5);
    rig.add(glowSprite);

    // 4. Signature 3D Hero Attachments (Wings / Floating 3D Crown / Speed Fins / Star Halo!)
    const wingsGroup = new THREE.Group();
    if (hero.rigType === 'wings' || isGolden) {
      // Rakesha's HUGE radiant 3D cyan-magenta prism wings (or Golden Seraph Wings in Golden Form!)
      const wMat1 = new THREE.MeshBasicMaterial({
        color: isGolden ? 0xffd700 : 0x00f0ff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      });
      const wMat2 = new THREE.MeshBasicMaterial({
        color: isGolden ? 0xfff3b0 : 0xff3bd4,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      });
      [-1, 1].forEach(side => {
        const wingPivot = new THREE.Group();
        wingPivot.position.set(side * 1.1, 0.7, -0.3);
        const feather1 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5.2, 4), wMat1);
        feather1.rotation.z = -side * 1.18;
        feather1.position.set(side * 2.2, 0.9, 0);
        wingPivot.add(feather1);
        const feather2 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 4), wMat2);
        feather2.rotation.z = -side * 1.48;
        feather2.position.set(side * 1.8, -0.3, -0.1);
        wingPivot.add(feather2);
        wingPivot.userData.side = side;
        wingsGroup.add(wingPivot);
      });
    } else if (hero.rigType === 'goddess_star') {
      // THE GODDESS TT — Spinning 5-Point 3D Silver-Violet Cosmic Star Halo + Billowing Royal Purple Energy Cape!
      const starHalo = new THREE.Group();
      const starMat = new THREE.MeshBasicMaterial({
        color: isGolden ? 0xffd700 : 0xe2e8f0,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending
      });
      const violetMat = new THREE.MeshBasicMaterial({
        color: isGolden ? 0xfff3b0 : 0xd946ef,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending
      });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.35, 4), i % 2 === 0 ? starMat : violetMat);
        ray.position.set(Math.cos(a) * 2.15, Math.sin(a) * 2.15, -0.7);
        ray.rotation.z = a - Math.PI / 2;
        starHalo.add(ray);
      }
      starHalo.position.set(0, 0.35, 0);
      rig.userData.starHalo = starHalo;
      rig.add(starHalo);

      // Sweeping Royal-Purple Cosmic Cape Ribbons
      [-1, 1].forEach(side => {
        const capeRibbon = new THREE.Mesh(new THREE.ConeGeometry(0.85, 4.4, 4), violetMat);
        capeRibbon.rotation.z = -side * 1.25;
        capeRibbon.position.set(side * 2.0, -0.1, -0.85);
        capeRibbon.userData.side = side;
        wingsGroup.add(capeRibbon);
      });
    } else if (hero.rigType === 'crown') {
      // Baby God Lucky #7 — Floating spinning 3D Golden Crown of Stars above his braided hair!
      const crown = new THREE.Group();
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.16, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0xffd700 })
      );
      band.rotation.x = Math.PI / 2;
      crown.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(0.24, 0.72, 4),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfff59d : 0x22c55e })
        );
        tip.position.set(Math.cos(a) * 0.92, 0.42, Math.sin(a) * 0.92);
        crown.add(tip);
      }
      crown.position.set(0, 3.25, 0);
      rig.userData.crown = crown;
      rig.add(crown);
    } else {
      // Sleek backlit 3D energy flight streaks behind The King Jr., Kid Ice God Eli & Kid Super God Eli
      const finMat = new THREE.MeshBasicMaterial({
        color: mainCol,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending
      });
      [-1, 1].forEach(side => {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.3, 4), finMat);
        fin.rotation.z = -side * 1.15;
        fin.position.set(side * 1.75, -0.35, -0.95);
        wingsGroup.add(fin);
      });
    }
    rig.add(wingsGroup);

    // 5. Twin 3D Thruster Exhaust Cones
    const thrusters = [];
    const thMat = new THREE.MeshBasicMaterial({
      color: accCol,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    [-0.95, 0.95].forEach(ox => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.2, 8), thMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(ox, -0.9, 1.8);
      rig.add(cone);
      thrusters.push(cone);
    });

    // 6. 3D Energy Shield Dome (flashes bright on barrel-roll dodge or impact!)
    const shieldDome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.2, 1),
      new THREE.MeshBasicMaterial({
        color: mainCol,
        wireframe: true,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending
      })
    );
    rig.add(shieldDome);

    // 7. Real-Time Dynamic 3D Point Light (illuminates nearby Chicago buildings as you fly past!)
    const heroLight = new THREE.PointLight(mainCol, 2.4, 48);
    heroLight.position.set(0, 0.5, 1.5);
    rig.add(heroLight);

    rig.userData = Object.assign(rig.userData, {
      spriteMesh,
      spriteMat,
      backTex,
      idleTex,
      specTex,
      auraRing,
      glowSprite,
      wingsGroup,
      thrusters,
      shieldDome,
      heroLight,
      isGolden
    });
    return rig;
  }

  // Procedural Sci-Fi Spaceship Armored Hull Plating Texture (riveted panels, glowing energy conduits & viewport bays!)
  function makeSpaceshipHullTexture(baseInt, glowInt){
    const key = 'shiphull_' + baseInt + '_' + glowInt;
    if (textureCache[key]) return textureCache[key];
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const cBase = '#' + baseInt.toString(16).padStart(6, '0');
    const cGlow = '#' + glowInt.toString(16).padStart(6, '0');

    g.fillStyle = cBase;
    g.fillRect(0, 0, 512, 512);

    // Layered armor plating shades
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        g.fillStyle = ((x + y) / 64) % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.18)';
        g.fillRect(x + 3, y + 3, 58, 58);
        g.strokeStyle = 'rgba(0,0,0,0.55)';
        g.lineWidth = 2;
        g.strokeRect(x + 2, y + 2, 60, 60);
      }
    }

    // Glowing plasma power conduits running across armor seams
    g.strokeStyle = cGlow;
    g.lineWidth = 4;
    g.shadowColor = cGlow;
    g.shadowBlur = 10;
    [96, 256, 416].forEach(y => {
      g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
    });
    g.shadowBlur = 0;

    // Tiny illuminated spaceship porthole windows & rivets
    for (let i = 0; i < 42; i++) {
      const wx = (i * 97) % 480 + 16;
      const wy = (i * 53) % 480 + 16;
      g.fillStyle = i % 3 === 0 ? cGlow : '#e0f2fe';
      g.fillRect(wx, wy, 10, 4);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    textureCache[key] = tex;
    return tex;
  }

  // Colossal Multi-Part 3D SCI-FI SPACESHIP Boss Builder (35+ detailed starship components, cockpit bridge, ion engines, turrets & glowing core!)
  function buildBossMesh(bossData){
    const g = new THREE.Group();
    const hullTex = makeSpaceshipHullTexture(bossData.color, bossData.glow);
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      map: hullTex,
      roughness: 0.25,
      metalness: 0.85
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0b1120,
      map: hullTex,
      roughness: 0.35,
      metalness: 0.9
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.22,
      metalness: 0.92
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: bossData.glow });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const cockpitMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // 1. Sleek Main Spaceship Fuselage + Beveled Arrowhead Bow Prow
    const mainFuselage = new THREE.Mesh(new THREE.BoxGeometry(16, 5.2, 18), hullMat);
    g.add(mainFuselage);

    const bowProw = new THREE.Mesh(new THREE.ConeGeometry(7.2, 13, 4), hullMat);
    bowProw.rotation.x = Math.PI / 2;
    bowProw.rotation.y = Math.PI / 4;
    bowProw.scale.set(1.25, 1.0, 0.45);
    bowProw.position.set(0, -0.2, 12.2);
    g.add(bowProw);

    // Armored Underbelly Keel + Ventral Fins
    const keel = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.8, 16), darkMat);
    keel.position.set(0, -3.4, 0.5);
    g.add(keel);
    [-1, 1].forEach(s => {
      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.5, 9), darkMat);
      vFin.position.set(s * 6.5, -3.8, -2);
      vFin.rotation.z = s * 0.35;
      g.add(vFin);
    });

    // 2. Elevated Star-Destroyer Command Bridge Superstructure + Panoramic Glowing Cockpit Windows + Radar Dish!
    const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.6, 8.5), darkMat);
    bridgeBase.position.set(0, 4.2, -2.5);
    g.add(bridgeBase);
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(11.4, 2.1, 4.8), hullMat);
    bridgeDeck.position.set(0, 6.2, -2.0);
    g.add(bridgeDeck);
    // Glowing panoramic bridge visor windows
    const visor = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.85, 0.6), cockpitMat);
    visor.position.set(0, 6.25, 0.55);
    g.add(visor);
    // Twin Sci-Fi Shield-Generator Geodesic Domes + Sensor Spires on Command Bridge!
    [-3.6, 3.6].forEach(ox => {
      const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), steelMat);
      dome.position.set(ox, 7.9, -2.0);
      g.add(dome);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 4.2, 6), steelMat);
      ant.position.set(ox * 1.3, 8.6, -3.2);
      g.add(ant);
      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), glowMat);
      strobe.position.set(ox * 1.3, 10.8, -3.2);
      g.add(strobe);
    });

    // 3. Central Glowing Hyper-Reactor Core + Counter-Rotating Gyroscope Rings
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 1), glowMat);
    core.position.set(0, 0.2, 8.8);
    g.add(core);
    const innerCore = new THREE.Mesh(new THREE.SphereGeometry(1.65, 12, 12), coreMat);
    innerCore.position.set(0, 0.2, 8.8);
    g.add(innerCore);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.36, 8, 28), glowMat);
    ring1.position.set(0, 0.2, 6.5);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.32, 8, 32), steelMat);
    ring2.position.set(0, 0.2, 4.8);
    g.add(ring1, ring2);

    // 4. Swept Sci-Fi Spaceship Wings + Twin Ion Engine Nacelles + Wingtip Laser Cannons!
    const wings = [];
    const wingSpan = bossData.style === 'dreadnought' ? 17 : (bossData.style === 'dragon' ? 18 : 15);
    [-1, 1].forEach(s => {
      const wGroup = new THREE.Group();

      // Main Swept Wing Armor Plate
      const mainWing = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 1.3, 9.5), hullMat);
      mainWing.position.set(s * (7.5 + wingSpan * 0.42), 0.2, -1.5);
      mainWing.rotation.y = -s * 0.24;
      mainWing.rotation.z = s * (bossData.style === 'cruiser' ? -0.14 : 0.06);
      wGroup.add(mainWing);

      // Glowing Plasma Strip along Leading Edge of Wing
      const leadStrip = new THREE.Mesh(new THREE.BoxGeometry(wingSpan * 0.94, 0.48, 0.9), glowMat);
      leadStrip.position.set(s * (7.5 + wingSpan * 0.42), 0.25, 3.2);
      leadStrip.rotation.y = -s * 0.24;
      wGroup.add(leadStrip);

      // Heavy Cylindrical Ion Engine Nacelle Pod + Glowing Intake & Thruster Ring
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 13.5, 10), darkMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(s * (12.8), -0.3, 0.8);
      wGroup.add(nacelle);
      const engineGlow = new THREE.Mesh(new THREE.SphereGeometry(1.75, 10, 10), glowMat);
      engineGlow.position.set(s * 12.8, -0.3, 7.6);
      wGroup.add(engineGlow);
      const engineRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.26, 8, 18), steelMat);
      engineRing.position.set(s * 12.8, -0.3, 7.3);
      wGroup.add(engineRing);

      // Twin-Barrel Wingtip Turbo-Laser Turret!
      const turretBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.0, 4.8), steelMat);
      turretBase.position.set(s * (12.5 + wingSpan * 0.48), 0.5, 0.5);
      wGroup.add(turretBase);
      [-0.55, 0.55].forEach(bx => {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 7.5, 6), steelMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(s * (12.5 + wingSpan * 0.48) + bx, 0.5, 5.2);
        wGroup.add(barrel);
        const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), glowMat);
        muzzle.position.set(s * (12.5 + wingSpan * 0.48) + bx, 0.5, 9.0);
        wGroup.add(muzzle);
      });

      // Vertical Wingtip Stabilizer Fin (classic sci-fi starfighter silhouette!)
      const stab = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.2, 6.2), darkMat);
      stab.position.set(s * (13.8 + wingSpan * 0.48), 1.2, -1.8);
      stab.rotation.z = -s * 0.2;
      wGroup.add(stab);

      g.add(wGroup);
      if (bossData.style === 'dragon') wings.push({ mesh: wGroup, side: s });
    });

    // Style-Specific Extra Starship Superstructures!
    if (bossData.style === 'carrier') {
      // Silver Empress Star-Carrier: Wide Glowing Ring Saucer Halo around the hull!
      const saucerRing = new THREE.Mesh(new THREE.TorusGeometry(15.5, 1.0, 8, 32), hullMat);
      saucerRing.rotation.x = Math.PI / 2;
      g.add(saucerRing);
    } else if (bossData.style === 'dreadnought') {
      // Lord Umbra Shadow Dreadnought: Twin Massive Forward Mandible Pincers + Eclipse Spire!
      [-7.2, 7.2].forEach(ox => {
        const mandible = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 15), darkMat);
        mandible.position.set(ox, -0.4, 13.5);
        g.add(mandible);
        const fang = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 14.5), glowMat);
        fang.position.set(ox, 1.0, 13.5);
        g.add(fang);
      });
    } else if (bossData.style === 'fortress') {
      // Shadow Titan & Obsidian Destroyer: Heavy Armored Upper Battery Deck + 4 Quad-Cannons
      const upperFort = new THREE.Mesh(new THREE.BoxGeometry(15, 4.5, 10), hullMat);
      upperFort.position.set(0, 3.8, 1.5);
      g.add(upperFort);
    }

    // 5. Villain Hologram Transmission Projection hovering cleanly above the Command Bridge!
    if (bossData.sprite) {
      const emitterBeam = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 6.5, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: bossData.glow, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
      );
      emitterBeam.rotation.x = Math.PI;
      emitterBeam.position.set(0, 10.6, -1.2);
      g.add(emitterBeam);

      const vTex = loadImageTexture(bossData.sprite);
      const vPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 8.6),
        new THREE.MeshBasicMaterial({ map: vTex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide })
      );
      vPlane.position.set(0, 13.2, -1.2);
      g.add(vPlane);
      const holoHalo = new THREE.Mesh(
        new THREE.TorusGeometry(4.6, 0.18, 8, 24),
        new THREE.MeshBasicMaterial({ color: bossData.glow, transparent: true, opacity: 0.78 })
      );
      holoHalo.position.set(0, 13.2, -1.6);
      g.add(holoHalo);
    }

    // Boss Dynamic Point Light illuminating Chicago below!
    const bLight = new THREE.PointLight(bossData.glow, 3.6, 95);
    bLight.position.set(0, 2, 12);
    g.add(bLight);

    g.userData = { core, innerCore, ring1, ring2, wings, bLight, hullMat };
    return g;
  }

  // Articulated 3D Walking Shadow Mecha-Robot patrolling Chicago streets below!
  function buildStreetRobot(glowInt){
    const g = new THREE.Group();
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 });
    const glowMat = new THREE.MeshBasicMaterial({ color: glowInt || 0xff2255 });

    // Torso & Glowing Reactor Core
    const torso = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.6, 3.0), armorMat);
    torso.position.y = 7.4;
    g.add(torso);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), glowMat);
    core.position.set(0, 7.5, 1.7);
    g.add(core);

    // Armored Head + Glowing Red Visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 2.4), trimMat);
    head.position.y = 10.9;
    g.add(head);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.4), glowMat);
    visor.position.set(0, 11.0, 1.25);
    g.add(visor);

    // Shoulder Laser Pods
    [-2.8, 2.8].forEach(ox => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 2.4), trimMat);
      pod.position.set(ox, 9.6, 0.2);
      g.add(pod);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), glowMat);
      lens.position.set(ox, 9.6, 1.45);
      g.add(lens);
    });

    // Articulated Swinging Arms (pivoted at shoulders)
    const leftArm = new THREE.Group();
    leftArm.position.set(-3.1, 8.6, 0);
    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.2, 1.3), armorMat);
    lArmMesh.position.y = -2.0;
    leftArm.add(lArmMesh);
    g.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(3.1, 8.6, 0);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.2, 1.3), armorMat);
    rArmMesh.position.y = -2.0;
    rightArm.add(rArmMesh);
    g.add(rightArm);

    // Articulated Walking Legs (pivoted at hips!)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-1.35, 5.1, 0);
    const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.8, 1.7), trimMat);
    lLegMesh.position.y = -2.4;
    const lFoot = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 2.8), armorMat);
    lFoot.position.set(0, -4.65, 0.5);
    leftLeg.add(lLegMesh, lFoot);
    g.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(1.35, 5.1, 0);
    const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.8, 1.7), trimMat);
    rLegMesh.position.y = -2.4;
    const rFoot = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 2.8), armorMat);
    rFoot.position.set(0, -4.65, 0.5);
    rightLeg.add(rLegMesh, rFoot);
    g.add(rightLeg);

    g.userData = { leftLeg, rightLeg, leftArm, rightArm, core };
    return g;
  }

  // Create Entire Streaming 3D Chicago City World Controller
  function createChicagoWorld(scene, mission){
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // 1. Fog & Lighting tuned to the Mission's Chicago Time-of-Day (clearer fog so real Chicago skyline shines!)
    scene.fog = new THREE.FogExp2(mission.fogColor, mission.fogDensity * 0.65);
    scene.background = new THREE.Color(mission.fogColor);

    const hemi = new THREE.HemisphereLight(mission.sunColor, mission.waterColor, 1.12);
    worldGroup.add(hemi);
    const dir = new THREE.DirectionalLight(mission.sunColor, 1.4);
    dir.position.set(40, 120, -140);
    worldGroup.add(dir);
    const rim = new THREE.DirectionalLight(mission.buildingAccentInt, 0.8);
    rim.position.set(-55, 40, 80);
    worldGroup.add(rim);

    // 2. ULTRA-CRISP 2048x1024 REAL CHICAGO, ILLINOIS SKYLINE PANORAMA BACKDROP!
    // (Willis Tower, John Hancock Center X-Braced, Trump Tower, Aon Center, Two Prudential, Crain Diamond, Marina City & Navy Pier!)
    const skylineTex = makeChicagoSkylinePanorama(mission.skyTop, mission.skyHorizon, mission.landmark === 'eclipse');
    const skyPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(880, 440),
      new THREE.MeshBasicMaterial({ map: skylineTex, fog: false, depthWrite: false })
    );
    skyPlane.position.set(0, 96, -400);
    worldGroup.add(skyPlane);

    // 3. Lake Michigan / Chicago River Shimmering Speed-Plane Floor
    const waterHex = '#' + mission.waterColor.toString(16).padStart(6, '0');
    const groundTex = makeGroundTexture(mission.buildingAccent, waterHex);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 720),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.22,
        metalness: 0.55
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -19, -240);
    worldGroup.add(ground);

    // 4. Streaming 3D Chicago Skyscraper Canyon (Left & Right Banks + Neon Billboards + Elevated Bridges!)
    const buildings = [];
    const landmarks = [];
    const bridges = [];
    const bldgTexA = makeBuildingTexture(mission.buildingAccent, 0);
    const bldgTexB = makeBuildingTexture(mission.buildingAccent, 1);
    const bldgTexC = makeBuildingTexture(mission.buildingAccent, 2);
    const texList = [bldgTexA, bldgTexB, bldgTexC];

    const billboardTexts = [
      ['CHI-TOWN', 'CHICAGO, ILLINOIS'],
      ['RISE OF THE 5', 'GODS, GODDESSES & KINGS'],
      ['WILLIS SECTOR', 'PROTECT THE LOOP'],
      ['LAKE MICHIGAN', 'SKY-HERO CORRIDOR'],
      ['CROWN OF STARS', 'BABY GOD LUCKY #7']
    ];

    const neonMat = new THREE.MeshBasicMaterial({ color: mission.buildingAccentInt });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.35
    });
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5500 });

    const NUM_PAIRS = 26;
    const SPAN_Z = 440;
    const STEP_Z = SPAN_Z / NUM_PAIRS;

    for (let i = 0; i < NUM_PAIRS; i++) {
      const zPos = 25 - i * STEP_Z;
      [-1, 1].forEach(side => {
        const w = 13 + Math.random() * 11;
        const d = 13 + Math.random() * 11;
        // Keep foreground Loop riverfront buildings low-to-mid height & wide apart so the iconic Chicago Skyline towers cleanly ahead!
        const h = 18 + Math.random() * 34;
        const xOff = side * (42 + w * 0.5 + Math.random() * 14);

        const bGroup = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({
          map: texList[(i + (side > 0 ? 1 : 0)) % 3],
          roughness: 0.4,
          metalness: 0.5
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.y = h / 2 - 19;
        bGroup.add(mesh);

        // Glowing neon crown border on tall rooftops
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.9, d + 0.5), neonMat);
        cap.position.y = h - 19;
        bGroup.add(cap);

        // Occasional Chicago Neon Billboard facing the flight corridor!
        if (i % 5 === 0 && side === (i % 10 === 0 ? -1 : 1)) {
          const bt = billboardTexts[i % billboardTexts.length];
          const signTex = makeBillboardTexture(bt[0], bt[1], mission.buildingAccent);
          const sign = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 5.2),
            new THREE.MeshBasicMaterial({ map: signTex })
          );
          sign.position.set(-side * (w / 2 + 0.35), Math.min(h - 28, 12), 0);
          sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          bGroup.add(sign);
        }

        // Mission-specific scenic spires (Ice Crystals for M3, Lava Pillars for M4)
        if (mission.landmark === 'crystals' && i % 3 === 0) {
          const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 26, 5), crystalMat);
          spire.position.set(-side * 8, -8, 0);
          spire.rotation.z = side * 0.25;
          bGroup.add(spire);
        } else if (mission.landmark === 'volcano' && i % 4 === 0) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.8, 34, 6), lavaMat);
          pillar.position.set(-side * 9, -4, 0);
          bGroup.add(pillar);
        }

        bGroup.position.set(xOff, 0, zPos);
        worldGroup.add(bGroup);
        buildings.push(bGroup);
      });

      // Elevated Chicago Drawbridge / Sky-Arch every 7 pairs!
      if (i % 7 === 3) {
        const arch = new THREE.Group();
        const beam = new THREE.Mesh(
          new THREE.BoxGeometry(72, 1.4, 2.2),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75 })
        );
        beam.position.set(0, -14.5, 0);
        arch.add(beam);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(72, 0.45, 2.4), neonMat);
        strip.position.set(0, -13.6, 0);
        arch.add(strip);
        arch.position.set(0, 0, zPos);
        worldGroup.add(arch);
        bridges.push(arch);
      }
    }

    // 5. Foreground Iconic 3D Chicago Landmarks framing the Real Skyline Panorama (Willis Tower, Hancock, Navy Pier, Bean!)
    const skylineHorizon = new THREE.Group();
    const willisHorizon = buildWillisTower(mission.buildingAccentInt);
    willisHorizon.scale.set(1.15, 1.25, 1.15);
    willisHorizon.position.set(-108, -22, -260);
    skylineHorizon.add(willisHorizon);

    const hancockHorizon = buildHancockCenter(mission.buildingAccentInt);
    hancockHorizon.scale.set(1.1, 1.2, 1.1);
    hancockHorizon.position.set(106, -22, -255);
    skylineHorizon.add(hancockHorizon);

    const wheelHorizon = buildNavyPierWheel(mission.buildingAccentInt);
    wheelHorizon.scale.set(1.15, 1.15, 1.15);
    wheelHorizon.position.set(78, -22, -210);
    wheelHorizon.rotation.y = -0.45;
    skylineHorizon.add(wheelHorizon);
    worldGroup.add(skylineHorizon);

    // 5B. Scrolling Close-Up Chicago Street Landmarks (Overhead "CHICAGO, ILLINOIS" Neon Arch, Millennium Park Bean, Navy Pier Wheel!)
    const chiArch = buildChicagoSkyArch(mission.buildingAccent, mission.buildingAccentInt);
    chiArch.position.set(0, 0, -145);
    worldGroup.add(chiArch);
    bridges.push(chiArch);

    const bean = buildChicagoBean();
    bean.position.set(-28, -19, -110);
    worldGroup.add(bean);
    landmarks.push(bean);

    const nearWheel = buildNavyPierWheel(mission.buildingAccentInt);
    nearWheel.position.set(54, -19, -180);
    nearWheel.rotation.y = -0.35;
    worldGroup.add(nearWheel);
    landmarks.push(nearWheel);

    // 6. High-Speed 3D Star/Wind Speed Lines Particle Field
    const speedCount = 220;
    const spPos = new Float32Array(speedCount * 3);
    for (let i = 0; i < speedCount; i++) {
      spPos[i * 3] = (Math.random() - 0.5) * 90;
      spPos[i * 3 + 1] = -14 + Math.random() * 52;
      spPos[i * 3 + 2] = -Math.random() * 260;
    }
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    const spMat = new THREE.PointsMaterial({
      color: mission.buildingAccentInt,
      size: 0.9,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending
    });
    const speedField = new THREE.Points(spGeo, spMat);
    worldGroup.add(speedField);

    return {
      group: worldGroup,
      update(dt, speed){
        // Scroll Lake Michigan / River texture
        groundTex.offset.y -= dt * speed * 0.018;

        // Scroll Skyscraper Canyon seamlessly
        for (let i = 0; i < buildings.length; i++) {
          const b = buildings[i];
          b.position.z += dt * speed;
          if (b.position.z > 45) b.position.z -= SPAN_Z;
        }
        for (let i = 0; i < bridges.length; i++) {
          const br = bridges[i];
          br.position.z += dt * speed;
          if (br.position.z > 45) br.position.z -= SPAN_Z;
        }
        // Scroll Iconic Chicago Landmarks slower for massive skyline parallax depth!
        for (let i = 0; i < landmarks.length; i++) {
          const lm = landmarks[i];
          lm.position.z += dt * speed * 0.34;
          if (lm.position.z > 65) lm.position.z -= 440;
          if (lm.userData.spinWheel) lm.userData.spinWheel.rotation.z += dt * 0.45;
        }
        // Spin horizon Navy Pier Ferris Wheel too!
        if (wheelHorizon.userData.spinWheel) wheelHorizon.userData.spinWheel.rotation.z += dt * 0.42;
        // Scroll 3D speed particles
        const arr = spGeo.attributes.position.array;
        for (let i = 0; i < speedCount; i++) {
          arr[i * 3 + 2] += dt * speed * 1.85;
          if (arr[i * 3 + 2] > 28) {
            arr[i * 3] = (Math.random() - 0.5) * 86;
            arr[i * 3 + 1] = -12 + Math.random() * 48;
            arr[i * 3 + 2] = -250 - Math.random() * 30;
          }
        }
        spGeo.attributes.position.needsUpdate = true;
      },
      dispose(){
        scene.remove(worldGroup);
      }
    };
  }

  window.SKY_WORLD = {
    resolveAssetUrl,
    loadImageTexture,
    makeGlowTexture,
    buildHeroRig,
    buildBossMesh,
    buildStreetRobot,
    createChicagoWorld
  };
})();
