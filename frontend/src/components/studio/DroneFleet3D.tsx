"use client";

import * as React from "react";
import * as THREE from "three";
import { buildDsMonogramFleet, type MonogramDroneSpec } from "@/drone/DsMonogramPaths";

export interface DroneFleet3DProps {
  progressRef: React.MutableRefObject<number>;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Helper: builds a merged cross-shaped X-frame arm geometry (2 diagonal slim carbon arms)
 * so all 4 arms per quadcopter render in ONE instanced draw call.
 */
function buildXFrameArmsGeometry(): THREE.BufferGeometry {
  const armLen = 0.26;
  const armW = 0.022;
  const armH = 0.016;
  const a = new THREE.BoxGeometry(armLen, armH, armW);
  a.rotateY(Math.PI / 4);
  const b = new THREE.BoxGeometry(armLen, armH, armW);
  b.rotateY(-Math.PI / 4);

  const posA = a.attributes.position.array as Float32Array;
  const posB = b.attributes.position.array as Float32Array;
  const normA = a.attributes.normal.array as Float32Array;
  const normB = b.attributes.normal.array as Float32Array;
  const idxA = a.index ? Array.from(a.index.array) : [];
  const idxB = b.index ? Array.from(b.index.array) : [];

  const mergedPos = new Float32Array(posA.length + posB.length);
  mergedPos.set(posA, 0);
  mergedPos.set(posB, posA.length);

  const mergedNorm = new Float32Array(normA.length + normB.length);
  mergedNorm.set(normA, 0);
  mergedNorm.set(normB, normA.length);

  const vertOffset = posA.length / 3;
  const mergedIdx = [...idxA, ...idxB.map((v) => v + vertOffset)];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(mergedPos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(mergedNorm, 3));
  geo.setIndex(mergedIdx);
  a.dispose();
  b.dispose();
  return geo;
}

/**
 * Computes each drone's choreographed 3D position at scroll progress `p` (0..1) and time `t`.
 */
function evaluateDronePos(
  spec: MonogramDroneSpec,
  p: number,
  t: number,
  reduced: boolean,
  out: THREE.Vector3,
): void {
  const effectiveP = reduced ? 0 : p;

  // Phase 0.00-0.20: Lock & Arm — subtle independent bobbing & arm jitter
  const armT = Math.min(1, effectiveP / 0.2);
  const bobY = Math.sin(t * 2.1 + spec.phase) * 0.032 * (1 - Math.min(1, Math.max(0, (effectiveP - 0.2) / 0.2)));
  const bobX = Math.cos(t * 1.6 + spec.phase * 1.3) * 0.014;
  const jitter = armT * 0.022 * (1 - Math.min(1, Math.max(0, (effectiveP - 0.22) / 0.35)));
  const jx = Math.sin(t * 12 + spec.id) * jitter;
  const jy = Math.cos(t * 10 + spec.id * 1.4) * jitter;

  // Phase 0.20-0.78: Multi-Directional 3D Scatter along segment escape vectors
  const scatterRaw = Math.max(0, Math.min(1, (effectiveP - 0.18) / 0.6));
  const staggered = Math.max(0, Math.min(1, (scatterRaw - spec.delay * 0.42) / (1 - spec.delay * 0.42)));
  const eased = staggered * staggered * (3 - 2 * staggered); // smoothstep

  // Phase 0.78-1.00: Clear past viewport edges smoothly
  const handoff = Math.max(0, Math.min(1, (effectiveP - 0.76) / 0.24));
  const totalDisp = eased + handoff * 0.62;

  // Gentle aerodynamic curl during flight
  const curl = Math.sin(eased * Math.PI) * 0.32;
  const cx = Math.sin(spec.phase + t * 1.2) * curl;
  const cy = Math.cos(spec.phase + t * 1.1) * curl * 0.7;

  out.set(
    spec.x + bobX + jx + spec.vx * totalDisp + cx,
    spec.y + bobY + jy + spec.vy * totalDisp + cy,
    spec.z + spec.vz * totalDisp,
  );
}

const MOTOR_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0.092, 0.092],
  [-0.092, 0.092],
  [0.092, -0.092],
  [-0.092, -0.092],
];

/**
 * 60 FPS InstancedMesh 3D Quadcopter Fleet rendering 4 distinct instanced parts:
 * 1) Matte-graphite chassis + battery pod (#1B1F24)
 * 2) Slim diagonal X-frame carbon arms
 * 3) Four continuously spinning translucent rotor discs per drone
 * 4) Glowing central LED dome (#F5F7F8 shell / #D2FF00 spine) + wingtip navigation strobe pips
 *
 * Includes real velocity-based pitch & roll banking computed from p vs (p - epsilon).
 */
export function DroneFleet3D({ progressRef, reducedMotion = false, className }: DroneFleet3DProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isMobile = window.innerWidth < 768;
    const specs = buildDsMonogramFleet(isMobile);
    const count = specs.length;
    if (count === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch {
      return;
    }

    const w = Math.max(320, host.clientWidth || window.innerWidth);
    const h = Math.max(420, host.clientHeight || window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0x05070a, 1);
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b0d0e, 0.045);

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0.1, w < 640 ? 9.8 : 6.9);

    // Nocturnal rim + Acid Volt directional lighting so 3D silhouettes catch light
    scene.add(new THREE.AmbientLight(0xcbd5e1, 0.55));
    const rimLight = new THREE.DirectionalLight(0xf5f7f8, 1.35);
    rimLight.position.set(-5, 6, -4);
    scene.add(rimLight);
    const keyVolt = new THREE.DirectionalLight(0xd2ff00, 1.15);
    keyVolt.position.set(5, 4, 7);
    scene.add(keyVolt);
    const fillLight = new THREE.PointLight(0x88a4c0, 1.1, 18);
    fillLight.position.set(0, -3, 6);
    scene.add(fillLight);

    // 1) Chassis + battery pod
    const chassisGeo = new THREE.BoxGeometry(0.115, 0.036, 0.115);
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x1b1f24,
      metalness: 0.72,
      roughness: 0.34,
    });
    const chassisMesh = new THREE.InstancedMesh(chassisGeo, chassisMat, count);

    // 2) Diagonal X-frame carbon arms
    const armsGeo = buildXFrameArmsGeometry();
    const armsMat = new THREE.MeshStandardMaterial({
      color: 0x262c34,
      metalness: 0.65,
      roughness: 0.4,
    });
    const armsMesh = new THREE.InstancedMesh(armsGeo, armsMat, count);

    // 3) Four translucent spinning rotors per drone (4 * count instances in 1 draw call!)
    const rotorGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.005, 12);
    const rotorMat = new THREE.MeshBasicMaterial({
      color: 0xe6ecf2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const rotorMesh = new THREE.InstancedMesh(rotorGeo, rotorMat, count * 4);

    // 4) Central LED dome + tiny wingtip strobe pips
    const ledGeo = new THREE.SphereGeometry(0.052, 10, 10);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const ledMesh = new THREE.InstancedMesh(ledGeo, ledMat, count);

    const pipGeo = new THREE.SphereGeometry(0.016, 6, 6);
    const pipMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    const pipMesh = new THREE.InstancedMesh(pipGeo, pipMat, count);

    const cTmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const s = specs[i];
      if (!s) continue;
      cTmp.set(s.colorHex);
      ledMesh.setColorAt(i, cTmp);
    }
    if (ledMesh.instanceColor) ledMesh.instanceColor.needsUpdate = true;

    scene.add(chassisMesh);
    scene.add(armsMesh);
    scene.add(rotorMesh);
    scene.add(ledMesh);
    scene.add(pipMesh);

    const curPos = new THREE.Vector3();
    const prevPos = new THREE.Vector3();
    const vel = new THREE.Vector3();
    const droneObj = new THREE.Object3D();
    const targetQuat = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0, "YXZ");
    const rotorObj = new THREE.Object3D();
    const ledObj = new THREE.Object3D();
    const pipObj = new THREE.Object3D();
    const worldOffset = new THREE.Vector3();

    // Maintain smooth per-drone quaternion state for realistic slerp banking
    const quats = Array.from({ length: count }, () => new THREE.Quaternion());
    let rafId = 0;
    let time = 0;

    const animate = (): void => {
      time += 0.016;
      const p = reducedMotion ? 0 : progressRef.current;
      const armBoost = Math.min(1, p / 0.2);
      const eps = 0.008;
      const pPrev = Math.max(0, p - eps);

      // Gentle camera parallax
      scene.rotation.y = Math.sin(time * 0.25) * 0.055;

      for (let i = 0; i < count; i++) {
        const s = specs[i];
        if (!s) continue;

        evaluateDronePos(s, p, time, reducedMotion, curPos);
        evaluateDronePos(s, pPrev, time, reducedMotion, prevPos);
        vel.subVectors(curPos, prevPos);

        // Realistic pitch & roll chassis banking into direction of travel
        const speed = vel.length();
        const pitch = THREE.MathUtils.clamp(vel.z * 6.5 - vel.y * 2.2, -0.78, 0.78);
        const roll = THREE.MathUtils.clamp(-vel.x * 6.5, -0.78, 0.78);
        const yaw = speed > 0.01 ? Math.atan2(vel.x, Math.max(0.05, Math.abs(vel.z))) * 0.25 : 0;
        euler.set(pitch, yaw, roll);
        targetQuat.setFromEuler(euler);

        const q = quats[i];
        if (q) q.slerp(targetQuat, 0.14);

        const activeScale = p > 0.76 ? Math.max(0.2, 1 - (p - 0.76) * 1.4) : 1;

        droneObj.position.copy(curPos);
        if (q) droneObj.quaternion.copy(q);
        droneObj.scale.setScalar(activeScale);
        droneObj.updateMatrix();
        chassisMesh.setMatrixAt(i, droneObj.matrix);
        armsMesh.setMatrixAt(i, droneObj.matrix);

        // Central LED dome (pulses faster during arming phase & along accent spine)
        const pulseFreq = s.layer === "spine" ? 5.5 + armBoost * 7.5 : 3.2 + armBoost * 4.5;
        const pulseScale = activeScale * (s.layer === "spine" ? 1.12 : 0.92) * (0.86 + Math.sin(time * pulseFreq + s.phase) * 0.18);
        worldOffset.set(0, -0.022, 0).applyQuaternion(q ?? targetQuat);
        ledObj.position.copy(curPos).add(worldOffset);
        ledObj.scale.setScalar(pulseScale);
        ledObj.updateMatrix();
        ledMesh.setMatrixAt(i, ledObj.matrix);

        // Wingtip navigation strobe pip
        worldOffset.set(0.095, 0.012, -0.095).applyQuaternion(q ?? targetQuat);
        pipObj.position.copy(curPos).add(worldOffset);
        const strobe = Math.sin(time * 9 + s.phase * 2) > 0.35 ? activeScale : 0.001;
        pipObj.scale.setScalar(strobe);
        pipObj.updateMatrix();
        pipMesh.setMatrixAt(i, pipObj.matrix);

        // Four spinning rotors per quadcopter
        const rotorSpin = time * (16 + armBoost * 24) * s.spinSign;
        for (let r = 0; r < 4; r++) {
          const mo = MOTOR_OFFSETS[r];
          if (!mo) continue;
          worldOffset.set(mo[0], 0.022, mo[1]).applyQuaternion(q ?? targetQuat);
          rotorObj.position.copy(curPos).add(worldOffset);
          rotorObj.quaternion.copy(q ?? targetQuat);
          rotorObj.rotateY(rotorSpin + r * 0.7);
          rotorObj.scale.setScalar(activeScale * (0.95 + armBoost * 0.18));
          rotorObj.updateMatrix();
          rotorMesh.setMatrixAt(i * 4 + r, rotorObj.matrix);
        }
      }

      chassisMesh.instanceMatrix.needsUpdate = true;
      armsMesh.instanceMatrix.needsUpdate = true;
      rotorMesh.instanceMatrix.needsUpdate = true;
      ledMesh.instanceMatrix.needsUpdate = true;
      pipMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      if (!reducedMotion) rafId = requestAnimationFrame(animate);
    };

    animate();

    const onResize = (): void => {
      const nw = Math.max(320, host.clientWidth || window.innerWidth);
      const nh = Math.max(420, host.clientHeight || window.innerHeight);
      camera.aspect = nw / nh;
      camera.position.z = nw < 640 ? 9.8 : 6.9;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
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
  }, [progressRef, reducedMotion]);

  return <div ref={hostRef} className={className ?? "h-full w-full"} aria-hidden="true" />;
}
