import * as THREE from 'three';
import {
  BOTTLE_OUTER_POINTS,
  BOTTLE_INNER_POINTS,
  LANTERN_POS,
} from './constants.js';
import {
  createCorkTextures,
  createGlowSpriteTexture,
  createTwineTexture,
} from '../textures/proceduralTextures.js';

function createSealTagTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b48a46';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#62461a';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 108, 108);
  ctx.fillStyle = '#33220c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText('09', 64, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBottle(scene) {
  const group = new THREE.Group();
  group.name = 'ApothecaryBottle';

  // Smooth profile lathe geometries
  const outerVecs = BOTTLE_OUTER_POINTS.map(([r, y]) => new THREE.Vector2(r, y));
  const innerVecs = BOTTLE_INNER_POINTS.map(([r, y]) => new THREE.Vector2(r, y));

  const outerGeo = new THREE.LatheGeometry(outerVecs, 96);
  const innerGeo = new THREE.LatheGeometry(innerVecs, 72);

  // 1. Rear Interior Glass Shell (renders behind interior elements)
  const rearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8fc0d6,
    transparent: true,
    opacity: 0.055,
    roughness: 0.08,
    metalness: 0.02,
    envMapIntensity: 1.4,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const rearGlass = new THREE.Mesh(innerGeo, rearGlassMat);
  rearGlass.renderOrder = 2;
  group.add(rearGlass);

  // 2. Thick Glass Base Puck (subtle weighty glass refraction feel at bottle bottom)
  const basePuckGeo = new THREE.CylinderGeometry(3.45, 3.15, 0.28, 64);
  const basePuckMat = new THREE.MeshPhysicalMaterial({
    color: 0x8ed1e6,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.02,
    envMapIntensity: 1.8,
    depthWrite: false,
  });
  const basePuck = new THREE.Mesh(basePuckGeo, basePuckMat);
  basePuck.position.y = 0.67;
  basePuck.renderOrder = 3;
  group.add(basePuck);

  // 3. Outer Physical Glass Shell (NO transmission so interior transparent particles/steam/water remain visible)
  const outerGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9eef8,
    transparent: true,
    opacity: 0.14,
    roughness: 0.05,
    metalness: 0.02,
    reflectivity: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.3,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  const outerGlass = new THREE.Mesh(outerGeo, outerGlassMat);
  outerGlass.renderOrder = 30;
  group.add(outerGlass);

  // 4. Custom Fresnel & Studio Softbox Rim Shader Shell
  const fresnelMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = max(dot(N, V), 0.0);

        // Schlick Fresnel rim
        float fresnel = pow(1.0 - ndotv, 3.1);

        // Cool icy silver-cyan on left, warm amber-ivory on right
        float sideMix = smoothstep(-0.6, 0.6, N.x);
        vec3 rimColor = mix(vec3(0.55, 0.84, 0.98), vec3(1.0, 0.83, 0.58), sideMix);

        // Analytic studio softbox reflections (tall curved highlight strips)
        vec3 R = reflect(-V, N);
        float leftSoftbox = pow(max(0.0, dot(normalize(R), normalize(vec3(-0.74, 0.25, 0.62)))), 38.0);
        float rightSoftbox = pow(max(0.0, dot(normalize(R), normalize(vec3(0.74, 0.22, 0.63)))), 44.0);
        float shoulderGlint = pow(max(0.0, dot(normalize(R), normalize(vec3(-0.42, 0.76, 0.49)))), 28.0);

        // Thick glass meniscus & lip/heel luminosity
        float heelBand = exp(-pow((vWorldPos.y - 0.88) * 2.2, 2.0)) * 0.48;
        float lipBand = exp(-pow((vWorldPos.y - 12.64) * 3.8, 2.0)) * 0.65;
        vec3 meniscusCol = vec3(0.45, 0.82, 0.88) * heelBand + vec3(0.95, 0.86, 0.70) * lipBand;

        vec3 col = rimColor * fresnel * 0.72
                 + vec3(0.78, 0.92, 1.0) * leftSoftbox * 0.58
                 + vec3(1.0, 0.86, 0.64) * rightSoftbox * 0.42
                 + vec3(0.90, 0.96, 1.0) * shoulderGlint * 0.38
                 + meniscusCol * (0.25 + fresnel * 0.75);

        float alpha = clamp(fresnel * 0.68 + leftSoftbox * 0.55 + rightSoftbox * 0.4 + shoulderGlint * 0.35 + (heelBand + lipBand) * 0.35, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const fresnelShell = new THREE.Mesh(outerGeo, fresnelMat);
  fresnelShell.renderOrder = 31;
  group.add(fresnelShell);

  // 5. Cork Stopper (y = 12.12..13.48)
  const { map: corkMap, bumpMap: corkBump } = createCorkTextures();
  const corkMat = new THREE.MeshStandardMaterial({
    map: corkMap,
    bumpMap: corkBump,
    bumpScale: 0.04,
    roughness: 0.9,
    metalness: 0.0,
    color: 0xb78456,
  });
  const corkGeo = new THREE.CylinderGeometry(1.13, 0.93, 1.36, 48);
  const cork = new THREE.Mesh(corkGeo, corkMat);
  cork.position.y = 12.80;
  cork.castShadow = true;
  group.add(cork);

  // Beveled top cap on cork
  const corkCap = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.13, 0.14, 48), corkMat);
  corkCap.position.y = 13.52;
  group.add(corkCap);

  // 6. Hemp Twine Neck Wrap & Brass Collector's Seal Tag ("09")
  const twineTex = createTwineTexture();
  const twineMat = new THREE.MeshStandardMaterial({
    map: twineTex,
    roughness: 0.92,
    color: 0xc2a374,
  });
  for (let i = 0; i < 4; i++) {
    const turn = new THREE.Mesh(new THREE.TorusGeometry(1.20, 0.036, 10, 48), twineMat);
    turn.rotation.x = Math.PI / 2 + (i - 1.5) * 0.015;
    turn.position.y = 11.40 + i * 0.068;
    group.add(turn);
  }
  // Twine knot & hanging cord on front-right neck
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), twineMat);
  knot.position.set(1.06, 11.50, 0.58);
  group.add(knot);

  const stringHang = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8), twineMat);
  stringHang.position.set(1.08, 11.24, 0.60);
  stringHang.rotation.z = -0.12;
  group.add(stringHang);

  const tagMat = new THREE.MeshStandardMaterial({
    map: createSealTagTexture(),
    metalness: 0.72,
    roughness: 0.34,
  });
  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.03), tagMat);
  tag.position.set(1.13, 10.92, 0.62);
  tag.rotation.y = 0.5;
  tag.rotation.z = 0.08;
  group.add(tag);

  // 7. Suspended Golden Solstice Armillary Lantern at (0, 10.25, 0)
  const lanternGroup = new THREE.Group();
  lanternGroup.position.copy(LANTERN_POS);
  group.add(lanternGroup);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad5b,
    metalness: 0.88,
    roughness: 0.22,
  });

  // Suspension wire from cork bottom (y = 12.12) down to lantern (y = 10.25)
  const wireLen = 12.12 - LANTERN_POS.y;
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, wireLen, 8), brassMat);
  wire.position.y = wireLen * 0.5;
  lanternGroup.add(wire);

  // Small brass cap atop lantern
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 16), brassMat);
  lanternCap.position.y = 0.34;
  lanternGroup.add(lanternCap);

  // Glowing golden orb core
  const orbCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 24, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfff5d4,
      emissive: new THREE.Color(0xffca6b),
      emissiveIntensity: 3.1,
      roughness: 0.2,
    })
  );
  lanternGroup.add(orbCore);

  // Two counter-rotating brass armillary rings
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 10, 40), brassMat);
  ring1.rotation.x = 0.55;
  lanternGroup.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.018, 10, 40), brassMat);
  ring2.rotation.y = 0.85;
  ring2.rotation.x = -0.38;
  lanternGroup.add(ring2);

  // Tiny brass finial beneath
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 12), brassMat);
  finial.rotation.x = Math.PI;
  finial.position.y = -0.34;
  lanternGroup.add(finial);

  // Soft additive radial halo sprite
  const haloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowSpriteTexture(),
      color: 0xffd284,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  haloSprite.scale.set(2.1, 2.1, 1.0);
  haloSprite.renderOrder = 25;
  lanternGroup.add(haloSprite);

  // 12 tiny orbiting golden light specks around lantern
  const speckCount = 12;
  const specks = [];
  const speckGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const speckMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
  for (let i = 0; i < speckCount; i++) {
    const s = new THREE.Mesh(speckGeo, speckMat);
    specks.push({
      mesh: s,
      radius: 0.48 + (i % 3) * 0.14,
      speed: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 4) * 0.12),
      phase: (i / speckCount) * Math.PI * 2,
      yAmp: 0.12 + (i % 3) * 0.07,
    });
    lanternGroup.add(s);
  }

  // Primary Golden Downward Key SpotLight + Warm Interior PointLight
  const keySpot = new THREE.SpotLight(0xffcb7d, 96, 22, Math.PI * 0.34, 0.58, 1.6);
  keySpot.position.copy(LANTERN_POS).add(new THREE.Vector3(0, -0.05, 0));
  keySpot.target.position.set(0, 2.2, 0.25);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(2048, 2048);
  keySpot.shadow.camera.near = 1.2;
  keySpot.shadow.camera.far = 14.5;
  keySpot.shadow.bias = -0.0005;
  keySpot.shadow.normalBias = 0.025;
  group.add(keySpot);
  group.add(keySpot.target);

  const keyPoint = new THREE.PointLight(0xffc978, 14, 15, 1.65);
  keyPoint.position.copy(LANTERN_POS).add(new THREE.Vector3(0, -0.25, 0));
  group.add(keyPoint);

  scene.add(group);

  return {
    group,
    lanternGroup,
    update(elapsed) {
      ring1.rotation.y = elapsed * 0.55;
      ring1.rotation.z = Math.sin(elapsed * 0.4) * 0.25;
      ring2.rotation.x = -0.38 + elapsed * 0.38;
      ring2.rotation.z = -elapsed * 0.42;

      const pulse = 1 + Math.sin(elapsed * 2.2) * 0.05;
      haloSprite.scale.set(2.1 * pulse, 2.1 * pulse, 1);

      for (const sp of specks) {
        const a = sp.phase + elapsed * sp.speed;
        sp.mesh.position.set(
          Math.cos(a) * sp.radius,
          Math.sin(elapsed * 1.4 + sp.phase) * sp.yAmp,
          Math.sin(a) * sp.radius
        );
      }
    },
  };
}
