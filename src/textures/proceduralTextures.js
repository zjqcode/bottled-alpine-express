import * as THREE from 'three';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

// Deterministic pseudo-random helper for repeatable procedural textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a synthetic dark studio PMREM environment map with tall softbox strips
 * and warm overhead key disc for realistic curved glass reflections.
 */
export function createStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x091119);

  // Dark teal-slate studio dome
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x102130,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), domeMat));

  // Cool icy-white vertical softbox on left
  const leftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 22),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 3.0, 3.8), side: THREE.DoubleSide })
  );
  leftStrip.position.set(-14, 7, 10);
  leftStrip.lookAt(0, 5, 0);
  envScene.add(leftStrip);

  // Secondary thin cool rim strip back-left
  const backLeftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 20),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.2, 3.1), side: THREE.DoubleSide })
  );
  backLeftStrip.position.set(-15, 8, -9);
  backLeftStrip.lookAt(0, 6, 0);
  envScene.add(backLeftStrip);

  // Softer warm golden vertical accent strip on right
  const rightStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 18),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 1.1), side: THREE.DoubleSide })
  );
  rightStrip.position.set(14, 6, 9);
  rightStrip.lookAt(0, 5, 0);
  envScene.add(rightStrip);

  // Warm overhead key disc
  const topDisc = new THREE.Mesh(
    new THREE.CircleGeometry(7, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.2, 1.3), side: THREE.DoubleSide })
  );
  topDisc.position.set(0, 22, 2);
  topDisc.rotation.x = Math.PI / 2;
  envScene.add(topDisc);

  // Dark warm desk bounce floor
  const floorDisc = new THREE.Mesh(
    new THREE.CircleGeometry(28, 32),
    new THREE.MeshBasicMaterial({ color: 0x1f1710, side: THREE.DoubleSide })
  );
  floorDisc.position.set(0, -10, 0);
  floorDisc.rotation.x = -Math.PI / 2;
  envScene.add(floorDisc);

  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return envRT.texture;
}

export function createCorkTextures() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const { canvas: bumpCanvas, ctx: bumpCtx } = makeCanvas(256, 256);
  const rand = mulberry32(4201);

  ctx.fillStyle = '#9b6c43';
  ctx.fillRect(0, 0, 256, 256);
  bumpCtx.fillStyle = '#909090';
  bumpCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.8 + rand() * 3.4;
    const dark = rand() > 0.38;
    ctx.fillStyle = dark
      ? `rgba(${58 + rand() * 30}, ${35 + rand() * 20}, ${18 + rand() * 14}, ${0.28 + rand() * 0.45})`
      : `rgba(${185 + rand() * 30}, ${140 + rand() * 25}, ${92 + rand() * 22}, ${0.22 + rand() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r * 0.75, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    bumpCtx.fillStyle = dark ? 'rgba(30,30,30,0.45)' : 'rgba(220,220,220,0.28)';
    bumpCtx.beginPath();
    bumpCtx.ellipse(x, y, r * 1.3, r * 0.7, 0, 0, Math.PI * 2);
    bumpCtx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

export function createWoodDeskTextures() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const { canvas: roughCanvas, ctx: roughCtx } = makeCanvas(512, 512);
  const rand = mulberry32(1928);

  ctx.fillStyle = '#2d2016';
  ctx.fillRect(0, 0, 512, 512);
  roughCtx.fillStyle = '#b4b4b4';
  roughCtx.fillRect(0, 0, 512, 512);

  // Wood grain streaks
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.04) * 8 + (rand() - 0.5) * 10;
    const shade = Math.floor(24 + 18 * Math.sin(y * 0.075 + rand() * 0.5));
    ctx.strokeStyle = `rgba(${shade + 24}, ${shade + 12}, ${shade + 4}, 0.35)`;
    ctx.lineWidth = 1 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + wave, 340, y - wave * 0.7, 512, y);
    ctx.stroke();

    const rVal = Math.floor(145 + rand() * 55);
    roughCtx.strokeStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.32)`;
    roughCtx.lineWidth = 1.5;
    roughCtx.beginPath();
    roughCtx.moveTo(0, y);
    roughCtx.lineTo(512, y);
    roughCtx.stroke();
  }

  // Plank seams
  for (let py = 128; py < 512; py += 128) {
    ctx.fillStyle = 'rgba(12, 8, 5, 0.55)';
    ctx.fillRect(0, py - 1, 512, 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  return { map, roughnessMap };
}

export function createVintageMapTexture() {
  const { canvas, ctx } = makeCanvas(768, 540);
  const rand = mulberry32(8831);

  // Aged parchment gradient
  const grad = ctx.createRadialGradient(384, 270, 40, 384, 270, 460);
  grad.addColorStop(0, '#c8b28c');
  grad.addColorStop(0.65, '#ae946d');
  grad.addColorStop(1, '#7c6548');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 540);

  // Paper fibers & speckles
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65, 45, 25, 0.08)' : 'rgba(245, 232, 200, 0.06)';
    ctx.fillRect(rand() * 768, rand() * 540, 1 + rand() * 3, 1 + rand() * 2);
  }

  // Double border frame
  ctx.strokeStyle = 'rgba(58, 40, 24, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 728, 500);
  ctx.lineWidth = 1;
  ctx.strokeRect(28, 28, 712, 484);

  // Topographic elevation contour loops
  ctx.strokeStyle = 'rgba(72, 52, 32, 0.34)';
  for (let k = 0; k < 9; k++) {
    ctx.lineWidth = k % 3 === 0 ? 1.5 : 0.9;
    ctx.beginPath();
    const rx = 65 + k * 28;
    const ry = 48 + k * 21;
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.15) {
      const wobble = Math.sin(a * 3 + k) * 9 + Math.cos(a * 5 - k) * 6;
      const x = 350 + (rx + wobble) * Math.cos(a);
      const y = 265 + (ry + wobble * 0.7) * Math.sin(a);
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Dotted railway loop path
  ctx.save();
  ctx.strokeStyle = '#7e251e';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.ellipse(355, 265, 165, 118, -0.14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Compass rose in corner
  const cx = 640;
  const cy = 115;
  ctx.strokeStyle = 'rgba(56, 38, 22, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 42, cy + Math.sin(ang) * 42);
    ctx.stroke();
  }

  // Typography on map
  ctx.fillStyle = 'rgba(48, 32, 18, 0.84)';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('ALPENHALT PASS  1928', 48, 66);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText('Narrow-Gauge Summit Survey · 2,480m', 48, 88);
  ctx.font = '12px Georgia, serif';
  ctx.fillText('N', cx - 4, cy - 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStoneMasonryTextures() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const { canvas: bumpCanvas, ctx: bumpCtx } = makeCanvas(256, 256);
  const rand = mulberry32(31415);

  ctx.fillStyle = '#535c66';
  ctx.fillRect(0, 0, 256, 256);
  bumpCtx.fillStyle = '#262626';
  bumpCtx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 24;
    let x = -offset;
    while (x < 256) {
      const w = 36 + rand() * 28;
      const g = 88 + Math.floor(rand() * 44);
      const b = g + 8 + Math.floor(rand() * 10);
      ctx.fillStyle = `rgb(${g}, ${g + 4}, ${b})`;
      ctx.fillRect(x + 2, r * rowH + 2, w - 4, rowH - 4);

      const bv = 155 + Math.floor(rand() * 75);
      bumpCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      bumpCtx.fillRect(x + 2, r * rowH + 2, w - 4, rowH - 4);

      // Subtle snow frost in top mortar line
      if (rand() > 0.35) {
        ctx.fillStyle = 'rgba(224, 236, 245, 0.35)';
        ctx.fillRect(x + 2, r * rowH + 1, w - 4, 3);
      }
      x += w;
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

export function createSnowSparkleBump() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(7712);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = rand() > 0.85 ? 245 : Math.floor(105 + rand() * 65);
    ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

export function createStationSignTexture() {
  const { canvas, ctx } = makeCanvas(512, 128);
  ctx.fillStyle = '#201610';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#d3a95e';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#f8e6be';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('ALPENHALT · 2480m', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClockFaceTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#fff3d4';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#2a1d12';
  ctx.lineWidth = 8;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    const r0 = i % 3 === 0 ? 86 : 94;
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(ang) * r0, 128 + Math.sin(ang) * r0);
    ctx.lineTo(128 + Math.cos(ang) * 108, 128 + Math.sin(ang) * 108);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowSpriteTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 252, 238, 1.0)');
  grad.addColorStop(0.2, 'rgba(255, 224, 155, 0.72)');
  grad.addColorStop(0.55, 'rgba(255, 185, 95, 0.20)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSteamSpriteTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const rand = mulberry32(905);
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 7; i++) {
    const ox = 64 + (rand() - 0.5) * 32;
    const oy = 64 + (rand() - 0.5) * 32;
    const rad = 28 + rand() * 24;
    const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, rad);
    g.addColorStop(0, 'rgba(255, 250, 244, 0.42)');
    g.addColorStop(0.6, 'rgba(232, 240, 248, 0.16)');
    g.addColorStop(1, 'rgba(232, 240, 248, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTwineTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = '#a9895b';
  ctx.fillRect(0, 0, 128, 128);

  for (let i = -128; i < 256; i += 10) {
    ctx.strokeStyle = 'rgba(72, 52, 28, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 128);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(225, 200, 155, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i + 4, 0);
    ctx.lineTo(i + 68, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
