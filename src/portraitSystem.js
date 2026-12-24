import * as THREE from 'three';

const FLOWER_COUNT = 32000;
const BASE_FILL_COUNT = 1800;
const EYE_DETAIL_COUNT = 3400;
const CORE_COUNT = 24000;
const SAMPLE_SIZE = 400;
const PORTRAIT_CENTER_Y = 6.58;
const PORTRAIT_SIZE = 5.05;

function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstepJS(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Draws an HTMLImageElement center-cropped into a square transparent canvas,
 * stretching the lifted matte black floor (44..213) to crisp natural portrait contrast.
 */
function drawCroppedSquare(img, targetSize, enhanceContrast = false) {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, targetSize, targetSize);

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const side = Math.min(iw, ih);
  const sx = (iw - side) * 0.5;
  const sy = Math.max(0, (ih - side) * 0.34);

  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

  if (enhanceContrast) {
    const imgData = ctx.getImageData(0, 0, targetSize, targetSize);
    const d = imgData.data;
    const lo = 42 / 255;
    const span = (214 - 42) / 255;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 4) continue;
      for (let c = 0; c < 3; c++) {
        const v = Math.min(1, Math.max(0, (d[i + c] / 255 - lo) / span));
        const curved = Math.pow(v, 1.18);
        d[i + c] = Math.round(curved * 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return { canvas, ctx };
}

/** Smooth continuous distance fields for eyes, nose, and mouth (no hard oval boundaries!) */
function evalFeatureZones(nx, ny) {
  const dLeftEye = Math.hypot((nx + 0.04) / 0.14, (ny + 0.32) / 0.10);
  const dRightEye = Math.hypot((nx - 0.28) / 0.14, (ny + 0.24) / 0.10);
  const dEye = Math.min(dLeftEye, dRightEye);
  const dMouth = Math.hypot((nx - 0.10) / 0.19, (ny + 0.03) / 0.11);
  const dNose = Math.hypot((nx - 0.14) / 0.11, (ny + 0.17) / 0.12);

  // Smooth continuous weight in [0..1] peaking at eyes, brows, nose & lips
  const eyeFocus = 1.0 - smoothstepJS(0.35, 1.55, dEye);
  const mouthFocus = 1.0 - smoothstepJS(0.45, 1.45, dMouth);
  const noseFocus = 1.0 - smoothstepJS(0.45, 1.35, dNose);
  const featureFocus = Math.max(eyeFocus, mouthFocus, noseFocus);

  return { eyeFocus, featureFocus, dEye };
}

/**
 * Samples 28,000 smooth crystal flowers across her contrast-calibrated portrait cutout.
 */
function samplePortraitFlowers(img) {
  const rng = mulberry32(20261225);
  const { ctx } = drawCroppedSquare(img, SAMPLE_SIZE, true);
  const pixels = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;

  const totalPx = SAMPLE_SIZE * SAMPLE_SIZE;
  const luma = new Float32Array(totalPx);
  const alphaMap = new Float32Array(totalPx);
  for (let i = 0; i < totalPx; i++) {
    const r = pixels[i * 4] / 255;
    const g = pixels[i * 4 + 1] / 255;
    const b = pixels[i * 4 + 2] / 255;
    const a = pixels[i * 4 + 3] / 255;
    luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    alphaMap[i] = a;
  }

  const edgeMap = new Float32Array(totalPx);
  const weights = new Float32Array(totalPx);
  const featureWeights = new Float32Array(totalPx);
  const gapWeights = new Float32Array(totalPx);
  let totalWeight = 0;
  let totalFeatureWeight = 0;
  let totalGapWeight = 0;

  for (let y = 0; y < SAMPLE_SIZE; y++) {
    const ny = (y / (SAMPLE_SIZE - 1)) * 2 - 1;
    for (let x = 0; x < SAMPLE_SIZE; x++) {
      const nx = (x / (SAMPLE_SIZE - 1)) * 2 - 1;
      const idx = y * SAMPLE_SIZE + x;
      const a = alphaMap[idx];

      // Weight exterior empty background ring right around her head/hair/shoulders (a < 0.25)
      // so zero dark empty gap remains between her hair and the outer wreath
      const ovalDist = Math.hypot((nx - 0.01) / 0.94, (ny + 0.02) / 0.96);
      if (a < 0.28 && ovalDist < 1.06) {
        // Higher density hugging close around her hair & shoulders, tapering gracefully outward
        const ringMask = 1.0 - smoothstepJS(0.72, 1.06, ovalDist);
        gapWeights[idx] = (0.18 + ringMask * 0.82) * (1.0 - a * 1.5);
        totalGapWeight += gapWeights[idx];
      } else {
        gapWeights[idx] = 0;
      }

      if (a < 0.08) {
        weights[idx] = 0;
        featureWeights[idx] = 0;
        continue;
      }

      const xL = Math.max(0, x - 1);
      const xR = Math.min(SAMPLE_SIZE - 1, x + 1);
      const yU = Math.max(0, y - 1);
      const yD = Math.min(SAMPLE_SIZE - 1, y + 1);
      const gx = luma[y * SAMPLE_SIZE + xR] - luma[y * SAMPLE_SIZE + xL];
      const gy = luma[yD * SAMPLE_SIZE + x] - luma[yU * SAMPLE_SIZE + x];
      const edge = Math.min(1, Math.hypot(gx, gy) * 6.0);
      edgeMap[idx] = edge;

      const { eyeFocus, featureFocus } = evalFeatureZones(nx, ny);
      const faceCore = Math.exp(-((nx - 0.08) * (nx - 0.08) * 4.2 + (ny + 0.16) * (ny + 0.16) * 3.6));
      const w = (0.36 + edge * 1.9 + faceCore * 1.9 + luma[idx] * 0.35) * a;
      weights[idx] = w;
      totalWeight += w;

      if (featureFocus > 0.02) {
        const fw = featureFocus * (0.4 + edge * 2.2 + (1.0 - luma[idx]) * 0.8) * (1.0 + eyeFocus * 1.5) * a;
        featureWeights[idx] = fw;
        totalFeatureWeight += fw;
      } else {
        featureWeights[idx] = 0;
      }
    }
  }

  const cdf = new Float32Array(totalPx);
  const featureCdf = new Float32Array(totalPx);
  const gapCdf = new Float32Array(totalPx);
  let acc = 0;
  let fAcc = 0;
  let gAcc = 0;
  for (let i = 0; i < totalPx; i++) {
    acc += weights[i] / Math.max(1e-6, totalWeight);
    cdf[i] = acc;
    fAcc += featureWeights[i] / Math.max(1e-6, totalFeatureWeight);
    featureCdf[i] = fAcc;
    gAcc += gapWeights[i] / Math.max(1e-6, totalGapWeight);
    gapCdf[i] = gAcc;
  }

  function pickIndex(table) {
    const r = rng();
    let lo = 0;
    let hi = totalPx - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (table[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  const haloPalette = [
    new THREE.Color(0xf43f8e), // crystal rose magenta
    new THREE.Color(0xc084fc), // diamond amethyst
    new THREE.Color(0xfbbf24), // warm topaz gold
    new THREE.Color(0xf9a8d4), // pink tourmaline
    new THREE.Color(0x67e8f9), // icy aquamarine
    new THREE.Color(0xfef3c7), // opal champagne
  ];

  const items = new Array(FLOWER_COUNT);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < FLOWER_COUNT; i++) {
    const gAng = rng() * Math.PI * 2;
    const gRad = Math.pow(rng(), 0.62) * 9.5;
    const gx = Math.cos(gAng) * gRad;
    const gy = 0.22 + rng() * 1.45;
    const gz = Math.sin(gAng) * gRad;

    if (i < CORE_COUNT) {
      const isBaseUnderfill = i < BASE_FILL_COUNT;
      const isDedicatedDetail = !isBaseUnderfill && i < BASE_FILL_COUNT + EYE_DETAIL_COUNT;
      const pxIdx = isDedicatedDetail ? pickIndex(featureCdf) : pickIndex(cdf);

      const px = pxIdx % SAMPLE_SIZE;
      const py = Math.floor(pxIdx / SAMPLE_SIZE);
      const u = px / (SAMPLE_SIZE - 1);
      const v = 1.0 - py / (SAMPLE_SIZE - 1);
      const nx = u * 2 - 1;
      const ny = (py / (SAMPLE_SIZE - 1)) * 2 - 1;

      const { eyeFocus, featureFocus } = evalFeatureZones(nx, ny);
      const jitterPos = THREE.MathUtils.lerp(0.015, 0.005, featureFocus);
      const wx = (u - 0.5) * PORTRAIT_SIZE + (rng() - 0.5) * jitterPos;
      const wy = PORTRAIT_CENTER_Y + (v - 0.5) * PORTRAIT_SIZE + (rng() - 0.5) * jitterPos;

      const r = pixels[pxIdx * 4] / 255;
      const g = pixels[pxIdx * 4 + 1] / 255;
      const b = pixels[pxIdx * 4 + 2] / 255;
      const a = alphaMap[pxIdx];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const edge = edgeMap[pxIdx];

      const ovalDist = Math.hypot((nx - 0.05) / 0.80, (ny + 0.05) / 0.92);
      const fullFaceOval = Math.hypot((nx - 0.08) / 0.39, (ny + 0.17) / 0.43);
      const isWarmSkin = r - b > 0.045 && lum > 0.18 && ovalDist < 0.72;
      const isFaceArea = fullFaceOval < 1.0 || featureFocus > 0.15 || isWarmSkin;

      let flowerSize;
      let wz;
      let sparkleAmt;

      if (isBaseUnderfill) {
        flowerSize = THREE.MathUtils.lerp(0.072 + rng() * 0.028, 0.026, featureFocus);
        wz = -0.18;
        sparkleAmt = 0.0;
      } else {
        // Smooth continuous size gradient from ultra-fine on eyes/lips -> medium on cheeks/hair (ZERO ring seam!)
        const faceSize = THREE.MathUtils.lerp(0.036 + (1.0 - edge) * 0.014, 0.021 + (1.0 - edge) * 0.008, featureFocus);
        const hairSize = 0.048 + rng() * 0.030;
        flowerSize = isFaceArea ? faceSize * (0.90 + rng() * 0.20) : hairSize;
        wz = isFaceArea
          ? 0.10 + featureFocus * 0.18 + (1.0 - lum) * 0.08 * eyeFocus
          : -0.04 + (1.0 - Math.min(1.0, ovalDist)) * 0.08;
        sparkleAmt = isFaceArea ? 0.02 * (1.0 - featureFocus) : 0.22;
      }

      if (isFaceArea) {
        // Smooth continuous curve (NO hard lum < 0.34 cliff so zero dark speckles appear on skin!)
        const isLipBand = nx > -0.12 && nx < 0.26 && ny > -0.10 && ny < 0.08 && r - b > 0.06;
        const lipWarmth = isLipBand ? 0.065 : 0.0;
        const cr = Math.pow(r, 1.08) * 0.98 * 1.03 + lipWarmth;
        const cg = Math.pow(g, 1.08) * 0.98 * 0.92;
        const cb = Math.pow(b, 1.08) * 0.98 * 0.85;
        tmpCol.setRGB(Math.min(0.95, cr), Math.min(0.86, cg), Math.min(0.80, cb));
      } else {
        // Rich true obsidian-black hair & black top (darker so blacks look truly black!) + caramel strap
        const isBrownStrap = r - b > 0.07 && r > 0.16 && ny > 0.08;
        if (isBrownStrap) {
          tmpCol.setRGB(Math.min(0.88, r * 0.95), Math.min(0.82, g * 0.84), Math.min(0.72, b * 0.72));
        } else {
          const edgeRim = smoothstepJS(0.65, 0.98, ovalDist) * smoothstepJS(0.15, 0.65, a);
          const hairTone = Math.pow(lum, 1.35) * 0.24;
          tmpCol.setRGB(
            0.015 + hairTone + edgeRim * 0.08,
            0.014 + hairTone + edgeRim * 0.05,
            0.020 + hairTone + edgeRim * 0.09
          );
        }
      }

      items[i] = {
        gx,
        gy,
        gz,
        wx,
        wy,
        wz,
        r: tmpCol.r,
        g: tmpCol.g,
        b: tmpCol.b,
        size: flowerSize,
        spriteIdx: isBaseUnderfill ? 8 + Math.floor(rng() * 4) : Math.floor(rng() * 16),
        seed: rng(),
        radial: Math.min(1.5, ovalDist),
        sparkle: sparkleAmt,
      };
    } else if (i < CORE_COUNT + 5600) {
      // 5,600 multi-scale crystal flowers filling the ENTIRE dark gap right up against her hair & shoulders!
      const pxIdx = pickIndex(gapCdf);
      const px = pxIdx % SAMPLE_SIZE;
      const py = Math.floor(pxIdx / SAMPLE_SIZE);
      const u = px / (SAMPLE_SIZE - 1);
      const v = 1.0 - py / (SAMPLE_SIZE - 1);
      const nx = u * 2 - 1;
      const ny = (py / (SAMPLE_SIZE - 1)) * 2 - 1;

      const wx = (u - 0.5) * PORTRAIT_SIZE + (rng() - 0.5) * 0.05;
      const wy = PORTRAIT_CENTER_Y + (v - 0.5) * PORTRAIT_SIZE + (rng() - 0.5) * 0.05;
      const ovalDist = Math.hypot((nx - 0.01) / 0.94, (ny + 0.02) / 0.96);
      const wz = -0.14 - ovalDist * 0.16 + (rng() - 0.5) * 0.08;

      const hCol = haloPalette[Math.floor(rng() * haloPalette.length)];
      // Mix of delicate small crystal blossoms (0.055..0.095) and visible faceted hero crystals (0.11..0.16)
      const isHeroCrystal = rng() < 0.24;
      const fSize = isHeroCrystal ? 0.108 + rng() * 0.056 : 0.055 + rng() * 0.044;
      const tone = 0.72 + rng() * 0.34;
      items[i] = {
        gx,
        gy,
        gz,
        wx,
        wy,
        wz,
        r: hCol.r * tone,
        g: hCol.g * tone,
        b: hCol.b * tone,
        size: fSize,
        spriteIdx: Math.floor(rng() * 16),
        seed: rng(),
        radial: 0.7 + ovalDist * 0.4,
        sparkle: 0.65,
      };
    } else {
      // 2,400 outer floating crystal blossoms framing the starry wreath perimeter
      const ang = rng() * Math.PI * 2;
      const rNorm = 0.96 + rng() * 0.48;
      const wx = Math.cos(ang) * (PORTRAIT_SIZE * 0.47 * rNorm);
      const wy = PORTRAIT_CENTER_Y + Math.sin(ang) * (PORTRAIT_SIZE * 0.51 * rNorm);
      const wz = -0.26 + (rng() - 0.5) * 0.42;

      const hCol = haloPalette[Math.floor(rng() * haloPalette.length)];
      const isHeroCrystal = rng() < 0.26;
      items[i] = {
        gx,
        gy,
        gz,
        wx,
        wy,
        wz,
        r: hCol.r * (0.76 + rng() * 0.32),
        g: hCol.g * (0.76 + rng() * 0.32),
        b: hCol.b * (0.76 + rng() * 0.32),
        size: isHeroCrystal ? 0.115 + rng() * 0.058 : 0.056 + rng() * 0.048,
        spriteIdx: Math.floor(rng() * 16),
        seed: rng(),
        radial: 1.0 + rng() * 0.4,
        sparkle: 0.75,
      };
    }
  }

  items.sort((a, b) => a.wz - b.wz);

  const aGardenPos = new Float32Array(FLOWER_COUNT * 3);
  const aPortraitPos = new Float32Array(FLOWER_COUNT * 3);
  const aColor = new Float32Array(FLOWER_COUNT * 3);
  const aMeta = new Float32Array(FLOWER_COUNT * 4);
  const aSparkle = new Float32Array(FLOWER_COUNT);

  for (let i = 0; i < FLOWER_COUNT; i++) {
    const it = items[i];
    aGardenPos[i * 3] = it.gx;
    aGardenPos[i * 3 + 1] = it.gy;
    aGardenPos[i * 3 + 2] = it.gz;

    aPortraitPos[i * 3] = it.wx;
    aPortraitPos[i * 3 + 1] = it.wy;
    aPortraitPos[i * 3 + 2] = it.wz;

    aColor[i * 3] = it.r;
    aColor[i * 3 + 1] = it.g;
    aColor[i * 3 + 2] = it.b;

    aMeta[i * 4] = it.size;
    aMeta[i * 4 + 1] = it.spriteIdx;
    aMeta[i * 4 + 2] = it.seed;
    aMeta[i * 4 + 3] = it.radial;

    aSparkle[i] = it.sparkle;
  }

  return { aGardenPos, aPortraitPos, aColor, aMeta, aSparkle };
}

export function createPortraitSystem(microFlowerAtlas, glowTex) {
  const group = new THREE.Group();

  // 0. Subtle moonlit perimeter glow behind her silhouette so black hair & black shirt remain distinct from starry void
  const backdropGeo = new THREE.PlaneGeometry(PORTRAIT_SIZE * 1.55, PORTRAIT_SIZE * 1.55);
  const backdropMat = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: glowTex },
      uPortraitForm: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform float uPortraitForm;
      varying vec2 vUv;
      void main() {
        float fade = smoothstep(0.50, 1.0, uPortraitForm) * 0.36;
        if (fade < 0.01) discard;
        vec4 g = texture2D(uTex, vUv);
        float dist = length(vUv - 0.5) * 2.0;
        float outerRing = smoothstep(0.32, 0.72, dist);
        gl_FragColor = vec4(vec3(0.28, 0.25, 0.44), g.a * outerRing * fade);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
  backdropMesh.position.set(0, PORTRAIT_CENTER_Y, -0.35);
  group.add(backdropMesh);

  // 1. High-clarity 300x300 calibrated structural under-layer so sub-petal crevices show true skin/hair/eye tones
  const underGeo = new THREE.PlaneGeometry(PORTRAIT_SIZE, PORTRAIT_SIZE);
  const underMat = new THREE.ShaderMaterial({
    uniforms: {
      uBlurTex: { value: null },
      uTime: { value: 0 },
      uPortraitForm: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uBlurTex;
      uniform float uTime;
      uniform float uPortraitForm;
      varying vec2 vUv;

      void main() {
        float fade = smoothstep(0.58, 1.0, uPortraitForm) * 0.98;
        if (fade < 0.01) discard;
        vec4 col = texture2D(uBlurTex, vUv);
        float a = col.a * fade;
        if (a < 0.02) discard;
        gl_FragColor = vec4(col.rgb * vec3(0.96, 0.90, 0.88), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const underMesh = new THREE.Mesh(underGeo, underMat);
  underMesh.position.set(0, PORTRAIT_CENTER_Y, -0.24);
  group.add(underMesh);

  // 2. 28,000 tiny crystal flowers sorted back-to-front with silky alpha blending (depthWrite: false)
  //    Eliminates depth-buffer cutout cracks while letting crisp foreground eye & petal details blend smoothly
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const flowerGeo = new THREE.InstancedBufferGeometry();
  flowerGeo.index = baseQuad.index;
  flowerGeo.attributes.position = baseQuad.attributes.position;
  flowerGeo.attributes.uv = baseQuad.attributes.uv;
  flowerGeo.instanceCount = FLOWER_COUNT;

  const gardenPosAttr = new THREE.InstancedBufferAttribute(new Float32Array(FLOWER_COUNT * 3), 3);
  const portraitPosAttr = new THREE.InstancedBufferAttribute(new Float32Array(FLOWER_COUNT * 3), 3);
  const colorAttr = new THREE.InstancedBufferAttribute(new Float32Array(FLOWER_COUNT * 3), 3);
  const metaAttr = new THREE.InstancedBufferAttribute(new Float32Array(FLOWER_COUNT * 4), 4);
  const sparkleAttr = new THREE.InstancedBufferAttribute(new Float32Array(FLOWER_COUNT), 1);

  flowerGeo.setAttribute('aGardenPos', gardenPosAttr);
  flowerGeo.setAttribute('aPortraitPos', portraitPosAttr);
  flowerGeo.setAttribute('aColor', colorAttr);
  flowerGeo.setAttribute('aMeta', metaAttr);
  flowerGeo.setAttribute('aSparkle', sparkleAttr);

  const flowerMat = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: microFlowerAtlas },
      uTime: { value: 0 },
      uVortexLift: { value: 0 },
      uPortraitForm: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aGardenPos;
      attribute vec3 aPortraitPos;
      attribute vec3 aColor;
      attribute vec4 aMeta;
      attribute float aSparkle;

      uniform float uTime;
      uniform float uVortexLift;
      uniform float uPortraitForm;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSparkle;

      float easeInOutCubic(float t) {
        t = clamp(t, 0.0, 1.0);
        return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
      }

      void main() {
        float size = aMeta.x;
        float spriteIdx = aMeta.y;
        float seed = aMeta.z;
        float radialNorm = aMeta.w;

        float col = mod(spriteIdx, 4.0);
        float row = floor(spriteIdx / 4.0);
        vUv = vec2(col * 0.25, 1.0 - (row + 1.0) * 0.25) + uv * 0.25;

        float tLift = easeInOutCubic(clamp((uVortexLift - seed * 0.18) / 0.82, 0.0, 1.0));
        float cycloneSwirl = tLift * (7.4 + seed * 5.2);
        float funnel = mix(1.0, 0.42 + 0.58 * seed, sin(tLift * 3.14159265));
        float cs = cos(cycloneSwirl);
        float sn = sin(cycloneSwirl);

        vec3 vortexPos = vec3(
          (aGardenPos.x * cs - aGardenPos.z * sn) * funnel,
          aGardenPos.y + pow(tLift, 0.85) * (6.2 + seed * 3.4),
          (aGardenPos.x * sn + aGardenPos.z * cs) * funnel
        );

        float tForm = easeInOutCubic(clamp((uPortraitForm - seed * 0.28) / 0.72, 0.0, 1.0));
        float midSwirl = sin(tForm * 3.14159265) * (2.6 + seed * 2.4) * (1.0 - tForm * 0.4);
        float mcs = cos(midSwirl);
        float msn = sin(midSwirl);

        vec3 targetPos = aPortraitPos;
        float wave = sin(uTime * 1.45 + targetPos.x * 1.15 + targetPos.y * 0.9) * 0.038 * tForm;
        targetPos.z += wave;
        float outerDrift = smoothstep(0.85, 1.35, radialNorm) * tForm;
        targetPos.x += sin(uTime * 0.9 + seed * 14.0) * 0.09 * outerDrift;
        targetPos.y += cos(uTime * 0.8 + seed * 11.0) * 0.09 * outerDrift;

        vec3 blended = mix(vortexPos, targetPos, tForm);
        vec3 pos = vec3(
          blended.x * mcs - blended.z * msn,
          blended.y,
          blended.x * msn + blended.z * mcs
        );

        float rotAng = seed * 6.2831 + uTime * (1.8 - 1.55 * tForm) * (seed - 0.5);
        float rc = cos(rotAng);
        float rs = sin(rotAng);
        vec2 local2D = vec2(
          position.x * rc - position.y * rs,
          position.x * rs + position.y * rc
        ) * size * (1.0 + 0.45 * (1.0 - tForm));

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = pos + camRight * local2D.x + camUp * local2D.y;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);

        // Diamond prism glint + subtle iridescent prismatic refraction across crystal edges
        float glint = pow(0.5 + 0.5 * sin(uTime * 4.4 + seed * 52.0 + pos.x * 2.0 + pos.y * 1.6), 10.0);
        float shimmer = 0.95 + 0.08 * sin(uTime * 2.8 + seed * 24.0);
        vAlpha = smoothstep(0.02, 0.22, tLift);
        vColor = aColor * shimmer;
        vSparkle = glint * (aSparkle + 0.32 * (1.0 - tForm));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSparkle;

      void main() {
        vec4 tex = texture2D(uAtlas, vUv);
        float a = tex.a * vAlpha;
        if (a < 0.04) discard;
        float lumTex = dot(tex.rgb, vec3(0.333));
        float crystalFacet = smoothstep(0.82, 0.99, lumTex);
        // Prismatic crystal highlight + diamond center sparkle
        vec3 prismTint = vec3(1.0, 0.96, 1.0) * (crystalFacet * 0.16);
        vec3 col = tex.rgb * vColor * (1.0 + crystalFacet * 0.18) + prismTint * vSparkle + vec3(1.0, 0.94, 0.98) * (vSparkle * 1.15 * crystalFacet);
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });

  const flowerMesh = new THREE.Mesh(flowerGeo, flowerMat);
  flowerMesh.frustumCulled = false;
  group.add(flowerMesh);

  let currentBlurTex = null;

  function setPortraitImage(img) {
    const sampled = samplePortraitFlowers(img);
    gardenPosAttr.array.set(sampled.aGardenPos);
    portraitPosAttr.array.set(sampled.aPortraitPos);
    colorAttr.array.set(sampled.aColor);
    metaAttr.array.set(sampled.aMeta);
    sparkleAttr.array.set(sampled.aSparkle);

    gardenPosAttr.needsUpdate = true;
    portraitPosAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
    metaAttr.needsUpdate = true;
    sparkleAttr.needsUpdate = true;

    const { canvas } = drawCroppedSquare(img, 300, true);
    const blurTex = new THREE.CanvasTexture(canvas);
    blurTex.colorSpace = THREE.SRGBColorSpace;
    blurTex.minFilter = THREE.LinearFilter;
    blurTex.magFilter = THREE.LinearFilter;
    blurTex.needsUpdate = true;

    if (currentBlurTex) currentBlurTex.dispose();
    currentBlurTex = blurTex;
    underMat.uniforms.uBlurTex.value = blurTex;
  }

  return { group, flowerMat, underMat, backdropMat, setPortraitImage };
}
