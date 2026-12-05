import * as THREE from 'three';

export const DEG = Math.PI / 180;

// Outer glass bottle profile [radius, y]
export const BOTTLE_OUTER_POINTS = [
  [0.0, 0.50],
  [1.60, 0.505],
  [3.12, 0.525],
  [3.56, 0.66],
  [3.80, 0.92],
  [3.93, 1.32],
  [3.95, 1.65],
  [3.94, 4.45],
  [3.92, 7.35],
  [3.82, 8.05],
  [3.42, 8.85],
  [2.65, 9.55],
  [1.78, 10.12],
  [1.26, 10.55],
  [1.18, 10.85],
  [1.17, 11.75],
  [1.16, 12.42],
  [1.26, 12.56],
  [1.34, 12.70],
  [1.28, 12.82],
  [1.12, 12.84],
];

// Inner glass bottle profile [radius, y] for rear-shell and thickness
export const BOTTLE_INNER_POINTS = [
  [0.0, 0.78],
  [1.55, 0.79],
  [2.95, 0.82],
  [3.42, 0.96],
  [3.64, 1.24],
  [3.71, 1.65],
  [3.70, 4.45],
  [3.68, 7.35],
  [3.58, 7.98],
  [3.18, 8.75],
  [2.42, 9.42],
  [1.56, 9.98],
  [1.06, 10.48],
  [0.99, 10.85],
  [0.98, 11.75],
  [0.97, 12.45],
  [1.05, 12.76],
];

function interpolateProfile(points, y) {
  if (y <= points[0][1]) return points[0][0];
  const last = points[points.length - 1];
  if (y >= last[1]) return last[0];
  for (let i = 0; i < points.length - 1; i++) {
    const [r0, y0] = points[i];
    const [r1, y1] = points[i + 1];
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / Math.max(1e-6, y1 - y0);
      return r0 + (r1 - r0) * t;
    }
  }
  return last[0];
}

export function getOuterRadiusAtY(y) {
  return interpolateProfile(BOTTLE_OUTER_POINTS, y);
}

export function getInnerRadiusAtY(y) {
  return interpolateProfile(BOTTLE_INNER_POINTS, y);
}

// Polar coordinate convention: x = r * cos(theta), z = r * sin(theta)
// +Z (theta = 90 deg) faces the hero camera; +X (theta = 0 deg) is screen right; -X (theta = 180 deg) is screen left.
export function polarToXZ(r, thetaRad) {
  return [r * Math.cos(thetaRad), r * Math.sin(thetaRad)];
}

export const TRACK_RADIUS = 2.85;
export const TRACK_Y = 3.05;

// Viaduct spans front-right-center through front-center to front-left
export const VIADUCT_START_DEG = 52;
export const VIADUCT_END_DEG = 132;

// Tunnel spans back-left through back to back-right
export const TUNNEL_START_DEG = 148;
export const TUNNEL_END_DEG = 278;

// Station sits on inner curve on the front-right plateau
export const STATION_CENTER_DEG = 12;
export const STATION_CENTER_R = 1.66;
export const PLATFORM_START_DEG = -18;
export const PLATFORM_END_DEG = 44;

// Crystal cavern sits on the front-right cutaway wall below the station
export const CAVERN_CENTER_DEG = 18;

// Suspended lantern inside bottle neck/shoulder junction
export const LANTERN_POS = new THREE.Vector3(0, 10.25, 0);

// Mountain & cableway landmark positions
export const MAIN_PEAK_POS = new THREE.Vector3(-0.45, 7.65, -0.75);
export const SUMMIT_HUT_POS = new THREE.Vector3(-1.55, 5.95, -0.30);
export const EAST_RIDGE_POS = new THREE.Vector3(1.15, 5.45, -1.15);
export const CABLE_PYLON_POS = new THREE.Vector3(1.38, 4.35, 0.25);
export const CABLE_UPPER_ANCHOR = new THREE.Vector3(-1.35, 6.12, -0.25);

export const CAMERA_PRESETS = {
  overview: {
    pos: new THREE.Vector3(0.0, 6.4, 20.4),
    target: new THREE.Vector3(0.0, 6.0, 0.0),
  },
  station: {
    pos: new THREE.Vector3(5.8, 5.2, 6.8),
    target: new THREE.Vector3(1.5, 3.8, 0.4),
  },
  train: {
    pos: new THREE.Vector3(1.8, 4.9, 8.2),
    target: new THREE.Vector3(0.0, 3.3, 2.8),
  },
  cutaway: {
    pos: new THREE.Vector3(4.2, 2.2, 10.2),
    target: new THREE.Vector3(0.6, 1.8, 0.4),
  },
  summit: {
    pos: new THREE.Vector3(-4.5, 10.2, 10.5),
    target: new THREE.Vector3(-0.2, 5.6, -0.3),
  },
};
