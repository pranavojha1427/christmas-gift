import * as THREE from 'three';

const FLOWER_COUNT = 26000;
const BASE_FILL_COUNT = 2600;
const CORE_COUNT = 24000;
const SAMPLE_SIZE = 360;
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
 * Draws an HTMLImageElement center-cropped into a square transparent canvas.
 */
function drawCroppedSquare(img, targetSize) {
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
  return { canvas, ctx };
}

/**
 * Samples 26,000 crystal flowers strictly across the segmented foreground cutout (alpha > 0)
 * plus a luminous floral halo around her silhouette.
 */
function samplePortraitFlowers(img) {
  const rng = mulberry32(20261225);
  const { ctx } = drawCroppedSquare(img, SAMPLE_SIZE);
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
  let totalWeight = 0;

  for (let y = 0; y < SAMPLE_SIZE; y++) {
    const ny = (y / (SAMPLE_SIZE - 1)) * 2 - 1;
    for (let x = 0; x < SAMPLE_SIZE; x++) {
      const nx = (x / (SAMPLE_SIZE - 1)) * 2 - 1;
      const idx = y * SAMPLE_SIZE + x;
      const a = alphaMap[idx];

      if (a < 0.08) {
        weights[idx] = 0;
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

      // Boost density over eyes, brows, nose & smile (centered slightly upper-right on her portrait)
      const faceCore = Math.exp(-((nx - 0.04) * (nx - 0.04) * 5.0 + (ny + 0.14) * (ny + 0.14) * 4.2));
      const w = (0.24 + edge * 2.3 + faceCore * 2.2 + luma[idx] * 0.45) * a;
      weights[idx] = w;
      totalWeight += w;
    }
  }

  const cdf = new Float32Array(totalPx);
  let acc = 0;
  for (let i = 0; i < totalPx; i++) {
    acc += weights[i] / Math.max(1e-6, totalWeight);
    cdf[i] = acc;
  }

  function pickPixelIndex() {
    const r = rng();
    let lo = 0;
    let hi = totalPx - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  const hairPalette = [
    new THREE.Color(0xe11d74), // rich rose magenta
    new THREE.Color(0xf43f8e), // vibrant hot pink
    new THREE.Color(0xa855f7), // royal violet
    new THREE.Color(0xf59e0b), // warm marigold gold
    new THREE.Color(0xfb7185), // coral rose
    new THREE.Color(0x6366f1), // twilight sapphire-indigo
  ];
  const haloPalette = [
    new THREE.Color(0xf43f8e),
    new THREE.Color(0xa855f7),
    new THREE.Color(0xfbbf24),
    new THREE.Color(0xf472b6),
    new THREE.Color(0x60a5fa),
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
      const pxIdx = pickPixelIndex();
      const px = pxIdx % SAMPLE_SIZE;
      const py = Math.floor(pxIdx / SAMPLE_SIZE);
      const u = px / (SAMPLE_SIZE - 1);
      const v = 1.0 - py / (SAMPLE_SIZE - 1);
      const nx = u * 2 - 1;
      const ny = (py / (SAMPLE_SIZE - 1)) * 2 - 1;

      const wx = (u - 0.5) * PORTRAIT_SIZE + (rng() - 0.5) * 0.015;
      const wy = PORTRAIT_CENTER_Y + (v - 0.5) * PORTRAIT_SIZE + (rng() - 0.5) * 0.015;

      const edge = edgeMap[pxIdx];
      const r = pixels[pxIdx * 4] / 255;
      const g = pixels[pxIdx * 4 + 1] / 255;
      const b = pixels[pxIdx * 4 + 2] / 255;
      const a = alphaMap[pxIdx];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      const ovalDist = Math.hypot((nx - 0.03) / 0.82, (ny + 0.05) / 0.92);
      // Protect inner face (eyes, brows, nose, cheeks, lips) and warm skin/neck strictly in true portrait colors
      const innerFaceDist = Math.hypot((nx - 0.05) / 0.35, (ny + 0.14) / 0.36);
      const isWarmSkin = (r - b > 0.065) && (lum > 0.30) && (ovalDist < 0.72);
      const faceKeep = Math.max(1.0 - smoothstepJS(0.76, 1.08, innerFaceDist), isWarmSkin ? 1.0 : 0.0);

      // Shiny mall-lit hair/shirt is cool & low-saturation (r - b < 0.06); turn all hair/shirt into lush jewel flowers
      const isHairOrShirt = (1.0 - faceKeep) * (1.0 - smoothstepJS(0.42, 0.62, lum));
      const outerEdgeMix = smoothstepJS(0.72, 0.98, ovalDist) * (1.0 - faceKeep);
      const floralTintMix = Math.min(1.0, Math.max(isHairOrShirt, outerEdgeMix)) * smoothstepJS(0.15, 0.55, a);

      const detailFactor = Math.min(1, edge * 1.65 + (lum < 0.32 ? 0.50 : 0.0));
      let flowerSize;
      let wz;

      if (isBaseUnderfill) {
        flowerSize = 0.092 + rng() * 0.038;
        wz = -0.16 + (rng() - 0.5) * 0.04;
      } else {
        const sizeSkin = (0.029 + (1.0 - detailFactor) * 0.018) * (0.86 + rng() * 0.28);
        const sizeHair = 0.052 + rng() * 0.035;
        flowerSize = THREE.MathUtils.lerp(sizeSkin, sizeHair, floralTintMix);
        wz =
          THREE.MathUtils.lerp(
            0.18 * (1.0 - Math.min(1.0, ovalDist)) + detailFactor * 0.09,
            -0.05,
            floralTintMix
          ) +
          (rng() - 0.5) * 0.04;
      }

      // Contrast & warmth calibration: deepen dark eyes/brows/lashes & keep bright sunlit skin warm peachy-rose (never blown-out white)
      const contrastPow = 1.28;
      const toneGain = isBaseUnderfill ? 0.78 : 0.86;
      const cr = Math.pow(r, contrastPow) * toneGain * 1.04;
      const cg = Math.pow(g, contrastPow) * toneGain * 0.90;
      const cb = Math.pow(b, contrastPow) * toneGain * 0.82;

      // Subtle rose warmth on lips & cheeks
      const isLipBand = (nx > -0.12 && nx < 0.22 && ny > -0.06 && ny < 0.14 && (r - b > 0.08));
      const lipBoost = isLipBand ? 0.06 : 0.0;

      const exactCrystal = new THREE.Color(
        Math.min(0.95, cr + lipBoost),
        Math.min(0.86, cg),
        Math.min(0.80, cb)
      );

      const waveSeed = Math.sin(nx * 4.2 + ny * 3.1) * 0.5 + 0.5;
      const pIdx = Math.min(
        hairPalette.length - 1,
        Math.floor((waveSeed * 0.60 + rng() * 0.40) * hairPalette.length)
      );
      const jewel = hairPalette[pIdx];
      const hairFloral = new THREE.Color()
        .copy(jewel)
        .multiplyScalar(0.55 + Math.min(0.38, lum) * 1.25);

      tmpCol.copy(exactCrystal).lerp(hairFloral, floralTintMix);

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
      };
    } else {
      // 2,000 drifting crystal blossoms framing the portrait silhouette
      const ang = rng() * Math.PI * 2;
      const rNorm = 0.90 + rng() * 0.50;
      const wx = Math.cos(ang) * (PORTRAIT_SIZE * 0.46 * rNorm);
      const wy = PORTRAIT_CENTER_Y + Math.sin(ang) * (PORTRAIT_SIZE * 0.50 * rNorm);
      const wz = -0.24 + (rng() - 0.5) * 0.45;

      const hCol = haloPalette[Math.floor(rng() * haloPalette.length)];
      items[i] = {
        gx,
        gy,
        gz,
        wx,
        wy,
        wz,
        r: hCol.r * (0.72 + rng() * 0.35),
        g: hCol.g * (0.72 + rng() * 0.35),
        b: hCol.b * (0.72 + rng() * 0.35),
        size: 0.056 + rng() * 0.052,
        spriteIdx: Math.floor(rng() * 16),
        seed: rng(),
        radial: 1.0 + rng() * 0.4,
      };
    }
  }

  items.sort((a, b) => a.wz - b.wz);

  const aGardenPos = new Float32Array(FLOWER_COUNT * 3);
  const aPortraitPos = new Float32Array(FLOWER_COUNT * 3);
  const aColor = new Float32Array(FLOWER_COUNT * 3);
  const aMeta = new Float32Array(FLOWER_COUNT * 4);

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
  }

  return { aGardenPos, aPortraitPos, aColor, aMeta };
}

export function createPortraitSystem(microFlowerAtlas) {
  const group = new THREE.Group();

  // 1. Soft 28x28 warm floral under-bed strictly masked to the foreground alpha cutout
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
        float fade = smoothstep(0.68, 1.0, uPortraitForm) * 0.60;
        if (fade < 0.01) discard;
        vec4 col = texture2D(uBlurTex, vUv);
        float a = col.a * fade;
        if (a < 0.02) discard;
        vec3 warm = col.rgb * vec3(0.92, 0.78, 0.74);
        gl_FragColor = vec4(warm, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const underMesh = new THREE.Mesh(underGeo, underMat);
  underMesh.position.set(0, PORTRAIT_CENTER_Y, -0.24);
  group.add(underMesh);

  // 2. 26,000 tiny crystal flowers rising in a swirling upward vortex -> portrait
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

  flowerGeo.setAttribute('aGardenPos', gardenPosAttr);
  flowerGeo.setAttribute('aPortraitPos', portraitPosAttr);
  flowerGeo.setAttribute('aColor', colorAttr);
  flowerGeo.setAttribute('aMeta', metaAttr);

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
        float wave = sin(uTime * 1.45 + targetPos.x * 1.15 + targetPos.y * 0.9 + seed * 3.0) * 0.044 * tForm;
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

        float glint = pow(0.5 + 0.5 * sin(uTime * 3.6 + seed * 38.0 + pos.x * 1.4), 8.0);
        float shimmer = 0.92 + 0.08 * sin(uTime * 2.6 + seed * 24.0);
        vAlpha = smoothstep(0.02, 0.22, tLift);
        vColor = aColor * shimmer;
        vSparkle = glint * (0.10 + 0.35 * (1.0 - tForm));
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
        if (a < 0.14) discard;
        float lumTex = dot(tex.rgb, vec3(0.333));
        float crystalEdge = smoothstep(0.84, 0.99, lumTex);
        vec3 col = tex.rgb * vColor * (1.0 + crystalEdge * 0.14) + vec3(1.0, 0.94, 0.98) * (vSparkle * crystalEdge);
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: true,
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

    gardenPosAttr.needsUpdate = true;
    portraitPosAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
    metaAttr.needsUpdate = true;

    const { canvas } = drawCroppedSquare(img, 28);
    const blurTex = new THREE.CanvasTexture(canvas);
    blurTex.colorSpace = THREE.SRGBColorSpace;
    blurTex.minFilter = THREE.LinearFilter;
    blurTex.magFilter = THREE.LinearFilter;
    blurTex.needsUpdate = true;

    if (currentBlurTex) currentBlurTex.dispose();
    currentBlurTex = blurTex;
    underMat.uniforms.uBlurTex.value = blurTex;
  }

  return { group, flowerMat, underMat, setPortraitImage };
}
