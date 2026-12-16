import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Procedural geometry for the chronograph. Units: 1 unit ≈ 21 mm (case radius ≈ 1 → 42 mm case).
 * The dial faces +Z, 12 o'clock is +Y, the crown sits at +X (3 o'clock).
 * Every builder returns fresh geometry; callers memoize and dispose.
 */

export const DIAL_Z = 0.1;
export const DIAL_RADIUS = 0.84;
export const SUBDIAL_RADIUS = 0.185;
export const SUBDIAL_DEPTH = 0.012;
export const SUBDIAL_CENTERS: ReadonlyArray<readonly [number, number]> = [
  [-0.4, 0], // 9 o'clock: running seconds
  [0.4, 0], // 3 o'clock: 30-minute counter
  [0, -0.4], // 6 o'clock: 12-hour counter
];
export const CASEBACK_Z = -0.36;

/** Lathe a (radius, z) profile around the Z axis. */
export function latheZ(profile: Array<[number, number]>, segments = 128): THREE.BufferGeometry {
  const points = profile.map(([r, z]) => new THREE.Vector2(r, z));
  const geometry = new THREE.LatheGeometry(points, segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

export function createCaseGeometry(): THREE.BufferGeometry {
  return latheZ([
    [0.8, -0.3],
    [0.92, -0.292],
    [0.99, -0.245],
    [1.03, -0.15],
    [1.045, -0.03],
    [1.04, 0.08],
    [1.02, 0.15],
    [0.985, 0.18],
    [0.86, 0.182],
    [0.856, 0.14],
    [0.845, DIAL_Z],
  ]);
}

export function createCasebackGeometry(): THREE.BufferGeometry {
  return latheZ([
    [0.0, CASEBACK_Z],
    [0.55, CASEBACK_Z],
    [0.7, CASEBACK_Z + 0.012],
    [0.76, -0.33],
    [0.805, -0.3],
  ]);
}

const BEZEL_PROFILE: Array<[number, number]> = [
  [1.0, 0.18],
  [1.016, 0.205],
  [1.008, 0.25],
  [0.975, 0.274],
  [0.89, 0.28],
  [0.85, 0.272],
  [0.842, 0.24],
];

export function createBezelGeometry(): THREE.BufferGeometry {
  return latheZ(BEZEL_PROFILE, 128);
}

/** Fluted bezel: lathe with high angular resolution, outer flank displaced by a cosine groove. */
export function createFlutedBezelGeometry(flutes = 60): THREE.BufferGeometry {
  const geometry = latheZ(BEZEL_PROFILE, flutes * 8);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.hypot(v.x, v.y);
    if (r < 0.9) continue;
    const theta = Math.atan2(v.y, v.x);
    const groove = Math.pow(0.5 + 0.5 * Math.cos(theta * flutes), 2.2);
    const weight = THREE.MathUtils.smoothstep(r, 0.9, 0.99);
    const nr = r - groove * 0.028 * weight;
    v.x = (v.x / r) * nr;
    v.y = (v.y / r) * nr;
    v.z -= groove * 0.01 * weight;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.deleteAttribute("normal");
  geometry.computeVertexNormals();
  return geometry;
}

/** Flat ring with planar UVs (RingGeometry), lifted to z. */
export function createRing(inner: number, outer: number, z: number, segments = 128): THREE.BufferGeometry {
  const geometry = new THREE.RingGeometry(inner, outer, segments, 1);
  geometry.translate(0, 0, z);
  return geometry;
}

/** Main dial plate with recessed subdial apertures. UVs normalized to [0,1] over the dial disc. */
export function createDialGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, DIAL_RADIUS, 0, Math.PI * 2, false);
  for (const [cx, cy] of SUBDIAL_CENTERS) {
    const hole = new THREE.Path();
    hole.absarc(cx, cy, SUBDIAL_RADIUS, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ShapeGeometry(shape, 48);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (2 * DIAL_RADIUS) + 0.5, pos.getY(i) / (2 * DIAL_RADIUS) + 0.5);
  }
  geometry.translate(0, 0, DIAL_Z);
  return geometry;
}

/** Inner wall of a subdial recess (open cylinder). */
export function createSubdialWallGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(SUBDIAL_RADIUS, SUBDIAL_RADIUS, SUBDIAL_DEPTH, 64, 1, true);
  geometry.rotateX(Math.PI / 2);
  // Render the inside faces: flip by scaling normals via index order.
  geometry.scale(1, 1, 1);
  return geometry;
}

export interface IndexLayout {
  matrices: THREE.Matrix4[];
  lumeMatrices: THREE.Matrix4[];
}

/** Applied hour indices; 3, 6 and 9 are omitted where the subdials sit. 12 is doubled. */
export function computeIndexLayout(radius = 0.645): IndexLayout {
  const matrices: THREE.Matrix4[] = [];
  const lumeMatrices: THREE.Matrix4[] = [];
  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const place = (hour: number, lateral: number) => {
    const theta = Math.PI / 2 - (hour / 12) * Math.PI * 2;
    const radial = new THREE.Vector3(Math.cos(theta), Math.sin(theta), 0);
    const tangent = new THREE.Vector3(-radial.y, radial.x, 0);
    const p = radial.clone().multiplyScalar(radius).addScaledVector(tangent, lateral);
    q.setFromAxisAngle(zAxis, theta - Math.PI / 2);
    matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, DIAL_Z + 0.013), q.clone(), new THREE.Vector3(1, 1, 1)));
    lumeMatrices.push(
      new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, DIAL_Z + 0.0262), q.clone(), new THREE.Vector3(1, 1, 1)),
    );
  };
  for (const hour of [1, 2, 4, 5, 7, 8, 10, 11]) place(hour, 0);
  place(12, 0.034);
  place(12, -0.034);
  return { matrices, lumeMatrices };
}

export function createIndexGeometry(): THREE.BufferGeometry {
  return new RoundedBoxGeometry(0.048, 0.135, 0.026, 2, 0.008);
}

export function createLumeGeometry(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(0.022, 0.095, 0.002);
}

/** Hand outline pointing +Y from the pivot, extruded thin. */
function extrudeHand(shape: THREE.Shape, depth: number): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.3,
    bevelSize: 0.0025,
    bevelSegments: 1,
    curveSegments: 12,
  });
  return geometry;
}

export function createHourHandGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.02, -0.06);
  s.lineTo(0.02, -0.06);
  s.lineTo(0.026, 0.33);
  s.lineTo(0, 0.42);
  s.lineTo(-0.026, 0.33);
  s.closePath();
  const pivot = new THREE.Path();
  pivot.absarc(0, 0, 0.012, 0, Math.PI * 2, true);
  s.holes.push(pivot);
  return extrudeHand(s, 0.006);
}

export function createMinuteHandGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.017, -0.08);
  s.lineTo(0.017, -0.08);
  s.lineTo(0.02, 0.6);
  s.lineTo(0, 0.7);
  s.lineTo(-0.02, 0.6);
  s.closePath();
  return extrudeHand(s, 0.006);
}

export function createChronoHandGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.006, -0.2);
  s.lineTo(0.006, -0.2);
  s.lineTo(0.004, 0.8);
  s.lineTo(-0.004, 0.8);
  s.closePath();
  const geometry = extrudeHand(s, 0.004);
  const counterweight = new THREE.CylinderGeometry(0.028, 0.028, 0.006, 32);
  counterweight.rotateX(Math.PI / 2);
  counterweight.translate(0, -0.14, 0.003);
  const merged = mergeSimple([geometry, counterweight]);
  geometry.dispose();
  counterweight.dispose();
  return merged;
}

export function createSubHandGeometry(length = 0.16): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.008, -0.03);
  s.lineTo(0.008, -0.03);
  s.lineTo(0.005, length);
  s.lineTo(-0.005, length);
  s.closePath();
  return extrudeHand(s, 0.004);
}

/** Minimal non-indexed merge (avoids pulling BufferGeometryUtils into hot paths). */
export function mergeSimple(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = parts.reduce((n, g) => n + (g.attributes.position as THREE.BufferAttribute).count, 0);
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  let offset = 0;
  for (const g of parts) {
    const p = g.attributes.position as THREE.BufferAttribute;
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.normal as THREE.BufferAttribute;
    position.set(p.array as Float32Array, offset * 3);
    normal.set(n.array as Float32Array, offset * 3);
    offset += p.count;
  }
  parts.forEach((g, i) => {
    if (g !== geometries[i]) g.dispose();
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(position, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  return merged;
}

/** Side profile of a lug in the (Y, Z) plane, extruded along X. */
export function createLugGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.7, 0.13);
  s.quadraticCurveTo(1.12, 0.12, 1.3, -0.06);
  s.quadraticCurveTo(1.37, -0.2, 1.3, -0.33);
  s.quadraticCurveTo(1.0, -0.3, 0.7, -0.27);
  s.closePath();
  const depth = 0.12;
  const geometry = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 16,
  });
  // Cyclic axis permutation (shape x→Y, shape y→Z, extrude z→X); determinant +1, so no mirroring.
  geometry.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  geometry.translate(-depth / 2, 0, 0);
  geometry.computeVertexNormals();
  return geometry;
}

/** Four lugs as instance transforms: top pair, then bottom pair (rotated 180° about Z). */
export function computeLugMatrices(spacing = 0.54): THREE.Matrix4[] {
  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
  const one = new THREE.Vector3(1, 1, 1);
  return [
    new THREE.Matrix4().compose(new THREE.Vector3(spacing, 0, 0), q0, one),
    new THREE.Matrix4().compose(new THREE.Vector3(-spacing, 0, 0), q0, one),
    new THREE.Matrix4().compose(new THREE.Vector3(spacing, 0, 0), q1, one),
    new THREE.Matrix4().compose(new THREE.Vector3(-spacing, 0, 0), q1, one),
  ];
}

/** Knurled crown: cylinder whose rim vertices alternate radius. Axis along +X. */
export function createCrownGeometry(): THREE.BufferGeometry {
  const ridges = 36;
  const geometry = new THREE.CylinderGeometry(0.13, 0.13, 0.13, ridges * 2, 1, false);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.hypot(v.x, v.z);
    if (r < 0.12) continue;
    const a = Math.atan2(v.z, v.x);
    const k = Math.round((a / (Math.PI * 2)) * ridges * 2);
    const nr = k % 2 === 0 ? 0.13 : 0.118;
    pos.setXYZ(i, (v.x / r) * nr, v.y, (v.z / r) * nr);
  }
  geometry.deleteAttribute("normal");
  geometry.computeVertexNormals();
  geometry.rotateZ(-Math.PI / 2);
  return geometry;
}

/* ------------------------------------------------------------------------------------------ */
/* Strap path & bands                                                                          */
/* ------------------------------------------------------------------------------------------ */

const LOOP_CENTER = new THREE.Vector3(0, 0, -1.02);

/** Closed-form wrist loop from the 12 o'clock spring bar to the 6 o'clock spring bar. */
export function createStrapCurve(): THREE.CatmullRomCurve3 {
  const upper: Array<[number, number]> = [
    [1.22, -0.2],
    [1.47, -0.4],
    [1.61, -0.82],
    [1.56, -1.32],
    [1.24, -1.74],
    [0.64, -1.98],
  ];
  const points = [
    ...upper.map(([y, z]) => new THREE.Vector3(0, y, z)),
    new THREE.Vector3(0, 0, -2.04),
    ...[...upper].reverse().map(([y, z]) => new THREE.Vector3(0, -y, z)),
  ];
  return new THREE.CatmullRomCurve3(points, false, "centripetal");
}

export interface StrapFrame {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  /** Width axis (≈ ±X), chosen so (binormal, tangent, outward) is right-handed. */
  binormal: THREE.Vector3;
  /** Points away from the wrist. */
  outward: THREE.Vector3;
}

export function strapFrameAt(curve: THREE.Curve<THREE.Vector3>, u: number): StrapFrame {
  const position = curve.getPointAt(u);
  const tangent = curve.getTangentAt(u).normalize();
  let binormal = new THREE.Vector3(1, 0, 0);
  let outward = new THREE.Vector3().crossVectors(binormal, tangent).normalize();
  if (outward.dot(position.clone().sub(LOOP_CENTER)) < 0) {
    binormal = new THREE.Vector3(-1, 0, 0);
    outward = new THREE.Vector3().crossVectors(binormal, tangent).normalize();
  }
  return { position, tangent, binormal, outward };
}

export function strapWidthAt(u: number): number {
  return 0.74 + 0.18 * Math.pow(Math.abs(2 * u - 1), 1.5);
}

/** Swept band with a rounded-rectangle section, UV v runs along the strap for the grain map. */
export function createStrapBandGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  thickness: number,
  segments = 180,
  sectionPoints = 24,
): THREE.BufferGeometry {
  const length = curve.getLength();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ring = sectionPoints + 1;
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const { position, binormal, outward } = strapFrameAt(curve, u);
    const w = strapWidthAt(u) / 2;
    const th = (thickness * (1 + 0.25 * Math.pow(Math.abs(2 * u - 1), 6))) / 2;
    for (let j = 0; j <= sectionPoints; j++) {
      const a = (j / sectionPoints) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.22) * w;
      const y = Math.sign(s) * Math.pow(Math.abs(s), 0.35) * th;
      positions.push(
        position.x + binormal.x * x + outward.x * y,
        position.y + binormal.y * x + outward.y * y,
        position.z + binormal.z * x + outward.z * y,
      );
      uvs.push(j / sectionPoints, (u * length) / 1.6);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sectionPoints; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // End caps (fans) so the band never looks hollow at the lugs.
  for (const [i, flip] of [
    [0, true],
    [segments, false],
  ] as const) {
    const { position } = strapFrameAt(curve, i / segments);
    const center = positions.length / 3;
    positions.push(position.x, position.y, position.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < sectionPoints; j++) {
      const a = i * ring + j;
      if (flip) indices.push(center, a + 1, a);
      else indices.push(center, a, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export interface BraceletLayout {
  center: THREE.Matrix4[];
  outer: THREE.Matrix4[];
}

/** Three-piece articulated links placed along the strap curve, skipping the clasp zone. */
export function computeBraceletLayout(curve: THREE.Curve<THREE.Vector3>, pitch = 0.15): BraceletLayout {
  const length = curve.getLength();
  const rows = Math.floor(length / pitch);
  const center: THREE.Matrix4[] = [];
  const outer: THREE.Matrix4[] = [];
  const basis = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i <= rows; i++) {
    const u = Math.min(1, (i * pitch + pitch * 0.5) / length);
    if (Math.abs(u - 0.5) < 0.07) continue; // clasp covers this span
    const { position, tangent, binormal, outward } = strapFrameAt(curve, u);
    basis.makeBasis(binormal, tangent, outward);
    q.setFromRotationMatrix(basis);
    const w = strapWidthAt(u);
    const endLink = i === 0 || i === rows;
    if (endLink) {
      center.push(new THREE.Matrix4().compose(position, q.clone(), new THREE.Vector3(w, pitch * 0.95, 0.085)));
      continue;
    }
    center.push(new THREE.Matrix4().compose(position.clone(), q.clone(), new THREE.Vector3(w * 0.34, pitch * 0.92, 0.09)));
    for (const side of [-1, 1]) {
      const p = position.clone().addScaledVector(binormal, side * w * 0.335);
      outer.push(new THREE.Matrix4().compose(p, q.clone(), new THREE.Vector3(w * 0.315, pitch * 0.86, 0.075)));
    }
  }
  return { center, outer };
}

export function createUnitLinkGeometry(): THREE.BufferGeometry {
  return new RoundedBoxGeometry(1, 1, 1, 2, 0.18);
}

/* ------------------------------------------------------------------------------------------ */
/* Gems                                                                                        */
/* ------------------------------------------------------------------------------------------ */

/**
 * Round brilliant as a low-segment lathe (flat-shaded facets). Unit girdle radius,
 * table up (+Y). Proportions follow a classic ideal cut: table 56%, crown 16%, pavilion 43%.
 */
export function createBrilliantGeometry(facets = 16): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.0001, -0.86),
    new THREE.Vector2(0.6, -0.36),
    new THREE.Vector2(1, -0.02),
    new THREE.Vector2(1, 0.02),
    new THREE.Vector2(0.78, 0.12),
    new THREE.Vector2(0.56, 0.2),
    new THREE.Vector2(0.0001, 0.2),
  ];
  const geometry = new THREE.LatheGeometry(profile, facets);
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Gem-set bezel: brilliants laid flat (table toward +Z) around the bezel top. */
export function computeBezelGemMatrices(count = 40, radius = 0.93, size = 0.04, z = 0.285): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
    out.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, z),
        spin.multiply(tilt),
        new THREE.Vector3(size, size, size),
      ),
    );
  }
  return out;
}
