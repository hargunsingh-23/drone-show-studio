/**
 * High-contrast geometric aerospace "DS" monogram vector sampler.
 * Generates layered 3D drone targets directly from crisp uniform-stroke SVG paths
 * with chamfered/rounded industrial corners and a subtle central air-gap.
 */

export type MonogramSegment = "d-arc" | "d-spine" | "s-top" | "s-mid" | "s-bottom";
export type MonogramLayer = "shell" | "spine";

export interface MonogramDroneSpec {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  segment: MonogramSegment;
  layer: MonogramLayer;
  colorHex: string;
  phase: number;
  delay: number;
  spinSign: 1 | -1;
}

// Aerospace SVG path geometry in a centered 420x200 viewBox (uniform stroke proportions)
// D sits on x: 24..186; subtle central air-gap: 186..234; S sits on x: 234..396
export const DS_SVG_PATHS = {
  // Primary outer shell contour of "D" (chamfered vertical spine + crisp semicircular arc)
  dOuter: "M 42 26 L 112 26 C 166 26 190 60 190 100 C 190 140 166 174 112 174 L 42 174 L 30 162 L 30 38 Z",
  // Inner counter bevel of "D"
  dInner: "M 64 56 L 108 56 C 138 56 154 76 154 100 C 154 124 138 144 108 144 L 64 144 Z",
  // Accent spine centerline tracing the D inner seam
  dSpine: "M 47 42 L 47 158",
  dArcSpine: "M 110 41 C 152 41 172 68 172 100 C 172 132 152 159 110 159",
  // Crisp aerospace "S" centerline (uniform industrial curve with angled terminal chamfers)
  sCenterline:
    "M 384 52 L 368 38 L 284 38 C 254 38 242 54 242 71 C 242 88 256 97 284 100 L 340 104 C 370 107 386 118 386 138 C 386 158 370 172 338 172 L 254 172 L 238 156",
} as const;

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function sampleSvgPath(
  d: string,
  count: number,
  offsetX = 0,
  offsetY = 0,
): Array<{ x: number; y: number }> {
  if (typeof document === "undefined") return [];
  const ns = "http://www.w3.org/2000/svg";
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  const totalLen = path.getTotalLength();
  if (!Number.isFinite(totalLen) || totalLen <= 0) return [];

  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / count;
    const pt = path.getPointAtLength(t * totalLen);
    out.push({ x: pt.x + offsetX, y: pt.y + offsetY });
  }
  return out;
}

function toWorld(px: number, py: number): [number, number] {
  // Normalize 420x200 viewBox into roughly [-4.2, 4.2] x [-1.9, 1.9] world units
  const wx = (px - 210) * 0.0225;
  const wy = (100 - py) * 0.0225;
  return [wx, wy];
}

/**
 * Computes choreographed 3D multi-directional escape vectors per letter segment:
 * - d-arc    : peels upward & toward upper-left / camera foreground (+z)
 * - d-spine  : dives downward-left into deeper z space (-z)
 * - s-top    : banks right & sweeps upward across the lens (+z)
 * - s-mid    : shears laterally into deep negative z space (-z)
 * - s-bottom : plunges lower-right into opposite depth plane (+z)
 */
function segmentEscapeVector(segment: MonogramSegment, id: number): [number, number, number] {
  const jx = (hash01(id * 1.37) - 0.5) * 1.4;
  const jy = (hash01(id * 2.11) - 0.5) * 1.1;
  const jz = (hash01(id * 3.07) - 0.5) * 1.8;

  switch (segment) {
    case "d-arc":
      return [-5.8 + jx, 4.6 + jy, 4.8 + jz];
    case "d-spine":
      return [-5.2 + jx, -4.4 + jy, -6.2 + jz];
    case "s-top":
      return [6.0 + jx, 4.8 + jy, 5.4 + jz];
    case "s-mid":
      return [-2.6 + jx * 1.6, 1.1 + jy, -7.2 + jz];
    case "s-bottom":
      return [5.6 + jx, -4.8 + jy, 3.8 + jz];
  }
}

/**
 * Builds the full layered 3D drone spec list for the "DS" monogram.
 * Desktop: ~260 real 3D quadcopters; Mobile/low-power: ~115 quadcopters.
 */
export function buildDsMonogramFleet(isMobile = false): MonogramDroneSpec[] {
  const specs: MonogramDroneSpec[] = [];
  let id = 0;

  const push = (
    px: number,
    py: number,
    z: number,
    segment: MonogramSegment,
    layer: MonogramLayer,
  ): void => {
    const [wx, wy] = toWorld(px, py);
    const [vx, vy, vz] = segmentEscapeVector(segment, id);
    specs.push({
      id,
      x: wx,
      y: wy,
      z,
      vx,
      vy,
      vz,
      segment,
      layer,
      colorHex: layer === "spine" ? "#D2FF00" : "#F5F7F8",
      phase: hash01(id * 1.9) * Math.PI * 2,
      delay: hash01(id * 2.7) * 0.22,
      spinSign: id % 2 === 0 ? 1 : -1,
    });
    id++;
  };

  // Counts tuned to ~260 desktop / ~115 mobile
  const cDOuter = isMobile ? 30 : 68;
  const cDInner = isMobile ? 20 : 46;
  const cDSpine = isMobile ? 9 : 20;
  const cDArcSpine = isMobile ? 10 : 24;
  const cS = isMobile ? 46 : 104;

  // 1) "D" outer chamfered contour (primary silver/white shell, front bevel z=+0.12)
  const dOuterPts = sampleSvgPath(DS_SVG_PATHS.dOuter, cDOuter);
  for (const pt of dOuterPts) {
    const isSpine = pt.x < 68;
    push(pt.x, pt.y, isSpine ? 0.06 : 0.14, isSpine ? "d-spine" : "d-arc", "shell");
  }

  // 2) "D" inner counter bevel (slightly recessed z=-0.08 for sculptural depth)
  const dInnerPts = sampleSvgPath(DS_SVG_PATHS.dInner, cDInner);
  for (const pt of dInnerPts) {
    const isSpine = pt.x < 78;
    push(pt.x, pt.y, -0.08, isSpine ? "d-spine" : "d-arc", "shell");
  }

  // 3) "D" Acid-Lime accent seam/spine (reads sharply from a distance)
  for (const pt of sampleSvgPath(DS_SVG_PATHS.dSpine, cDSpine)) {
    push(pt.x, pt.y, 0.2, "d-spine", "spine");
  }
  for (const pt of sampleSvgPath(DS_SVG_PATHS.dArcSpine, cDArcSpine)) {
    push(pt.x, pt.y, 0.2, "d-arc", "spine");
  }

  // 4) "S" layered aerospace tube: upper edge shell, lower edge shell, and center acid-lime spine
  const sPts = sampleSvgPath(DS_SVG_PATHS.sCenterline, cS);
  const sLen = Math.max(1, sPts.length);
  for (let i = 0; i < sPts.length; i++) {
    const pt = sPts[i];
    if (!pt) continue;
    const t = i / sLen;
    const seg: MonogramSegment = t < 0.34 ? "s-top" : t < 0.68 ? "s-mid" : "s-bottom";

    // Approximate local normal for crisp uniform stroke thickness
    const prev = sPts[Math.max(0, i - 1)] ?? pt;
    const next = sPts[Math.min(sPts.length - 1, i + 1)] ?? pt;
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const halfThick = 11.5;

    if (i % 3 === 1) {
      // Acid-lime accent spine inside the S channel
      push(pt.x, pt.y, 0.2, seg, "spine");
    } else if (i % 3 === 0) {
      push(pt.x + nx * halfThick, pt.y + ny * halfThick, 0.12, seg, "shell");
    } else {
      push(pt.x - nx * halfThick, pt.y - ny * halfThick, -0.08, seg, "shell");
    }
  }

  return specs;
}
