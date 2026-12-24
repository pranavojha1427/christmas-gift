import * as THREE from 'three';

function drawDaisy(ctx, cx, cy, r, petalColorA, petalColorB, centerA, centerB, petalCount = 16) {
  ctx.save();
  ctx.translate(cx, cy);

  // Crystalline aura around blossom
  const glow = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.04);
  glow.addColorStop(0, 'rgba(255, 248, 225, 0.55)');
  glow.addColorStop(0.55, 'rgba(255, 240, 250, 0.16)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.04, 0, Math.PI * 2);
  ctx.fill();

  for (let layer = 0; layer < 2; layer++) {
    const count = petalCount;
    const offset = layer * (Math.PI / count);
    const scale = layer === 0 ? 0.96 : 0.82;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + offset;
      ctx.save();
      ctx.rotate(ang);
      const len = r * 0.84 * scale;
      const wid = r * 0.16;
      const grad = ctx.createLinearGradient(0, r * 0.14, 0, len);
      grad.addColorStop(0, petalColorB);
      grad.addColorStop(0.45, petalColorA);
      grad.addColorStop(0.9, 'rgba(255, 255, 255, 0.98)');
      grad.addColorStop(1, '#ffffff');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.12);
      ctx.bezierCurveTo(wid, r * 0.42, wid * 0.88, len * 0.92, 0, len);
      ctx.bezierCurveTo(-wid * 0.88, len * 0.92, -wid, r * 0.42, 0, r * 0.12);
      ctx.fill();

      // Crystal facet rim highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Luminous golden crystal disc
  const discGrad = ctx.createRadialGradient(-r * 0.05, -r * 0.05, r * 0.02, 0, 0, r * 0.25);
  discGrad.addColorStop(0, '#ffffff');
  discGrad.addColorStop(0.28, centerA);
  discGrad.addColorStop(0.75, centerB);
  discGrad.addColorStop(1, 'rgba(180, 90, 15, 0.95)');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawRose(ctx, cx, cy, r, innerCol, midCol, outerCol) {
  ctx.save();
  ctx.translate(cx, cy);

  const aura = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
  aura.addColorStop(0, 'rgba(255, 240, 245, 0.45)');
  aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  const rings = [
    { count: 7, rad: r * 0.72, size: r * 0.48, col: outerCol },
    { count: 6, rad: r * 0.50, size: r * 0.42, col: midCol },
    { count: 5, rad: r * 0.30, size: r * 0.34, col: midCol },
    { count: 4, rad: r * 0.14, size: r * 0.24, col: innerCol },
  ];

  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + rIdx * 0.55;
      ctx.save();
      ctx.rotate(ang);
      ctx.translate(0, ring.rad * 0.56);
      const grad = ctx.createRadialGradient(0, -ring.size * 0.15, ring.size * 0.06, 0, 0, ring.size);
      grad.addColorStop(0, innerCol);
      grad.addColorStop(0.62, ring.col);
      grad.addColorStop(0.92, 'rgba(255, 248, 252, 0.96)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.6)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, ring.size * 0.95, ring.size * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  });

  const core = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.22);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.55, innerCol);
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBlossom(ctx, cx, cy, r, lobes, edgeCol, midCol, centerCol) {
  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < lobes; i++) {
    const ang = (i / lobes) * Math.PI * 2;
    ctx.save();
    ctx.rotate(ang);
    const grad = ctx.createLinearGradient(0, 0, 0, r * 0.90);
    grad.addColorStop(0, midCol);
    grad.addColorStop(0.65, edgeCol);
    grad.addColorStop(0.92, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.08);
    ctx.bezierCurveTo(r * 0.48, r * 0.28, r * 0.56, r * 0.82, 0, r * 0.88);
    ctx.bezierCurveTo(-r * 0.56, r * 0.82, -r * 0.48, r * 0.28, 0, r * 0.08);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  const cGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.22);
  cGrad.addColorStop(0, '#ffffff');
  cGrad.addColorStop(0.45, centerCol);
  cGrad.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = cGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Generates a 2048x2048 4x4 atlas of 16 luminous crystal-faceted garden flower sprites.
 */
export function buildFlowerAtlas() {
  const size = 2048;
  const cols = 4;
  const cell = size / cols;
  const r = cell * 0.44;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const specs = [
    () => drawDaisy(ctx, cell * 0.5, cell * 0.5, r, '#f8fafc', '#cbd5e1', '#fde047', '#d97706', 18),
    () => drawDaisy(ctx, cell * 1.5, cell * 0.5, r, '#fffbeb', '#fde68a', '#fbbf24', '#b45309', 15),
    () => drawDaisy(ctx, cell * 2.5, cell * 0.5, r, '#fdf2f8', '#fbcfe8', '#fde047', '#ca8a04', 16),
    () => drawDaisy(ctx, cell * 3.5, cell * 0.5, r, '#ffffff', '#e0e7ff', '#facc15', '#b45309', 20),

    () => drawRose(ctx, cell * 0.5, cell * 1.5, r, '#b45309', '#f59e0b', '#fde68a'),
    () => drawRose(ctx, cell * 1.5, cell * 1.5, r, '#be185d', '#ec4899', '#fbcfe8'),
    () => drawRose(ctx, cell * 2.5, cell * 1.5, r, '#9f1239', '#e11d48', '#fda4af'),
    () => drawRose(ctx, cell * 3.5, cell * 1.5, r, '#c2410c', '#fb923c', '#fed7aa'),

    () => drawBlossom(ctx, cell * 0.5, cell * 2.5, r, 6, '#a855f7', '#581c87', '#fde047'),
    () => drawBlossom(ctx, cell * 1.5, cell * 2.5, r, 5, '#60a5fa', '#1d4ed8', '#fef08a'),
    () => drawBlossom(ctx, cell * 2.5, cell * 2.5, r, 7, '#f472b6', '#9d174d', '#fde047'),
    () => drawBlossom(ctx, cell * 3.5, cell * 2.5, r, 5, '#fda4af', '#be123c', '#fef9c3'),

    () => drawBlossom(ctx, cell * 0.5, cell * 3.5, r, 8, '#c084fc', '#6b21a8', '#fde68a'),
    () => drawBlossom(ctx, cell * 1.5, cell * 3.5, r, 6, '#93c5fd', '#2563eb', '#fef08a'),
    () => drawRose(ctx, cell * 2.5, cell * 3.5, r, '#7e22ce', '#c026d3', '#f5d0fe'),
    () => drawBlossom(ctx, cell * 3.5, cell * 3.5, r, 9, '#fbbf24', '#b45309', '#fffbeb'),
  ];

  specs.forEach((fn) => fn());

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a 2048x2048 4x4 atlas of 16 diamond-faceted crystal flowers:
 * split left/right crystal prism facets, razor-sharp specular center ridges,
 * luminous translucent petal rims, and starlight diamond stamen cores.
 */
export function buildMicroFlowerAtlas() {
  const size = 2048;
  const cols = 4;
  const cell = size / cols;
  const r = cell * 0.45;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  function drawCrystalStarCore(cx, cy, coreR) {
    ctx.save();
    ctx.translate(cx, cy);

    // Outer diamond refraction halo
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, coreR * 1.45);
    glow.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    glow.addColorStop(0.45, 'rgba(255, 248, 255, 0.92)');
    glow.addColorStop(0.82, 'rgba(230, 238, 255, 0.45)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // 4-point diamond star glint inside flower center
    ctx.fillStyle = 'rgba(255, 255, 255, 1.0)';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? coreR * 1.15 : coreR * 0.28;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCrystalBlossom(cx, cy, petalCount, roundness, notch, hasInnerRing) {
    ctx.save();
    ctx.translate(cx, cy);

    for (let i = 0; i < petalCount; i++) {
      const ang = (i / petalCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);

      const pLen = r * 0.94;
      const pWid = r * roundness;

      // Left facet (bright specular crystal refraction)
      const gLeft = ctx.createLinearGradient(-pWid * 0.5, r * 0.05, 0, pLen);
      gLeft.addColorStop(0, 'rgba(225, 230, 255, 0.85)');
      gLeft.addColorStop(0.45, 'rgba(255, 255, 255, 0.96)');
      gLeft.addColorStop(0.92, 'rgba(255, 255, 255, 1.0)');
      ctx.fillStyle = gLeft;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.04);
      if (notch) {
        ctx.bezierCurveTo(-pWid * 0.96, pLen * 0.32, -pWid * 1.06, pLen * 0.86, -pWid * 0.25, pLen * 0.96);
        ctx.lineTo(0, pLen * 0.78);
      } else {
        ctx.bezierCurveTo(-pWid * 0.98, pLen * 0.34, -pWid * 0.94, pLen * 0.88, 0, pLen);
      }
      ctx.closePath();
      ctx.fill();

      // Right facet (deeper translucent crystal shadow -> sharp icy tip highlight)
      const gRight = ctx.createLinearGradient(0, r * 0.05, pWid * 0.7, pLen);
      gRight.addColorStop(0, 'rgba(155, 150, 185, 0.78)');
      gRight.addColorStop(0.55, 'rgba(218, 220, 240, 0.88)');
      gRight.addColorStop(0.92, 'rgba(255, 255, 255, 0.98)');
      ctx.fillStyle = gRight;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.04);
      if (notch) {
        ctx.bezierCurveTo(pWid * 0.96, pLen * 0.32, pWid * 1.06, pLen * 0.86, pWid * 0.25, pLen * 0.96);
        ctx.lineTo(0, pLen * 0.78);
      } else {
        ctx.bezierCurveTo(pWid * 0.98, pLen * 0.34, pWid * 0.94, pLen * 0.88, 0, pLen);
      }
      ctx.closePath();
      ctx.fill();

      // Crisp specular crystal edge outline around entire petal
      ctx.beginPath();
      ctx.moveTo(0, r * 0.04);
      if (notch) {
        ctx.bezierCurveTo(pWid * 0.96, pLen * 0.32, pWid * 1.06, pLen * 0.86, pWid * 0.25, pLen * 0.96);
        ctx.lineTo(0, pLen * 0.78);
        ctx.lineTo(-pWid * 0.25, pLen * 0.96);
        ctx.bezierCurveTo(-pWid * 1.06, pLen * 0.86, -pWid * 0.96, pLen * 0.32, 0, r * 0.04);
      } else {
        ctx.bezierCurveTo(pWid * 0.98, pLen * 0.34, pWid * 0.94, pLen * 0.88, 0, pLen);
        ctx.bezierCurveTo(-pWid * 0.94, pLen * 0.88, -pWid * 0.98, pLen * 0.34, 0, r * 0.04);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Razor-sharp center facet keel highlight
      ctx.beginPath();
      ctx.moveTo(0, r * 0.12);
      ctx.lineTo(0, notch ? pLen * 0.78 : pLen * 0.96);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.restore();
    }

    if (hasInnerRing) {
      for (let i = 0; i < petalCount; i++) {
        const ang = (i / petalCount) * Math.PI * 2 + Math.PI / petalCount;
        ctx.save();
        ctx.rotate(ang);
        const pLen = r * 0.60;
        const pWid = r * roundness * 0.76;
        const g2 = ctx.createLinearGradient(0, r * 0.04, 0, pLen);
        g2.addColorStop(0, 'rgba(195, 195, 225, 0.86)');
        g2.addColorStop(0.65, 'rgba(248, 250, 255, 0.96)');
        g2.addColorStop(1, 'rgba(255, 255, 255, 1.0)');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.04);
        ctx.bezierCurveTo(pWid, pLen * 0.35, pWid * 0.85, pLen * 0.9, 0, pLen);
        ctx.bezierCurveTo(-pWid * 0.85, pLen * 0.9, -pWid, pLen * 0.35, 0, r * 0.04);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }
    }

    drawCrystalStarCore(0, 0, r * 0.21);
    ctx.restore();
  }

  function drawCrystalRosette(cx, cy, rings) {
    ctx.save();
    ctx.translate(cx, cy);
    for (let layer = 0; layer < rings; layer++) {
      const count = 7 - layer;
      const rad = r * (0.64 - layer * 0.17);
      const pSize = r * (0.40 - layer * 0.07);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + layer * 0.55;
        const px = Math.cos(a) * rad * 0.55;
        const py = Math.sin(a) * rad * 0.55;
        const g = ctx.createRadialGradient(px - pSize * 0.22, py - pSize * 0.25, 2, px, py, pSize);
        g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
        g.addColorStop(0.55, 'rgba(225, 222, 245, 0.88)');
        g.addColorStop(0.88, 'rgba(255, 255, 255, 0.95)');
        g.addColorStop(1, 'rgba(230, 230, 255, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pSize, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }
    drawCrystalStarCore(0, 0, r * 0.20);
    ctx.restore();
  }

  const specs = [
    () => drawCrystalBlossom(cell * 0.5, cell * 0.5, 5, 0.44, true, false),
    () => drawCrystalBlossom(cell * 1.5, cell * 0.5, 5, 0.46, false, false),
    () => drawCrystalBlossom(cell * 2.5, cell * 0.5, 5, 0.42, true, true),
    () => drawCrystalBlossom(cell * 3.5, cell * 0.5, 6, 0.38, false, false),

    () => drawCrystalBlossom(cell * 0.5, cell * 1.5, 10, 0.22, false, false),
    () => drawCrystalBlossom(cell * 1.5, cell * 1.5, 12, 0.19, false, false),
    () => drawCrystalBlossom(cell * 2.5, cell * 1.5, 8, 0.28, false, true),
    () => drawCrystalBlossom(cell * 3.5, cell * 1.5, 7, 0.33, true, false),

    () => drawCrystalRosette(cell * 0.5, cell * 2.5, 3),
    () => drawCrystalRosette(cell * 1.5, cell * 2.5, 4),
    () => drawCrystalBlossom(cell * 2.5, cell * 2.5, 6, 0.40, true, true),
    () => drawCrystalBlossom(cell * 3.5, cell * 2.5, 8, 0.32, false, true),

    () => drawCrystalBlossom(cell * 0.5, cell * 3.5, 4, 0.52, false, false),
    () => drawCrystalBlossom(cell * 1.5, cell * 3.5, 4, 0.48, true, false),
    () => drawCrystalBlossom(cell * 2.5, cell * 3.5, 9, 0.25, false, false),
    () => drawCrystalRosette(cell * 3.5, cell * 3.5, 3),
  ];

  specs.forEach((fn) => fn());

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an iridescent stained-glass crystal butterfly wing (512x512, hinged at u = 0):
 * RGB encodes translucent wing tint + bright golden/white glowing outer rim & crystal veins;
 * Alpha encodes translucent stained-glass membrane + crisp body & wing contour.
 */
export function buildButterflyWingTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Soft outer fairy-aura glow along wing border
  ctx.save();
  ctx.shadowColor = 'rgba(255, 224, 145, 0.95)';
  ctx.shadowBlur = 20;

  // Forewing (sweeping iridescent swallowtail/morpho silhouette)
  const foreGrad = ctx.createRadialGradient(size * 0.16, size * 0.44, 14, size * 0.52, size * 0.32, size * 0.62);
  foreGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
  foreGrad.addColorStop(0.32, 'rgba(232, 245, 255, 0.72)');
  foreGrad.addColorStop(0.68, 'rgba(210, 225, 255, 0.52)');
  foreGrad.addColorStop(0.88, 'rgba(255, 232, 160, 0.92)');
  foreGrad.addColorStop(1.0, 'rgba(255, 210, 110, 0.0)');

  ctx.fillStyle = foreGrad;
  ctx.beginPath();
  ctx.moveTo(4, size * 0.48);
  ctx.bezierCurveTo(size * 0.22, size * 0.14, size * 0.78, size * 0.02, size * 0.95, size * 0.14);
  ctx.bezierCurveTo(size * 0.98, size * 0.30, size * 0.80, size * 0.48, size * 0.38, size * 0.53);
  ctx.lineTo(4, size * 0.52);
  ctx.closePath();
  ctx.fill();

  // Golden luminous wing rim
  ctx.strokeStyle = 'rgba(255, 236, 158, 0.98)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Hindwing with graceful swallowtail tip
  const hindGrad = ctx.createRadialGradient(size * 0.14, size * 0.60, 10, size * 0.38, size * 0.70, size * 0.46);
  hindGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
  hindGrad.addColorStop(0.42, 'rgba(225, 240, 255, 0.68)');
  hindGrad.addColorStop(0.78, 'rgba(255, 228, 150, 0.86)');
  hindGrad.addColorStop(1.0, 'rgba(255, 200, 100, 0.0)');

  ctx.fillStyle = hindGrad;
  ctx.beginPath();
  ctx.moveTo(4, size * 0.51);
  ctx.bezierCurveTo(size * 0.56, size * 0.49, size * 0.74, size * 0.68, size * 0.54, size * 0.86);
  ctx.quadraticCurveTo(size * 0.48, size * 0.96, size * 0.36, size * 0.92);
  ctx.bezierCurveTo(size * 0.22, size * 0.88, size * 0.10, size * 0.76, 4, size * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Crystal specular star spots along outer wing margin
  const spots = [
    [size * 0.80, size * 0.20, 7],
    [size * 0.74, size * 0.29, 6],
    [size * 0.64, size * 0.37, 5],
    [size * 0.49, size * 0.74, 6],
    [size * 0.39, size * 0.81, 5],
  ];
  spots.forEach(([sx, sy, sr]) => {
    const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr * 1.6);
    sg.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    sg.addColorStop(1, 'rgba(255, 240, 190, 0.0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 1.6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Translucent dark-plum veins with glowing gold highlights for stained-glass look
  const veins = [
    [6, size * 0.48, size * 0.44, size * 0.23, size * 0.90, size * 0.16],
    [6, size * 0.49, size * 0.46, size * 0.32, size * 0.86, size * 0.29],
    [6, size * 0.50, size * 0.42, size * 0.41, size * 0.70, size * 0.42],
    [6, size * 0.53, size * 0.32, size * 0.61, size * 0.56, size * 0.68],
    [6, size * 0.55, size * 0.24, size * 0.72, size * 0.42, size * 0.86],
  ];
  veins.forEach(([x0, y0, cx1, cy1, x1, y1]) => {
    ctx.strokeStyle = 'rgba(20, 12, 42, 0.58)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx1, cy1, x1, y1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 242, 195, 0.50)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Slender glowing body & antenna along hinge edge (u = 0)
  ctx.fillStyle = 'rgba(255, 248, 232, 0.95)';
  ctx.beginPath();
  ctx.ellipse(5, size * 0.52, 5, size * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 238, 190, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(5, size * 0.38);
  ctx.quadraticCurveTo(size * 0.08, size * 0.24, size * 0.16, size * 0.18);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tapered grass tuft texture for the meadow ground.
 */
export function buildGrassTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const blades = [
    { x: 0.50, bend: -0.08, h: 0.92, w: 12 },
    { x: 0.36, bend: -0.24, h: 0.80, w: 10 },
    { x: 0.64, bend: 0.22, h: 0.82, w: 10 },
    { x: 0.24, bend: -0.34, h: 0.65, w: 8 },
    { x: 0.76, bend: 0.32, h: 0.66, w: 8 },
  ];

  blades.forEach((b) => {
    const bx = b.x * size;
    const tipX = bx + b.bend * size;
    const tipY = (1 - b.h) * size;
    const grad = ctx.createLinearGradient(bx, size, tipX, tipY);
    grad.addColorStop(0, '#072a15');
    grad.addColorStop(0.55, '#156632');
    grad.addColorStop(1, '#4ade80');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - b.w, size);
    ctx.quadraticCurveTo(bx + b.bend * size * 0.35 - b.w * 0.35, size * 0.5, tipX, tipY);
    ctx.quadraticCurveTo(bx + b.bend * size * 0.35 + b.w * 0.35, size * 0.5, bx + b.w, size);
    ctx.closePath();
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial glow texture for stars, moon halo, and crystal bokeh.
 */
export function buildGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 250, 255, 0.88)');
  grad.addColorStop(0.45, 'rgba(255, 220, 240, 0.30)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
