import * as THREE from "three";
import type { BandProfile, CaratWeight, RingConfig, RingSize, StoneShape } from "./ring-schema";
import { ringInnerDiameterMm } from "./ring-schema";
import { createBrilliantGeometry } from "./watch-geometry";

/**
 * Procedural ring geometry. Units: 1 unit = 10 mm. The ring axis is Z (the finger runs along Z),
 * the head points up (+Y). Every builder returns fresh geometry; callers memoize and dispose.
 */

export const BAND_WIDTH = 0.22;
export const BAND_THICKNESS = 0.17;

export function innerRadius(size: RingSize): number {
  return ringInnerDiameterMm(size) / 20;
}

/** Revolve a closed (r, z) cross-section around the ring axis (Z). */
function revolve(section: Array<[number, number]>, segments = 160): THREE.BufferGeometry {
  const geometry = new THREE.LatheGeometry(
    section.map(([r, z]) => new THREE.Vector2(r, z)),
    segments,
  );
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

/** Counter-clockwise cross-sections in (radius, axial) space → outward normals. */
export function bandSection(profile: BandProfile, R: number): Array<[number, number]> {
  const w = BAND_WIDTH / 2;
  const t = BAND_THICKNESS;
  const pts: Array<[number, number]> = [];
  const arc = (cr: number, cz: number, rr: number, rz: number, a0: number, a1: number, n = 12) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([cr + Math.cos(a) * rr, cz + Math.sin(a) * rz]);
    }
  };
  switch (profile) {
    case "knife-edge":
      pts.push([R, -w], [R + t * 0.4, -w], [R + t, 0], [R + t * 0.4, w], [R, w]);
      break;
    case "flat-comfort": {
      const c = 0.03;
      pts.push([R + 0.01, -w + c]);
      arc(R + c, -w + c, c, c, Math.PI, Math.PI * 1.5, 4);
      arc(R + t * 0.85 - c, -w + c, c, c, -Math.PI / 2, 0, 4);
      arc(R + t * 0.85 - c, w - c, c, c, 0, Math.PI / 2, 4);
      arc(R + c, w - c, c, c, Math.PI / 2, Math.PI, 4);
      break;
    }
    case "pave":
    case "classic-dome":
    default: {
      const ww = profile === "pave" ? w * 1.15 : w;
      pts.push([R, -ww]);
      arc(R + t * 0.3, 0, t * 0.7, ww, -Math.PI / 2, Math.PI / 2, 18);
      pts.push([R, ww]);
      // Comfort-fit: slight inner convexity.
      pts.push([R - 0.012, 0]);
      break;
    }
  }
  pts.push(pts[0]!);
  return pts;
}

export function createBandGeometry(profile: BandProfile, size: RingSize): THREE.BufferGeometry {
  return revolve(bandSection(profile, innerRadius(size)));
}

/* ------------------------------------------------------------------------------------------ */
/* Stones                                                                                      */
/* ------------------------------------------------------------------------------------------ */

/** Girdle radius (units) of a round stone of the given carat (6.5 mm Ø at 1 ct, ∝ ∛ct). */
export function stoneRadius(carat: CaratWeight | number): number {
  return 0.325 * Math.cbrt(Number(carat));
}

/** Per-shape stretch of the unit girdle (x = across the finger, z = along it). */
export const SHAPE_SCALE: Record<StoneShape, [number, number]> = {
  "round-brilliant": [1, 1],
  oval: [0.82, 1.22],
  princess: [1, 1],
  "emerald-cut": [0.8, 1.25],
};

function flatLathe(profile: Array<[number, number]>, segments: number, phase: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
    phase,
  );
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Unit-girdle stone (table +Y) for the given shape. Faceted via flat shading. */
export function createStoneGeometry(shape: StoneShape): THREE.BufferGeometry {
  let g: THREE.BufferGeometry;
  switch (shape) {
    case "princess":
      // Square: 4 lathe segments, corners at 45°, so the edges line up with the axes.
      g = flatLathe(
        [
          [0.0001, -0.74],
          [0.7, -0.3],
          [1.3, -0.02],
          [1.3, 0.02],
          [1.0, 0.13],
          [0.0001, 0.13],
        ],
        4,
        Math.PI / 4,
      );
      break;
    case "emerald-cut":
      // Step cut: octagon with flats on the axes, three crown/pavilion steps.
      g = flatLathe(
        [
          [0.0001, -0.6],
          [0.45, -0.5],
          [0.8, -0.28],
          [1.04, -0.02],
          [1.04, 0.02],
          [0.92, 0.08],
          [0.78, 0.14],
          [0.0001, 0.14],
        ],
        8,
        Math.PI / 8,
      );
      break;
    case "oval":
    case "round-brilliant":
    default:
      g = createBrilliantGeometry(shape === "oval" ? 20 : 16);
      break;
  }
  const [sx, sz] = SHAPE_SCALE[shape];
  g.scale(sx, 1, sz);
  return g;
}

/** Radius of the girdle outline in direction θ (XZ plane), for halos and prongs. */
export function girdleRadius(shape: StoneShape, theta: number): number {
  const [sx, sz] = SHAPE_SCALE[shape];
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  if (shape === "princess") {
    const half = 1.3 * Math.SQRT1_2;
    return half / Math.max(Math.abs(c), Math.abs(s));
  }
  if (shape === "emerald-cut") {
    // Superellipse fit of a stretched octagon.
    const n = 5;
    const ax = sx * 0.96;
    const az = sz * 0.96;
    return 1 / Math.pow(Math.pow(Math.abs(c) / ax, n) + Math.pow(Math.abs(s) / az, n), 1 / n);
  }
  return 1 / Math.sqrt(Math.pow(c / sx, 2) + Math.pow(s / sz, 2));
}

/* ------------------------------------------------------------------------------------------ */
/* Head layout                                                                                 */
/* ------------------------------------------------------------------------------------------ */

export interface StonePlacement {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  /** Girdle radius scale (world units). */
  scale: number;
  shape: StoneShape;
}

export interface HeadLayout {
  center: StonePlacement;
  sides: StonePlacement[];
  melee: THREE.Matrix4[];
  prongs: THREE.Matrix4[];
  /** Top of the band where the head starts. */
  bandTop: number;
}

const UP = new THREE.Vector3(0, 1, 0);

function capsuleMatrix(from: THREE.Vector3, to: THREE.Vector3, radius: number): THREE.Matrix4 {
  const dir = to.clone().sub(from);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  // Unit capsule: radius 1, cylinder length 1 → scale.
  return new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, new THREE.Vector3(radius, len / 2, radius));
}

function prongsFor(stone: StonePlacement, count: number, depth: number, out: THREE.Matrix4[], prongRadius: number) {
  const phase = count === 6 ? 0 : Math.PI / 4;
  const up = UP.clone().applyQuaternion(stone.quaternion);
  for (let i = 0; i < count; i++) {
    const theta = phase + (i / count) * Math.PI * 2;
    const r = girdleRadius(stone.shape, theta) * stone.scale;
    const radial = new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta)).applyQuaternion(stone.quaternion);
    const tip = stone.position.clone().addScaledVector(radial, r * 1.0).addScaledVector(up, stone.scale * 0.1);
    const foot = stone.position.clone().addScaledVector(radial, r * 0.42).addScaledVector(up, -depth);
    out.push(capsuleMatrix(foot, tip, prongRadius));
  }
}

export function computeHeadLayout(config: Pick<RingConfig, "setting" | "shape" | "carat" | "band" | "ringSize">): HeadLayout {
  const R = innerRadius(config.ringSize);
  const bandTop = R + BAND_THICKNESS;
  const r = stoneRadius(config.carat);
  const pavilion = 0.86 * r;
  const lift = config.setting === "bezel-set" ? 0.03 : 0.05;
  const center: StonePlacement = {
    position: new THREE.Vector3(0, bandTop + pavilion + lift, 0),
    quaternion: new THREE.Quaternion(),
    scale: r,
    shape: config.shape,
  };
  const sides: StonePlacement[] = [];
  const melee: THREE.Matrix4[] = [];
  const prongs: THREE.Matrix4[] = [];
  const prongRadius = Math.max(0.016, r * 0.06);

  if (config.setting === "three-stone") {
    // Side stones sit on the band's curve, tilted to follow it, just touching the center stone.
    const sr = stoneRadius(Number(config.carat) * 0.3);
    const cx = girdleRadius(config.shape, 0) * r;
    const seat = bandTop + 0.86 * sr + 0.03;
    const phi = (cx + sr * 1.08) / seat;
    for (const side of [-1, 1]) {
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -side * phi);
      const pos = new THREE.Vector3(side * Math.sin(phi) * seat, Math.cos(phi) * seat + 0.04, 0);
      sides.push({ position: pos, quaternion: tilt, scale: sr, shape: "round-brilliant" });
    }
  }

  if (config.setting === "halo") {
    const m = 0.042;
    let perimeter = 0;
    const steps = 180;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * Math.PI * 2;
      const rr = girdleRadius(config.shape, th) * r + m * 1.15;
      pts.push(new THREE.Vector3(Math.cos(th) * rr, 0, Math.sin(th) * rr));
      if (i > 0) perimeter += pts[i]!.distanceTo(pts[i - 1]!);
    }
    const count = Math.max(12, Math.floor(perimeter / (m * 2.15)));
    const curve = new THREE.CatmullRomCurve3(pts, true);
    for (let i = 0; i < count; i++) {
      const p = curve.getPointAt(i / count);
      p.y = center.position.y - 0.012;
      melee.push(new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(m, m, m)));
    }
  }

  if (config.band === "pave") {
    const m = 0.032;
    const outer = R + BAND_THICKNESS * 0.98;
    const clear = config.setting === "three-stone" ? 0.75 : 0.42;
    const arc = Math.PI * 0.62;
    const n = Math.floor((outer * arc) / (m * 2.2));
    for (const sign of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const phi = Math.PI / 2 + sign * (clear / outer + (i * m * 2.2) / outer);
        const dir = new THREE.Vector3(Math.cos(phi), Math.sin(phi), 0);
        const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
        melee.push(new THREE.Matrix4().compose(dir.clone().multiplyScalar(outer), q, new THREE.Vector3(m, m, m)));
      }
    }
  }

  if (config.setting !== "bezel-set") {
    const count = config.shape === "round-brilliant" && Number(config.carat) >= 1.5 ? 6 : 4;
    prongsFor(center, count, center.position.y - bandTop + 0.02, prongs, prongRadius);
    for (const s of sides) prongsFor(s, 4, 0.86 * s.scale + 0.05, prongs, prongRadius * 0.75);
  }
  return { center, sides, melee, prongs, bandTop };
}

/** Bezel-set rim: a metal collar around the girdle that follows the stone outline. */
export function createBezelRimGeometry(shape: StoneShape, r: number): THREE.BufferGeometry {
  const segments = 96;
  const positions: number[] = [];
  const indices: number[] = [];
  // Rings: inner top, outer top, outer bottom (collar profile), swept around the girdle outline.
  const profile: Array<[number, number]> = [
    [0.97, 0.06],
    [1.08, 0.07],
    [1.12, 0.0],
    [1.06, -0.55],
    [0.7, -0.75],
  ];
  for (let i = 0; i <= segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const gr = girdleRadius(shape, th);
    for (const [k, y] of profile) {
      positions.push(Math.cos(th) * gr * k * r, y * r * 0.6, Math.sin(th) * gr * k * r);
    }
  }
  const P = profile.length;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < P - 1; j++) {
      const a = i * P + j;
      const b = (i + 1) * P + j;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Tapered basket/gallery under the center stone, connecting it to the band. */
export function createBasketGeometry(r: number, height: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.42, 0.07, height, 32, 1, false);
  return g;
}

/** Unit prong: radius 1, height 2 (scaled per instance), slightly tapered toward the tip. */
export const createProngGeometry = () => new THREE.CylinderGeometry(0.8, 1, 2, 10, 1, false);
