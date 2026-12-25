// Original SignLocal app icon: ink-black rounded tile, crisp diagonal signature stroke,
// and signature red seal dot. Generates 180, 192, and 512 px RGB PNGs with anti-aliasing.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const BG = [17, 24, 39];        // #111827 ink black
const PAPER = [248, 250, 252];  // #F8FAFC crisp white
const RED = [220, 38, 38];      // #DC2626 stamp red
const RED_SOFT = [248, 113, 113];

function sampleColor(u, v) {
  // Subtle rounded inner document silhouette + pen nib + seal stamp ring
  let col = BG;

  // Document card (slightly tilted feel via crisp centered sheet)
  const docLeft = 0.23, docRight = 0.71, docTop = 0.19, docBottom = 0.81;
  const docR = 0.055;
  const dx = Math.max(docLeft + docR - u, 0, u - (docRight - docR));
  const dy = Math.max(docTop + docR - v, 0, v - (docBottom - docR));
  const docDist = Math.hypot(dx, dy) - docR;
  const docAlpha = 1 - smoothstep(-0.008, 0.008, docDist);
  if (docAlpha > 0) col = mix(col, PAPER, docAlpha);

  // Subtle horizontal text lines on document
  const lineColor = [203, 213, 225];
  for (const [ly, lx2] of [[0.32, 0.62], [0.40, 0.58], [0.48, 0.50]]) {
    const ld = distToSegment(u, v, 0.31, ly, lx2, ly);
    const la = (1 - smoothstep(0.012, 0.020, ld)) * docAlpha;
    if (la > 0) col = mix(col, lineColor, la);
  }

  // Stylized signature curve in ink black
  const sigPts = [
    [0.30, 0.68], [0.35, 0.59], [0.39, 0.66], [0.44, 0.60], [0.50, 0.64], [0.56, 0.61]
  ];
  let sigDist = Infinity;
  for (let i = 0; i < sigPts.length - 1; i++) {
    sigDist = Math.min(sigDist, distToSegment(u, v, sigPts[i][0], sigPts[i][1], sigPts[i + 1][0], sigPts[i + 1][1]));
  }
  const sigAlpha = 1 - smoothstep(0.015, 0.024, sigDist);
  if (sigAlpha > 0) col = mix(col, BG, sigAlpha);

  // Prominent circular red seal stamp overlapping bottom-right of document
  const cx = 0.66, cy = 0.64;
  const r = Math.hypot(u - cx, v - cy);
  const sealBgAlpha = 1 - smoothstep(0.185, 0.197, r);
  if (sealBgAlpha > 0) col = mix(col, PAPER, sealBgAlpha * 0.92);

  // Outer red seal ring
  const outerRing = Math.abs(r - 0.155);
  const outerAlpha = 1 - smoothstep(0.018, 0.026, outerRing);
  if (outerAlpha > 0) col = mix(col, RED, outerAlpha);

  // Inner red seal ring
  const innerRing = Math.abs(r - 0.105);
  const innerAlpha = 1 - smoothstep(0.008, 0.014, innerRing);
  if (innerAlpha > 0) col = mix(col, RED_SOFT, innerAlpha);

  // Center red dot
  const dotAlpha = 1 - smoothstep(0.036, 0.044, r);
  if (dotAlpha > 0) col = mix(col, RED, dotAlpha);

  return col;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const [r, g, b] = sampleColor(u, v);
      const off = rowOff + 1 + x * 3;
      data[off] = r;
      data[off + 1] = g;
      data[off + 2] = b;
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${n}.png`, png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
