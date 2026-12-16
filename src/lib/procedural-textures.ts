import * as THREE from "three";

/**
 * Procedural canvas textures. Everything here is generated on the client at startup,
 * so there are no texture downloads and nothing can 404. Callers own the returned
 * textures and must dispose them (see `useDisposable`).
 */

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return [canvas, ctx];
}

/** Deterministic PRNG so textures are identical on every load (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Converts a height field into a tangent-space normal map. */
function heightToNormalTexture(
  height: Float32Array,
  width: number,
  h: number,
  strength: number,
  wrap: boolean,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(width, h);
  const image = ctx.createImageData(width, h);
  const at = (x: number, y: number) => {
    let xx = x;
    let yy = y;
    if (wrap) {
      xx = (x + width) % width;
      yy = (y + h) % h;
    } else {
      xx = Math.min(width - 1, Math.max(0, x));
      yy = Math.min(h - 1, Math.max(0, y));
    }
    return height[yy * width + xx] ?? 0;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      // Canvas y grows downward while texture v grows upward (flipY), hence +dy.
      const nx = -dx;
      const ny = dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * width + x) * 4;
      image.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      image.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      image.data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  if (wrap) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function heightToRoughnessTexture(height: Float32Array, width: number, h: number, base: number, amount: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(width, h);
  const image = ctx.createImageData(width, h);
  for (let i = 0; i < width * h; i++) {
    const v = Math.min(1, Math.max(0, base + ((height[i] ?? 0) - 0.5) * amount)) * 255;
    image.data[i * 4] = v;
    image.data[i * 4 + 1] = v;
    image.data[i * 4 + 2] = v;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Brushed metal grain: long streaks along U (wraps around lathed parts as circular brushing). */
export function createBrushedMetalMaps(size = 256): { normal: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const rand = seededRandom(7);
  const height = new Float32Array(size * size);
  const rowNoise = new Float32Array(size);
  for (let y = 0; y < size; y++) rowNoise[y] = rand();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Fine per-row streaks with slight variation along the streak.
      const streak = rowNoise[y] ?? 0;
      const drift = Math.sin((x / size) * Math.PI * 2 * 3 + y * 0.7) * 0.08;
      height[y * size + x] = streak * 0.85 + drift + rand() * 0.07;
    }
  }
  return {
    normal: heightToNormalTexture(height, size, size, 1.2, true),
    roughness: heightToRoughnessTexture(height, size, size, 0.55, 0.5),
  };
}

/** Alligator-style scale pattern: jittered rectangular cells (tileable Worley F2-F1). */
export function createLeatherMaps(width = 256, height = 512): { normal: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const rand = seededRandom(19);
  const cols = 4;
  const rows = 14;
  const points: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      points.push([(c + 0.25 + rand() * 0.5) / cols, (r + 0.25 + rand() * 0.5) / rows]);
    }
  }
  const field = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const v = y / height;
    const cr = Math.floor(v * rows);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const cc = Math.floor(u * cols);
      let f1 = Infinity;
      let f2 = Infinity;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = (cr + dr + rows) % rows;
          const ccw = (cc + dc + cols) % cols;
          const p = points[rr * cols + ccw];
          if (!p) continue;
          // Offset by wrapped cell distance to stay tileable.
          const px = p[0] + (cc + dc - ccw) / cols;
          const py = p[1] + (cr + dr - rr) / rows;
          // Cells are wider than tall: scale axes accordingly.
          const d = Math.hypot((u - px) * 0.9, (v - py) * 2.6);
          if (d < f1) {
            f2 = f1;
            f1 = d;
          } else if (d < f2) {
            f2 = d;
          }
        }
      }
      const edge = Math.min(1, (f2 - f1) * 14);
      // Domed scales with crisp grooves.
      field[y * width + x] = Math.sqrt(edge) * 0.9 + rand() * 0.04;
    }
  }
  return {
    normal: heightToNormalTexture(field, width, height, 2.2, true),
    roughness: heightToRoughnessTexture(field, width, height, 0.5, -0.45),
  };
}

/**
 * Sunburst: fine radial grain around the dial center (planar UV disc). Grain is angular value
 * noise, faded out near the center where it would otherwise alias into moiré.
 */
export function createSunburstNormal(size = 512, bins = 1440): THREE.CanvasTexture {
  const rand = seededRandom(31);
  const noise = Float32Array.from({ length: bins }, () => rand());
  const height = new Float32Array(size * size);
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - c, y - c) / c;
      const f = ((Math.atan2(y - c, x - c) / (Math.PI * 2) + 1) % 1) * bins;
      const i0 = Math.floor(f) % bins;
      const t = f - Math.floor(f);
      const v = (noise[i0] ?? 0) * (1 - t) + (noise[(i0 + 1) % bins] ?? 0) * t;
      const fade = THREE.MathUtils.smoothstep(r, 0.08, 0.35);
      height[y * size + x] = v * 0.35 * fade;
    }
  }
  return heightToNormalTexture(height, size, size, 1, false);
}

/** Clous de Paris: hobnail pyramids on a 45° grid (planar UV disc). */
export function createClousDeParisNormal(size = 512, cells = 44): THREE.CanvasTexture {
  const height = new Float32Array(size * size);
  const k = Math.SQRT1_2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = ((x + y) * k * cells) / size;
      const v = ((x - y) * k * cells) / size;
      const fu = u - Math.floor(u) - 0.5;
      const fv = v - Math.floor(v) - 0.5;
      height[y * size + x] = 1 - 2 * Math.max(Math.abs(fu), Math.abs(fv));
    }
  }
  return heightToNormalTexture(height, size, size, 2.2, false);
}

/** Guilloché "azurage": concentric engine-turned rings for the subdials. */
export function createGuillocheNormal(size = 256, rings = 22): THREE.CanvasTexture {
  const height = new Float32Array(size * size);
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - c, y - c) / c;
      const theta = Math.atan2(y - c, x - c);
      // Slight rosette modulation gives the hand-turned look.
      const h = Math.sin((r * rings + Math.sin(theta * 12) * 0.08) * Math.PI * 2);
      height[y * size + x] = h * 0.5 + 0.5;
    }
  }
  return heightToNormalTexture(height, size, size, 1.4, false);
}

/** White-on-transparent minute track + 5-minute markers for a RingGeometry (planar UVs). */
export function createMinuteTrackTexture(size = 1024, inner = 0.9, outer = 0.985): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;
  ctx.strokeStyle = "#ffffff";
  ctx.lineCap = "butt";
  for (let i = 0; i < 300; i++) {
    const a = (i / 300) * Math.PI * 2;
    const major = i % 25 === 0;
    const minor = i % 5 === 0;
    const r0 = c * (major ? inner - 0.02 : minor ? inner + 0.01 : inner + 0.045);
    const r1 = c * outer;
    ctx.lineWidth = major ? 3.2 : minor ? 2 : 1;
    ctx.globalAlpha = major || minor ? 1 : 0.65;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Tachymeter scale for the ceramic bezel insert (RingGeometry, planar UVs). */
export function createTachymeterTexture(size = 1024, innerFrac = 0.86): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  const label = (text: string, angle: number, radius: number) => {
    ctx.save();
    ctx.translate(c + Math.cos(angle) * radius, c + Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };
  // Tachymeter: speed = 3600 / seconds. Clockwise from 12 o'clock.
  const toAngle = (seconds: number) => (seconds / 60) * Math.PI * 2 - Math.PI / 2;
  ctx.font = `600 ${Math.round(size * 0.026)}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const speeds = [500, 400, 300, 250, 200, 180, 160, 140, 120, 110, 100, 90, 85, 80, 75, 70, 65, 60];
  for (const s of speeds) label(String(s), toAngle(3600 / s), c * (innerFrac + 0.075));
  // Fine tick marks for each 10 km/h between 60 and 200.
  for (let s = 60; s <= 200; s += s < 100 ? 5 : 10) {
    const a = toAngle(3600 / s);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * c * (innerFrac + 0.01), c + Math.sin(a) * c * (innerFrac + 0.01));
    ctx.lineTo(c + Math.cos(a) * c * (innerFrac + 0.035), c + Math.sin(a) * c * (innerFrac + 0.035));
    ctx.stroke();
  }
  ctx.font = `700 ${Math.round(size * 0.022)}px ui-sans-serif, system-ui, sans-serif`;
  label("TACHYMÈTRE", toAngle(3.6), c * (innerFrac + 0.075));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Dial printing: original wordmark and complication text (white, tinted by material color). */
export function createDialPrintTexture(size = 1024): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Original emblem: an open compass-rose diamond.
  const ey = c - size * 0.25;
  ctx.lineWidth = size * 0.004;
  ctx.beginPath();
  ctx.moveTo(c, ey - size * 0.03);
  ctx.lineTo(c + size * 0.018, ey);
  ctx.lineTo(c, ey + size * 0.03);
  ctx.lineTo(c - size * 0.018, ey);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c, ey, size * 0.005, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `500 ${Math.round(size * 0.042)}px ui-serif, Georgia, 'Times New Roman', serif`;
  ctx.fillText("A T E L I E R", c, c - size * 0.18);
  ctx.font = `500 ${Math.round(size * 0.018)}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillText("CHRONOGRAPHE  AUTOMATIQUE", c, c - size * 0.135);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Subdial scale (white on transparent) with numerals, for a CircleGeometry. */
export function createSubdialScaleTexture(size = 256, divisions = 30, numerals: string[] = []): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;
  ctx.strokeStyle = "#ffffff";
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < divisions; i++) {
    const a = (i / divisions) * Math.PI * 2 - Math.PI / 2;
    const major = i % (divisions / 6) === 0;
    ctx.lineWidth = major ? 2.4 : 1.2;
    const r0 = c * (major ? 0.76 : 0.84);
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    ctx.lineTo(c + Math.cos(a) * c * 0.95, c + Math.sin(a) * c * 0.95);
    ctx.stroke();
  }
  ctx.font = `600 ${Math.round(size * 0.1)}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  numerals.forEach((n, i) => {
    const a = (i / numerals.length) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(n, c + Math.cos(a) * c * 0.56, c + Math.sin(a) * c * 0.56);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Engraving: dark text on transparent, used as a decal on the clasp and caseback. */
export function createEngravingTexture(text: string, width = 512, height = 128): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(width, height);
  ctx.clearRect(0, 0, width, height);
  if (text.trim().length > 0) {
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fontSize = Math.min(height * 0.62, (width * 1.5) / Math.max(4, text.length));
    ctx.font = `500 ${Math.round(fontSize)}px ui-serif, Georgia, 'Times New Roman', serif`;
    ctx.fillText(text.toUpperCase(), width / 2, height / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
