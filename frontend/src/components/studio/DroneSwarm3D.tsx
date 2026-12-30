"use client";

import * as React from "react";
import * as THREE from "three";
import {
  buildAttackPatternNodes,
  sampleImageTo3DTargets,
  type AttackPatternId,
  type DroneTargetNode,
} from "@/drone/formationMath";
import type { GenerationStage, TemplateId } from "@/lib/types";

export interface DroneSwarm3DProps {
  templateId: TemplateId;
  attackPattern?: AttackPatternId;
  imageSrc?: string | null;
  stage?: GenerationStage;
  approachSpeed?: number;
  scatterSpread?: number;
  impactHold?: number;
  replayKey?: number;
  compact?: boolean;
  active?: boolean;
  className?: string;
}

function templateToDefaultAttack(tpl: TemplateId): AttackPatternId {
  switch (tpl) {
    case "diwali_lights":
      return "diwali_breach";
    case "holi_rangotsav":
      return "holi_crossfire";
    case "tiranga_pride":
      return "tiranga_lockon";
    case "birthday_spark":
      return "birthday_strike";
    case "anniversary_rings":
      return "anniversary_strike";
    case "classic_fireworks":
      return "orbital_breach";
    case "blueprint_minimal":
      return "barrage_convergence";
    default:
      return "pincer_strike";
  }
}

const STAGE_LABELS: Record<GenerationStage, string> = {
  idle: "STRIKE LOCKED",
  uploading: "UPLOADING // LAUNCHING WINGS",
  isolating: "ISOLATING SUBJECT // ORBITING",
  sampling: "SAMPLING NODES // CONVERGING",
  locking: "IMPACT LOCK-ON",
  ready: "FORMATION LOCKED",
};

/**
 * InstancedMesh 3D Drone Swarm Engine:
 * - Single InstancedMesh for drone bodies, second for LED cores, third for spinning rotors (60fps desktop, scaled mobile).
 * - Supports Attack/Lock-On profiles (Pincer Strike, Orbital Breach, Barrage Convergence, Diwali/Holi/Tiranga/Birthday/Anniversary).
 * - When `imageSrc` is supplied, drones physically strike and assemble the uploaded photo silhouette in 3D space.
 * - Includes optional shockwave impact ring on lock-on.
 */
export function DroneSwarm3D({
  templateId,
  attackPattern,
  imageSrc = null,
  stage = "ready",
  approachSpeed = 1.0,
  scatterSpread = 1.0,
  impactHold = 2.6,
  replayKey = 0,
  compact = false,
  active = true,
  className,
}: DroneSwarm3DProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<GenerationStage>(stage);
  const [fallback2d, setFallback2d] = React.useState<boolean>(false);
  const [imagePts, setImagePts] = React.useState<Array<{ x: number; y: number; z: number; hex: string }>>([]);

  const resolvedPattern = attackPattern ?? templateToDefaultAttack(templateId);

  React.useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  // Sample uploaded user image into 3D targets (only on full stage, never blocking compact template previews)
  React.useEffect(() => {
    if (compact || !imageSrc) {
      setImagePts([]);
      return;
    }
    let cancelled = false;
    const maxNodes = window.innerWidth < 768 ? 140 : 240;
    void sampleImageTo3DTargets(imageSrc, maxNodes).then((pts) => {
      if (!cancelled) setImagePts(pts);
    });
    return () => {
      cancelled = true;
    };
  }, [imageSrc, compact]);

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host || !active) return;

    const isMobile = window.innerWidth < 768;
    const fallbackCount = compact ? 54 : isMobile ? 120 : 210;
    const nodes: DroneTargetNode[] = buildAttackPatternNodes(resolvedPattern, fallbackCount, imagePts);
    const count = nodes.length;

    const width = Math.max(120, host.clientWidth || (compact ? 240 : 640));
    const height = Math.max(96, host.clientHeight || (compact ? 112 : 420));

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setFallback2d(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, compact ? 0.3 : 0.45, compact ? 6.6 : 7.8);

    scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const keyLight = new THREE.DirectionalLight(0xd2ff00, 1.35);
    keyLight.position.set(5, 8, 7);
    scene.add(keyLight);

    // Impact shockwave ring (subtle, expands on lock-on for barrage/pincer)
    const shockGeo = new THREE.RingGeometry(0.18, 0.28, 48);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xd2ff00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    const shockRing = new THREE.Mesh(shockGeo, shockMat);
    scene.add(shockRing);

    // Single InstancedMesh for bodies, second for LED cores, third for rotors
    const bodyGeo = new THREE.BoxGeometry(compact ? 0.11 : 0.1, compact ? 0.032 : 0.028, compact ? 0.11 : 0.1);
    const ledGeo = new THREE.SphereGeometry(compact ? 0.068 : 0.056, 8, 8);
    const rotorGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.008, 8);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x262c30, metalness: 0.72, roughness: 0.3 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const rotorMat = new THREE.MeshBasicMaterial({ color: 0xf5f7f8, transparent: true, opacity: 0.3 });

    const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
    const ledMesh = new THREE.InstancedMesh(ledGeo, ledMat, count);
    const rotorMesh = new THREE.InstancedMesh(rotorGeo, rotorMat, count);

    const tmpColor = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const n = nodes[i];
      if (!n) continue;
      tmpColor.set(n.colorHex);
      ledMesh.setColorAt(i, tmpColor);
    }
    if (ledMesh.instanceColor) ledMesh.instanceColor.needsUpdate = true;

    scene.add(bodyMesh);
    scene.add(ledMesh);
    scene.add(rotorMesh);

    const dummy = new THREE.Object3D();
    const ledDummy = new THREE.Object3D();
    const rotorDummy = new THREE.Object3D();

    let rafId = 0;
    let clock = 0;
    const flightDuration = 1.9 / Math.max(0.4, approachSpeed);
    const loopDuration = flightDuration + Math.max(0.8, impactHold) + 0.6;

    const animate = (): void => {
      clock += 0.016;
      const loopT = clock % loopDuration;
      const rawStage = stageRef.current;

      // During active upload/isolation stages keep drones in dynamic approach
      let globalT: number;
      if (rawStage === "uploading") globalT = 0.22;
      else if (rawStage === "isolating") globalT = 0.48;
      else if (rawStage === "sampling") globalT = 0.78;
      else if (rawStage === "locking") globalT = 0.96;
      else globalT = Math.min(1, loopT / flightDuration);

      // Gentle camera sway so 3D depth reads immediately
      scene.rotation.y = Math.sin(clock * 0.32) * (compact ? 0.35 : 0.2);

      for (let i = 0; i < count; i++) {
        const n = nodes[i];
        if (!n) continue;

        const dFrac = Math.max(0, Math.min(1, (globalT - n.delay * 0.55) / (1 - n.delay * 0.55)));
        // Spring-damper braking feel on impact lock-on
        const overshoot = 1 - Math.pow(1 - dFrac, 3) * Math.cos(dFrac * Math.PI * 1.15);
        const settle = Math.max(0, Math.min(1.06, overshoot));
        const rem = 1 - settle;

        const startX = n.x + n.groupVector[0] * scatterSpread;
        const startY = n.y + n.groupVector[1] * scatterSpread;
        const startZ = n.z + n.groupVector[2] * scatterSpread;

        // Swirl offset for orbital breach / holi / anniversary
        const swirlAmp =
          resolvedPattern === "orbital_breach" ||
          resolvedPattern === "holi_crossfire" ||
          resolvedPattern === "anniversary_strike"
            ? Math.sin(dFrac * Math.PI) * 1.65 * scatterSpread
            : 0;
        const sa = clock * 2.2 + n.id * 0.25;
        const hoverY = Math.sin(clock * 2.1 + n.id * 0.4) * 0.045 * dFrac;

        const px = THREE.MathUtils.lerp(startX, n.x, settle) + Math.cos(sa) * swirlAmp;
        const py = THREE.MathUtils.lerp(startY, n.y, settle) + Math.sin(sa) * swirlAmp * 0.55 + hoverY;
        const pz = THREE.MathUtils.lerp(startZ, n.z, settle);

        dummy.position.set(px, py, pz);
        dummy.rotation.set(rem * 0.45, clock * 0.4, -rem * n.groupVector[0] * 0.06);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        bodyMesh.setMatrixAt(i, dummy.matrix);

        const pulse = 0.88 + Math.sin(clock * 5.2 + n.id * 0.7) * 0.16;
        ledDummy.position.set(px, py - 0.025, pz);
        ledDummy.scale.setScalar(pulse);
        ledDummy.updateMatrix();
        ledMesh.setMatrixAt(i, ledDummy.matrix);

        rotorDummy.position.set(px, py + 0.02, pz);
        rotorDummy.rotation.y = clock * 24 + i;
        rotorDummy.scale.setScalar(1);
        rotorDummy.updateMatrix();
        rotorMesh.setMatrixAt(i, rotorDummy.matrix);
      }

      bodyMesh.instanceMatrix.needsUpdate = true;
      ledMesh.instanceMatrix.needsUpdate = true;
      rotorMesh.instanceMatrix.needsUpdate = true;

      // Subtle shockwave ring right as formation locks on
      const impactDelta = loopT - flightDuration;
      if (impactDelta > -0.15 && impactDelta < 0.75 && rawStage === "ready") {
        const u = Math.max(0, (impactDelta + 0.15) / 0.9);
        shockRing.scale.setScalar(1 + u * 16);
        shockMat.opacity = (1 - u) * 0.55;
      } else {
        shockMat.opacity = 0;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = (): void => {
      const nw = Math.max(120, host.clientWidth || width);
      const nh = Math.max(96, host.clientHeight || height);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      bodyGeo.dispose();
      ledGeo.dispose();
      rotorGeo.dispose();
      shockGeo.dispose();
      bodyMat.dispose();
      ledMat.dispose();
      rotorMat.dispose();
      shockMat.dispose();
    };
  }, [resolvedPattern, imagePts, compact, active, approachSpeed, scatterSpread, impactHold, replayKey]);

  const stageLabel = STAGE_LABELS[stage];

  return (
    <div
      data-cursor="canvas"
      data-cursor-label="3D DRONE"
      className={`relative overflow-hidden bg-[#07090B] ${className ?? (compact ? "h-28 w-full" : "h-full min-h-[460px] w-full")}`}
    >
      {fallback2d ? (
        <div className="flex h-full w-full items-center justify-center font-mono text-[10px] uppercase tracking-widest text-volt">
          2D Fallback · {stageLabel}
        </div>
      ) : (
        <div ref={hostRef} className="h-full w-full" />
      )}

      {!compact ? (
        <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-sm border border-line bg-bg/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-volt">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-volt" />
          {stageLabel} · {resolvedPattern.replace(/_/g, " ")}
        </div>
      ) : null}
    </div>
  );
}
