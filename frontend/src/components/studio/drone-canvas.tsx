"use client";

import * as React from "react";
import { Download, FastForward, Play } from "lucide-react";
import type { DensityPreset, IntroMode, TemplateId } from "@/lib/types";
import { getTemplateById } from "@/lib/templates";
import { Button } from "@/components/ui/button";

const HACK_LINES = [
  "[0x7FFE4A1C] ssh root@10.0.14.92 --force --override",
  "const bypass = decryptKernel(0xA9F2, 0x3D1E);",
  "WARN :: firewall.eth0 rule #412 -> DISABLED",
  "01101000 01100001 01100011 01101011 01100101 01100100",
  "MEMDUMP 0x004B8C00: 48 61 72 67 75 6E 20 53 69 6E 67 68",
  "sudo inject --swarm /dev/drones0 --mode=monochrome",
  'AUTH_TOKEN = "9F8A-42C1-E7B0-0019-FF3A" [ACCEPTED]',
  "for (let i = 0; i < swarm.length; i++) lock(i);",
  "TRACE :: 192.168.42.7 -> 172.16.0.88 [MASKED]",
  "LOADING PAYLOAD: target_biometrics.bin [||||||||  ] 82%",
  "SYS :: root shell opened on tty0 (uid=0 gid=0)",
  "EXEC /opt/sky/converge --lock",
  "CHECKSUM SHA256: 7d9e41b2c8f04a33e61290dc1f2a77b1 OK",
  "STATUS :: ALL DRONE NODES RESPONDING [READY]",
];

const O_: ReadonlyArray<readonly [number, number]> = [[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]];
const P_: ReadonlyArray<readonly [number, number]> = [[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]];

const GLYPHS: Record<string, ReadonlyArray<ReadonlyArray<readonly [number, number]>>> = {
  A: [[[0, 6], [2, 0], [4, 6]], [[0.7, 4], [3.3, 4]]],
  B: [P_, [[3, 3], [4, 4], [4, 5], [3, 6], [0, 6]]],
  C: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]],
  D: [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
  F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
  G: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.5], [2.5, 3.5]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[1, 0], [3, 0]], [[2, 0], [2, 6]], [[1, 6], [3, 6]]],
  J: [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5]]],
  K: [[[0, 0], [0, 6]], [[4, 0], [0, 3.5]], [[1.3, 2.6], [4, 6]]],
  L: [[[0, 0], [0, 6], [4, 6]]],
  M: [[[0, 6], [0, 0], [2, 3], [4, 0], [4, 6]]],
  N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  O: [O_],
  P: [P_],
  Q: [O_, [[2.5, 4.5], [4, 6]]],
  R: [P_, [[2, 3], [4, 6]]],
  S: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
  V: [[[0, 0], [2, 6], [4, 0]]],
  W: [[[0, 0], [1, 6], [2, 3], [3, 6], [4, 0]]],
  X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]],
  "0": [O_],
  "1": [[[1, 1], [2, 0], [2, 6]], [[1, 6], [3, 6]]],
  "2": [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [0, 6], [4, 6]]],
  "3": [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1.5, 3]], [[3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  "4": [[[3, 6], [3, 0], [0, 4], [4, 4]]],
  "5": [[[4, 0], [0, 0], [0, 3], [3, 3], [4, 4], [4, 5], [3, 6], [0, 6]]],
  "6": [[[4, 0.5], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]]],
  "7": [[[0, 0], [4, 0], [1.5, 6]]],
  "8": [[[1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3]]],
  "9": [[[4, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6]]],
  "-": [[[1, 3], [3, 3]]],
  "!": [[[2, 0], [2, 4.2]], [[2, 6], [2, 6]]],
  ".": [[[2, 6], [2, 6]]],
};

const DENSITY_MAP: Record<DensityPreset, number> = {
  minimal: 3400,
  balanced: 8500,
  high: 20000,
};

interface DronePoint {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  gx: number;
  gy: number;
  gz: number;
  v: number;
  color: string;
  core: string;
  r: number;
  alpha: number;
  d: number;
  pid: number;
  speed: number;
  swirl: number;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

interface BuiltScene {
  w: number;
  h: number;
  drones: DronePoint[];
  byPerson: DronePoint[][];
  cache: HTMLCanvasElement;
  personCaches: HTMLCanvasElement[];
  skyline: HTMLCanvasElement;
  pivotX: number;
  pivotY: number;
  portraitH: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smootherstep(x: number): number {
  const t = clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function colorForTemplate(
  tpl: TemplateId,
  r: number,
  g: number,
  b: number,
  lum: number,
  relX: number,
  relY: number,
): [number, number, number] {
  const v = 30 + lum * 225;
  switch (tpl) {
    case "classic_fireworks": {
      const k = clamp(0.45 + 0.72 * Math.pow(lum, 0.85), 0.35, 1.0);
      return [
        clamp(Math.round((r * 1.15 + 18) * k), 20, 255),
        clamp(Math.round((g * 1.12 + 12) * k), 20, 255),
        clamp(Math.round((b * 1.12 + 15) * k), 20, 255),
      ];
    }
    case "diwali_lights":
      return [
        clamp(Math.round(v * 1.05), 25, 255),
        clamp(Math.round(v * 0.78), 18, 225),
        clamp(Math.round(v * 0.32), 6, 120),
      ];
    case "holi_rangotsav": {
      const band = (relX * 0.8 + relY * 0.65) % 1;
      if (band < 0.25) return [clamp(Math.round(v), 25, 255), clamp(Math.round(v * 0.28), 8, 120), clamp(Math.round(v * 0.72), 18, 220)];
      if (band < 0.5) return [clamp(Math.round(v), 25, 255), clamp(Math.round(v * 0.86), 20, 235), clamp(Math.round(v * 0.16), 5, 90)];
      if (band < 0.75) return [clamp(Math.round(v * 0.14), 5, 90), clamp(Math.round(v * 0.88), 20, 240), clamp(Math.round(v * 0.86), 20, 240)];
      return [clamp(Math.round(v * 0.22), 8, 100), clamp(Math.round(v * 0.92), 20, 240), clamp(Math.round(v * 0.45), 10, 160)];
    }
    case "tiranga_pride": {
      if (relY < 0.333) return [clamp(Math.round(v * 1.04), 30, 255), clamp(Math.round(v * 0.62), 15, 165), clamp(Math.round(v * 0.18), 5, 70)];
      if (relY < 0.666) return [clamp(Math.round(v * 0.98), 32, 255), clamp(Math.round(v * 0.99), 32, 255), clamp(Math.round(v), 35, 255)];
      return [clamp(Math.round(v * 0.16), 6, 80), clamp(Math.round(v * 0.86), 22, 220), clamp(Math.round(v * 0.24), 8, 95)];
    }
    case "navratri_garba": {
      const mix = relX;
      return [
        clamp(Math.round(v * (0.98 + mix * 0.05)), 24, 255),
        clamp(Math.round(v * (0.28 + mix * 0.52)), 10, 210),
        clamp(Math.round(v * (0.3 + (1 - mix) * 0.15)), 8, 140),
      ];
    }
    case "lohri_bonfire":
      return [
        clamp(Math.round(v * 1.05), 30, 255),
        clamp(Math.round(v * (0.42 + lum * 0.32)), 14, 200),
        clamp(Math.round(v * 0.16), 4, 80),
      ];
    case "pongal_kite":
      return [
        clamp(Math.round(v * 1.04), 28, 255),
        clamp(Math.round(v * (0.62 + relY * 0.25)), 18, 225),
        clamp(Math.round(v * 0.22), 6, 95),
      ];
    case "eid_lantern":
      return [
        clamp(Math.round(v * (0.35 + relX * 0.62)), 12, 245),
        clamp(Math.round(v * 0.88), 22, 232),
        clamp(Math.round(v * (0.72 - relX * 0.2)), 16, 200),
      ];
    case "birthday_spark": {
      const m = relX > 0.5;
      return m
        ? [clamp(Math.round(v * 0.85), 24, 215), clamp(Math.round(v * 1.0), 28, 255), clamp(Math.round(v * 0.1), 4, 48)]
        : [clamp(Math.round(v * 1.0), 28, 255), clamp(Math.round(v * 0.42), 14, 130), clamp(Math.round(v * 0.68), 18, 195)];
    }
    case "anniversary_rings":
      return [
        clamp(Math.round(v * 1.02), 28, 255),
        clamp(Math.round(v * 0.9), 24, 235),
        clamp(Math.round(v * 0.68), 18, 195),
      ];
    case "blueprint_minimal":
      return [
        clamp(Math.round(v * 0.84), 24, 232),
        clamp(Math.round(v * 0.92), 28, 244),
        clamp(Math.round(v * 1.0), 34, 255),
      ];
    case "terminal_breach":
    default: {
      const s = Math.round(v);
      return [s, s, s];
    }
  }
}

function getSkyColors(tpl: TemplateId): [string, string] {
  switch (tpl) {
    case "classic_fireworks": return ["#010207", "#0a0b1a"];
    case "diwali_lights": return ["#060301", "#180d05"];
    case "holi_rangotsav": return ["#060208", "#130719"];
    case "tiranga_pride": return ["#02050a", "#08121f"];
    case "pongal_kite": return ["#03090d", "#0b1b24"];
    case "eid_lantern": return ["#02090b", "#081c20"];
    case "navratri_garba": return ["#080203", "#1b070b"];
    case "lohri_bonfire": return ["#070301", "#1b0a03"];
    case "birthday_spark": return ["#07050a", "#140e16"];
    case "anniversary_rings": return ["#070506", "#161013"];
    case "blueprint_minimal": return ["#02040a", "#070d18"];
    default: return ["#0B0D0E", "#121517"];
  }
}

function buildSkyline(w: number, h: number, dpr: number, tpl: TemplateId): HTMLCanvasElement {
  const off = document.createElement("canvas");
  off.width = Math.max(1, Math.round(w * dpr));
  off.height = Math.max(1, Math.round(h * dpr));
  const octx = off.getContext("2d");
  if (!octx) return off;
  octx.scale(dpr, dpr);
  const horizon = h * 0.965;

  const glowColor =
    tpl === "diwali_lights" || tpl === "lohri_bonfire"
      ? "rgba(255,140,40,0.22)"
      : tpl === "navratri_garba"
        ? "rgba(220,50,70,0.20)"
        : tpl === "tiranga_pride"
          ? "rgba(20,160,60,0.16)"
          : tpl === "holi_rangotsav"
            ? "rgba(200,70,220,0.18)"
            : tpl === "classic_fireworks"
              ? "rgba(90,45,80,0.38)"
              : "rgba(180,190,210,0.07)";

  const glow = octx.createLinearGradient(0, h * 0.84, 0, horizon);
  glow.addColorStop(0, "rgba(0,0,0,0)");
  glow.addColorStop(1, glowColor);
  octx.fillStyle = glow;
  octx.fillRect(0, h * 0.84, w, horizon - h * 0.84);

  let seed = Math.round(w * 11 + h * 7 + 42);
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let x = 0;
  const wScale = clamp(w / 1000, 0.45, 1);
  while (x < w) {
    const bw = (18 + rand() * 52) * wScale;
    const r2 = rand();
    const bh = h * (0.02 + r2 * r2 * 0.065);
    const topY = horizon - bh;
    octx.fillStyle = "#030306";
    octx.fillRect(x, topY, Math.ceil(bw) + 1, bh + 2);
    for (let wy = topY + 6; wy < horizon - 5; wy += 7) {
      for (let wx = x + 4; wx < x + bw - 5; wx += 6) {
        if (rand() < 0.05) {
          octx.fillStyle =
            tpl === "terminal_breach" || tpl === "blueprint_minimal"
              ? `rgba(235,238,245,${(0.14 + rand() * 0.25).toFixed(2)})`
              : `rgba(255,210,125,${(0.22 + rand() * 0.35).toFixed(2)})`;
          octx.fillRect(Math.round(wx), Math.round(wy), 2, 2);
        }
      }
    }
    x += bw;
  }
  octx.fillStyle = "#000000";
  octx.fillRect(0, horizon, w, h - horizon + 2);
  return off;
}

function buildNamePoints(name: string, w: number, textTop: number, textH: number, h: number, tpl: TemplateId): DronePoint[] {
  const clean = name.trim().toUpperCase().slice(0, 24);
  if (!clean || textH <= 0) return [];
  const charW = 4;
  const gapU = 1.6;
  const stepU = 0.72;
  const totalU = clean.length * charW + Math.max(0, clean.length - 1) * gapU;
  const unit = Math.min(textH / 6, (w * 0.82) / Math.max(1, totalU));
  const startX = (w - totalU * unit) / 2;
  const startY = textTop + (textH - unit * 6) / 2;
  const rDot = Math.max(1.2, Math.min(2.2, unit * 0.28));
  const def = getTemplateById(tpl);
  const nameCol = tpl === "terminal_breach" ? "#F5F6FA" : def.swatches[2];
  const pts: DronePoint[] = [];

  const push = (px: number, py: number): void => {
    pts.push({
      tx: px,
      ty: py,
      sx: px,
      sy: -Math.random() * h * 0.6 - 20,
      gx: (Math.random() - 0.5) * 1.4,
      gy: (Math.random() - 0.5) * 1.4,
      gz: (Math.random() - 0.5) * 1.4,
      v: 250,
      color: nameCol,
      core: "#FFFFFF",
      r: rDot,
      alpha: 1,
      d: Math.random() * 0.4,
      pid: 3,
      speed: 1,
      swirl: (Math.random() - 0.5) * 32,
    });
  };

  for (let ci = 0; ci < clean.length; ci++) {
    const ch = clean[ci] ?? "";
    const ox = ci * (charW + gapU);
    const strokes = GLYPHS[ch];
    if (!strokes) continue;
    for (const poly of strokes) {
      if (poly.length === 1 || (poly.length === 2 && poly[0]?.[0] === poly[1]?.[0] && poly[0]?.[1] === poly[1]?.[1])) {
        const p = poly[0];
        if (p) push(startX + (ox + p[0]) * unit, startY + p[1] * unit);
        continue;
      }
      let totalLen = 0;
      const lens: number[] = [];
      for (let i = 1; i < poly.length; i++) {
        const a = poly[i - 1];
        const b = poly[i];
        if (!a || !b) continue;
        const ln = Math.hypot(b[0] - a[0], b[1] - a[1]);
        lens.push(ln);
        totalLen += ln;
      }
      const steps = Math.max(1, Math.round(totalLen / stepU));
      let segI = 0;
      let segStart = 0;
      for (let s = 0; s <= steps; s++) {
        const target = (totalLen * s) / steps;
        while (segI < lens.length - 1 && segStart + (lens[segI] ?? 0) < target) {
          segStart += lens[segI] ?? 0;
          segI++;
        }
        const a = poly[segI];
        const b = poly[segI + 1];
        if (!a || !b) continue;
        const frac = clamp((target - segStart) / (lens[segI] || 1), 0, 1);
        push(startX + (ox + a[0] + (b[0] - a[0]) * frac) * unit, startY + (a[1] + (b[1] - a[1]) * frac) * unit);
      }
    }
  }
  return pts;
}

export interface DroneCanvasProps {
  src: string;
  name: string;
  density: DensityPreset;
  introMode: IntroMode;
  templateId: TemplateId;
  sequenceEnabled: boolean;
  compact?: boolean;
  className?: string;
}

export function DroneCanvas({
  src,
  name,
  density,
  introMode,
  templateId,
  sequenceEnabled,
  compact = false,
  className,
}: DroneCanvasProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const sceneRef = React.useRef<BuiltScene | null>(null);
  const loopTimeRef = React.useRef<number>(0);

  const [statusLabel, setStatusLabel] = React.useState<string>("INITIALIZING");

  const rebuildFromImage = React.useCallback(
    (img: HTMLImageElement) => {
      const wrap = containerRef.current;
      const canvas = canvasRef.current;
      if (!wrap || !canvas) return;
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const isGroup = img.width / Math.max(1, img.height) > 1.25;
      const aw = sequenceEnabled && img.width <= 900 ? img.width : Math.min(640, img.width);
      const ah = Math.max(1, Math.round((img.height * aw) / img.width));
      const off = document.createElement("canvas");
      off.width = aw;
      off.height = ah;
      const octx = off.getContext("2d");
      if (!octx) return;
      octx.imageSmoothingEnabled = !(sequenceEnabled && img.width <= 900);
      octx.drawImage(img, 0, 0, aw, ah);
      const data = octx.getImageData(0, 0, aw, ah).data;

      const total = aw * ah;
      const lum = new Float32Array(total);
      const mask = new Uint8Array(total);
      const pidArr = new Uint8Array(total);
      const fgLums: number[] = [];
      let minX = aw;
      let maxX = 0;
      let minY = ah;
      let maxY = 0;
      let fgArea = 0;

      for (let y = 0; y < ah; y++) {
        for (let x = 0; x < aw; x++) {
          const i = y * aw + x;
          const idx = i * 4;
          const a = data[idx + 3] ?? 0;
          if (a >= 128) {
            const l = (0.299 * (data[idx] ?? 0) + 0.587 * (data[idx + 1] ?? 0) + 0.114 * (data[idx + 2] ?? 0)) / 255;
            lum[i] = l;
            mask[i] = 1;
            pidArr[i] = sequenceEnabled ? clamp(255 - a, 0, 3) : 0;
            fgLums.push(l);
            fgArea++;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      fgLums.sort((a, b) => a - b);
      const p2 = fgLums[Math.floor(fgLums.length * 0.02)] ?? 0;
      const p98 = fgLums[Math.floor(fgLums.length * 0.985)] ?? 1;
      const span = Math.max(1e-4, p98 - p2);

      const gray = new Float32Array(total);
      for (let i = 0; i < total; i++) {
        gray[i] = Math.pow(clamp(((lum[i] ?? 0) - p2) / span, 0, 1), 0.8);
      }

      const edge = new Float32Array(total);
      for (let y = 1; y < ah - 1; y++) {
        for (let x = 1; x < aw - 1; x++) {
          const i = y * aw + x;
          if (!mask[i]) continue;
          const gx =
            -(gray[(y - 1) * aw + x - 1] ?? 0) + (gray[(y - 1) * aw + x + 1] ?? 0) -
            2 * (gray[y * aw + x - 1] ?? 0) + 2 * (gray[y * aw + x + 1] ?? 0) -
            (gray[(y + 1) * aw + x - 1] ?? 0) + (gray[(y + 1) * aw + x + 1] ?? 0);
          const gy =
            -(gray[(y - 1) * aw + x - 1] ?? 0) - 2 * (gray[(y - 1) * aw + x] ?? 0) - (gray[(y - 1) * aw + x + 1] ?? 0) +
            (gray[(y + 1) * aw + x - 1] ?? 0) + 2 * (gray[(y + 1) * aw + x] ?? 0) + (gray[(y + 1) * aw + x + 1] ?? 0);
          edge[i] = Math.min(1, Math.hypot(gx, gy) * 0.9);
        }
      }

      const subjW = Math.max(1, maxX - minX + 1);
      const subjH = Math.max(1, maxY - minY + 1);
      const cleanName = name.trim();
      const textH = cleanName ? Math.min(h * 0.065, w * 0.09) : 0;
      const gap = cleanName ? h * 0.022 : 0;
      const room = h * 0.965 - h * 0.09;
      const scale = Math.min((w * (isGroup ? 0.92 : 0.78)) / subjW, (room - textH - gap) / subjH);
      const pw = subjW * scale;
      const ph = subjH * scale;
      const top = Math.max(h * 0.04, (room - ph - gap - textH) * 0.42);
      const left = (w - pw) / 2 - minX * scale;
      const topOff = top - minY * scale;

      const targetBase = DENSITY_MAP[density];
      const target = isGroup && density === "high" ? 22000 : isGroup && density === "balanced" ? 11000 : targetBase;
      const sp = Math.max(isGroup ? 1.95 : 2.8, Math.sqrt((Math.max(1000, fgArea) * scale * scale) / (target * 0.866)));
      const dotR = Math.max(isGroup ? 0.72 : 1.0, sp * (density === "minimal" ? 0.26 : 0.34));

      const drones: DronePoint[] = [];
      const byPerson: DronePoint[][] = [[], [], [], []];
      const rowStep = sp * 0.866;

      let rowIdx = 0;
      for (let sy = topOff + minY * scale; sy <= topOff + maxY * scale; sy += rowStep, rowIdx++) {
        const xOffset = rowIdx % 2 === 1 ? sp * 0.5 : 0;
        for (let sx = left + minX * scale + xOffset; sx <= left + maxX * scale; sx += sp) {
          const ix = Math.round((sx - left) / scale);
          const iy = Math.round((sy - topOff) / scale);
          if (ix < 0 || ix >= aw || iy < 0 || iy >= ah) continue;
          const idx = iy * aw + ix;
          if (!mask[idx]) continue;

          const pIdx = idx * 4;
          const gVal = gray[idx] ?? 0;
          const eVal = edge[idx] ?? 0;
          const rawLum = clamp(gVal * 0.96 + eVal * 0.36, 0, 1);
          const relX = (ix - minX) / subjW;
          const relY = (iy - minY) / subjH;
          const [cr, cg, cb] = colorForTemplate(
            templateId,
            data[pIdx] ?? 0,
            data[pIdx + 1] ?? 0,
            data[pIdx + 2] ?? 0,
            rawLum,
            relX,
            relY,
          );
          const coreR = Math.min(255, cr + Math.round((255 - cr) * 0.55));
          const coreG = Math.min(255, cg + Math.round((255 - cg) * 0.55));
          const coreB = Math.min(255, cb + Math.round((255 - cb) * 0.55));
          const pid = pidArr[idx] ?? 0;
          const fade = 0.28 + 0.72 * clamp((maxY - iy) / Math.max(1, subjH * 0.09), 0, 1);

          const pt: DronePoint = {
            tx: sx,
            ty: sy,
            sx: clamp(sx + (Math.random() - 0.5) * 40, 0, w),
            sy: templateId === "classic_fireworks" ? h * 0.98 : -Math.random() * h * 0.9 - 20,
            gx: 0,
            gy: 0,
            gz: 0,
            v: Math.round(rawLum * 255),
            color: `rgb(${cr},${cg},${cb})`,
            core: `rgb(${coreR},${coreG},${coreB})`,
            r: dotR * (0.78 + 0.36 * rawLum),
            alpha: fade * (0.26 + 0.74 * Math.pow(rawLum, 0.76)),
            d: Math.random() * 0.45,
            pid,
            speed: 0.7 + Math.random() * 0.7,
            swirl: (Math.random() - 0.5) * Math.min(w, h) * 0.14,
          };
          drones.push(pt);
          byPerson[pid]?.push(pt);
        }
      }

      // Assign Fibonacci sphere coordinates for the classic fireworks globe reveal
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const N = drones.length;
      for (let i = 0; i < N; i++) {
        const pt = drones[i];
        if (!pt) continue;
        const y = 1 - (2 * (i + 0.5)) / Math.max(1, N);
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const th = goldenAngle * i;
        pt.gx = Math.cos(th) * rad;
        pt.gy = y;
        pt.gz = Math.sin(th) * rad;
      }

      const namePts = buildNamePoints(cleanName, w, top + ph + gap, textH, h, templateId);
      for (const np of namePts) {
        np.pid = sequenceEnabled ? 3 : 0;
        drones.push(np);
        byPerson[np.pid]?.push(np);
      }

      const bake = (list: DronePoint[]): HTMLCanvasElement => {
        const oc = document.createElement("canvas");
        oc.width = Math.round(w * dpr);
        oc.height = Math.round(h * dpr);
        const cx = oc.getContext("2d");
        if (!cx) return oc;
        cx.scale(dpr, dpr);
        for (const p of list) {
          if (p.alpha <= 0.01) continue;
          cx.globalAlpha = p.alpha;
          cx.fillStyle = p.color;
          cx.beginPath();
          cx.arc(p.tx, p.ty, p.r, 0, Math.PI * 2);
          cx.fill();
          if (p.v > 125) {
            cx.fillStyle = p.core;
            cx.beginPath();
            cx.arc(p.tx, p.ty, p.r * 0.5, 0, Math.PI * 2);
            cx.fill();
          }
        }
        cx.globalAlpha = 1;
        return oc;
      };

      sceneRef.current = {
        w,
        h,
        drones,
        byPerson,
        cache: bake(drones),
        personCaches: byPerson.map(bake),
        skyline: buildSkyline(w, h, dpr, templateId),
        pivotX: left + ((minX + maxX) * 0.5) * scale,
        pivotY: top + ph * 0.55,
        portraitH: ph,
      };
      const def = getTemplateById(templateId);
      setStatusLabel(`${def.shortLabel.toUpperCase()} · ${drones.length.toLocaleString()} NODES`);
    },
    [density, name, sequenceEnabled, templateId],
  );

  React.useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!active) return;
      rebuildFromImage(img);
      loopTimeRef.current = introMode === "instant" && templateId !== "classic_fireworks" ? 9.5 : 0;
    };
    img.src = src;

    const onResize = () => {
      if (img.complete && img.naturalWidth > 0) rebuildFromImage(img);
    };
    window.addEventListener("resize", onResize);
    return () => {
      active = false;
      window.removeEventListener("resize", onResize);
    };
  }, [src, introMode, templateId, rebuildFromImage]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const fontSize = compact ? 11 : 13;
    const lineH = Math.round(fontSize * 1.48);
    let scrollY = 0;
    let lines: Array<{ text: string; bright: number; highlight: boolean }> = [];
    let embers: AmbientParticle[] = [];
    let sparks: FireworkSpark[] = [];
    let burstTimer = 0.6;
    let raf = 0;
    let last = 0;
    let totalT = 0;

    const makeLine = (w: number) => {
      const base = HACK_LINES[Math.floor(Math.random() * HACK_LINES.length)] ?? HACK_LINES[0]!;
      const hex = Math.floor(Math.random() * 0xffffff).toString(16).toUpperCase().padStart(6, "0");
      const maxChars = Math.max(24, Math.floor((w * 0.94) / (fontSize * 0.62)));
      const highlight = Math.random() < 0.24;
      return {
        text: `0x${hex}  ${base}`.slice(0, maxChars),
        bright: highlight ? 0.92 : 0.3 + Math.random() * 0.42,
        highlight,
      };
    };

    const spawnBurst = (w: number, h: number): void => {
      const colors =
        templateId === "holi_rangotsav"
          ? ["255,70,180", "255,214,45", "44,224,210", "80,235,130"]
          : templateId === "diwali_lights"
            ? ["255,200,90", "255,140,40", "255,236,160"]
            : ["255,200,120", "120,210,255", "255,110,170", "140,255,160"];
      const col = colors[Math.floor(Math.random() * colors.length)] ?? "255,200,120";
      const leftSide = Math.random() < 0.5;
      const bx = leftSide ? w * (0.08 + Math.random() * 0.16) : w * (0.76 + Math.random() * 0.16);
      const by = h * (0.14 + Math.random() * 0.42);
      const count = 42;
      const baseSpeed = Math.min(w, h) * (0.18 + Math.random() * 0.1);
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const spd = baseSpeed * (0.45 + Math.random() * 0.65);
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 1.1 + Math.random() * 0.8,
          color: col,
        });
      }
    };

    const drawTemplateBackdrop = (w: number, h: number, dt: number): void => {
      const cx = w / 2;
      const cy = h * 0.46;
      const baseR = Math.min(w, h) * 0.36;

      if (templateId === "blueprint_minimal") {
        ctx.save();
        ctx.strokeStyle = "rgba(180,205,245,0.08)";
        ctx.lineWidth = 1;
        const step = Math.max(36, Math.round(w / 22));
        for (let x = cx % step; x < w; x += step) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = cy % step; y < h; y += step) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.strokeStyle = "rgba(220,235,255,0.18)";
        ctx.beginPath(); ctx.arc(cx, cy, baseR * 1.12, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        return;
      }

      if (templateId === "diwali_lights" || templateId === "navratri_garba") {
        const ringColor = templateId === "diwali_lights" ? "rgba(255,190,80," : "rgba(230,70,85,";
        const gold = "rgba(255,212,110,";
        ctx.save();
        ctx.translate(cx, cy);
        for (let ring = 0; ring < 3; ring++) {
          const r = baseR * (0.95 + ring * 0.22);
          const count = 24 + ring * 12;
          const spin = totalT * (ring % 2 === 0 ? 0.14 : -0.1);
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2 + spin;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            ctx.fillStyle = `${i % 2 === 0 ? gold : ringColor}${(0.22 - ring * 0.04).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(px, py, ring === 0 ? 2.2 : 1.7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      if (templateId === "tiranga_pride") {
        // Slowly rotating 24-spoke Ashoka Chakra behind center
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(totalT * 0.18);
        const r = baseR * 0.9;
        ctx.strokeStyle = "rgba(120,170,255,0.22)";
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (templateId === "lohri_bonfire" || templateId === "diwali_lights") {
        if (embers.length < 48) {
          for (let i = embers.length; i < 48; i++) {
            embers.push({
              x: Math.random() * w,
              y: Math.random() * h,
              vx: (Math.random() - 0.5) * 20,
              vy: -(18 + Math.random() * 44),
              r: 1.2 + Math.random() * 1.8,
              life: Math.random() * 5,
              maxLife: 4 + Math.random() * 4,
              color: templateId === "lohri_bonfire" ? "255,120,36" : "255,205,95",
            });
          }
        }
        for (const e of embers) {
          e.life += dt;
          e.x += (e.vx + Math.sin(totalT * 2 + e.r * 5) * 8) * dt;
          e.y += e.vy * dt;
          if (e.y < -10 || e.life > e.maxLife) {
            e.x = Math.random() * w;
            e.y = h * 0.96;
            e.life = 0;
          }
          const a = Math.sin((e.life / e.maxLife) * Math.PI) * 0.65;
          ctx.fillStyle = `rgba(${e.color},${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (templateId === "classic_fireworks" || templateId === "holi_rangotsav" || templateId === "diwali_lights") {
        burstTimer -= dt;
        if (burstTimer <= 0) {
          spawnBurst(w, h);
          burstTimer = templateId === "holi_rangotsav" ? 0.85 : 1.15;
        }
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineWidth = 1.6;
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          if (!sp) continue;
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          sp.vx *= Math.exp(-1.1 * dt);
          sp.vy = sp.vy * Math.exp(-1.1 * dt) + h * 0.08 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          const a = Math.pow(1 - sp.life / sp.maxLife, 1.5);
          ctx.strokeStyle = `rgba(${sp.color},${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(sp.x - sp.vx * 0.06, sp.y - sp.vy * 0.06);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const LOOP = 24;
    const useHacked = templateId === "terminal_breach" && introMode === "hacked";
    const RAIN_ONLY = useHacked ? 2.4 : 0;
    const CONV_START = useHacked ? 2.2 : templateId === "classic_fireworks" ? 3.2 : 0.1;
    const CONV_END = sequenceEnabled ? CONV_START + 7.2 : CONV_START + 3.6;
    const HOLD_END = 19.8;
    const DISS_END = 23.2;

    const windows: ReadonlyArray<readonly [number, number]> = sequenceEnabled
      ? [
          [CONV_START, CONV_START + 1.9],
          [CONV_START + 1.7, CONV_START + 3.6],
          [CONV_START + 3.4, CONV_START + 5.3],
          [CONV_START + 5.1, CONV_END],
        ]
      : [[CONV_START, CONV_END]];

    const [skyTop, skyBot] = getSkyColors(templateId);

    const frame = (ts: number): void => {
      if (!last) last = ts;
      const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000));
      last = ts;
      totalT += dt;
      loopTimeRef.current = (loopTimeRef.current + dt) % LOOP;
      const t = loopTimeRef.current;

      const scene = sceneRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = scene ? scene.w : Math.max(240, Math.round(canvas.width / dpr));
      const h = scene ? scene.h : Math.max(200, Math.round(canvas.height / dpr));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.965);
      sky.addColorStop(0, skyTop);
      sky.addColorStop(1, skyBot);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Draw template-specific animated atmosphere behind the drones
      drawTemplateBackdrop(w, h, dt);

      // Hacked terminal feed for Terminal Breach template
      if (useHacked) {
        const needed = Math.ceil(h / lineH) + 6;
        if (lines.length < needed) lines = Array.from({ length: needed }, () => makeLine(w));
        scrollY += h * 0.56 * dt;
        while (scrollY >= lineH) {
          scrollY -= lineH;
          lines.pop();
          lines.unshift(makeLine(w));
        }

        const rainFadeEnd = sequenceEnabled ? 5.6 : CONV_END;
        let rainAlpha = 0.04;
        if (t < RAIN_ONLY) rainAlpha = 0.88;
        else if (t < rainFadeEnd) rainAlpha = 0.88 - 0.84 * smootherstep((t - RAIN_ONLY) / Math.max(0.1, rainFadeEnd - RAIN_ONLY));
        else if (t >= HOLD_END) rainAlpha = 0.04 + 0.84 * smootherstep((t - HOLD_END) / 2.2);

        if (rainAlpha > 0.02) {
          ctx.save();
          ctx.font = `500 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
          ctx.textBaseline = "top";
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i];
            if (!ln) continue;
            const y = (i - 2) * lineH + scrollY;
            if (y < -lineH || y > h) continue;
            if (ln.highlight && rainAlpha > 0.25) {
              ctx.globalAlpha = rainAlpha * 0.12;
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(0, y - 1, w, lineH - 2);
            }
            ctx.globalAlpha = ln.bright * rainAlpha;
            ctx.fillStyle = ln.highlight ? "#ffffff" : "#9aa0ab";
            ctx.fillText(ln.text, 14, y);
          }
          if (rainAlpha > 0.22) {
            ctx.globalAlpha = 0.18 * rainAlpha;
            ctx.fillStyle = "#000000";
            for (let sy = 0; sy < h; sy += 4) ctx.fillRect(0, sy, w, 1);
          }
          if (t < RAIN_ONLY + 0.5 && rainAlpha > 0.25) {
            const boxW = Math.min(w * 0.86, 420);
            const boxH = 48;
            const bx = (w - boxW) / 2;
            const by = h * 0.48 - boxH / 2;
            const fadeBox = t > RAIN_ONLY - 0.1 ? clamp(1 - (t - (RAIN_ONLY - 0.1)) / 0.6, 0, 1) : 1;
            ctx.globalAlpha = 0.85 * fadeBox;
            ctx.fillStyle = "#050507";
            ctx.fillRect(bx, by, boxW, boxH);
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1;
            ctx.strokeRect(bx, by, boxW, boxH);
            ctx.font = `600 ${compact ? 12 : 14}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(
              Math.sin(totalT * 14) > 0 ? ">> SYSTEM BREACH // LOADING TARGET _" : ">> SYSTEM BREACH // LOADING TARGET  ",
              w / 2,
              by + boxH / 2,
            );
          }
          ctx.restore();
        }
      }

      if (scene) {
        // Rotating 3D Fibonacci globe intro for Classic Skyline Fireworks
        if (templateId === "classic_fireworks" && t < CONV_START) {
          const gLift = smootherstep(t / 2.2);
          const rotY = totalT * 0.9;
          const cosR = Math.cos(rotY);
          const sinR = Math.sin(rotY);
          const gR = Math.min(w, h) * 0.3;
          const step = Math.max(1, Math.floor(scene.drones.length / 2600));
          for (let i = 0; i < scene.drones.length; i += step) {
            const p = scene.drones[i];
            if (!p) continue;
            const rx = p.gx * cosR + p.gz * sinR;
            const rz = -p.gx * sinR + p.gz * cosR;
            const persp = 1 / (1.6 - rz * 0.5);
            const gx = w / 2 + rx * gR * persp * 1.25;
            const gy = h * 0.45 + p.gy * gR * persp * 1.25;
            ctx.globalAlpha = (0.35 + 0.65 * (rz + 1) * 0.5) * gLift;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.sx + (gx - p.sx) * gLift, p.sy + (gy - p.sy) * gLift, Math.max(1.1, p.r), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else if (t >= CONV_END && t < HOLD_END) {
          const breath = 1 + 0.004 * Math.sin((2 * Math.PI * totalT) / 4.8);
          const lift = -scene.portraitH * 0.002 * Math.sin((2 * Math.PI * totalT) / 4.8);
          ctx.save();
          ctx.translate(scene.pivotX, scene.pivotY + lift);
          ctx.scale(breath, breath);
          ctx.translate(-scene.pivotX, -scene.pivotY);
          ctx.drawImage(scene.cache, 0, 0, w, h);
          ctx.restore();
        } else if (t >= CONV_START && t < CONV_END) {
          let locked = 0;
          const activeCount = sequenceEnabled ? 4 : 1;
          for (let pid = 0; pid < activeCount; pid++) {
            const win = windows[pid];
            if (!win) continue;
            const [t0, t1] = win;
            if (t < t0) continue;
            const pCache = sequenceEnabled ? scene.personCaches[pid] : scene.cache;
            if (t >= t1 && pCache) {
              ctx.globalAlpha = 1;
              ctx.drawImage(pCache, 0, 0, w, h);
              locked++;
              continue;
            }
            const u = (t - t0) / Math.max(0.1, t1 - t0);
            if (u > 0.6 && pCache) {
              ctx.globalAlpha = smootherstep((u - 0.6) / 0.4);
              ctx.drawImage(pCache, 0, 0, w, h);
              ctx.globalAlpha = 1;
            }
            const list = sequenceEnabled ? (scene.byPerson[pid] ?? []) : scene.drones;
            const cap = sequenceEnabled ? 1500 : 4800;
            const step = Math.max(1, Math.floor(list.length / cap));
            const fadeDots = u > 0.72 ? 1 - (u - 0.72) / 0.28 : 1;
            for (let i = 0; i < list.length; i += step) {
              const p = list[i];
              if (!p) continue;
              const q = smootherstep((u - p.d * 0.7) / (1 - p.d * 0.7));
              if (q <= 0.001) continue;
              const startY = useHacked ? ((p.sy + t * h * 0.5 * p.speed) % (h + 60)) - 30 : p.sy;
              const x = p.sx + (p.tx - p.sx) * q + Math.sin(Math.PI * q) * p.swirl;
              const y = startY + (p.ty - startY) * q;
              ctx.globalAlpha = p.alpha * clamp(q * 1.4, 0, 1) * fadeDots;
              ctx.fillStyle = q < 0.35 && useHacked ? "#ffffff" : p.color;
              ctx.beginPath();
              ctx.arc(x, y, Math.max(1, p.r), 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
          if (sequenceEnabled && useHacked && !compact) {
            ctx.save();
            ctx.font = `600 12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = 0.8;
            ctx.fillText(
              locked >= 4 ? "> TARGET_LOCK [4/4] // COMPLETE" : `> TARGET_LOCK [${Math.min(4, locked + 1)}/4] // RECONSTRUCTING...`,
              16,
              18,
            );
            ctx.restore();
          }
        } else if (t >= HOLD_END && t < DISS_END) {
          const u = (t - HOLD_END) / (DISS_END - HOLD_END);
          if (u < 0.26) {
            ctx.globalAlpha = 1 - smootherstep(u / 0.26);
            ctx.drawImage(scene.cache, 0, 0, w, h);
            ctx.globalAlpha = 1;
          }
          const step = Math.max(1, Math.floor(scene.drones.length / 4800));
          for (let i = 0; i < scene.drones.length; i += step) {
            const p = scene.drones[i];
            if (!p) continue;
            const q = smootherstep((u - p.d * 0.7) / (1 - p.d * 0.7));
            const y = p.ty + q * q * h * 1.2 * p.speed;
            if (y > h + 10) continue;
            ctx.globalAlpha = p.alpha * (1 - q * 0.9);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.tx, y, Math.max(1, p.r), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        ctx.drawImage(scene.skyline, 0, 0, w, h);
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [introMode, sequenceEnabled, templateId, compact]);

  const handleSave = (): void => {
    const scene = sceneRef.current;
    if (!scene) return;
    const snap = document.createElement("canvas");
    snap.width = scene.cache.width;
    snap.height = scene.cache.height;
    const sctx = snap.getContext("2d");
    if (!sctx) return;
    const [topCol] = getSkyColors(templateId);
    sctx.fillStyle = topCol;
    sctx.fillRect(0, 0, snap.width, snap.height);
    sctx.drawImage(scene.cache, 0, 0);
    sctx.drawImage(scene.skyline, 0, 0);
    const slug = (name || templateId).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "drone-show";
    const a = document.createElement("a");
    a.download = `${slug}.png`;
    a.href = snap.toDataURL("image/png");
    a.click();
  };

  return (
    <div ref={containerRef} className={className}>
      <canvas
        ref={canvasRef}
        onClick={() => {
          loopTimeRef.current = templateId === "terminal_breach" ? 2.2 : 0;
        }}
        className="block h-full w-full cursor-pointer"
        aria-label="Interactive drone show preview"
      />
      {!compact && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-line/80 bg-bg/85 px-4 py-2.5 backdrop-blur-sm">
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
            {statusLabel}
          </span>
          <div className="pointer-events-auto flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                loopTimeRef.current = 0;
              }}
            >
              <Play className="h-3.5 w-3.5" />
              Replay
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                loopTimeRef.current = 11.0;
              }}
            >
              <FastForward className="h-3.5 w-3.5" />
              Hold Frame
            </Button>
            <Button size="sm" variant="primary" onClick={handleSave}>
              <Download className="h-3.5 w-3.5" />
              Save PNG
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
