import * as THREE from 'three';
import {
  DEG,
  TRACK_RADIUS,
  TRACK_Y,
  VIADUCT_START_DEG,
  VIADUCT_END_DEG,
  STATION_CENTER_DEG,
  getInnerRadiusAtY,
  polarToXZ,
} from './constants.js';
import { createSteamSpriteTexture, createGlowSpriteTexture } from '../textures/proceduralTextures.js';

function angDiffDeg(a, b) {
  return ((a - b + 540) % 360) - 180;
}

export function createTrainAndTracks(scene) {
  const group = new THREE.Group();
  group.name = 'TrainAndTracks';

  const glowTex = createGlowSpriteTexture();
  const steamTex = createSteamSpriteTexture();

  // =========================================================================
  // 1. Circular Narrow-Gauge Railway Track (R = 2.85, y = 3.05)
  // =========================================================================
  // Snow-dusted gravel ballast arcs (skipping the stone viaduct deck)
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x454b54, roughness: 0.92 });
  const ballastSteps = 96;
  for (let i = 0; i < ballastSteps; i++) {
    const deg = ((i + 0.5) / ballastSteps) * 360;
    if (deg >= VIADUCT_START_DEG - 0.5 && deg <= VIADUCT_END_DEG + 0.5) continue;
    const theta = deg * DEG;
    const segLen = (360 / ballastSteps) * DEG * TRACK_RADIUS * 1.05;
    const [bx, bz] = polarToXZ(TRACK_RADIUS, theta);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, segLen), ballastMat);
    bed.position.set(bx, TRACK_Y - 0.015, bz);
    bed.rotation.y = Math.atan2(-Math.sin(theta), Math.cos(theta));
    bed.receiveShadow = true;
    group.add(bed);
  }

  // 96 Weathered Wooden Sleepers (InstancedMesh)
  const sleeperCount = 96;
  const sleeperGeo = new THREE.BoxGeometry(0.52, 0.036, 0.075);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.88 });
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  sleepers.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const theta = (i / sleeperCount) * Math.PI * 2;
    const [sx, sz] = polarToXZ(TRACK_RADIUS, theta);
    dummy.position.set(sx, TRACK_Y + 0.02, sz);
    dummy.rotation.set(0, Math.atan2(-Math.sin(theta), Math.cos(theta)), 0);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  group.add(sleepers);

  // Twin Continuous Gleaming Steel Rails
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xc2cdd8,
    metalness: 0.92,
    roughness: 0.22,
  });
  for (const railR of [TRACK_RADIUS - 0.145, TRACK_RADIUS + 0.145]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(railR, 0.018, 8, 128), railMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = TRACK_Y + 0.052;
    group.add(rail);
  }

  // =========================================================================
  // 2. Hero Red Alpine Express (3 Articulated Cars, built facing +Z)
  // =========================================================================
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xc92424,
    roughness: 0.28,
    metalness: 0.16,
  });
  const blackIronMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e24,
    roughness: 0.56,
    metalness: 0.45,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad56,
    metalness: 0.88,
    roughness: 0.22,
  });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf0e3ca, roughness: 0.55 });
  const roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.78 });
  const snowRoofMat = new THREE.MeshStandardMaterial({ color: 0xeaf2f9, roughness: 0.70 });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b0,
    emissive: new THREE.Color(0xffb242),
    emissiveIntensity: 2.0,
  });
  const headlampMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: new THREE.Color(0xffd275),
    emissiveIntensity: 3.4,
  });

  // --- Locomotive ---
  const loco = new THREE.Group();
  group.add(loco);

  const wheelRadius = 0.082;
  const wheelY = wheelRadius;
  const wheelPairsZ = [-0.26, 0.0, 0.24];
  const sideRods = [];

  for (const wz of wheelPairsZ) {
    for (const wx of [-0.15, 0.15]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.032, 16), crimsonMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, wheelY, wz);
      loco.add(wheel);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 12), brassMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, wheelY, wz);
      loco.add(hub);
    }
  }
  // Animated side connecting rods
  for (const wx of [-0.175, 0.175]) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.54), brassMat);
    rod.position.set(wx, wheelY, -0.01);
    loco.add(rod);
    sideRods.push({ mesh: rod, baseX: wx, baseY: wheelY });
  }

  // Chassis & Crimson Cowcatcher Snowplow
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.86), blackIronMat);
  chassis.position.set(0, 0.15, -0.02);
  chassis.castShadow = true;
  loco.add(chassis);

  const plow = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.22, 4), crimsonMat);
  plow.rotation.x = Math.PI / 2;
  plow.rotation.y = Math.PI / 4;
  plow.scale.set(1.15, 0.72, 0.62);
  plow.position.set(0, 0.10, 0.44);
  loco.add(plow);

  // Glossy Crimson Boiler + Black Smokebox
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.42, 20), crimsonMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.31, 0.06);
  boiler.castShadow = true;
  loco.add(boiler);

  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.18, 20), blackIronMat);
  smokebox.rotation.x = Math.PI / 2;
  smokebox.position.set(0, 0.31, 0.34);
  smokebox.castShadow = true;
  loco.add(smokebox);

  // Brass Boiler Bands & Steam Dome
  for (const bz of [-0.08, 0.08, 0.22]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.01, 8, 24), brassMat);
    band.position.set(0, 0.31, bz);
    loco.add(band);
  }
  const steamDome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), brassMat);
  steamDome.position.set(0, 0.45, 0.06);
  loco.add(steamDome);

  // Side water tanks (crimson)
  for (const sx of [-0.155, 0.155]) {
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, 0.36), crimsonMat);
    tank.position.set(sx, 0.28, 0.04);
    loco.add(tank);
  }

  // Tall flared brass-rimmed smokestack
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.24, 14), blackIronMat);
  stack.position.set(0, 0.52, 0.34);
  stack.castShadow = true;
  loco.add(stack);

  const stackRim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 16), brassMat);
  stackRim.rotation.x = Math.PI / 2;
  stackRim.position.set(0, 0.64, 0.34);
  loco.add(stackRim);

  const chimneyEmitAnchor = new THREE.Object3D();
  chimneyEmitAnchor.position.set(0, 0.68, 0.34);
  loco.add(chimneyEmitAnchor);

  // Engineer's Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.30), crimsonMat);
  cab.position.set(0, 0.34, -0.29);
  cab.castShadow = true;
  loco.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.35), roofDarkMat);
  cabRoof.position.set(0, 0.53, -0.29);
  loco.add(cabRoof);
  const cabSnow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.31), snowRoofMat);
  cabSnow.position.set(0, 0.56, -0.29);
  loco.add(cabSnow);

  // Illuminated Cab Windows
  for (const cx of [-0.193, 0.193]) {
    const cWin = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.13, 0.16), warmWindowMat);
    cWin.position.set(cx, 0.38, -0.29);
    loco.add(cWin);
  }

  // Golden Headlamp + Translucent Volumetric Beam Cone + Dynamic SpotLight
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 12), brassMat);
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 0.34, 0.44);
  loco.add(lampHousing);

  const lampLens = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 12), headlampMat);
  lampLens.position.set(0, 0.34, 0.47);
  loco.add(lampLens);

  const headGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffd57c,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  headGlow.scale.set(0.46, 0.46, 1);
  headGlow.position.set(0, 0.34, 0.49);
  loco.add(headGlow);

  // Volumetric beam cone projecting ahead
  const beamGeo = new THREE.ConeGeometry(0.42, 1.45, 20, 1, true);
  beamGeo.translate(0, -0.725, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffda88,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headBeam = new THREE.Mesh(beamGeo, beamMat);
  headBeam.position.set(0, 0.33, 0.48);
  loco.add(headBeam);

  const locoSpot = new THREE.SpotLight(0xffd27a, 11.5, 5.5, Math.PI * 0.22, 0.65, 1.6);
  locoSpot.position.set(0, 0.34, 0.48);
  const locoTarget = new THREE.Object3D();
  locoTarget.position.set(0, 0.12, 2.2);
  loco.add(locoTarget);
  locoSpot.target = locoTarget;
  loco.add(locoSpot);

  // --- 2 Articulated Vintage Panorama Carriages ---
  function buildCarriage(isLast) {
    const car = new THREE.Group();
    const carChassis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.72), blackIronMat);
    carChassis.position.set(0, 0.13, 0);
    carChassis.castShadow = true;
    car.add(carChassis);

    for (const wz of [-0.22, 0.22]) {
      for (const wx of [-0.145, 0.145]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.03, 12), blackIronMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.064, wz);
        car.add(w);
      }
    }

    // Crimson lower body + Ivory upper window band
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.15, 0.68), crimsonMat);
    lower.position.set(0, 0.23, 0);
    lower.castShadow = true;
    car.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.66), creamMat);
    upper.position.set(0, 0.37, 0);
    car.add(upper);

    // 4 Glowing panoramic windows per side
    for (const wx of [-0.174, 0.174]) {
      for (const wz of [-0.21, -0.07, 0.07, 0.21]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.10, 0.095), warmWindowMat);
        win.position.set(wx, 0.37, wz);
        car.add(win);
      }
    }

    // Dark curved roof + snow blanket
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.72), roofDarkMat);
    roof.position.set(0, 0.47, 0);
    roof.castShadow = true;
    car.add(roof);
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.68), snowRoofMat);
    roofSnow.position.set(0, 0.505, 0);
    car.add(roofSnow);

    // Dark accordion gangway on front
    const gangway = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.08), blackIronMat);
    gangway.position.set(0, 0.29, 0.37);
    car.add(gangway);

    // Glowing ruby tail lantern on rear carriage
    if (isLast) {
      const tailLantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xff5a5a,
          emissive: new THREE.Color(0xff2222),
          emissiveIntensity: 2.8,
        })
      );
      tailLantern.position.set(0, 0.25, -0.36);
      car.add(tailLantern);
    }

    group.add(car);
    return car;
  }

  const car1 = buildCarriage(false);
  const car2 = buildCarriage(true);

  // =========================================================================
  // 3. Pooled 3D Locomotive Steam Plume
  // =========================================================================
  const steamPool = [];
  const steamCount = 44;
  for (let i = 0; i < steamCount; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: steamTex,
        color: 0xfaf2e8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    sp.renderOrder = 18;
    group.add(sp);
    steamPool.push({
      sprite: sp,
      active: false,
      age: 0,
      life: 1.6,
      vx: 0,
      vy: 0,
      vz: 0,
      baseScale: 0.16,
    });
  }
  let steamCursor = 0;
  let steamSpawnAcc = 0;
  let whistleFlash = 0;

  function spawnSteamPuff(pos, speedBoost = 1.0, scaleBoost = 1.0) {
    const p = steamPool[steamCursor];
    steamCursor = (steamCursor + 1) % steamCount;
    p.active = true;
    p.age = 0;
    p.life = (1.35 + Math.random() * 0.75) * (speedBoost > 1.2 ? 1.25 : 1.0);
    p.vx = (Math.random() - 0.5) * 0.18;
    p.vy = (0.48 + Math.random() * 0.28) * speedBoost;
    p.vz = (Math.random() - 0.5) * 0.18;
    p.baseScale = (0.14 + Math.random() * 0.08) * scaleBoost;
    p.sprite.position.copy(pos);
    p.sprite.scale.setScalar(p.baseScale);
  }

  // Train state (thetaDeg decreases = clockwise: tunnel exit 148 -> viaduct 132..52 -> station 12 -> tunnel entry 278)
  let headDeg = 94; // Start heroically right on the front viaduct!
  let running = true;
  let currentSpeedDeg = 22.0;
  let stopAtStation = false;
  let stationDwellTimer = 0;
  let wheelPhase = 0;

  const tempChimneyPos = new THREE.Vector3();
  const tempCarPos = new THREE.Vector3();

  function placeCarAtDeg(carObj, deg) {
    const theta = deg * DEG;
    const [x, z] = polarToXZ(TRACK_RADIUS, theta);
    carObj.position.set(x, TRACK_Y + 0.06, z);
    // Clockwise forward tangent: d(-theta): (sin(theta), 0, -cos(theta))
    const tx = Math.sin(theta);
    const tz = -Math.cos(theta);
    carObj.rotation.y = Math.atan2(tx, tz);
  }

  // Initial placement
  placeCarAtDeg(loco, headDeg);
  placeCarAtDeg(car1, headDeg + 17.5);
  placeCarAtDeg(car2, headDeg + 34.0);

  scene.add(group);

  return {
    group,
    setRunning(val) {
      running = val;
    },
    isRunning() {
      return running;
    },
    setStopAtStation(val) {
      stopAtStation = val;
    },
    triggerWhistleBurst() {
      whistleFlash = 1.0;
      chimneyEmitAnchor.getWorldPosition(tempChimneyPos);
      for (let i = 0; i < 8; i++) {
        spawnSteamPuff(tempChimneyPos, 1.55, 1.45);
      }
    },
    getLocomotivePose() {
      const theta = headDeg * DEG;
      const [x, z] = polarToXZ(TRACK_RADIUS, theta);
      return {
        position: new THREE.Vector3(x, TRACK_Y + 0.35, z),
        forward: new THREE.Vector3(Math.sin(theta), 0, -Math.cos(theta)).normalize(),
        deg: ((headDeg % 360) + 360) % 360,
      };
    },
    update(elapsed, dt) {
      // Target speed with optional station stop
      let targetSpeed = running ? 22.0 : 0.0;
      const normDeg = ((headDeg % 360) + 360) % 360;
      if (running && stopAtStation) {
        const distToSt = Math.abs(angDiffDeg(normDeg, STATION_CENTER_DEG));
        if (distToSt < 2.2 && stationDwellTimer <= 0) {
          stationDwellTimer = 2.6;
        }
        if (stationDwellTimer > 0) {
          stationDwellTimer -= dt;
          targetSpeed = 0;
        } else if (distToSt < 14) {
          targetSpeed = 10.5;
        }
      }

      currentSpeedDeg = THREE.MathUtils.lerp(currentSpeedDeg, targetSpeed, Math.min(1, dt * 3.5));
      headDeg -= currentSpeedDeg * dt;
      if (headDeg < -360) headDeg += 360;

      placeCarAtDeg(loco, headDeg);
      placeCarAtDeg(car1, headDeg + 17.5);
      placeCarAtDeg(car2, headDeg + 34.0);

      // Connecting side rods animation
      wheelPhase += currentSpeedDeg * dt * 0.42;
      for (const rod of sideRods) {
        rod.mesh.position.y = rod.baseY + Math.sin(wheelPhase) * 0.022;
        rod.mesh.position.z = -0.01 + Math.cos(wheelPhase) * 0.022;
      }

      // Whistle headlamp flare
      if (whistleFlash > 0) {
        whistleFlash = Math.max(0, whistleFlash - dt * 1.4);
      }
      headlampMat.emissiveIntensity = 3.4 + whistleFlash * 2.4;
      beamMat.opacity = 0.14 + whistleFlash * 0.12;

      // Steam emission from locomotive chimney tip
      chimneyEmitAnchor.getWorldPosition(tempChimneyPos);
      const emitRate = currentSpeedDeg > 1.5 ? 14 : 4.5;
      steamSpawnAcc += dt * emitRate;
      while (steamSpawnAcc >= 1.0) {
        steamSpawnAcc -= 1.0;
        spawnSteamPuff(tempChimneyPos, currentSpeedDeg > 2 ? 1.0 : 0.72, 1.0);
      }

      // Update pooled steam puffs (stay safely inside bottle walls)
      for (const p of steamPool) {
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          p.sprite.material.opacity = 0;
          continue;
        }
        const t = p.age / p.life;
        tempCarPos.copy(p.sprite.position);
        tempCarPos.x += p.vx * dt;
        tempCarPos.y += p.vy * dt;
        tempCarPos.z += p.vz * dt;

        // Clamp inside bottle radius
        const maxR = getInnerRadiusAtY(tempCarPos.y) - 0.30;
        const r = Math.hypot(tempCarPos.x, tempCarPos.z);
        if (r > maxR && r > 1e-4) {
          tempCarPos.x *= maxR / r;
          tempCarPos.z *= maxR / r;
        }
        p.sprite.position.copy(tempCarPos);
        const s = p.baseScale * (1.0 + t * 2.6);
        p.sprite.scale.setScalar(s);
        p.sprite.material.opacity = Math.sin(t * Math.PI) * 0.42;
      }
    },
  };
}
