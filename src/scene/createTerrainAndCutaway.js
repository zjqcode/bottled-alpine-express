import * as THREE from 'three';
import {
  DEG,
  TRACK_RADIUS,
  TRACK_Y,
  VIADUCT_START_DEG,
  VIADUCT_END_DEG,
  TUNNEL_START_DEG,
  TUNNEL_END_DEG,
  CAVERN_CENTER_DEG,
  MAIN_PEAK_POS,
  SUMMIT_HUT_POS,
  EAST_RIDGE_POS,
  getInnerRadiusAtY,
  polarToXZ,
} from './constants.js';
import {
  createStoneMasonryTextures,
  createSnowSparkleBump,
  createGlowSpriteTexture,
} from '../textures/proceduralTextures.js';

function angDiffDeg(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  return d;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Compute sculpted mountain height inside inner mountain core (r <= 2.42)
function samplePeakHeight(x, z, r, deg) {
  let h = 2.98;

  // Gentle station terrace flattening around front-right (deg -25..48), faded to 0 near r=0
  const radialFade = smoothstep(0.55, 1.35, r);
  const stationFlatten =
    (1.0 - smoothstep(22, 46, Math.abs(angDiffDeg(deg, 12)))) * radialFade;

  // Main Matterhorn-style alpine peak at (-0.45, -0.75)
  const dMain = Math.hypot(x - MAIN_PEAK_POS.x, z - MAIN_PEAK_POS.z);
  const ridgeFacet =
    1.0 +
    0.16 * Math.cos(Math.atan2(z - MAIN_PEAK_POS.z, x - MAIN_PEAK_POS.x) * 3.0 + 0.5) +
    0.08 * Math.sin(x * 3.2 - z * 2.7);
  const mainH = Math.max(0, 4.72 - dMain * 2.15 * ridgeFacet);
  h += mainH * (1.0 - stationFlatten * 0.85);

  // Secondary western peak crag for summit observatory hut (-1.55, -0.30)
  const dHut = Math.hypot(x - SUMMIT_HUT_POS.x, z - SUMMIT_HUT_POS.z);
  const hutPlateau = Math.max(0, 2.98 - Math.max(0, dHut - 0.34) * 2.45);
  h = Math.max(h, 2.98 + hutPlateau);

  // Eastern snowy shoulder ridge behind station (1.15, -1.15)
  const dEast = Math.hypot(x - EAST_RIDGE_POS.x, z - EAST_RIDGE_POS.z);
  const eastH = Math.max(0, 2.52 - dEast * 1.95);
  h = Math.max(h, 2.98 + eastH);

  // Keep station terrace smooth at y = 2.98..3.04
  if (stationFlatten > 0.35 && r > 1.05) {
    h = THREE.MathUtils.lerp(h, 3.0, Math.min(1, (stationFlatten - 0.35) * 1.55));
  }

  // Dip front-left gorge under viaduct (deg 54..130)
  const gorgeMask =
    smoothstep(50, 66, deg) * (1.0 - smoothstep(118, 134, deg)) * smoothstep(1.25, 2.15, r);
  if (gorgeMask > 0) {
    h = THREE.MathUtils.lerp(h, 2.02, gorgeMask);
  }

  return Math.min(h, 7.68);
}

export function createTerrainAndCutaway(scene) {
  const group = new THREE.Group();
  group.name = 'AlpineTerrainAndCutaway';

  const snowBump = createSnowSparkleBump();
  const { map: stoneMap, bumpMap: stoneBump } = createStoneMasonryTextures();
  const glowTex = createGlowSpriteTexture();

  const snowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: snowBump,
    bumpScale: 0.015,
    roughness: 0.72,
    metalness: 0.04,
  });

  const rockMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.05,
    flatShading: true,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.05,
    color: 0x8b95a0,
  });

  // =========================================================================
  // 1. Subterranean Cutaway Skirt (y = 0.86 .. 3.02)
  // =========================================================================
  const segA = 108;
  const segY = 18;
  const yMin = 0.86;
  const yMax = 3.00;
  const skirtPos = [];
  const skirtCol = [];
  const skirtIdx = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = THREE.MathUtils.lerp(yMin, yMax, v);
    const baseR = getInnerRadiusAtY(y) - 0.045;

    for (let ia = 0; ia <= segA; ia++) {
      const u = ia / segA;
      const theta = u * Math.PI * 2;
      const deg = (theta * 180) / Math.PI;

      // Subtle rocky strata undulation
      let r = baseR - Math.sin(theta * 9 + y * 2.2) * 0.035 - (1 - v) * 0.02;

      // Carve front-right glowing crystal cavern alcove (deg ~18, y = 1.15..2.32)
      const cavAngleDist = Math.abs(angDiffDeg(deg, CAVERN_CENTER_DEG));
      const cavAngleMask = 1.0 - smoothstep(12, 28, cavAngleDist);
      const cavYMask = smoothstep(1.06, 1.32, y) * (1.0 - smoothstep(2.05, 2.38, y));
      const cavDepth = cavAngleMask * cavYMask * 0.92;
      r -= cavDepth;

      // Carve front-left glacial waterfall gorge alcove (deg 58..126, y = 1.28..3.00)
      const gorgeAngleMask = smoothstep(54, 68, deg) * (1.0 - smoothstep(116, 130, deg));
      const gorgeYMask = smoothstep(1.16, 1.48, y);
      const gorgeDepth = gorgeAngleMask * gorgeYMask * (0.45 + v * 0.56);
      r -= gorgeDepth;

      // Subtle snow rim overhang right at top plateau edge outside gorge
      if (iy === segY && gorgeAngleMask < 0.3) {
        r += 0.03;
      }

      const [x, z] = polarToXZ(r, theta);
      skirtPos.push(x, y, z);

      // Geological strata vertex colors
      const col = new THREE.Color();
      if (cavDepth > 0.25) {
        col.setRGB(0.11, 0.14, 0.19);
      } else if (y < 1.38) {
        col.setRGB(0.12, 0.14, 0.18); // dark basalt
      } else if (y < 2.28) {
        const t = (y - 1.38) / 0.9;
        col.setRGB(0.20 + t * 0.10, 0.24 + t * 0.11, 0.30 + t * 0.12); // cold alpine slate
      } else if (y < 2.74) {
        col.setRGB(0.35, 0.42, 0.49); // frost-dusted granite
      } else {
        col.setRGB(0.84, 0.90, 0.96); // snow lip
      }
      if (gorgeDepth > 0.2 && y > 1.35 && y < 2.65) {
        col.lerp(new THREE.Color(0x284354), 0.35);
      }
      skirtCol.push(col.r, col.g, col.b);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ia = 0; ia < segA; ia++) {
      const a = iy * (segA + 1) + ia;
      const b = a + 1;
      const c = a + (segA + 1);
      const d = c + 1;
      // Outward-facing normals looking from outside the bottle toward the cutaway cliff
      skirtIdx.push(a, d, b, a, c, d);
    }
  }

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
  skirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(skirtCol, 3));
  skirtGeo.setIndex(skirtIdx);
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtGeo, rockMat);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // Bottom solid cap at y = 0.86 so low angles never see inside hollow
  const bottomCap = new THREE.Mesh(
    new THREE.CircleGeometry(getInnerRadiusAtY(0.86) - 0.06, 48),
    new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.92 })
  );
  bottomCap.rotation.x = Math.PI / 2;
  bottomCap.position.y = 0.865;
  group.add(bottomCap);

  // =========================================================================
  // 2. Top Snow Plateau & Sculpted Alpine Peaks
  // =========================================================================
  const radialSegs = 28;
  const platPos = [];
  const platCol = [];
  const platIdx = [];

  for (let ir = 0; ir <= radialSegs; ir++) {
    const rt = ir / radialSegs;
    for (let ia = 0; ia <= segA; ia++) {
      const theta = (ia / segA) * Math.PI * 2;
      const deg = (theta * 180) / Math.PI;

      // Determine outer plateau radius at this angle:
      // In gorge (deg 54..130), pull outer edge inward smoothly to match cutaway skirt top
      const gorgeMask = smoothstep(54, 68, deg) * (1.0 - smoothstep(116, 130, deg));
      const skirtTopR = getInnerRadiusAtY(3.0) - 0.045;
      const maxR = THREE.MathUtils.lerp(skirtTopR, skirtTopR - 1.01, gorgeMask);
      const r = rt * maxR;
      const [x, z] = polarToXZ(r, theta);

      let y = samplePeakHeight(x, z, r, deg);

      // Keep track bed zone (r ~2.45..3.30) level at y = 3.00 outside the gorge
      const onTrackBand = smoothstep(2.36, 2.52, r) * (1.0 - smoothstep(3.15, 3.45, r));
      if (onTrackBand > 0 && gorgeMask < 0.25) {
        y = THREE.MathUtils.lerp(y, 3.00, onTrackBand);
      }

      // Gently slope outer rim down to meet cutaway skirt top (y = 3.00)
      if (rt > 0.93 && gorgeMask < 0.3) {
        y = THREE.MathUtils.lerp(y, 3.00, (rt - 0.93) / 0.07);
      }

      platPos.push(x, y, z);

      // Vertex color: exposed dark slate on steep upper cliffs, cool shadowed blue-white to crisp snow on ridges
      const col = new THREE.Color();
      const cliffNoise = Math.sin(x * 4.5 + z * 3.8) * Math.cos(z * 5.2 - x * 2.1);
      if (y > 4.6 && cliffNoise > 0.24) {
        col.setRGB(0.24, 0.30, 0.38); // exposed alpine cliff facet
      } else if (y > 3.6 && cliffNoise > 0.45) {
        col.setRGB(0.32, 0.39, 0.47);
      } else {
        const sunMix = smoothstep(2.9, 6.8, y);
        col.setRGB(
          0.74 + sunMix * 0.20,
          0.83 + sunMix * 0.13,
          0.92 + sunMix * 0.06
        );
      }
      if (gorgeMask > 0.35 && r > 1.3) {
        col.lerp(new THREE.Color(0x4b6a7e), gorgeMask * 0.65);
      }
      platCol.push(col.r, col.g, col.b);
    }
  }

  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < segA; ia++) {
      const a = ir * (segA + 1) + ia;
      const b = a + 1;
      const c = a + (segA + 1);
      const d = c + 1;
      platIdx.push(a, c, d, a, d, b);
    }
  }

  const platGeo = new THREE.BufferGeometry();
  platGeo.setAttribute('position', new THREE.Float32BufferAttribute(platPos, 3));
  platGeo.setAttribute('color', new THREE.Float32BufferAttribute(platCol, 3));
  platGeo.setIndex(platIdx);
  platGeo.computeVertexNormals();
  const platMesh = new THREE.Mesh(platGeo, snowMat);
  platMesh.castShadow = true;
  platMesh.receiveShadow = true;
  group.add(platMesh);

  // =========================================================================
  // 3. Rear Mountain Tunnel Massif & Dark Inner Vault (deg 148..278)
  // =========================================================================
  // Outer snowy massif arching cleanly over the track (clearance y <= 4.24)
  const tunSegA = 40;
  const tunSegR = 14;
  const tunPos = [];
  const tunCol = [];
  const tunIdx = [];

  for (let ir = 0; ir <= tunSegR; ir++) {
    const rt = ir / tunSegR; // 0 = inner wall (r ~ 2.24), 1 = outer skirt (r ~ 3.60)
    for (let ia = 0; ia <= tunSegA; ia++) {
      const at = ia / tunSegA;
      const deg = THREE.MathUtils.lerp(TUNNEL_START_DEG, TUNNEL_END_DEG, at);
      const theta = deg * DEG;
      const r = THREE.MathUtils.lerp(2.20, 3.62, rt);
      const [x, z] = polarToXZ(r, theta);

      // Arch envelope: highest over track centerline (rt ~ 0.45), tapering toward portals & outer edge
      const portalFade = Math.sin(at * Math.PI);
      const archBell = Math.sin(rt * Math.PI);
      const ridgeH = 4.35 + (1.35 * portalFade + 0.35 * Math.sin(at * Math.PI * 3.0)) * archBell;
      const edgeY = THREE.MathUtils.lerp(3.95, 3.00, smoothstep(0.78, 1.0, rt));
      const y = rt > 0.78 ? THREE.MathUtils.lerp(ridgeH, edgeY, (rt - 0.78) / 0.22) : ridgeH;

      tunPos.push(x, y, z);

      const col = new THREE.Color();
      if (rt > 0.72 && Math.sin(deg * 0.4) > 0.1) {
        col.setRGB(0.29, 0.35, 0.43); // rocky mountain flank
      } else {
        col.setRGB(0.84, 0.90, 0.96); // snow blanket over tunnel
      }
      tunCol.push(col.r, col.g, col.b);
    }
  }

  for (let ir = 0; ir < tunSegR; ir++) {
    for (let ia = 0; ia < tunSegA; ia++) {
      const a = ir * (tunSegA + 1) + ia;
      const b = a + 1;
      const c = a + (tunSegA + 1);
      const d = c + 1;
      tunIdx.push(a, c, d, a, d, b);
    }
  }

  const tunGeo = new THREE.BufferGeometry();
  tunGeo.setAttribute('position', new THREE.Float32BufferAttribute(tunPos, 3));
  tunGeo.setAttribute('color', new THREE.Float32BufferAttribute(tunCol, 3));
  tunGeo.setIndex(tunIdx);
  tunGeo.computeVertexNormals();
  const tunMassif = new THREE.Mesh(tunGeo, snowMat);
  tunMassif.castShadow = true;
  tunMassif.receiveShadow = true;
  group.add(tunMassif);

  // Dark inner curved tunnel liner vault (r = 2.34..3.36, y = 3.04..4.20)
  const vaultPos = [];
  const vaultIdx = [];
  const vaultArcSteps = 10;
  for (let ia = 0; ia <= tunSegA; ia++) {
    const deg = THREE.MathUtils.lerp(TUNNEL_START_DEG, TUNNEL_END_DEG, ia / tunSegA);
    const theta = deg * DEG;
    for (let iv = 0; iv <= vaultArcSteps; iv++) {
      const phi = (iv / vaultArcSteps) * Math.PI; // 0 = outer edge, PI = inner edge
      const dr = Math.cos(phi) * 0.52;
      const dy = Math.sin(phi) * 1.12;
      const [x, z] = polarToXZ(TRACK_RADIUS + dr, theta);
      vaultPos.push(x, TRACK_Y + dy, z);
    }
  }
  for (let ia = 0; ia < tunSegA; ia++) {
    for (let iv = 0; iv < vaultArcSteps; iv++) {
      const a = ia * (vaultArcSteps + 1) + iv;
      const b = a + 1;
      const c = a + (vaultArcSteps + 1);
      const d = c + 1;
      vaultIdx.push(a, b, d, a, d, c);
    }
  }
  const vaultGeo = new THREE.BufferGeometry();
  vaultGeo.setAttribute('position', new THREE.Float32BufferAttribute(vaultPos, 3));
  vaultGeo.setIndex(vaultIdx);
  vaultGeo.computeVertexNormals();
  const vaultMesh = new THREE.Mesh(
    vaultGeo,
    new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.95, side: THREE.DoubleSide })
  );
  group.add(vaultMesh);

  // Twin Arched Stone Tunnel Portals at 148 deg and 278 deg
  const portalSnowMat = new THREE.MeshStandardMaterial({ color: 0xe6eff7, roughness: 0.72 });
  const portalLampMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: new THREE.Color(0xffa93a),
    emissiveIntensity: 2.5,
  });

  function buildTunnelPortal(deg) {
    const pGroup = new THREE.Group();
    const theta = deg * DEG;
    const [px, pz] = polarToXZ(TRACK_RADIUS, theta);
    pGroup.position.set(px, TRACK_Y, pz);
    // Tangent along track
    const tx = -Math.sin(theta);
    const tz = Math.cos(theta);
    pGroup.rotation.y = Math.atan2(tx, tz);

    // Left & right stone piers
    const pierGeo = new THREE.BoxGeometry(0.24, 0.85, 0.34);
    const leftPier = new THREE.Mesh(pierGeo, stoneMat);
    leftPier.position.set(-0.56, 0.42, 0);
    leftPier.castShadow = true;
    pGroup.add(leftPier);

    const rightPier = new THREE.Mesh(pierGeo, stoneMat);
    rightPier.position.set(0.56, 0.42, 0);
    rightPier.castShadow = true;
    pGroup.add(rightPier);

    // Horseshoe stone arch voussoirs
    const archBlocks = 9;
    for (let i = 0; i < archBlocks; i++) {
      const a = (i / (archBlocks - 1)) * Math.PI;
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.36), stoneMat);
      block.position.set(Math.cos(a) * 0.56, 0.78 + Math.sin(a) * 0.56, 0);
      block.rotation.z = a - Math.PI / 2;
      block.castShadow = true;
      pGroup.add(block);
    }

    // Overhanging sculpted snow cap on portal crown
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.66, 12, 8), portalSnowMat);
    cap.scale.set(1.2, 0.32, 0.65);
    cap.position.set(0, 1.38, 0);
    pGroup.add(cap);

    // Warm portal lantern above keystone
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), portalLampMat);
    lamp.position.set(0, 1.18, 0.21);
    pGroup.add(lamp);

    const lampGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffb347,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    lampGlow.scale.set(0.55, 0.55, 1);
    lampGlow.position.copy(lamp.position);
    pGroup.add(lampGlow);

    group.add(pGroup);
  }
  buildTunnelPortal(TUNNEL_START_DEG);
  buildTunnelPortal(TUNNEL_END_DEG);

  // =========================================================================
  // 4. 3-Arch Curved Alpine Stone Viaduct Bridge (deg 52 .. 132)
  // =========================================================================
  const viaductGroup = new THREE.Group();
  const numArches = 3;
  const spanDeg = VIADUCT_END_DEG - VIADUCT_START_DEG;

  // 4 tapered stone piers descending into the glacial gorge (y = 1.60 .. 3.00)
  for (let i = 0; i <= numArches; i++) {
    const deg = VIADUCT_START_DEG + (i / numArches) * spanDeg;
    const theta = deg * DEG;
    const [px, pz] = polarToXZ(TRACK_RADIUS, theta);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.48, 0.86), stoneMat);
    pier.position.set(px, 2.26, pz);
    pier.rotation.y = -theta;
    pier.castShadow = true;
    pier.receiveShadow = true;
    viaductGroup.add(pier);

    // Pier footing plinth
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.94), stoneMat);
    foot.position.set(px, 1.62, pz);
    foot.rotation.y = -theta;
    viaductGroup.add(foot);
  }

  // Curved viaduct deck & parapets
  const deckSteps = 28;
  for (let i = 0; i < deckSteps; i++) {
    const d0 = VIADUCT_START_DEG + (i / deckSteps) * spanDeg;
    const d1 = VIADUCT_START_DEG + ((i + 1) / deckSteps) * spanDeg;
    const dm = (d0 + d1) * 0.5;
    const theta = dm * DEG;
    const segLen = (spanDeg / deckSteps) * DEG * TRACK_RADIUS * 1.06;

    const [dx, dz] = polarToXZ(TRACK_RADIUS, theta);
    const deckBlock = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, segLen), stoneMat);
    deckBlock.position.set(dx, TRACK_Y - 0.08, dz);
    deckBlock.rotation.y = Math.atan2(-Math.sin(theta), Math.cos(theta));
    deckBlock.castShadow = true;
    deckBlock.receiveShadow = true;
    viaductGroup.add(deckBlock);

    // Low outer & inner stone parapets with snow cap
    for (const rOff of [-0.39, 0.39]) {
      const [rx, rz] = polarToXZ(TRACK_RADIUS + rOff, theta);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, segLen), stoneMat);
      wall.position.set(rx, TRACK_Y + 0.06, rz);
      wall.rotation.y = deckBlock.rotation.y;
      viaductGroup.add(wall);

      const snowRim = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, segLen * 0.98), portalSnowMat);
      snowRim.position.set(rx, TRACK_Y + 0.15, rz);
      snowRim.rotation.y = deckBlock.rotation.y;
      viaductGroup.add(snowRim);
    }
  }

  // 3 Stone Arches + Icicles underneath each span
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: 0xbceeff,
    emissive: 0x164a61,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.82,
    roughness: 0.1,
    metalness: 0.05,
  });

  for (let a = 0; a < numArches; a++) {
    const aStart = VIADUCT_START_DEG + (a / numArches) * spanDeg;
    const aEnd = VIADUCT_START_DEG + ((a + 1) / numArches) * spanDeg;
    const archSteps = 9;
    for (let s = 0; s < archSteps; s++) {
      const t = s / (archSteps - 1);
      const deg = THREE.MathUtils.lerp(aStart + 2.2, aEnd - 2.2, t);
      const theta = deg * DEG;
      const archH = Math.sin(t * Math.PI) * 0.68;
      const yArch = 2.22 + archH;
      const [ax, az] = polarToXZ(TRACK_RADIUS, theta);
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.18, 0.19), stoneMat);
      block.position.set(ax, yArch, az);
      block.rotation.y = Math.atan2(-Math.sin(theta), Math.cos(theta));
      block.castShadow = true;
      viaductGroup.add(block);

      // Spandrel wall fill above arch ring up to deck
      const spandrelH = Math.max(0.08, TRACK_Y - 0.12 - yArch);
      const spandrel = new THREE.Mesh(new THREE.BoxGeometry(0.76, spandrelH, 0.18), stoneMat);
      spandrel.position.set(ax, yArch + spandrelH * 0.5, az);
      spandrel.rotation.y = block.rotation.y;
      viaductGroup.add(spandrel);

      // Hanging translucent icicles under arch crown
      if (s % 2 === 1) {
        const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.16 + (s % 3) * 0.04, 6), icicleMat);
        icicle.rotation.x = Math.PI;
        icicle.position.set(ax, yArch - 0.13, az);
        viaductGroup.add(icicle);
      }
    }
  }
  group.add(viaductGroup);

  // =========================================================================
  // 5. Glacial Gorge, Frozen Waterfall & Plunge Pool (front-left)
  // =========================================================================
  const iceWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x57d0e8,
    emissive: new THREE.Color(0x165a73),
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.80,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  // Upper glacial stream basin behind/under viaduct (deg 68..116, r = 1.75..2.55, y = 2.04)
  const upperStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.82, 0.88, 0.08, 24, 1, false, 0, Math.PI * 0.6),
    iceWaterMat
  );
  upperStream.position.set(-0.18, 2.02, 1.88);
  upperStream.rotation.y = 0.65;
  group.add(upperStream);

  // Stepped waterfall ribbons cascading down from y = 2.05 to plunge pool y = 1.32
  for (let w = 0; w < 5; w++) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(0.62 - w * 0.05, 0.16, 0.22), iceWaterMat);
    const [wx, wz] = polarToXZ(2.42 + w * 0.15, (92 + (w % 2 === 0 ? -3 : 3)) * DEG);
    wf.position.set(wx, 1.96 - w * 0.14, wz);
    wf.rotation.y = -92 * DEG;
    wf.rotation.z = -0.35;
    group.add(wf);
  }

  // Front-left turquoise plunge pool nestled at gorge base (y = 1.32)
  const plungePool = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.82, 0.10, 24), iceWaterMat);
  plungePool.position.set(-0.08, 1.30, 2.94);
  plungePool.scale.set(1.25, 1, 0.68);
  group.add(plungePool);

  // Subtle turquoise under-glow inside plunge pool
  const poolLight = new THREE.PointLight(0x4be3ff, 2.6, 3.6, 1.8);
  poolLight.position.set(-0.12, 1.55, 3.05);
  group.add(poolLight);

  // =========================================================================
  // 6. Recessed Glowing Quartz Crystal Cavern (front-right cutaway, deg ~18)
  // =========================================================================
  const cavGroup = new THREE.Group();
  const cavTheta = CAVERN_CENTER_DEG * DEG;
  const [cx, cz] = polarToXZ(3.05, cavTheta);
  cavGroup.position.set(cx, 1.58, cz);
  cavGroup.rotation.y = Math.atan2(-Math.sin(cavTheta), Math.cos(cavTheta)) + Math.PI * 0.5;

  // Mine timber frame around cavern opening
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x472f1d, roughness: 0.85 });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.08), timberMat);
  postL.position.set(-0.56, 0.02, 0.28);
  cavGroup.add(postL);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.08), timberMat);
  postR.position.set(0.56, 0.02, 0.28);
  cavGroup.add(postR);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.10), timberMat);
  lintel.position.set(0, 0.44, 0.28);
  cavGroup.add(lintel);

  // Faceted glowing ice-cyan & warm-amber quartz crystals
  const cyanCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x7ef2ff,
    emissive: new THREE.Color(0x28c8f5),
    emissiveIntensity: 1.75,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.90,
  });
  const amberCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd073,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.45,
    roughness: 0.18,
    transparent: true,
    opacity: 0.92,
  });

  const crystalSpecs = [
    [-0.28, -0.26, 0.02, 0.08, 0.44, 0.25, -0.15, true],
    [-0.14, -0.22, -0.05, 0.065, 0.34, -0.18, 0.12, false],
    [0.02, -0.28, 0.06, 0.09, 0.52, 0.06, 0.18, true],
    [0.18, -0.24, -0.02, 0.07, 0.38, -0.28, -0.12, true],
    [0.32, -0.28, 0.04, 0.06, 0.30, -0.42, 0.08, false],
    [-0.36, 0.28, -0.05, 0.05, 0.24, 2.8, 0.2, true],
    [0.24, 0.30, 0.02, 0.055, 0.26, -2.9, -0.15, false],
  ];
  const crystalMeshes = [];
  for (const [x, y, z, rad, h, rz, rx, isCyan] of crystalSpecs) {
    const cMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0, rad, h, 5),
      isCyan ? cyanCrystalMat : amberCrystalMat
    );
    cMesh.position.set(x, y, z);
    cMesh.rotation.set(rx, 0.3, rz);
    cavGroup.add(cMesh);
    crystalMeshes.push(cMesh);
  }

  // Glowing cavern water puddle & warm miner's light
  const cavWater = new THREE.Mesh(new THREE.CircleGeometry(0.46, 18), iceWaterMat);
  cavWater.rotation.x = -Math.PI / 2;
  cavWater.position.set(0.02, -0.34, 0.14);
  cavGroup.add(cavWater);

  const cavLight = new THREE.PointLight(0x52dcff, 3.6, 3.2, 1.8);
  cavLight.position.set(0, 0.05, 0.18);
  cavGroup.add(cavLight);

  const cavWarmLight = new THREE.PointLight(0xffaa44, 2.4, 2.4, 1.8);
  cavWarmLight.position.set(-0.32, 0.24, 0.26);
  cavGroup.add(cavWarmLight);

  group.add(cavGroup);

  // =========================================================================
  // 7. 28 Snow-Laden Alpine Pine Trees (verified clear of track & bottle wall)
  // =========================================================================
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1b3a30, roughness: 0.85, flatShading: true });
  const pineSnowMat = new THREE.MeshStandardMaterial({ color: 0xe6eff7, roughness: 0.72, flatShading: true });

  function addPineTree(r, deg, scale = 1.0) {
    // Safety checks: keep clear of railway track (r = 2.85 +- 0.56) and inside bottle wall
    if (Math.abs(r - TRACK_RADIUS) < 0.56) return;
    const theta = deg * DEG;
    const [x, z] = polarToXZ(r, theta);
    let y = samplePeakHeight(x, z, r, deg);
    const gorgeMask = smoothstep(54, 68, deg) * (1.0 - smoothstep(116, 130, deg));
    const onTrackBand = smoothstep(2.36, 2.52, r) * (1.0 - smoothstep(3.15, 3.45, r));
    if (onTrackBand > 0 && gorgeMask < 0.25) {
      y = THREE.MathUtils.lerp(y, 3.00, onTrackBand);
    }
    if (r > getInnerRadiusAtY(y + 0.5) - 0.42) return;

    const tree = new THREE.Group();
    tree.position.set(x, y - 0.12, z);
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.052, 0.34, 7), trunkMat);
    trunk.position.y = 0.16;
    trunk.castShadow = true;
    tree.add(trunk);

    const tiers = [
      { y: 0.30, rad: 0.21, h: 0.30 },
      { y: 0.48, rad: 0.16, h: 0.26 },
      { y: 0.64, rad: 0.11, h: 0.22 },
    ];
    for (const t of tiers) {
      const bough = new THREE.Mesh(new THREE.ConeGeometry(t.rad, t.h, 7), pineMat);
      bough.position.y = t.y;
      bough.castShadow = true;
      tree.add(bough);

      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(t.rad * 0.92, t.h * 0.68, 7), pineSnowMat);
      snowCap.position.y = t.y + t.h * 0.18;
      tree.add(snowCap);
    }

    group.add(tree);
  }

  const treeCoords = [
    [1.82, -32, 0.95], [2.12, -26, 0.78], [1.28, -42, 1.05], [1.65, -55, 0.92],
    [1.10, 44, 0.88], [1.45, 50, 0.76], [2.10, 48, 0.85], [3.38, 36, 0.80],
    [3.42, 18, 0.72], [3.40, -10, 0.86], [3.42, -35, 0.90], [3.44, 140, 0.82],
    [2.05, 140, 0.96], [1.85, 160, 0.84], [1.35, 128, 0.78], [0.95, 110, 0.90],
    [0.72, 75, 0.85], [1.18, 65, 0.74], [1.92, -68, 1.02], [1.55, -82, 0.88],
    [0.90, -105, 0.92], [1.45, -135, 0.84], [1.88, -162, 0.78], [1.30, -175, 0.90],
    [0.65, 15, 0.96], [0.95, -15, 0.82], [2.22, 134, 0.74], [3.44, 46, 0.74],
  ];
  for (const [r, deg, sc] of treeCoords) {
    addPineTree(r, deg, sc);
  }

  // =========================================================================
  // 8. 3 Stylized Drifting Miniature Clouds in Upper Shoulder (y = 7.7..8.7)
  // =========================================================================
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xeef3f8,
    emissive: new THREE.Color(0x283645),
    emissiveIntensity: 0.28,
    roughness: 0.92,
  });
  const clouds = [];
  const cloudConfigs = [
    { angle: 0.8, radius: 1.45, y: 8.15, speed: 0.08, scale: 1.0 },
    { angle: 2.9, radius: 1.55, y: 7.75, speed: 0.06, scale: 0.88 },
    { angle: 4.8, radius: 1.25, y: 8.65, speed: 0.095, scale: 0.78 },
  ];
  for (const cfg of cloudConfigs) {
    const cg = new THREE.Group();
    const puffs = [
      [0, 0, 0, 0.24],
      [-0.22, -0.04, 0.04, 0.18],
      [0.23, -0.03, -0.03, 0.19],
      [0.06, 0.11, 0.02, 0.16],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 12, 10), cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.y = 0.72;
      cg.add(puff);
    }
    cg.scale.setScalar(cfg.scale);
    cg.position.set(Math.cos(cfg.angle) * cfg.radius, cfg.y, Math.sin(cfg.angle) * cfg.radius);
    group.add(cg);
    clouds.push({ mesh: cg, cfg });
  }

  scene.add(group);

  return {
    group,
    update(elapsed) {
      for (const { mesh, cfg } of clouds) {
        const a = cfg.angle + elapsed * cfg.speed;
        mesh.position.set(
          Math.cos(a) * cfg.radius,
          cfg.y + Math.sin(elapsed * 0.7 + cfg.angle) * 0.08,
          Math.sin(a) * cfg.radius
        );
        mesh.rotation.y = -a;
      }
      // Gentle crystal shimmer
      cyanCrystalMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 1.8) * 0.25;
      amberCrystalMat.emissiveIntensity = 1.38 + Math.cos(elapsed * 1.4) * 0.20;
    },
  };
}
