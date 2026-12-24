import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  buildFlowerAtlas,
  buildMicroFlowerAtlas,
  buildButterflyWingTexture,
  buildGrassTexture,
  buildGlowTexture,
} from './textures.js';
import {
  createSkyAndMoon,
  createHeartGarden,
  createButterflies,
  createCrystalStardust,
  createSnowfall,
} from './gardenScene.js';
import { createPortraitSystem } from './portraitSystem.js';
import { evaluateChoreography } from './choreography.js';

const canvas = document.getElementById('garden-canvas');
const introCaptionEl = document.getElementById('caption-intro');
const finalCaptionEl = document.getElementById('caption-final');
const messageCaptionEl = document.getElementById('caption-message');
const controlsBarEl = document.getElementById('controls-bar');
const replayBtnEl = document.getElementById('replay-btn');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.setClearColor(0x02030e, 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02030e);
scene.fog = new THREE.FogExp2(0x030516, 0.015);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 22.5, 8.7);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.0;
controls.maxDistance = 32.0;

// Procedural textures
const flowerAtlas = buildFlowerAtlas();
const microFlowerAtlas = buildMicroFlowerAtlas();
const wingTex = buildButterflyWingTexture();
const grassTex = buildGrassTexture();
const glowTex = buildGlowTexture();

// Scene layers
const sky = createSkyAndMoon(glowTex);
scene.add(sky.group);

const garden = createHeartGarden(flowerAtlas, grassTex);
scene.add(garden.group);

const butterflies = createButterflies(wingTex);
scene.add(butterflies.mesh);

const stardust = createCrystalStardust(glowTex);
scene.add(stardust.points);

const snowfall = createSnowfall(glowTex);
scene.add(snowfall.points);

const portrait = createPortraitSystem(microFlowerAtlas, glowTex);
scene.add(portrait.group);

// Luminous crystal bloom post-processing
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.24,
  0.44,
  0.72
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

let userControlled = false;
controls.addEventListener('start', () => {
  userControlled = true;
});

let startTime = performance.now();
let started = false;
let lastIntroVisible = true;
let lastMidVisible = false;
let lastPersonalVisible = false;
let lastControlsVisible = false;

function replayAnimation() {
  startTime = performance.now();
  userControlled = false;
  lastIntroVisible = true;
  lastMidVisible = false;
  lastPersonalVisible = false;
  lastControlsVisible = false;
  introCaptionEl.classList.add('is-visible');
  finalCaptionEl.classList.remove('is-visible');
  messageCaptionEl.classList.remove('is-visible');
  controlsBarEl.classList.remove('is-visible');
}

replayBtnEl.addEventListener('click', replayAnimation);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'KeyR') {
    e.preventDefault();
    replayAnimation();
  }
});

canvas.addEventListener('dblclick', replayAnimation);

function loadImageFromSrc(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
}
window.addEventListener('resize', onResize);

const desiredPos = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
let lastNow = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  if (!started) return;

  const dt = Math.min(0.1, Math.max(0.001, (now - lastNow) * 0.001));
  lastNow = now;

  const elapsed = (now - startTime) * 0.001;
  const state = evaluateChoreography(elapsed, camera.aspect, desiredPos, desiredTarget);

  sky.starMat.uniforms.uTime.value = elapsed;
  garden.flowerMat.uniforms.uTime.value = elapsed;
  garden.flowerMat.uniforms.uGardenFade.value = state.gardenFade;
  garden.grassMat.uniforms.uTime.value = elapsed;
  garden.grassMat.uniforms.uGardenFade.value = state.gardenFade;

  butterflies.material.uniforms.uTime.value = elapsed;
  butterflies.material.uniforms.uVortexLift.value = state.vortexLift;
  butterflies.material.uniforms.uPortraitForm.value = state.portraitForm;

  stardust.mat.uniforms.uTime.value = elapsed;
  stardust.mat.uniforms.uVortexLift.value = state.vortexLift;

  snowfall.mat.uniforms.uTime.value = elapsed;
  snowfall.mat.uniforms.uSnowFade.value = state.snowFade;

  portrait.flowerMat.uniforms.uTime.value = elapsed;
  portrait.flowerMat.uniforms.uVortexLift.value = state.vortexLift;
  portrait.flowerMat.uniforms.uPortraitForm.value = state.portraitForm;
  portrait.underMat.uniforms.uTime.value = elapsed;
  portrait.underMat.uniforms.uPortraitForm.value = state.portraitForm;
  portrait.backdropMat.uniforms.uPortraitForm.value = state.portraitForm;

  if (state.showIntroCaption !== lastIntroVisible) {
    introCaptionEl.classList.toggle('is-visible', state.showIntroCaption);
    lastIntroVisible = state.showIntroCaption;
  }
  if (state.showMidCaption !== lastMidVisible) {
    finalCaptionEl.classList.toggle('is-visible', state.showMidCaption);
    lastMidVisible = state.showMidCaption;
  }
  if (state.showPersonalMessage !== lastPersonalVisible) {
    messageCaptionEl.classList.toggle('is-visible', state.showPersonalMessage);
    lastPersonalVisible = state.showPersonalMessage;
  }
  if (state.showControls !== lastControlsVisible) {
    controlsBarEl.classList.toggle('is-visible', state.showControls);
    lastControlsVisible = state.showControls;
  }

  if (!userControlled) {
    const blend = 1.0 - Math.exp(-7.5 * dt);
    camera.position.lerp(desiredPos, blend);
    controls.target.lerp(desiredTarget, blend);
    camera.lookAt(controls.target);
  } else {
    controls.update();
  }

  composer.render();
}

// Initialize segmented cutout portrait and start loop cleanly
loadImageFromSrc('./her.png').then((img) => {
  portrait.setPortraitImage(img);
  startTime = performance.now();
  lastNow = startTime;
  started = true;
  requestAnimationFrame(animate);
});
