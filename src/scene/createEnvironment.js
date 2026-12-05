import * as THREE from 'three';
import {
  createWoodDeskTextures,
  createVintageMapTexture,
  createGlowSpriteTexture,
} from '../textures/proceduralTextures.js';

export function createEnvironment(scene) {
  const group = new THREE.Group();
  group.name = 'StudioEnvironment';

  // 1. Custom Dark Studio Backdrop Dome with cool-teal left rim wash (matches reference atmosphere)
  const backdropGeo = new THREE.SphereGeometry(65, 48, 32);
  const backdropMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz - vec3(0.0, 5.5, 0.0));
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        // Base deep midnight charcoal-navy
        vec3 baseCol = vec3(0.024, 0.041, 0.064);
        // Subtle horizon warmth near desk
        float horizonWarm = smoothstep(0.18, -0.25, d.y) * smoothstep(-0.65, 0.2, d.y);
        vec3 warmWash = vec3(0.085, 0.062, 0.040) * horizonWarm * 0.65;

        // Signature soft cool-blue studio spotlight wash on mid-left background behind bottle
        vec2 leftCenter = vec2(-0.46, 0.04);
        float leftDist = length(d.xy - leftCenter);
        float backMask = smoothstep(0.25, -0.35, d.z);
        float leftGlow = exp(-leftDist * leftDist * 4.4) * backMask;
        vec3 coolWash = vec3(0.105, 0.255, 0.375) * leftGlow * 0.92;

        // Subtle cool overhead gradient
        float topGrad = smoothstep(-0.1, 0.85, d.y);
        vec3 skyTint = mix(baseCol, vec3(0.042, 0.072, 0.108), topGrad * 0.65);

        vec3 finalCol = skyTint + warmWash + coolWash;
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
  const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
  group.add(backdrop);

  // 2. Antique Walnut Desk Surface (y = 0)
  const { map: woodMap, roughnessMap: woodRough } = createWoodDeskTextures();
  woodMap.repeat.set(6, 5);
  woodRough.repeat.set(6, 5);
  const deskMat = new THREE.MeshStandardMaterial({
    map: woodMap,
    roughnessMap: woodRough,
    roughness: 0.76,
    metalness: 0.04,
    color: 0x5c4634,
  });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(88, 0.7, 64), deskMat);
  desk.position.set(0, -0.35, -8);
  desk.receiveShadow = true;
  group.add(desk);

  // 3. Aged Parchment Alpine Topographic Railway Map on Desk
  const mapTex = createVintageMapTexture();
  const mapSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 9.4),
    new THREE.MeshStandardMaterial({
      map: mapTex,
      roughness: 0.88,
      metalness: 0.02,
      color: 0xbda788,
    })
  );
  mapSheet.rotation.x = -Math.PI / 2;
  mapSheet.rotation.z = -0.22;
  mapSheet.position.set(-0.6, 0.008, 0.6);
  mapSheet.receiveShadow = true;
  group.add(mapSheet);

  // 4. Turned Dark-Wood Circular Collector Pedestal (y = 0..0.70)
  const pedestalPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(4.58, 0.0),
    new THREE.Vector2(4.58, 0.14),
    new THREE.Vector2(4.36, 0.24),
    new THREE.Vector2(4.26, 0.42),
    new THREE.Vector2(4.08, 0.56),
    new THREE.Vector2(4.02, 0.70),
    new THREE.Vector2(3.86, 0.68),
    new THREE.Vector2(3.64, 0.52),
    new THREE.Vector2(0.0, 0.49),
  ];
  const pedestalGeo = new THREE.LatheGeometry(pedestalPts, 80);
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x1b120d,
    roughness: 0.36,
    metalness: 0.12,
  });
  const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  // Brushed antique brass inlay ring around pedestal waist
  const brassRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.24, 0.032, 12, 80),
    new THREE.MeshStandardMaterial({ color: 0xb9914e, metalness: 0.84, roughness: 0.28 })
  );
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.y = 0.43;
  group.add(brassRing);

  // 5. Collector Desk Storytelling Props
  // 5a. Brass pocket compass on right side
  const compassGroup = new THREE.Group();
  compassGroup.position.set(5.45, 0.015, 2.35);
  compassGroup.rotation.y = -0.5;
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc29952, metalness: 0.85, roughness: 0.28 });
  const compassBody = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.14, 28), brassMat);
  compassBody.position.y = 0.07;
  compassBody.castShadow = true;
  compassGroup.add(compassBody);
  const compassDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 24),
    new THREE.MeshStandardMaterial({ color: 0xebd8b4, roughness: 0.7 })
  );
  compassDial.rotation.x = -Math.PI / 2;
  compassDial.position.y = 0.145;
  compassGroup.add(compassDial);
  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.02, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x8d1f1c, roughness: 0.4 })
  );
  needle.position.y = 0.155;
  needle.rotation.y = 0.65;
  compassGroup.add(needle);
  group.add(compassGroup);

  // 5b. Dark leather field journal on left side
  const journalGroup = new THREE.Group();
  journalGroup.position.set(-5.75, 0.015, 1.85);
  journalGroup.rotation.y = 0.32;
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.75 });
  const cover = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 2.75), leatherMat);
  cover.position.y = 0.09;
  cover.castShadow = true;
  cover.receiveShadow = true;
  journalGroup.add(cover);
  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 0.13, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xcab693, roughness: 0.9 })
  );
  pages.position.set(0.04, 0.09, 0);
  journalGroup.add(pages);
  group.add(journalGroup);

  // 5c. Vintage printed railway ticket stub near foreground right
  const ticket = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.018, 0.46),
    new THREE.MeshStandardMaterial({ color: 0xc7a77b, roughness: 0.85 })
  );
  ticket.position.set(4.65, 0.014, 3.85);
  ticket.rotation.y = -0.35;
  ticket.receiveShadow = true;
  group.add(ticket);

  // 6. Ambient Floating Bokeh / Dust Motes strictly outside the bottle (r > 5.2)
  const moteCount = 150;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  const moteColors = new Float32Array(moteCount * 3);

  for (let i = 0; i < moteCount; i++) {
    const r = 5.4 + Math.random() * 14.5;
    const ang = Math.random() * Math.PI * 2;
    const y = 0.8 + Math.random() * 13.5;
    motePositions[i * 3] = Math.cos(ang) * r;
    motePositions[i * 3 + 1] = y;
    motePositions[i * 3 + 2] = Math.sin(ang) * r * 0.75 - 2.0;
    motePhases[i] = Math.random() * Math.PI * 2;

    const warm = Math.random() > 0.42;
    const c = warm ? new THREE.Color(0xffdfa8) : new THREE.Color(0x9bcff5);
    moteColors[i * 3] = c.r;
    moteColors[i * 3 + 1] = c.g;
    moteColors[i * 3 + 2] = c.b;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));

  const glowTex = createGlowSpriteTexture();
  const moteMat = new THREE.PointsMaterial({
    size: 0.22,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  scene.add(group);

  return {
    group,
    update(elapsed, dt) {
      const posAttr = moteGeo.getAttribute('position');
      for (let i = 0; i < moteCount; i++) {
        let y = posAttr.getY(i) + dt * 0.14;
        if (y > 14.5) y = 0.8;
        const phase = motePhases[i];
        const x = posAttr.getX(i) + Math.sin(elapsed * 0.45 + phase) * dt * 0.08;
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
      moteMat.opacity = 0.48 + Math.sin(elapsed * 0.9) * 0.08;
    },
  };
}
