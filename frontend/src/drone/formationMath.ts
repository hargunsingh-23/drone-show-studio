/**
 * Shared 3D drone formation & directional attack choreography math.
 * Outputs normalized 3D targets: { id, x, y, z, role, groupVector, delay }.
 */

export type DroneRole = "ds-d" | "ds-s" | "subject" | "accent";

export type AttackPatternId =
  | "pincer_strike"
  | "orbital_breach"
  | "barrage_convergence"
  | "diwali_breach"
  | "holi_crossfire"
  | "tiranga_lockon"
  | "birthday_strike"
  | "anniversary_strike";

export interface DroneTargetNode {
  id: number;
  x: number;
  y: number;
  z: number;
  role: DroneRole;
  groupVector: readonly [number, number, number];
  delay: number;
  colorHex: string;
  subGroup: string;
}

export interface AttackControlsState {
  pattern: AttackPatternId;
  approachSpeed: number; // 0.5 .. 2.2
  scatterSpread: number; // 0.5 .. 2.0
  impactHold: number; // 1.0 .. 5.0 seconds
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates the sculptural 3D "DS" monogram constellation with distinct sub-group
 * escape vectors so every contour fractures in a different 3D direction on scroll.
 */
export function buildDsDroneConstellation(isMobile = false): DroneTargetNode[] {
  const nodes: DroneTargetNode[] = [];
  let id = 0;

  const pushNode = (
    x: number,
    y: number,
    z: number,
    role: DroneRole,
    subGroup: string,
    vec: readonly [number, number, number],
    colorHex: string,
  ): void => {
    nodes.push({
      id: id++,
      x,
      y,
      z,
      role,
      subGroup,
      groupVector: vec,
      delay: hash01(id * 1.7) * 0.25,
      colorHex,
    });
  };

  const spineSteps = isMobile ? 22 : 34;
  const arcSteps = isMobile ? 34 : 58;
  const sSteps = isMobile ? 56 : 92;

  // --- "D" Sub-group 1: Inner spine drops lower-left with negative Z depth ---
  for (let i = 0; i <= spineSteps; i++) {
    const t = i / spineSteps;
    const x = -2.45;
    const y = -1.7 + t * 3.4;
    const jitter = (hash01(id + 3) - 0.5) * 0.08;
    pushNode(
      x + jitter,
      y,
      (hash01(id + 7) - 0.5) * 0.14,
      "ds-d",
      "d-spine",
      [-3.8 - hash01(id) * 1.4, -3.4 - t * 1.2, -2.8 - hash01(id + 11) * 1.8],
      i % 6 === 0 ? "#D2FF00" : "#F5F7F8",
    );
  }
  // Inner reinforcing spine stroke
  for (let i = 0; i < Math.round(spineSteps * 0.7); i++) {
    const t = i / Math.max(1, Math.round(spineSteps * 0.7));
    pushNode(
      -2.18,
      -1.5 + t * 3.0,
      0.08,
      "ds-d",
      "d-spine",
      [-3.2 - hash01(id) * 1.2, -2.9 - hash01(id + 5) * 1.4, -2.4],
      "#969FA6",
    );
  }

  // --- "D" Sub-group 2: Outer arc sweeps upper-left with positive Z spread ---
  for (let i = 0; i <= arcSteps; i++) {
    const t = i / arcSteps;
    const a = -Math.PI * 0.5 + t * Math.PI;
    const rx = 1.85;
    const ry = 1.7;
    const x = -2.45 + Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    pushNode(
      x,
      y,
      Math.sin(t * Math.PI) * 0.22,
      "ds-d",
      "d-arc",
      [-4.6 - Math.sin(t * Math.PI) * 1.6, 3.6 + t * 1.5, 2.2 + hash01(id + 19) * 1.6],
      i % 4 === 0 ? "#D2FF00" : "#F5F7F8",
    );
    if (!isMobile && i % 2 === 0) {
      pushNode(
        -2.45 + Math.cos(a) * (rx - 0.32),
        Math.sin(a) * (ry - 0.3),
        -0.12,
        "ds-d",
        "d-arc",
        [-3.8 - hash01(id) * 1.4, 2.9 + hash01(id + 2) * 1.2, 1.5],
        "#F5F7F8",
      );
    }
  }

  // --- "S" Sub-groups: Top hook (upper-right), Mid-curve (shear back in Z), Bottom hook (lower-right) ---
  for (let i = 0; i <= sSteps; i++) {
    const t = i / sSteps;
    // Parametric sculptural S curve
    const y = 1.65 - t * 3.3;
    const wave = Math.sin(t * Math.PI * 2 + 0.35);
    const x = 1.95 + wave * 1.18;
    const z = Math.cos(t * Math.PI * 2) * 0.14;

    if (t < 0.34) {
      // Top hook arcs upper-right
      pushNode(
        x,
        y,
        z,
        "ds-s",
        "s-top",
        [4.5 + hash01(id) * 1.5, 3.8 + (0.34 - t) * 2.2, 2.4 + hash01(id + 13) * 1.5],
        i % 3 === 0 ? "#D2FF00" : "#F5F7F8",
      );
    } else if (t < 0.67) {
      // Mid-curve shears across & deep back in Z
      pushNode(
        x,
        y,
        z,
        "ds-s",
        "s-mid",
        [-1.8 + (hash01(id + 3) - 0.5) * 2.2, 0.8 + (hash01(id + 8) - 0.5) * 1.6, -5.6 - hash01(id + 21) * 2.2],
        i % 2 === 0 ? "#D2FF00" : "#F5F7F8",
      );
    } else {
      // Bottom hook dives lower-right
      pushNode(
        x,
        y,
        z,
        "ds-s",
        "s-bottom",
        [4.2 + hash01(id + 4) * 1.5, -3.7 - (t - 0.67) * 2.1, 1.9 + hash01(id + 17) * 1.6],
        i % 3 === 0 ? "#FF5A1F" : "#F5F7F8",
      );
    }

    // Parallel thickness rail for crisp readability
    if (!isMobile && i % 2 === 0) {
      const offsetVec: readonly [number, number, number] =
        t < 0.34
          ? [3.8, 3.2, 1.8]
          : t < 0.67
            ? [-1.2, 0.4, -4.4]
            : [3.6, -3.1, 1.5];
      pushNode(
        x + 0.24,
        y + 0.08,
        z - 0.14,
        "ds-s",
        t < 0.34 ? "s-top" : t < 0.67 ? "s-mid" : "s-bottom",
        offsetVec,
        "#969FA6",
      );
    }
  }

  return nodes;
}

/**
 * Samples an uploaded image (or cutout) into normalized 3D drone target coordinates.
 * Downsamples safely on an offscreen canvas so high-res 100 MB photos never stall the UI.
 */
export async function sampleImageTo3DTargets(
  imageSrc: string,
  maxNodes = 260,
): Promise<Array<{ x: number; y: number; z: number; hex: string }>> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const maxDim = 56;
      const ratio = img.width / Math.max(1, img.height);
      const cw = ratio >= 1 ? maxDim : Math.max(12, Math.round(maxDim * ratio));
      const ch = ratio >= 1 ? Math.max(12, Math.round(maxDim / ratio)) : maxDim;

      const off = document.createElement("canvas");
      off.width = cw;
      off.height = ch;
      const ctx = off.getContext("2d");
      if (!ctx) {
        resolve([]);
        return;
      }
      ctx.drawImage(img, 0, 0, cw, ch);
      const data = ctx.getImageData(0, 0, cw, ch).data;

      const candidates: Array<{ x: number; y: number; z: number; hex: string; score: number }> = [];
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const i = (y * cw + x) * 4;
          const a = data[i + 3] ?? 0;
          if (a < 110) continue;
          const r = data[i] ?? 0;
          const g = data[i + 1] ?? 0;
          const b = data[i + 2] ?? 0;
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

          // Edge detection boost so eyes/turbans/outlines lock in crisp
          const ra = x + 1 < cw ? (data[i + 7] ?? 0) : 0;
          const ba = y + 1 < ch ? (data[(i + cw * 4) + 3] ?? 0) : 0;
          const isEdge = ra < 110 || ba < 110 || x === 0 || y === 0;
          const score = (isEdge ? 1.5 : 0) + lum;

          const nx = ((x / Math.max(1, cw - 1)) - 0.5) * 4.8 * (ratio >= 1 ? 1 : ratio);
          const ny = (0.5 - (y / Math.max(1, ch - 1))) * 4.4 * (ratio >= 1 ? 1 / ratio : 1);
          const nz = (lum - 0.5) * 0.55;
          const hex = `rgb(${Math.min(255, Math.round(r * 1.15 + 24))},${Math.min(255, Math.round(g * 1.15 + 24))},${Math.min(255, Math.round(b * 1.15 + 24))})`;
          candidates.push({ x: nx, y: ny, z: nz, hex, score });
        }
      }

      if (candidates.length === 0) {
        resolve([]);
        return;
      }

      // Deterministic even stride preserving silhouette edges
      const step = Math.max(1, Math.floor(candidates.length / maxNodes));
      const picked: Array<{ x: number; y: number; z: number; hex: string }> = [];
      for (let i = 0; i < candidates.length && picked.length < maxNodes; i += step) {
        const c = candidates[i];
        if (c) picked.push({ x: c.x, y: c.y, z: c.z, hex: c.hex });
      }
      resolve(picked);
    };
    img.onerror = () => resolve([]);
    img.src = imageSrc;
  });
}

/**
 * Builds normalized 3D targets for an attack/lock-on pattern or festival variant,
 * using sampled image pixels when supplied so drones visibly strike the user's photo.
 */
export function buildAttackPatternNodes(
  pattern: AttackPatternId,
  count: number,
  imagePts?: Array<{ x: number; y: number; z: number; hex: string }>,
): DroneTargetNode[] {
  const hasImg = Boolean(imagePts && imagePts.length >= 24);
  const effectiveCount = hasImg && imagePts ? imagePts.length : count;
  const nodes: DroneTargetNode[] = [];

  for (let i = 0; i < effectiveCount; i++) {
    const t = i / Math.max(1, effectiveCount);
    const angle = t * Math.PI * 2;
    let x = 0;
    let y = 0;
    let z = 0;
    let colorHex = "#D2FF00";

    if (hasImg && imagePts) {
      const p = imagePts[i];
      if (p) {
        x = p.x;
        y = p.y;
        z = p.z;
        colorHex = p.hex;
      }
    } else {
      switch (pattern) {
        case "diwali_breach": {
          if (t < 0.45) {
            const u = t / 0.45;
            x = Math.cos(u * Math.PI) * 2.8;
            y = -Math.sin(u * Math.PI) * 1.25 - 0.35;
            colorHex = "#FF5A1F";
          } else {
            const u = (t - 0.45) / 0.55;
            const fa = u * Math.PI * 2;
            x = Math.sin(fa) * 0.8;
            y = Math.cos(fa) * 1.35 + 0.85;
            colorHex = "#FFD056";
          }
          break;
        }
        case "holi_crossfire": {
          const ring = (i % 3) + 1;
          x = Math.cos(angle * ring) * (ring * 1.05);
          y = Math.sin(angle * ring) * (ring * 1.05);
          z = Math.sin(angle * 4) * 0.45;
          colorHex = ring === 1 ? "#FF3CA6" : ring === 2 ? "#FFD24A" : "#22E4D2";
          break;
        }
        case "tiranga_lockon": {
          if (t < 0.42) {
            const r = i % 2 === 0 ? 0.95 : 0.35 + ((i % 7) / 7) * 0.6;
            x = Math.cos(angle) * r;
            y = Math.sin(angle) * r;
            colorHex = "#6EA8FF";
          } else {
            const band = i % 3;
            x = (t - 0.71) * 9.5;
            y = band === 0 ? 1.65 : band === 1 ? 0 : -1.65;
            colorHex = band === 0 ? "#FF9933" : band === 1 ? "#F5F7F8" : "#138808";
          }
          break;
        }
        case "birthday_strike": {
          const arm = i % 5;
          const r = 0.45 + t * 2.4;
          const a = (arm * Math.PI * 2) / 5 + r * 0.75;
          x = Math.cos(a) * r;
          y = Math.sin(a) * r;
          colorHex = arm % 2 === 0 ? "#D2FF00" : "#FF5E9C";
          break;
        }
        case "anniversary_strike": {
          const left = i < effectiveCount / 2;
          x = Math.cos(angle * 2) * 1.45 + (left ? -0.9 : 0.9);
          y = Math.sin(angle * 2) * 1.45;
          colorHex = left ? "#F5E2B8" : "#D9A962";
          break;
        }
        case "pincer_strike":
        case "orbital_breach":
        case "barrage_convergence":
        default: {
          // Crisp lock-on silhouette crest
          const ring = i % 2 === 0 ? 2.15 : 1.15;
          x = Math.cos(angle) * ring;
          y = Math.sin(angle) * (ring * 0.85);
          z = (hash01(i + 2) - 0.5) * 0.4;
          colorHex = i % 4 === 0 ? "#D2FF00" : i % 7 === 0 ? "#FF5A1F" : "#F5F7F8";
          break;
        }
      }
    }

    // Override accent tint subtly for festival attack packs even on user images
    if (hasImg) {
      if (pattern === "diwali_breach" && i % 5 === 0) colorHex = "#FFB84D";
      else if (pattern === "holi_crossfire" && i % 4 === 0) colorHex = i % 8 === 0 ? "#FF3CA6" : "#22E4D2";
      else if (pattern === "tiranga_lockon" && i % 6 === 0) colorHex = y > 0.5 ? "#FF9933" : y < -0.5 ? "#138808" : "#F5F7F8";
      else if (pattern === "birthday_strike" && i % 5 === 0) colorHex = "#D2FF00";
      else if (pattern === "anniversary_strike" && i % 5 === 0) colorHex = "#F5E2B8";
    }

    // Compute distinct incoming attack vector per pattern
    let vec: readonly [number, number, number];
    let delay = t * 0.35;
    if (pattern === "pincer_strike" || pattern === "diwali_breach") {
      // Two opposing wings dive from upper corners & cross trajectories
      const leftWing = x <= 0 ? (i % 6 !== 0) : (i % 6 === 0);
      vec = leftWing ? [-6.5, 4.4, 2.2 + hash01(i) * 2] : [6.5, 4.4, 2.2 + hash01(i + 3) * 2];
      delay = (Math.abs(x) / 3.0) * 0.25 + hash01(i) * 0.12;
    } else if (pattern === "orbital_breach" || pattern === "holi_crossfire" || pattern === "anniversary_strike") {
      // Tight 3D vortex around the image plane peeling inward
      const va = angle * 3 + hash01(i) * 0.4;
      vec = [Math.cos(va) * 6.2, Math.sin(va) * 4.8, (hash01(i + 9) - 0.5) * 6.0];
      delay = t * 0.42;
    } else {
      // Barrage Convergence: staggered vector volley straight from horizon / depth
      vec = [
        x * 0.4 + (hash01(i + 5) - 0.5) * 2.4,
        -4.2 + (hash01(i + 1) - 0.5) * 1.4,
        7.5 + hash01(i + 7) * 4.2,
      ];
      delay = hash01(i * 2.3) * 0.45;
    }

    nodes.push({
      id: i,
      x,
      y,
      z,
      role: i % 5 === 0 ? "accent" : "subject",
      groupVector: vec,
      delay,
      colorHex,
      subGroup: pattern,
    });
  }

  return nodes;
}
