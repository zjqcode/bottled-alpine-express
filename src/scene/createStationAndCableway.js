import * as THREE from 'three';
import {
  DEG,
  TRACK_Y,
  STATION_CENTER_DEG,
  STATION_CENTER_R,
  PLATFORM_START_DEG,
  PLATFORM_END_DEG,
  SUMMIT_HUT_POS,
  CABLE_PYLON_POS,
  CABLE_UPPER_ANCHOR,
  polarToXZ,
} from './constants.js';
import {
  createStationSignTexture,
  createClockFaceTexture,
  createGlowSpriteTexture,
} from '../textures/proceduralTextures.js';

export function createStationAndCableway(scene) {
  const group = new THREE.Group();
  group.name = 'StationAndCableway';

  const glowTex = createGlowSpriteTexture();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.88 });
  const timberDarkMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.84 });
  const timberWarmMat = new THREE.MeshStandardMaterial({ color: 0x72492c, roughness: 0.78 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xe2d5bf, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.86 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe9f1f8, roughness: 0.70 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xcda050, metalness: 0.85, roughness: 0.25 });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: new THREE.Color(0xffa93b),
    emissiveIntensity: 1.55,
    roughness: 0.3,
  });

  // =========================================================================
  // 1. Alpenhalt Swiss Chalet Station (front-right terrace, facing track & +X/+Z)
  // =========================================================================
  const stationGroup = new THREE.Group();
  const stTheta = STATION_CENTER_DEG * DEG;
  const [sx, sz] = polarToXZ(STATION_CENTER_R, stTheta);
  stationGroup.position.set(sx, 3.00, sz);
  // Face radially outward toward the curved platform & track
  stationGroup.rotation.y = Math.atan2(sx, sz);
  group.add(stationGroup);

  // Stone plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 0.74), stoneMat);
  plinth.position.y = 0.08;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  stationGroup.add(plinth);

  // Ground-floor warm cedar timber chalet body
  const groundFloor = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.44, 0.64), timberWarmMat);
  groundFloor.position.y = 0.38;
  groundFloor.castShadow = true;
  groundFloor.receiveShadow = true;
  stationGroup.add(groundFloor);

  // Upper half-timbered gable story
  const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.58), plasterMat);
  upperFloor.position.y = 0.77;
  upperFloor.castShadow = true;
  stationGroup.add(upperFloor);

  // Corner timber framing posts
  for (const px of [-0.46, 0.46]) {
    for (const pz of [-0.29, 0.29]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.82, 0.055), timberDarkMat);
      post.position.set(px, 0.56, pz);
      stationGroup.add(post);
    }
  }

  // Steep pitched alpine roof (two sloped roof planes + gable fill)
  const roofPitch = 0.62;
  for (const side of [-1, 1]) {
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.055, 0.54), roofMat);
    roofSlab.position.set(0, 1.07, side * 0.20);
    roofSlab.rotation.x = side * roofPitch;
    roofSlab.castShadow = true;
    stationGroup.add(roofSlab);

    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.06, 0.50), snowMat);
    roofSnow.position.set(0, 1.12, side * 0.20);
    roofSnow.rotation.x = side * roofPitch;
    stationGroup.add(roofSnow);
  }
  // Roof ridge beam
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 0.09), snowMat);
  ridge.position.set(0, 1.24, 0);
  stationGroup.add(ridge);

  // Front platform awning (on +Z side facing track)
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 0.34), timberDarkMat);
  awning.position.set(0, 0.60, 0.44);
  awning.rotation.x = 0.22;
  awning.castShadow = true;
  stationGroup.add(awning);
  const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.04, 0.31), snowMat);
  awningSnow.position.set(0, 0.635, 0.44);
  awningSnow.rotation.x = 0.22;
  stationGroup.add(awningSnow);

  // Illuminated mullioned windows (front, back, sides, attic)
  const winFrontL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 0.03), warmWinMat);
  winFrontL.position.set(-0.26, 0.39, 0.325);
  stationGroup.add(winFrontL);
  const winFrontR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 0.03), warmWinMat);
  winFrontR.position.set(0.26, 0.39, 0.325);
  stationGroup.add(winFrontR);
  // Warm arched station doorway
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.03), timberDarkMat);
  door.position.set(0, 0.32, 0.325);
  stationGroup.add(door);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.035), warmWinMat);
  doorGlass.position.set(0, 0.38, 0.326);
  stationGroup.add(doorGlass);

  // Upper & side windows
  for (const ux of [-0.22, 0.22]) {
    const uw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.03), warmWinMat);
    uw.position.set(ux, 0.78, 0.295);
    stationGroup.add(uw);
  }
  for (const sxSide of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.22), warmWinMat);
    sw.position.set(sxSide * 0.495, 0.40, 0);
    stationGroup.add(sw);
    const swTop = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.16), warmWinMat);
    swTop.position.set(sxSide * 0.465, 0.78, 0);
    stationGroup.add(swTop);
  }

  // High-DPI illuminated "ALPENHALT · 2480m" Signboard
  const signTex = createStationSignTexture();
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.17, 0.035),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0.28,
      roughness: 0.45,
    })
  );
  signBoard.position.set(0, 0.70, 0.56);
  stationGroup.add(signBoard);

  // Glowing Station Clock with rotating hands
  const clockTex = createClockFaceTexture();
  const clockCase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20), brassMat);
  clockCase.rotation.x = Math.PI / 2;
  clockCase.position.set(0, 0.94, 0.31);
  stationGroup.add(clockCase);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.095, 20),
    new THREE.MeshStandardMaterial({
      map: clockTex,
      emissive: new THREE.Color(0xffe6aa),
      emissiveMap: clockTex,
      emissiveIntensity: 0.85,
    })
  );
  clockFace.position.set(0, 0.94, 0.332);
  stationGroup.add(clockFace);

  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.046, 0.01),
    new THREE.MeshBasicMaterial({ color: 0x1c140e })
  );
  hourHand.geometry.translate(0, 0.018, 0);
  hourHand.position.set(0, 0.94, 0.336);
  stationGroup.add(hourHand);

  const minHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.068, 0.01),
    new THREE.MeshBasicMaterial({ color: 0x1c140e })
  );
  minHand.geometry.translate(0, 0.028, 0);
  minHand.position.set(0, 0.94, 0.338);
  stationGroup.add(minHand);

  // Stone Chimney on Chalet Roof
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), stoneMat);
  chimney.position.set(-0.28, 1.24, -0.10);
  chimney.castShadow = true;
  stationGroup.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.04, 0.20), snowMat);
  chimneyCap.position.set(-0.28, 1.47, -0.10);
  stationGroup.add(chimneyCap);

  // Cozy golden PointLight radiating from station onto snow & tracks
  const stationLight = new THREE.PointLight(0xffb454, 4.4, 4.4, 1.7);
  stationLight.position.set(0, 0.62, 0.72);
  stationGroup.add(stationLight);

  // =========================================================================
  // 2. Curved Timber Station Platform & Storytelling Props
  // =========================================================================
  const platSteps = 18;
  const platSpan = PLATFORM_END_DEG - PLATFORM_START_DEG;
  for (let i = 0; i < platSteps; i++) {
    const deg = PLATFORM_START_DEG + ((i + 0.5) / platSteps) * platSpan;
    const theta = deg * DEG;
    const segLen = (platSpan / platSteps) * DEG * 2.38 * 1.04;
    const [px, pz] = polarToXZ(2.38, theta);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, segLen), timberDarkMat);
    plank.position.set(px, TRACK_Y + 0.03, pz);
    plank.rotation.y = Math.atan2(-Math.sin(theta), Math.cos(theta));
    plank.receiveShadow = true;
    plank.castShadow = true;
    group.add(plank);
  }

  // Two vintage cast-iron platform lampposts
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, metalness: 0.65, roughness: 0.45 });
  for (const lampDeg of [-4, 30]) {
    const [lx, lz] = polarToXZ(2.32, lampDeg * DEG);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.56, 8), ironMat);
    post.position.set(lx, TRACK_Y + 0.35, lz);
    group.add(post);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), warmWinMat);
    bulb.position.set(lx, TRACK_Y + 0.65, lz);
    group.add(bulb);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffc66e,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(0.45, 0.45, 1);
    halo.position.copy(bulb.position);
    group.add(halo);
  }

  // Waiting bench, stacked vintage leather suitcases, crimson postbox & wooden skis
  const [bx, bz] = polarToXZ(2.30, 21 * DEG);
  const bench = new THREE.Group();
  bench.position.set(bx, TRACK_Y + 0.08, bz);
  bench.rotation.y = Math.atan2(bx, bz);
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.10), timberWarmMat);
  benchSeat.position.y = 0.06;
  bench.add(benchSeat);
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.02), timberWarmMat);
  benchBack.position.set(0, 0.11, -0.045);
  bench.add(benchBack);
  group.add(bench);

  // Stack of 3 vintage leather suitcases
  const [cxS, czS] = polarToXZ(2.26, 4 * DEG);
  const caseColors = [0x8c5327, 0x702323, 0xb88642];
  for (let i = 0; i < 3; i++) {
    const sc = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 - i * 0.02, 0.06, 0.10 - i * 0.015),
      new THREE.MeshStandardMaterial({ color: caseColors[i], roughness: 0.68 })
    );
    sc.position.set(cxS, TRACK_Y + 0.11 + i * 0.06, czS);
    sc.rotation.y = 0.35 + i * 0.25;
    group.add(sc);
  }

  // Tiny crimson alpine postbox
  const [pxB, pzB] = polarToXZ(2.28, -9 * DEG);
  const postbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.18, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xc22727, roughness: 0.42 })
  );
  postbox.position.set(pxB, TRACK_Y + 0.17, pzB);
  group.add(postbox);

  // Stylized miniature station master / traveler with crimson scarf & glowing lantern
  const [txF, tzF] = polarToXZ(2.37, 13 * DEG);
  const figure = new THREE.Group();
  figure.position.set(txF, TRACK_Y + 0.08, tzF);
  const coat = new THREE.Mesh(
    new THREE.ConeGeometry(0.048, 0.16, 8),
    new THREE.MeshStandardMaterial({ color: 0x1d2838, roughness: 0.8 })
  );
  coat.position.y = 0.08;
  figure.add(coat);
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.012, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xd12626, roughness: 0.6 })
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.155;
  figure.add(scarf);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf1cba9, roughness: 0.7 })
  );
  head.position.y = 0.19;
  figure.add(head);
  const handLamp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), warmWinMat);
  handLamp.position.set(0.055, 0.09, 0.03);
  figure.add(handLamp);
  group.add(figure);

  // Semaphore railway signal post outside track at 48 deg
  const [sigX, sigZ] = polarToXZ(3.26, 48 * DEG);
  const sigGroup = new THREE.Group();
  sigGroup.position.set(sigX, 3.00, sigZ);
  const sigMast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.78, 8), ironMat);
  sigMast.position.y = 0.39;
  sigGroup.add(sigMast);
  const sigArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.045, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xd6332c, roughness: 0.5 })
  );
  sigArm.position.set(0.10, 0.70, 0);
  sigArm.rotation.z = 0.35;
  sigGroup.add(sigArm);
  const sigLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0x6bffa8,
      emissive: new THREE.Color(0x28e882),
      emissiveIntensity: 2.2,
    })
  );
  sigLamp.position.set(0, 0.77, 0.03);
  sigGroup.add(sigLamp);
  group.add(sigGroup);

  // =========================================================================
  // 3. Summit Observatory / Signal Hut (western peak crag)
  // =========================================================================
  const hutGroup = new THREE.Group();
  hutGroup.position.copy(SUMMIT_HUT_POS);
  hutGroup.rotation.y = 0.42;
  group.add(hutGroup);

  const hutBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.48), stoneMat);
  hutBase.position.y = 0.12;
  hutBase.castShadow = true;
  hutGroup.add(hutBase);

  const hutWalls = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.40), timberWarmMat);
  hutWalls.position.y = 0.38;
  hutWalls.castShadow = true;
  hutGroup.add(hutWalls);

  const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 4), roofMat);
  hutRoof.rotation.y = Math.PI / 4;
  hutRoof.position.y = 0.69;
  hutRoof.castShadow = true;
  hutGroup.add(hutRoof);

  const hutSnowRoof = new THREE.Mesh(new THREE.ConeGeometry(0.40, 0.30, 4), snowMat);
  hutSnowRoof.rotation.y = Math.PI / 4;
  hutSnowRoof.position.y = 0.725;
  hutGroup.add(hutSnowRoof);

  // Warm glowing turret beacon (echoing lighthouse in reference!)
  const hutBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), warmWinMat);
  hutBeacon.position.set(0, 0.90, 0);
  hutGroup.add(hutBeacon);

  const hutBeaconHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc66e,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  hutBeaconHalo.scale.set(0.65, 0.65, 1);
  hutBeaconHalo.position.copy(hutBeacon.position);
  hutGroup.add(hutBeaconHalo);

  const hutLight = new THREE.PointLight(0xffb556, 3.8, 4.2, 1.8);
  hutLight.position.set(0, 0.92, 0.1);
  hutGroup.add(hutLight);

  const hutWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.03), warmWinMat);
  hutWin.position.set(0, 0.38, 0.205);
  hutGroup.add(hutWin);

  // Slowly turning brass weather vane
  const vane = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.012), brassMat);
  vane.position.set(0, 1.04, 0);
  hutGroup.add(vane);

  // =========================================================================
  // 4. Animated Miniature Alpine Cable Car (Station Pylon <-> Summit Hut)
  // =========================================================================
  // Timber valley pylon near station ridge
  const pylonBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 0.24), timberDarkMat);
  pylonBase.position.set(CABLE_PYLON_POS.x, CABLE_PYLON_POS.y - 0.62, CABLE_PYLON_POS.z);
  pylonBase.castShadow = true;
  group.add(pylonBase);
  const pylonCross = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), brassMat);
  pylonCross.position.copy(CABLE_PYLON_POS);
  pylonCross.rotation.y = Math.atan2(
    CABLE_UPPER_ANCHOR.x - CABLE_PYLON_POS.x,
    CABLE_UPPER_ANCHOR.z - CABLE_PYLON_POS.z
  ) + Math.PI / 2;
  group.add(pylonCross);

  // Twin taut steel suspension cables
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, metalness: 0.8, roughness: 0.35 });
  const cableDir = new THREE.Vector3().subVectors(CABLE_UPPER_ANCHOR, CABLE_PYLON_POS);
  const cableLen = cableDir.length();
  const cableMid = new THREE.Vector3().addVectors(CABLE_PYLON_POS, CABLE_UPPER_ANCHOR).multiplyScalar(0.5);
  const cableQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    cableDir.clone().normalize()
  );

  for (const offset of [-0.045, 0.045]) {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, cableLen, 6), cableMat);
    wire.position.copy(cableMid);
    wire.position.z += offset;
    wire.quaternion.copy(cableQuat);
    group.add(wire);
  }

  // Crimson-and-gold Gondola Cabin
  const gondolaPivot = new THREE.Group();
  group.add(gondolaPivot);

  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.10), brassMat);
  gondolaPivot.add(trolley);

  const cabinSwinger = new THREE.Group();
  gondolaPivot.add(cabinSwinger);

  const hangerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), brassMat);
  hangerArm.position.y = -0.11;
  cabinSwinger.add(hangerArm);

  const cabinLower = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.14, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xc92525, roughness: 0.32, metalness: 0.15 })
  );
  cabinLower.position.y = -0.34;
  cabinLower.castShadow = true;
  cabinSwinger.add(cabinLower);

  const cabinWindows = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.11, 0.145), warmWinMat);
  cabinWindows.position.y = -0.23;
  cabinSwinger.add(cabinWindows);

  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.18), brassMat);
  cabinRoof.position.y = -0.175;
  cabinSwinger.add(cabinRoof);

  // Align gondola travel direction along cable horizontal angle
  const cableYaw = Math.atan2(cableDir.x, cableDir.z);
  gondolaPivot.rotation.y = cableYaw + Math.PI / 2;

  scene.add(group);

  // World tip of chalet chimney for hearth smoke emitter
  const chimneyWorldTip = new THREE.Vector3();
  chimneyCap.updateWorldMatrix(true, false);
  chimneyCap.getWorldPosition(chimneyWorldTip);
  chimneyWorldTip.y += 0.06;

  return {
    group,
    chimneyWorldTip,
    update(elapsed) {
      // Clock hands
      minHand.rotation.z = -elapsed * 0.45;
      hourHand.rotation.z = -elapsed * 0.0375;

      // Summit weather vane rotation
      vane.rotation.y = Math.sin(elapsed * 0.6) * 0.5 + elapsed * 0.25;

      // Cable car smooth glide back and forth along cable with realistic dwell at ends
      const phase = 0.5 - 0.5 * Math.cos(elapsed * 0.24);
      const t = THREE.MathUtils.lerp(0.08, 0.92, phase);
      gondolaPivot.position.lerpVectors(CABLE_PYLON_POS, CABLE_UPPER_ANCHOR, t);
      cabinSwinger.rotation.z = Math.sin(elapsed * 1.35) * 0.06;
    },
  };
}
