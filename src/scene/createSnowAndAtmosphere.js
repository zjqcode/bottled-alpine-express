import * as THREE from 'three';
import { getInnerRadiusAtY } from './constants.js';
import { createGlowSpriteTexture, createSteamSpriteTexture } from '../textures/proceduralTextures.js';

export function createSnowAndAtmosphere(scene, chimneyWorldTip) {
  const group = new THREE.Group();
  group.name = 'SnowAndAtmosphere';

  const glowTex = createGlowSpriteTexture();
  const steamTex = createSteamSpriteTexture();

  // =========================================================================
  // 1. Interior Falling Snowflakes (strictly bounded inside bottle walls)
  // =========================================================================
  const snowCount = 380;
  const positions = new Float32Array(snowCount * 3);
  const phases = new Float32Array(snowCount);
  const speeds = new Float32Array(snowCount);

  function respawnFlake(i, randomY = false) {
    const y = randomY ? 2.1 + Math.random() * 7.4 : 8.8 + Math.random() * 1.1;
    const maxR = Math.max(0.4, getInnerRadiusAtY(y) - 0.22);
    const r = Math.sqrt(Math.random()) * maxR;
    const ang = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(ang) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(ang) * r;
    phases[i] = Math.random() * Math.PI * 2;
    speeds[i] = 0.34 + Math.random() * 0.38;
  }

  for (let i = 0; i < snowCount; i++) {
    respawnFlake(i, true);
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const snowMat = new THREE.PointsMaterial({
    size: 0.088,
    map: glowTex,
    color: 0xf2f8ff,
    transparent: true,
    opacity: 0.80,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.renderOrder = 22;
  group.add(snowPoints);

  // =========================================================================
  // 2. Station Hearth Chimney Smoke Wisps
  // =========================================================================
  const smokePool = [];
  const smokeCount = 16;
  for (let i = 0; i < smokeCount; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: steamTex,
        color: 0xffe8d2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    sp.renderOrder = 17;
    group.add(sp);
    smokePool.push({
      sprite: sp,
      age: (i / smokeCount) * 2.8,
      life: 2.8,
      vx: (Math.random() - 0.5) * 0.06,
      vz: (Math.random() - 0.5) * 0.06,
    });
  }

  let snowMode = 'gentle'; // 'gentle' | 'flurry' | 'off'

  scene.add(group);

  return {
    group,
    setSnowMode(mode) {
      snowMode = mode;
      snowPoints.visible = mode !== 'off';
    },
    getSnowMode() {
      return snowMode;
    },
    update(elapsed, dt) {
      // Update falling snow inside bottle
      if (snowMode !== 'off') {
        const speedMult = snowMode === 'flurry' ? 2.15 : 1.0;
        const swirlAmp = snowMode === 'flurry' ? 0.36 : 0.14;
        snowMat.opacity = snowMode === 'flurry' ? 0.92 : 0.76;

        const posAttr = snowGeo.getAttribute('position');
        for (let i = 0; i < snowCount; i++) {
          let x = posAttr.getX(i);
          let y = posAttr.getY(i);
          let z = posAttr.getZ(i);

          y -= speeds[i] * speedMult * dt;
          const ph = phases[i];
          x += Math.sin(elapsed * 0.9 + ph) * swirlAmp * dt;
          z += Math.cos(elapsed * 0.75 + ph * 1.3) * swirlAmp * dt;

          if (y < 2.05) {
            respawnFlake(i, false);
            continue;
          }

          const maxR = Math.max(0.3, getInnerRadiusAtY(y) - 0.20);
          const r = Math.hypot(x, z);
          if (r > maxR && r > 1e-4) {
            x *= maxR / r;
            z *= maxR / r;
          }
          posAttr.setXYZ(i, x, y, z);
        }
        posAttr.needsUpdate = true;
      }

      // Update cozy hearth chimney smoke
      if (chimneyWorldTip) {
        for (const s of smokePool) {
          s.age += dt;
          if (s.age >= s.life) {
            s.age = 0;
            s.sprite.position.copy(chimneyWorldTip);
          }
          const t = s.age / s.life;
          s.sprite.position.x = chimneyWorldTip.x + Math.sin(elapsed * 0.8 + t * 4) * 0.09 + s.vx * s.age;
          s.sprite.position.y = chimneyWorldTip.y + t * 1.35;
          s.sprite.position.z = chimneyWorldTip.z + Math.cos(elapsed * 0.7 + t * 3) * 0.08 + s.vz * s.age;
          s.sprite.scale.setScalar(0.11 + t * 0.26);
          s.sprite.material.opacity = Math.sin(t * Math.PI) * 0.24;
        }
      }
    },
  };
}
