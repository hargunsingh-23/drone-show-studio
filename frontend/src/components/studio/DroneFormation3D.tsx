"use client";

import * as React from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { LedPaletteMode, ManeuverType } from "@/data/templates";

export interface DroneFormation3DProps {
  formationId: ManeuverType;
  flightSpeed?: number;
  spread?: number;
  palette?: LedPaletteMode;
  replayKey?: number;
  compact?: boolean;
  className?: string;
}

interface DroneTarget {
  id: number;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: string;
  delay: number;
  phase: number;
  spinSign: 1 | -1;
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates merged X-frame arm geometry (2 slim crossing carbon arms) so all 4 arms render in 1 InstancedMesh call.
 */
function buildXArmsGeo(): THREE.BufferGeometry {
  const a = new THREE.BoxGeometry(0.26, 0.015, 0.02);
  a.rotateY(Math.PI / 4);
  const b = new THREE.BoxGeometry(0.26, 0.015, 0.02);
  b.rotateY(-Math.PI / 4);

  const posA = a.attributes.position.array as Float32Array;
  const posB = b.attributes.position.array as Float32Array;
  const normA = a.attributes.normal.array as Float32Array;
  const normB = b.attributes.normal.array as Float32Array;
  const idxA = a.index ? Array.from(a.index.array) : [];
  const idxB = b.index ? Array.from(b.index.array) : [];

  const pos = new Float32Array(posA.length + posB.length);
  pos.set(posA, 0);
  pos.set(posB, posA.length);
  const norm = new Float32Array(normA.length + normB.length);
  norm.set(normA, 0);
  norm.set(normB, normA.length);
  const vOff = posA.length / 3;
  const idx = [...idxA, ...idxB.map((v) => v + vOff)];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  geo.setIndex(idx);
  a.dispose();
  b.dispose();
  return geo;
}

/**
 * Generates normalized 3D coordinates + launch/escape vectors for all 12 preset formations.
 */
function buildFormationTargets(type: ManeuverType, count: number): DroneTarget[] {
  const out: DroneTarget[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count);
    const angle = t * Math.PI * 2;
    let x = 0;
    let y = 0;
    let z = 0;
    let sx = 0;
    let sy = -4.2;
    let sz = 0;
    let color = "#D2FF00";
    let delay = t * 0.35;

    switch (type) {
      case "ds_scatter": {
        if (i < count * 0.5) {
          // D shape
          const u = i / (count * 0.5);
          if (u < 0.32) {
            const v = u / 0.32;
            x = -2.35;
            y = -1.6 + v * 3.2;
            sx = -5.6; sy = -4.2; sz = -5.4;
            color = i % 3 === 0 ? "#D2FF00" : "#F5F7F8";
          } else {
            const v = (u - 0.32) / 0.68;
            const a = -Math.PI * 0.5 + v * Math.PI;
            x = -2.35 + Math.cos(a) * 1.75;
            y = Math.sin(a) * 1.6;
            z = Math.sin(v * Math.PI) * 0.25;
            sx = -5.8; sy = 4.6; sz = 4.6;
            color = i % 4 === 0 ? "#D2FF00" : "#F5F7F8";
          }
        } else {
          // S shape
          const u = (i - count * 0.5) / (count * 0.5);
          y = 1.6 - u * 3.2;
          x = 1.65 + Math.sin(u * Math.PI * 2 + 0.35) * 1.15;
          z = Math.cos(u * Math.PI * 2) * 0.18;
          if (u < 0.35) { sx = 5.8; sy = 4.5; sz = 4.2; }
          else if (u < 0.68) { sx = -2.4; sy = 0.8; sz = -6.8; }
          else { sx = 5.4; sy = -4.6; sz = 3.6; }
          color = i % 3 === 0 ? "#D2FF00" : "#F5F7F8";
        }
        delay = hash01(i * 1.7) * 0.28;
        break;
      }
      case "pincer": {
        // Central diamond emblem locked by two corner-diving wings
        const side = i % 4;
        const u = ((i / 4) % (count / 4)) / Math.max(1, count / 4);
        const r = i % 2 === 0 ? 2.1 : 1.15;
        if (side === 0) { x = u * r; y = (1 - u) * r; }
        else if (side === 1) { x = r * (1 - u); y = -u * r; }
        else if (side === 2) { x = -u * r; y = -r * (1 - u); }
        else { x = -r * (1 - u); y = u * r; }
        z = (i % 2 === 0 ? 0.15 : -0.35);
        sx = x < 0 ? -7.2 : 7.2;
        sy = 4.8 + hash01(i) * 1.4;
        sz = 2.6 + (hash01(i + 4) - 0.5) * 2.5;
        color = i % 2 === 0 ? "#D2FF00" : i % 5 === 0 ? "#FF5A1F" : "#F5F7F8";
        delay = (Math.abs(x) / 2.2) * 0.22;
        break;
      }
      case "orbital": {
        const phi = Math.acos(1 - 2 * t);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const rad = 2.25;
        x = rad * Math.sin(phi) * Math.cos(theta);
        y = rad * Math.cos(phi);
        z = rad * Math.sin(phi) * Math.sin(theta);
        const va = angle * 4;
        sx = Math.cos(va) * 6.0;
        sy = Math.sin(va) * 1.5;
        sz = Math.sin(va) * 6.0;
        color = i % 3 === 0 ? "#D2FF00" : "#6EA8FF";
        delay = t * 0.38;
        break;
      }
      case "volley": {
        const cols = Math.ceil(Math.sqrt(count));
        const row = Math.floor(i / cols);
        const col = i % cols;
        x = ((col / Math.max(1, cols - 1)) - 0.5) * 4.8;
        y = ((row / Math.max(1, cols - 1)) - 0.5) * 3.4;
        z = Math.sin(col * 0.55) * 0.55;
        sx = x * 0.35;
        sy = -4.8;
        sz = 9.0 + hash01(i) * 3.5;
        color = row % 3 === 0 ? "#FF5A1F" : col % 4 === 0 ? "#D2FF00" : "#F5F7F8";
        delay = hash01(i * 2.3) * 0.42;
        break;
      }
      case "mandala": {
        if (t < 0.32) {
          // Diya bowl
          const u = t / 0.32;
          const a = u * Math.PI;
          x = Math.cos(a) * 1.9;
          y = -Math.sin(a) * 0.85 - 0.55;
          color = "#FF7B24";
        } else if (t < 0.48) {
          // Diya flame
          const u = (t - 0.32) / 0.16;
          const fa = u * Math.PI * 2;
          x = Math.sin(fa) * 0.42 * (1 - Math.abs(Math.cos(fa)) * 0.25);
          y = Math.cos(fa) * 0.85 + 0.35;
          color = "#FFF2B2";
        } else {
          // Rotating lotus mandala petals
          const u = (t - 0.48) / 0.52;
          const a = u * Math.PI * 2;
          const petal = 2.6 + Math.sin(a * 8) * 0.55;
          x = Math.cos(a) * petal;
          y = Math.sin(a) * petal * 0.88;
          z = Math.cos(a * 8) * 0.3;
          color = i % 2 === 0 ? "#FFB84D" : "#F5F7F8";
        }
        sx = Math.cos(angle) * 5.2;
        sy = -3.8;
        sz = Math.sin(angle) * 4.2;
        break;
      }
      case "radial": {
        const ring = (i % 4) + 1;
        const r = ring * 0.8;
        x = Math.cos(angle * ring) * r;
        y = Math.sin(angle * ring) * r;
        z = Math.sin(angle * 4) * 0.5;
        sx = x * 0.15;
        sy = y * 0.15;
        sz = -5.5;
        const hues = ["#FF3CA6", "#FFD24A", "#22E4D2", "#3BE07E"];
        color = hues[ring - 1] ?? "#FF3CA6";
        delay = (ring - 1) * 0.09;
        break;
      }
      case "wheel": {
        if (t < 0.45) {
          // Outer Chakra rim
          x = Math.cos(angle * 2.2) * 1.45;
          y = Math.sin(angle * 2.2) * 1.45;
          color = "#6EA8FF";
        } else if (t < 0.68) {
          // 24 spokes
          const spoke = i % 24;
          const sa = (spoke / 24) * Math.PI * 2;
          const rad = 0.25 + ((i % 7) / 6) * 1.15;
          x = Math.cos(sa) * rad;
          y = Math.sin(sa) * rad;
          color = "#F5F7F8";
        } else if (t < 0.84) {
          // Top saffron arc
          const u = (t - 0.68) / 0.16;
          const a = Math.PI * 0.15 + u * Math.PI * 0.7;
          x = Math.cos(a) * 2.85;
          y = Math.sin(a) * 2.35;
          color = "#FF9933";
        } else {
          // Bottom India green arc
          const u = (t - 0.84) / 0.16;
          const a = -Math.PI * 0.85 + u * Math.PI * 0.7;
          x = Math.cos(a) * 2.85;
          y = Math.sin(a) * 2.35;
          color = "#138808";
        }
        sx = Math.cos(angle) * 5.6;
        sy = Math.sin(angle) * 4.2;
        sz = 3.2;
        break;
      }
      case "lantern": {
        if (t < 0.56) {
          // Crescent moon
          const u = t / 0.56;
          const a = -Math.PI * 0.68 + u * Math.PI * 1.36;
          const outer = i % 2 === 0;
          x = Math.cos(a) * (outer ? 2.05 : 1.72) - (outer ? 0.65 : 0.25);
          y = Math.sin(a) * (outer ? 2.05 : 1.65);
          color = "#F2DC8C";
        } else {
          // Suspended fanoos lantern
          const u = (t - 0.56) / 0.44;
          if (u < 0.18) {
            x = 1.6;
            y = 1.4 + u * 5.5;
            color = "#F2DC8C";
          } else {
            const v = (u - 0.18) / 0.82;
            const la = v * Math.PI * 2;
            const w = Math.sin(v * Math.PI) * 0.72;
            x = 1.6 + Math.cos(la) * w;
            y = 0.2 + Math.cos(v * Math.PI) * 1.15;
            z = Math.sin(la) * w;
            color = "#2ED8A8";
          }
        }
        sx = -4.2 + (hash01(i) * 8.4);
        sy = 4.6;
        sz = -3.8;
        break;
      }
      case "kite": {
        if (t < 0.62) {
          const u = t / 0.62;
          const edge = i % 4;
          const s = (u * 4) % 1;
          if (edge === 0) { x = s * 1.75; y = (1 - s) * 2.1; }
          else if (edge === 1) { x = 1.75 * (1 - s); y = -s * 1.85; }
          else if (edge === 2) { x = -s * 1.75; y = -1.85 * (1 - s); }
          else { x = -1.75 * (1 - s); y = s * 2.1; }
          // Cross spar
          if (i % 7 === 0) { x = (s - 0.5) * 3.4; y = 0.12; }
          const tilt = 0.26;
          const tx = x * Math.cos(tilt) - y * Math.sin(tilt);
          const ty = x * Math.sin(tilt) + y * Math.cos(tilt);
          x = tx; y = ty + 0.55;
          color = edge % 2 === 0 ? "#FFD24A" : "#FF5A1F";
        } else {
          // Undulating tail ribbon
          const u = (t - 0.62) / 0.38;
          x = 0.45 + Math.sin(u * Math.PI * 3.5) * 1.1;
          y = -1.3 - u * 1.9;
          z = Math.cos(u * Math.PI * 3.5) * 0.4;
          color = i % 2 === 0 ? "#D2FF00" : "#FF5A1F";
        }
        sx = -6.2; sy = -4.2; sz = 2.8;
        break;
      }
      case "cake": {
        if (t < 0.36) {
          // Bottom tier cylinder
          const a = (t / 0.36) * Math.PI * 2 * 2;
          const layer = i % 2 === 0 ? -1.25 : -0.45;
          x = Math.cos(a) * 1.65;
          y = layer;
          z = Math.sin(a) * 1.65;
          color = "#FF5E9C";
        } else if (t < 0.64) {
          // Top tier cylinder
          const a = ((t - 0.36) / 0.28) * Math.PI * 2 * 2;
          const layer = i % 2 === 0 ? -0.3 : 0.45;
          x = Math.cos(a) * 1.05;
          y = layer;
          z = Math.sin(a) * 1.05;
          color = "#F5F7F8";
        } else if (t < 0.74) {
          // Candle flames
          const cIdx = i % 3;
          x = (cIdx - 1) * 0.52;
          y = 0.85 + ((i % 4) * 0.14);
          color = "#FFD24A";
        } else {
          // Floating balloon cluster
          const bIdx = i % 4;
          const bx = [-2.5, 2.5, -1.9, 2.0][bIdx] ?? 2.2;
          const by = [1.4, 1.6, 0.2, 0.4][bIdx] ?? 1.2;
          const ba = angle * 5;
          x = bx + Math.cos(ba) * 0.48;
          y = by + Math.sin(ba) * 0.58;
          z = Math.sin(ba) * 0.4;
          color = bIdx % 2 === 0 ? "#D2FF00" : "#FF5E9C";
        }
        sx = (hash01(i) - 0.5) * 9;
        sy = -4.6;
        sz = (hash01(i + 8) - 0.5) * 6;
        break;
      }
      case "heart_rings": {
        if (t < 0.5) {
          // Parametric 3D heart
          const a = (t / 0.5) * Math.PI * 2;
          x = 0.145 * (16 * Math.pow(Math.sin(a), 3));
          y = 0.145 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.15;
          z = Math.sin(a * 2) * 0.25;
          color = "#FF5E7E";
        } else {
          // Interlocking champagne-gold rings
          const left = t < 0.75;
          const a = ((t - (left ? 0.5 : 0.75)) / 0.25) * Math.PI * 2;
          x = Math.cos(a) * 1.4 + (left ? -1.05 : 1.05);
          y = Math.sin(a) * 1.4;
          z = Math.sin(a) * (left ? 0.65 : -0.65);
          color = "#F5E2B8";
        }
        sx = Math.cos(angle) * 6.0;
        sy = Math.sin(angle) * 4.5;
        sz = -4.5;
        break;
      }
      case "starburst":
      default: {
        if (t < 0.35) {
          // Countdown arc
          const u = t / 0.35;
          const a = -Math.PI * 0.15 + u * Math.PI * 1.3;
          x = Math.cos(a) * 2.55;
          y = Math.sin(a) * 2.25;
          color = "#D2FF00";
        } else {
          // Starburst sphere rays
          const u = (t - 0.35) / 0.65;
          const phi = Math.acos(1 - 2 * u);
          const theta = Math.PI * (1 + Math.sqrt(5)) * i;
          const rad = i % 3 === 0 ? 2.1 : 1.35;
          x = rad * Math.sin(phi) * Math.cos(theta);
          y = rad * Math.cos(phi);
          z = rad * Math.sin(phi) * Math.sin(theta);
          color = i % 2 === 0 ? "#FFD24A" : "#F5F7F8";
        }
        sx = 0; sy = -4.5; sz = 0;
        delay = hash01(i * 1.5) * 0.3;
        break;
      }
    }

    out.push({
      id: i,
      x,
      y,
      z,
      sx,
      sy,
      sz,
      color,
      delay,
      phase: hash01(i * 1.9) * Math.PI * 2,
      spinSign: i % 2 === 0 ? 1 : -1,
    });
  }
  return out;
}

const MOTOR_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0.09, 0.09],
  [-0.09, 0.09],
  [0.09, -0.09],
  [-0.09, -0.09],
];

/**
 * Self-contained 60 FPS InstancedMesh 3D Quadcopter Renderer.
 * Four instanced parts: matte-graphite chassis+pod, X-frame carbon arms,
 * 4 spinning translucent rotor discs per drone, LED dome + navigation beacon pips.
 * Includes velocity-based pitch & roll banking + damped OrbitControls.
 */
export function DroneFormation3D({
  formationId,
  flightSpeed = 1.0,
  spread = 1.0,
  palette = "default",
  replayKey = 0,
  compact = false,
  className,
}: DroneFormation3DProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.innerWidth < 768;
    const count = compact ? 64 : isMobile ? 120 : 280;
    const targets = buildFormationTargets(formationId, count);

    const w = Math.max(120, host.clientWidth || (compact ? 260 : 720));
    const h = Math.max(100, host.clientHeight || (compact ? 140 : 480));

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0x0b0d0e, 1);
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b0d0e, 0.032);

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, compact ? 0.5 : 0.85, compact ? 7.4 : 8.2);

    let controls: OrbitControls | null = null;
    if (!compact) {
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.enablePan = false;
      controls.minDistance = 4.2;
      controls.maxDistance = 16;
    }

    // Nocturnal rim + Acid Volt key lighting
    scene.add(new THREE.AmbientLight(0xd4dde8, 0.6));
    const keyLight = new THREE.DirectionalLight(0xd2ff00, 1.15);
    keyLight.position.set(5, 7, 7);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xf5f7f8, 1.15);
    rimLight.position.set(-5, 4, -6);
    scene.add(rimLight);

    // 1) Central matte-graphite chassis + underside battery pod
    const chassisGeo = new THREE.BoxGeometry(0.11, 0.038, 0.11);
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1b1f24, metalness: 0.72, roughness: 0.34 });
    const chassisMesh = new THREE.InstancedMesh(chassisGeo, chassisMat, count);

    // 2) 4 slim X-frame carbon arms
    const armsGeo = buildXArmsGeo();
    const armsMat = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.65, roughness: 0.4 });
    const armsMesh = new THREE.InstancedMesh(armsGeo, armsMat, count);

    // 3) 4 spinning translucent rotor discs per drone
    const rotorGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.005, 10);
    const rotorMat = new THREE.MeshBasicMaterial({
      color: 0xe6ecf2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const rotorMesh = new THREE.InstancedMesh(rotorGeo, rotorMat, count * 4);

    // 4) Central LED dome + navigation beacon pips
    const ledGeo = new THREE.SphereGeometry(compact ? 0.068 : 0.055, 10, 10);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const ledMesh = new THREE.InstancedMesh(ledGeo, ledMat, count);

    const pipGeo = new THREE.SphereGeometry(0.016, 6, 6);
    const pipMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    const pipMesh = new THREE.InstancedMesh(pipGeo, pipMat, count);

    const cTmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const node = targets[i];
      if (!node) continue;
      if (palette === "mono") cTmp.set(i % 4 === 0 ? "#CBD5E1" : "#F5F7F8");
      else if (palette === "volt") cTmp.set(i % 5 === 0 ? "#F5F7F8" : "#D2FF00");
      else cTmp.set(node.color);
      ledMesh.setColorAt(i, cTmp);
    }
    if (ledMesh.instanceColor) ledMesh.instanceColor.needsUpdate = true;

    scene.add(chassisMesh, armsMesh, rotorMesh, ledMesh, pipMesh);

    const curPos = new THREE.Vector3();
    const prevPos = new THREE.Vector3();
    const vel = new THREE.Vector3();
    const droneObj = new THREE.Object3D();
    const rotorObj = new THREE.Object3D();
    const ledObj = new THREE.Object3D();
    const pipObj = new THREE.Object3D();
    const worldOffset = new THREE.Vector3();
    const targetQuat = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0, "YXZ");
    const quats = Array.from({ length: count }, () => new THREE.Quaternion());

    let rafId = 0;
    let time = 0;
    let lastTs = 0;
    const flightDuration = 2.2 / Math.max(0.4, flightSpeed);

    const evalPos = (node: DroneTarget, u: number, clock: number, out: THREE.Vector3): void => {
      const local = reducedMotion ? 1 : Math.max(0, Math.min(1, (u - node.delay * 0.5) / (1 - node.delay * 0.5)));
      // Spring-damper settle for crisp lock-on
      const settle = local >= 1 ? 1 : 1 - Math.pow(1 - local, 3) * Math.cos(local * Math.PI * 1.12);
      const bob = Math.sin(clock * 2.0 + node.phase) * 0.045 * local;
      const swirl =
        formationId === "orbital" || formationId === "radial"
          ? Math.sin(local * Math.PI) * 1.25 * spread
          : 0;
      const sa = clock * 2.2 + node.id * 0.25;

      out.set(
        THREE.MathUtils.lerp(node.sx * spread, node.x * spread, settle) + Math.cos(sa) * swirl,
        THREE.MathUtils.lerp(node.sy * spread, node.y * spread, settle) + bob,
        THREE.MathUtils.lerp(node.sz * spread, node.z * spread, settle) + Math.sin(sa) * swirl,
      );
    };

    const animate = (ts: number): void => {
      if (!lastTs) lastTs = ts;
      const delta = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      time += delta * (compact ? 0.9 : 1);

      const u = Math.min(1, time / flightDuration);
      const uPrev = Math.max(0, u - 0.014);

      if (formationId === "wheel" || formationId === "mandala") {
        scene.rotation.z = Math.sin(time * 0.28) * 0.14;
      }
      if (compact) {
        scene.rotation.y = Math.sin(time * 0.4) * 0.35;
      }

      for (let i = 0; i < count; i++) {
        const node = targets[i];
        if (!node) continue;

        evalPos(node, u, time, curPos);
        evalPos(node, uPrev, time, prevPos);
        vel.subVectors(curPos, prevPos);

        // Velocity-driven pitch & roll chassis banking
        const pitch = THREE.MathUtils.clamp(vel.z * 7.5 - vel.y * 2.6, -0.75, 0.75);
        const roll = THREE.MathUtils.clamp(-vel.x * 7.5, -0.75, 0.75);
        euler.set(pitch, 0, roll);
        targetQuat.setFromEuler(euler);
        const q = quats[i];
        if (q) q.slerp(targetQuat, 0.16);

        droneObj.position.copy(curPos);
        if (q) droneObj.quaternion.copy(q);
        droneObj.scale.setScalar(1);
        droneObj.updateMatrix();
        chassisMesh.setMatrixAt(i, droneObj.matrix);
        armsMesh.setMatrixAt(i, droneObj.matrix);

        const pulse = 0.88 + Math.sin(time * 4.8 + node.phase) * 0.16;
        worldOffset.set(0, -0.024, 0).applyQuaternion(q ?? targetQuat);
        ledObj.position.copy(curPos).add(worldOffset);
        ledObj.scale.setScalar(pulse);
        ledObj.updateMatrix();
        ledMesh.setMatrixAt(i, ledObj.matrix);

        worldOffset.set(0.09, 0.01, -0.09).applyQuaternion(q ?? targetQuat);
        pipObj.position.copy(curPos).add(worldOffset);
        pipObj.scale.setScalar(Math.sin(time * 8 + node.phase * 2) > 0.3 ? 1 : 0.001);
        pipObj.updateMatrix();
        pipMesh.setMatrixAt(i, pipObj.matrix);

        const spin = time * 24 * node.spinSign;
        for (let r = 0; r < 4; r++) {
          const mo = MOTOR_OFFSETS[r];
          if (!mo) continue;
          worldOffset.set(mo[0], 0.022, mo[1]).applyQuaternion(q ?? targetQuat);
          rotorObj.position.copy(curPos).add(worldOffset);
          rotorObj.quaternion.copy(q ?? targetQuat);
          rotorObj.rotateY(spin + r * 0.8);
          rotorObj.scale.setScalar(1);
          rotorObj.updateMatrix();
          rotorMesh.setMatrixAt(i * 4 + r, rotorObj.matrix);
        }
      }

      chassisMesh.instanceMatrix.needsUpdate = true;
      armsMesh.instanceMatrix.needsUpdate = true;
      rotorMesh.instanceMatrix.needsUpdate = true;
      ledMesh.instanceMatrix.needsUpdate = true;
      pipMesh.instanceMatrix.needsUpdate = true;

      controls?.update();
      renderer.render(scene, camera);
      if (!reducedMotion) rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = (): void => {
      const nw = Math.max(120, host.clientWidth || w);
      const nh = Math.max(100, host.clientHeight || h);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      controls?.dispose();
      chassisGeo.dispose();
      armsGeo.dispose();
      rotorGeo.dispose();
      ledGeo.dispose();
      pipGeo.dispose();
      chassisMat.dispose();
      armsMat.dispose();
      rotorMat.dispose();
      ledMat.dispose();
      pipMat.dispose();
      renderer.dispose();
    };
  }, [formationId, flightSpeed, spread, palette, replayKey, compact]);

  return (
    <div
      data-cursor="3D"
      data-cursor-label="3D DRONE"
      className={`relative overflow-hidden bg-[#0B0D0E] ${className ?? (compact ? "h-32 w-full" : "h-[460px] w-full sm:h-[540px]")}`}
    >
      <div ref={hostRef} className="h-full w-full" />
    </div>
  );
}
