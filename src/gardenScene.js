import * as THREE from 'three';

function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Parametric heart curve point mapped onto XZ ground plane */
function heartPoint(t, scale = 0.42) {
  const s = Math.sin(t);
  const x = 16 * s * s * s;
  const z = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
  return { x: x * scale, z: z * scale };
}

export function createSkyAndMoon(glowTex) {
  const group = new THREE.Group();
  const rng = mulberry32(12252026);

  // 1. 4,000 twinkling stars across night sky dome
  const starCount = 4000;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starMeta = new Float32Array(starCount * 3); // size, phase, speed
  const tmpCol = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(1 - rng() * 0.92); // upper hemisphere down past horizon
    const rad = 32 + rng() * 36;
    starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = rad * Math.cos(phi) - 2.0;
    starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta) - 6.0;

    const tint = rng();
    if (tint < 0.65) tmpCol.setHex(0xfff7ff);
    else if (tint < 0.85) tmpCol.setHex(0xfbcfe8);
    else tmpCol.setHex(0xbae6fd);
    starCol[i * 3] = tmpCol.r;
    starCol[i * 3 + 1] = tmpCol.g;
    starCol[i * 3 + 2] = tmpCol.b;

    starMeta[i * 3] = 0.25 + Math.pow(rng(), 2.2) * 0.95;
    starMeta[i * 3 + 1] = rng() * Math.PI * 2;
    starMeta[i * 3 + 2] = 1.2 + rng() * 3.0;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aMeta', new THREE.BufferAttribute(starMeta, 3));

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTex: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec3 aMeta;
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        float twinkle = 0.52 + 0.48 * sin(uTime * aMeta.z + aMeta.y);
        gl_PointSize = clamp((aMeta.x * 260.0) / max(1.0, -mvPos.z), 1.5, 18.0);
        vColor = aColor;
        vAlpha = twinkle;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uTex, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // 2. Luminous Full Moon + atmospheric halo high in the night sky
  const moonDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xfff8f2,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  moonDisc.position.set(5.2, 13.8, -26.0);
  moonDisc.scale.set(5.4, 5.4, 1);
  group.add(moonDisc);

  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xc4b5fd,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  moonHalo.position.copy(moonDisc.position);
  moonHalo.scale.set(13.5, 13.5, 1);
  group.add(moonHalo);

  return { group, starMat, moonDisc, moonHalo };
}

export function createHeartGarden(flowerAtlas, grassTex) {
  const rng = mulberry32(987654);

  // 4,600 vibrant flowers: heart border white daisies + interior heart mix + lush surrounding meadow
  const flowerCount = 4600;
  const fPos = new Float32Array(flowerCount * 3);
  const fMeta = new Float32Array(flowerCount * 4); // spriteIdx, size, seed, isHeart
  const fTint = new Float32Array(flowerCount * 3);

  const tmpColor = new THREE.Color();

  for (let i = 0; i < flowerCount; i++) {
    let x, y, z, spriteIdx, size, isHeart;

    if (i < 900) {
      // Crisp white daisy outline forming the glowing heart shape
      const t = (i / 900) * Math.PI * 2 + (rng() - 0.5) * 0.03;
      const jitter = 0.96 + rng() * 0.09;
      const pt = heartPoint(t, 0.44 * jitter);
      x = pt.x + (rng() - 0.5) * 0.35;
      z = pt.z + (rng() - 0.5) * 0.35;
      y = 0.14 + rng() * 0.28;
      spriteIdx = Math.floor(rng() * 4); // Row 0 white daisies
      size = 0.72 + rng() * 0.42;
      isHeart = 1.0;
      tmpColor.setHSL(0.12, 0.08, 0.95 + rng() * 0.05);
    } else if (i < 2900) {
      // Dense colorful blossoms packed inside the heart
      const t = rng() * Math.PI * 2;
      const fillR = Math.pow(rng(), 0.56) * 0.93;
      const pt = heartPoint(t, 0.43 * fillR);
      x = pt.x + (rng() - 0.5) * 0.32;
      z = pt.z + (rng() - 0.5) * 0.32;
      y = 0.08 + rng() * 0.36;
      spriteIdx = 4 + Math.floor(rng() * 12); // Roses, peonies, violet, blue, marigold
      if (rng() < 0.18) spriteIdx = Math.floor(rng() * 4);
      size = 0.58 + rng() * 0.56;
      isHeart = 1.0;
      tmpColor.setHSL(rng() * 0.1 + 0.95, 0.15 + rng() * 0.15, 0.92);
    } else {
      // Surrounding starry flower meadow (includes close-up daisies & golden roses along spiral path)
      const angle = rng() * Math.PI * 2;
      const rad = 5.4 + Math.pow(rng(), 0.65) * 23.0;
      x = Math.cos(angle) * rad;
      z = Math.sin(angle) * rad;
      // Extra lush hero daisies & golden roses near camera descent zone
      const nearLanding = Math.hypot(x - 0.5, z - 0.5) < 4.5;
      y = 0.05 + rng() * (nearLanding ? 0.44 : 0.28);
      if (nearLanding && rng() < 0.52) {
        spriteIdx = rng() < 0.7 ? Math.floor(rng() * 4) : 4 + Math.floor(rng() * 4);
        size = 0.78 + rng() * 0.62;
      } else {
        spriteIdx = Math.floor(rng() * 16);
        size = 0.62 + rng() * 0.58;
      }
      isHeart = 0.0;
      tmpColor.setRGB(1.0, 0.98, 1.0);
    }

    fPos[i * 3] = x;
    fPos[i * 3 + 1] = y;
    fPos[i * 3 + 2] = z;

    fMeta[i * 4] = spriteIdx;
    fMeta[i * 4 + 1] = size;
    fMeta[i * 4 + 2] = rng();
    fMeta[i * 4 + 3] = isHeart;

    fTint[i * 3] = tmpColor.r;
    fTint[i * 3 + 1] = tmpColor.g;
    fTint[i * 3 + 2] = tmpColor.b;
  }

  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const flowerGeo = new THREE.InstancedBufferGeometry();
  flowerGeo.index = baseQuad.index;
  flowerGeo.attributes.position = baseQuad.attributes.position;
  flowerGeo.attributes.uv = baseQuad.attributes.uv;
  flowerGeo.instanceCount = flowerCount;

  flowerGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(fPos, 3));
  flowerGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(fMeta, 4));
  flowerGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(fTint, 3));

  const flowerMat = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: flowerAtlas },
      uTime: { value: 0 },
      uGardenFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aMeta;
      attribute vec3 aTint;

      uniform float uTime;
      uniform float uGardenFade;

      varying vec2 vUv;
      varying float vGlow;
      varying vec3 vTint;

      void main() {
        float spriteIdx = aMeta.x;
        float size = aMeta.y;
        float seed = aMeta.z;

        // 4x4 grid lookup
        float col = mod(spriteIdx, 4.0);
        float row = floor(spriteIdx / 4.0);
        vec2 cellSize = vec2(0.25, 0.25);
        vec2 cellOffset = vec2(col * 0.25, 1.0 - (row + 1.0) * 0.25);
        vUv = cellOffset + uv * cellSize;

        // Gentle wind sway + outward beat ripple
        float distFromCenter = length(aOffset.xz);
        float ripple = sin(distFromCenter * 1.15 - uTime * 3.4) * 0.5 + 0.5;
        float sway = sin(uTime * 1.6 + seed * 18.0 + aOffset.x * 0.4) * 0.08;

        vec3 center = aOffset;
        center.y += ripple * 0.07 * (0.4 + 0.6 * aMeta.w);
        center.x += sway;

        // Extract camera right & up vectors for semi-billboard orientation
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        // Blend slightly toward world Z/Y so high aerial view keeps lush broad flower faces
        vec3 worldUp = normalize(mix(camUp, vec3(0.0, 0.35, -0.94), 0.28));

        vec3 worldPos = center + camRight * (position.x * size) + worldUp * (position.y * size);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);

        float flicker = 0.78 + 0.42 * sin(uTime * (3.6 + seed * 5.5) + seed * 24.0);
        float glint = pow(max(0.0, sin(uTime * (2.2 + seed * 3.0) + seed * 31.0)), 8.0) * 0.65;
        vGlow = ((0.92 + 0.35 * ripple) * flicker + glint) * uGardenFade;
        vTint = aTint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec2 vUv;
      varying float vGlow;
      varying vec3 vTint;

      void main() {
        vec4 tex = texture2D(uAtlas, vUv);
        float alpha = tex.a * smoothstep(0.02, 0.25, vGlow);
        if (alpha < 0.08) discard;
        // Crystalline specular boost on bright petal edges
        float crystalEdge = smoothstep(0.62, 0.98, dot(tex.rgb, vec3(0.333)));
        vec3 col = tex.rgb * vTint * (0.86 + 0.42 * vGlow + crystalEdge * 0.34);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const flowerMesh = new THREE.Mesh(flowerGeo, flowerMat);
  flowerMesh.frustumCulled = false;

  // 2,200 lush emerald grass tufts across the meadow floor
  const grassCount = 2200;
  const gPos = new Float32Array(grassCount * 3);
  const gMeta = new Float32Array(grassCount * 3);
  for (let i = 0; i < grassCount; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.58) * 26.0;
    gPos[i * 3] = Math.cos(ang) * rad;
    gPos[i * 3 + 1] = 0.16;
    gPos[i * 3 + 2] = Math.sin(ang) * rad;
    gMeta[i * 3] = 0.38 + rng() * 0.45;
    gMeta[i * 3 + 1] = rng() * Math.PI;
    gMeta[i * 3 + 2] = rng();
  }

  const grassGeo = new THREE.InstancedBufferGeometry();
  grassGeo.index = baseQuad.index;
  grassGeo.attributes.position = baseQuad.attributes.position;
  grassGeo.attributes.uv = baseQuad.attributes.uv;
  grassGeo.instanceCount = grassCount;
  grassGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(gPos, 3));
  grassGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(gMeta, 3));

  const grassMat = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: grassTex },
      uTime: { value: 0 },
      uGardenFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uGardenFade;
      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        vUv = uv;
        float size = aMeta.x;
        float yaw = aMeta.y;
        float seed = aMeta.z;

        float sway = sin(uTime * 1.9 + seed * 20.0) * 0.12 * uv.y;
        vec3 local = vec3(position.x * size + sway, (position.y + 0.5) * size * 0.85, 0.0);
        float c = cos(yaw);
        float s = sin(yaw);
        vec3 rot = vec3(local.x * c - local.z * s, local.y, local.x * s + local.z * c);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(aOffset + rot, 1.0);
        vAlpha = uGardenFade;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uTex, vUv);
        if (tex.a * vAlpha < 0.15) discard;
        gl_FragColor = vec4(tex.rgb, tex.a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.frustumCulled = false;

  const group = new THREE.Group();
  group.add(grassMesh);
  group.add(flowerMesh);

  return { group, flowerMat, grassMat };
}

/**
 * Creates 140 glowing 3D flapping-wing butterflies that hover over the garden,
 * spiral upward into a moonlit vortex, and gently frame her floating portrait.
 */
export function createButterflies(wingTex) {
  const rng = mulberry32(777333);
  const count = 135;

  // Build 2 hinged wing quads in local geometry: left wing (x <= 0) and right wing (x >= 0)
  // v=1 maps to top (-z) so forewings orient right-side-up when pitched toward camera
  const positions = new Float32Array([
    0, 0, -0.5,  1, 0, -0.5,  1, 0, 0.5,  0, 0, 0.5,
    0, 0, -0.5, -1, 0, -0.5, -1, 0, 0.5,  0, 0, 0.5,
  ]);
  const uvs = new Float32Array([
    0, 1,  1, 1,  1, 0,  0, 0,
    0, 1,  1, 1,  1, 0,  0, 0,
  ]);
  const sides = new Float32Array([
    1, 1, 1, 1,
    -1, -1, -1, -1,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
  ];

  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
  geo.instanceCount = count;

  const aGardenPos = new Float32Array(count * 3);
  const aPortraitPos = new Float32Array(count * 3);
  const aColor = new Float32Array(count * 3);
  const aMeta = new Float32Array(count * 4); // size, flapSpeed, orbitPhase, seed

  const palette = [
    0x38bdf8, // electric cyan-blue
    0xf43f8e, // luminous rose magenta
    0xc084fc, // crystal violet
    0x2dd4bf, // iridescent teal-emerald
    0xfbbf24, // golden amber
    0xfff1f2, // opalescent pearl
    0xf472b6, // hot pink
  ];
  const tmpCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = 0.8 + Math.pow(rng(), 0.72) * 9.5;
    aGardenPos[i * 3] = Math.cos(ang) * rad;
    aGardenPos[i * 3 + 1] = 0.65 + rng() * 3.6;
    aGardenPos[i * 3 + 2] = Math.sin(ang) * rad;

    const pAng = rng() * Math.PI * 2;
    const ringR = 2.65 + rng() * 2.35;
    aPortraitPos[i * 3] = Math.cos(pAng) * ringR * 1.15;
    aPortraitPos[i * 3 + 1] = 6.52 + Math.sin(pAng) * ringR * 1.10;
    aPortraitPos[i * 3 + 2] = (rng() - 0.5) * 1.8 - 0.10;

    const colHex = palette[Math.floor(rng() * palette.length)];
    tmpCol.setHex(colHex);
    aColor[i * 3] = tmpCol.r;
    aColor[i * 3 + 1] = tmpCol.g;
    aColor[i * 3 + 2] = tmpCol.b;

    // Include a few dramatic foreground hero butterflies in garden/vortex phase
    const heroScale = i < 18 ? 0.28 + rng() * 0.14 : 0.14 + rng() * 0.15;
    aMeta[i * 4] = heroScale;
    aMeta[i * 4 + 1] = 8.8 + rng() * 7.5;
    aMeta[i * 4 + 2] = rng() * Math.PI * 2;
    aMeta[i * 4 + 3] = rng();
  }

  geo.setAttribute('aGardenPos', new THREE.InstancedBufferAttribute(aGardenPos, 3));
  geo.setAttribute('aPortraitPos', new THREE.InstancedBufferAttribute(aPortraitPos, 3));
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(aColor, 3));
  geo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: wingTex },
      uTime: { value: 0 },
      uVortexLift: { value: 0 },
      uPortraitForm: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSide;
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
      varying float vPhase;

      void main() {
        vUv = uv;
        float size = aMeta.x * mix(1.55, 0.92, uPortraitForm);
        float flapSpeed = aMeta.y;
        float phase = aMeta.z;
        float seed = aMeta.w;
        vPhase = phase;

        // Expressive 3D butterfly wing beat
        float flap = sin(uTime * flapSpeed + phase) * 0.95 + 0.18;
        float yFlap = abs(position.x) * sin(flap) * size * 0.85;
        float xFlap = position.x * cos(flap) * size;
        vec3 wingLocal = vec3(xFlap, yFlap, position.z * size);

        vec3 gPos = aGardenPos;
        gPos.x += sin(uTime * (0.75 + seed * 0.5) + phase) * 1.1;
        gPos.y += sin(uTime * (1.25 + seed * 0.6) + phase * 1.4) * 0.55;
        gPos.z += cos(uTime * (0.65 + seed * 0.5) + phase) * 1.1;

        // Dramatic upward cyclone climb during vortex phase
        float liftSmooth = smoothstep(0.0, 1.0, uVortexLift);
        float spiralAngle = liftSmooth * (5.2 + seed * 3.5) + phase;
        float cs = cos(spiralAngle);
        float sn = sin(spiralAngle);
        float climbY = liftSmooth * (5.6 + seed * 3.8);
        vec3 vPos = vec3(
          (gPos.x * cs - gPos.z * sn) * (1.0 - 0.35 * sin(liftSmooth * 3.14159)),
          gPos.y + climbY,
          (gPos.x * sn + gPos.z * cs) * (1.0 - 0.35 * sin(liftSmooth * 3.14159))
        );

        vec3 pPos = aPortraitPos;
        float orbitAng = uTime * (0.20 + seed * 0.16) + phase;
        pPos.x += sin(orbitAng) * 0.54;
        pPos.y += cos(orbitAng * 1.3) * 0.42;
        pPos.z += sin(orbitAng * 0.9) * 0.38;

        vec3 basePos = mix(vPos, pPos, uPortraitForm);

        float tilt = mix(0.45, 1.08, uPortraitForm);
        float ct = cos(tilt);
        float st = sin(tilt);
        vec3 tilted = vec3(
          wingLocal.x,
          wingLocal.y * ct - wingLocal.z * st,
          wingLocal.y * st + wingLocal.z * ct
        );

        float yaw = sin(uTime * 0.9 + phase) * 0.72 * (1.0 - 0.45 * uPortraitForm);
        float cy = cos(yaw);
        float sy = sin(yaw);
        vec3 finalWing = vec3(
          tilted.x * cy - tilted.z * sy,
          tilted.y,
          tilted.x * sy + tilted.z * cy
        );

        gl_Position = projectionMatrix * modelViewMatrix * vec4(basePos + finalWing, 1.0);
        // HDR wing glow: stained-glass interior + bright golden rim pops cleanly into bloom pass
        vColor = aColor * (1.28 + 0.38 * sin(uTime * 3.4 + phase));
        vAlpha = 0.92;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vPhase;

      void main() {
        vec4 tex = texture2D(uTex, vUv);
        float a = tex.a * vAlpha;
        if (a < 0.04) discard;
        // Preserve dark stained-glass veins while boosting luminous wing rims & crystal spots
        float lum = dot(tex.rgb, vec3(0.333));
        float rimGlow = smoothstep(0.55, 0.96, lum);
        vec3 iridescent = mix(tex.rgb * vColor * 0.95, tex.rgb * (vColor + vec3(0.55, 0.45, 0.25)) * 1.45, rimGlow);
        gl_FragColor = vec4(iridescent, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return { mesh, material };
}

/**
 * Creates 2,400 rising crystal stardust sparkles that stream upward in the vortex
 * and drift continuously around the floating floral portrait.
 */
export function createCrystalStardust(glowTex) {
  const rng = mulberry32(445566);
  const count = 2400;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4); // size, speed, phase, seed

  const palette = [0xffffff, 0xfbcfe8, 0xfde68a, 0xbae6fd, 0xe9d5ff];
  const tmpCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.65) * 9.5;
    pos[i * 3] = Math.cos(ang) * rad;
    pos[i * 3 + 1] = rng() * 14.0;
    pos[i * 3 + 2] = Math.sin(ang) * rad;

    tmpCol.setHex(palette[Math.floor(rng() * palette.length)]);
    col[i * 3] = tmpCol.r;
    col[i * 3 + 1] = tmpCol.g;
    col[i * 3 + 2] = tmpCol.b;

    meta[i * 4] = 0.25 + Math.pow(rng(), 1.8) * 0.75;
    meta[i * 4 + 1] = 0.65 + rng() * 1.45;
    meta[i * 4 + 2] = rng() * Math.PI * 2;
    meta[i * 4 + 3] = rng();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVortexLift: { value: 0 },
      uTex: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uVortexLift;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float size = aMeta.x;
        float speed = aMeta.y;
        float phase = aMeta.z;
        float seed = aMeta.w;

        // Continuous upward stream accelerating during vortex lift
        float riseSpeed = speed * (0.45 + 2.6 * sin(uVortexLift * 3.14159));
        float yWrap = mod(position.y + uTime * speed * 0.85 + uVortexLift * 7.5, 14.0);
        float swirl = (uTime * 0.32 + uVortexLift * 4.5) * (0.5 + seed * 0.6) + phase;
        float r = length(position.xz) * (1.0 - 0.35 * sin(uVortexLift * 3.14159));

        vec3 p = vec3(
          cos(swirl) * r,
          yWrap,
          sin(swirl) * r
        );

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((size * 220.0) / max(1.0, -mvPos.z), 1.5, 20.0);

        float centerDist = length(p.xy - vec2(0.0, 6.58));
        float faceClear = smoothstep(2.15, 3.65, centerDist);
        float twinkle = 0.45 + 0.55 * sin(uTime * 4.2 + phase * 3.0);
        float yEdge = smoothstep(0.0, 1.8, yWrap) * (1.0 - smoothstep(11.5, 14.0, yWrap));
        vColor = aColor * (1.15 + 0.45 * riseSpeed * 0.2);
        vAlpha = twinkle * yEdge * mix(1.0, faceClear, smoothstep(0.4, 0.9, uVortexLift)) * 0.85;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uTex, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, mat };
}

/**
 * Creates 1,800 gentle winter snowflakes falling across the night sky for the Christmas finale.
 */
export function createSnowfall(glowTex) {
  const rng = mulberry32(25122026);
  const count = 1800;
  const pos = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4); // size, fallSpeed, swayPhase, seed

  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rng() - 0.5) * 24.0;
    pos[i * 3 + 1] = rng() * 16.0 - 1.0;
    pos[i * 3 + 2] = (rng() - 0.5) * 14.0;

    meta[i * 4] = 0.22 + Math.pow(rng(), 1.6) * 0.72;
    meta[i * 4 + 1] = 0.55 + rng() * 0.95;
    meta[i * 4 + 2] = rng() * Math.PI * 2;
    meta[i * 4 + 3] = rng();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSnowFade: { value: 0 },
      uTex: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uSnowFade;
      varying float vAlpha;

      void main() {
        float size = aMeta.x;
        float fallSpeed = aMeta.y;
        float swayPhase = aMeta.z;
        float seed = aMeta.w;

        // Gentle downward snowfall wrap across y in [-1, 15]
        float yRange = 16.0;
        float yPos = 15.0 - mod(15.0 - position.y + uTime * fallSpeed, yRange);
        float swayX = sin(uTime * (0.7 + seed * 0.6) + swayPhase) * (0.35 + seed * 0.35);
        float swayZ = cos(uTime * (0.5 + seed * 0.5) + swayPhase) * 0.25;

        vec3 p = vec3(position.x + swayX, yPos, position.z + swayZ);
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((size * 210.0) / max(1.0, -mvPos.z), 2.0, 22.0);

        // Keep snow completely clear of her face & eyes so features stay sharp
        float centerDist = length(p.xy - vec2(0.0, 6.58));
        float faceClear = smoothstep(2.25, 3.85, centerDist);
        float edgeFade = smoothstep(-1.0, 1.2, yPos) * (1.0 - smoothstep(12.5, 15.0, yPos));
        vAlpha = uSnowFade * faceClear * edgeFade * (0.58 + 0.38 * seed);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        vec4 tex = texture2D(uTex, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a < 0.02) discard;
        // Crisp cool icy-white winter snow tint
        gl_FragColor = vec4(vec3(0.94, 0.97, 1.0), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, mat };
}
