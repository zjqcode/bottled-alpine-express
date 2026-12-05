import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import './styles.css';
import { CAMERA_PRESETS } from './scene/constants.js';
import { createStudioEnvMap } from './textures/proceduralTextures.js';
import { createEnvironment } from './scene/createEnvironment.js';
import { createBottle } from './scene/createBottle.js';
import { createTerrainAndCutaway } from './scene/createTerrainAndCutaway.js';
import { createStationAndCableway } from './scene/createStationAndCableway.js';
import { createTrainAndTracks } from './scene/createTrainAndTracks.js';
import { createSnowAndAtmosphere } from './scene/createSnowAndAtmosphere.js';
import {
  playTrainWhistle,
  toggleMusicBox,
  startMusicBox,
  getMusicBoxState,
  setMusicStateListener,
} from './scene/audioEngine.js';

const canvas = document.getElementById('scene-canvas');

// 1. Renderer
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// 2. Scene & Studio PMREM Environment Map
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060b11);
scene.fog = new THREE.FogExp2(0x081018, 0.011);

const studioEnv = createStudioEnvMap(renderer);
scene.environment = studioEnv;

// 3. Camera & OrbitControls
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.2, 160);
camera.position.copy(CAMERA_PRESETS.overview.pos);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(CAMERA_PRESETS.overview.target);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 4.6;
controls.maxDistance = 28.0;
controls.minPolarAngle = 0.20;
controls.maxPolarAngle = Math.PI * 0.492;
controls.autoRotate = false;
controls.autoRotateSpeed = 0.55;
controls.update();

// 4. Moody Studio Fill & Rim Lighting Rig (complements Bottle Neck Key Lantern)
const hemiLight = new THREE.HemisphereLight(0x527a9e, 0x19120c, 0.36);
scene.add(hemiLight);

// Signature cool icy-teal studio rim from back-left
const rimDirLeft = new THREE.DirectionalLight(0x6cb4e8, 0.96);
rimDirLeft.position.set(-9, 8.5, -7);
scene.add(rimDirLeft);

// Subtle warm amber right-front bounce catching desk, map & right bottle curvature
const warmBounceRight = new THREE.DirectionalLight(0xd49b58, 0.46);
warmBounceRight.position.set(8.5, 4.2, 6.2);
scene.add(warmBounceRight);

// 5. Build Scene Modules
const envCtrl = createEnvironment(scene);
const bottleCtrl = createBottle(scene);
const terrainCtrl = createTerrainAndCutaway(scene);
const stationCtrl = createStationAndCableway(scene);
const trainCtrl = createTrainAndTracks(scene);
const snowCtrl = createSnowAndAtmosphere(scene, stationCtrl.chimneyWorldTip);

// 6. Post-Processing Pipeline (selective golden bloom without blowing out snow)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.40,
  0.55,
  0.84
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// 7. Camera Preset & Interactive State
let activePreset = 'overview';
let transitioning = false;
const goalCamPos = CAMERA_PRESETS.overview.pos.clone();
const goalTarget = CAMERA_PRESETS.overview.target.clone();

function selectPreset(name) {
  activePreset = name;
  document.querySelectorAll('.presets .dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === name);
  });

  if (name !== 'train') {
    const p = CAMERA_PRESETS[name];
    if (p) {
      goalCamPos.copy(p.pos);
      goalTarget.copy(p.target);
      transitioning = true;
    }
  } else {
    transitioning = true;
  }
}

controls.addEventListener('start', () => {
  // User manually grabbed camera: pause preset transition & train tracking
  transitioning = false;
  if (activePreset === 'train') {
    activePreset = 'custom';
    document.querySelectorAll('.presets .dock-btn').forEach((b) => b.classList.remove('active'));
  }
});

// Wire UI Buttons
document.querySelectorAll('.presets .dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectPreset(btn.dataset.preset);
  });
});

const btnAutoRotate = document.getElementById('btn-autorotate');
btnAutoRotate.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnAutoRotate.classList.toggle('active', controls.autoRotate);
});

const btnSnow = document.getElementById('btn-snow');
const snowLabels = { gentle: '降雪: 轻', flurry: '降雪: 暴', off: '降雪: 关' };
const snowOrder = ['gentle', 'flurry', 'off'];
btnSnow.addEventListener('click', () => {
  const next = snowOrder[(snowOrder.indexOf(snowCtrl.getSnowMode()) + 1) % snowOrder.length];
  snowCtrl.setSnowMode(next);
  btnSnow.textContent = snowLabels[next];
  btnSnow.classList.toggle('active', next !== 'off');
});

const btnTrainRun = document.getElementById('btn-train-run');
btnTrainRun.addEventListener('click', () => {
  const next = !trainCtrl.isRunning();
  trainCtrl.setRunning(next);
  btnTrainRun.textContent = next ? '运行中' : '已驻停';
  btnTrainRun.classList.toggle('active', next);
});

const btnWhistle = document.getElementById('btn-whistle');
btnWhistle.addEventListener('click', () => {
  trainCtrl.triggerWhistleBurst();
  playTrainWhistle();
});

const btnMusic = document.getElementById('btn-music');
let userManuallyMuted = false;

function syncMusicButtonUI() {
  const state = getMusicBoxState();
  const playing = state === 'playing';
  btnMusic.classList.toggle('active', playing);
  btnMusic.classList.toggle('music-playing', playing);
  if (playing) {
    btnMusic.textContent = '♪ 八音盒: 开';
  } else if (state === 'waiting') {
    btnMusic.textContent = '♪ 八音盒: 待播';
  } else {
    btnMusic.textContent = '♪ 八音盒: 关';
  }
}

setMusicStateListener(syncMusicButtonUI);

function removeFirstGestureUnlock() {
  window.removeEventListener('pointerdown', unlockMusicOnFirstGesture, true);
  window.removeEventListener('keydown', unlockMusicOnFirstGesture, true);
}

btnMusic.addEventListener('click', (e) => {
  e.stopPropagation();
  removeFirstGestureUnlock();
  const nowActive = toggleMusicBox();
  userManuallyMuted = !nowActive;
  syncMusicButtonUI();
});

// Seamless first-interaction autoplay unlock (avoids pre-gesture AudioContext console warnings)
function unlockMusicOnFirstGesture(e) {
  if (e.target && e.target.id === 'btn-music') return;
  removeFirstGestureUnlock();
  if (!userManuallyMuted && getMusicBoxState() !== 'playing') {
    startMusicBox();
    syncMusicButtonUI();
  }
}
window.addEventListener('pointerdown', unlockMusicOnFirstGesture, true);
window.addEventListener('keydown', unlockMusicOnFirstGesture, true);

document.getElementById('btn-reset').addEventListener('click', () => {
  controls.autoRotate = false;
  btnAutoRotate.classList.remove('active');
  selectPreset('overview');
});

const overlay = document.getElementById('ui-overlay');
const btnShowUi = document.getElementById('btn-show-ui');
document.getElementById('btn-clean').addEventListener('click', () => {
  overlay.classList.add('is-hidden');
  setTimeout(() => overlay.classList.add('hidden'), 320);
  btnShowUi.classList.remove('hidden');
});
btnShowUi.addEventListener('click', () => {
  overlay.classList.remove('hidden');
  requestAnimationFrame(() => overlay.classList.remove('is-hidden'));
  btnShowUi.classList.add('hidden');
});

// Handle Window Resize
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

// 8. Main Animation Loop
const clock = new THREE.Clock();
const desiredTrainCam = new THREE.Vector3();
const desiredTrainTarget = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  envCtrl.update(elapsed, dt);
  bottleCtrl.update(elapsed);
  terrainCtrl.update(elapsed);
  stationCtrl.update(elapsed);
  trainCtrl.update(elapsed, dt);
  snowCtrl.update(elapsed, dt);

  if (activePreset === 'train') {
    const pose = trainCtrl.getLocomotivePose();
    const radialOut = new THREE.Vector3(pose.position.x, 0, pose.position.z).normalize();
    desiredTrainCam
      .copy(pose.position)
      .addScaledVector(radialOut, 5.1)
      .addScaledVector(pose.forward, -1.55);
    desiredTrainCam.y = 4.95;

    desiredTrainTarget.copy(pose.position).addScaledVector(pose.forward, 0.55);
    desiredTrainTarget.y = 3.32;

    const alpha = Math.min(1, dt * 3.2);
    camera.position.lerp(desiredTrainCam, alpha);
    controls.target.lerp(desiredTrainTarget, alpha);
  } else if (transitioning) {
    const alpha = Math.min(1, dt * 4.2);
    camera.position.lerp(goalCamPos, alpha);
    controls.target.lerp(goalTarget, alpha);
    if (camera.position.distanceTo(goalCamPos) < 0.03 && controls.target.distanceTo(goalTarget) < 0.03) {
      transitioning = false;
    }
  }

  controls.update();
  composer.render();
}

animate();
