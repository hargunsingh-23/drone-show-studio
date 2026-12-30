"use client";

import * as React from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown } from "lucide-react";
import { buildDsDroneConstellation } from "@/drone/formationMath";

gsap.registerPlugin(ScrollTrigger);

/**
 * Scroll-scrubbed Three.js InstancedMesh 3D Drone Constellation forming the "DS" monogram.
 *
 * GSAP ScrollTrigger phases (pin: true, scrub: true):
 *   0-25%  : Rotor spin-up, beacon pulse, and micro-jitter along the "D" and "S" contours.
 *   25-75% : Sub-groups fracture along distinct 3D directional escape vectors with curl/drag damping:
 *            - D outer arc sweeps upper-left (+z)
 *            - D inner spine drops lower-left (-z)
 *            - S top hook arcs upper-right (+z)
 *            - S mid-curve shears across & deep back in Z
 *            - S bottom hook dives lower-right (+z)
 *   75-100%: Smooth hand-off into the Drone Show Studio below.
 * Respects prefers-reduced-motion with a crisp static lockup.
 */
export function DsScrollEntrance() {
  const sectionRef = React.useRef<HTMLElement | null>(null);
  const canvasHostRef = React.useRef<HTMLDivElement | null>(null);
  const progressRef = React.useRef<number>(0);
  const phaseLabelRef = React.useRef<HTMLSpanElement | null>(null);
  const hintRef = React.useRef<HTMLDivElement | null>(null);
  const handoffRef = React.useRef<HTMLDivElement | null>(null);
  const frameRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const section = sectionRef.current;
    const host = canvasHostRef.current;
    if (!section || !host) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.innerWidth < 768;

    const nodes = buildDsDroneConstellation(isMobile);
    const count = nodes.length;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      renderer = null;
    }

    let rafId = 0;
    let bodyGeo: THREE.BufferGeometry | null = null;
    let ledGeo: THREE.BufferGeometry | null = null;
    let rotorGeo: THREE.BufferGeometry | null = null;
    let bodyMat: THREE.MeshStandardMaterial | null = null;
    let ledMat: THREE.MeshBasicMaterial | null = null;
    let rotorMat: THREE.MeshBasicMaterial | null = null;

    const onResize = (): void => {
      if (!renderer || !host) return;
      const w = Math.max(320, host.clientWidth || window.innerWidth);
      const h = Math.max(420, host.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.position.z = w < 640 ? 11.4 : 8.4;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const scene = new THREE.Scene();
    const initW = Math.max(320, host.clientWidth || window.innerWidth);
    const initH = Math.max(420, host.clientHeight || window.innerHeight);
    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 100);
    camera.position.set(0, 0, initW < 640 ? 11.4 : 8.4);

    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(initW, initH);
      host.innerHTML = "";
      host.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0xffffff, 0.9));
      const dirLight = new THREE.DirectionalLight(0xd2ff00, 1.4);
      dirLight.position.set(4, 6, 8);
      scene.add(dirLight);

      // Single InstancedMesh for bodies, second for LED cores, third for spinning rotor discs
      bodyGeo = new THREE.BoxGeometry(0.11, 0.032, 0.11);
      ledGeo = new THREE.SphereGeometry(0.052, 8, 8);
      rotorGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.008, 10);

      bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a2f33, metalness: 0.72, roughness: 0.28 });
      ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      rotorMat = new THREE.MeshBasicMaterial({ color: 0xf5f7f8, transparent: true, opacity: 0.28 });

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

      let t = 0;
      const renderFrame = (): void => {
        t += 0.016;
        const p = reduced ? 0 : progressRef.current;

        // Phase label readout
        if (phaseLabelRef.current) {
          if (p < 0.25) phaseLabelRef.current.textContent = "PHASE 01 // ROTOR SPIN-UP";
          else if (p < 0.75) phaseLabelRef.current.textContent = "PHASE 02 // VECTOR FRACTURE";
          else phaseLabelRef.current.textContent = "PHASE 03 // STUDIO HANDOFF";
        }

        // Phase 0-25%: spin-up, beacon pulse & micro-jitter
        const spinT = Math.min(1, p / 0.25);
        // Phase 25-75%: directional escape with curl/drag damping
        const rawEscape = Math.max(0, Math.min(1, (p - 0.22) / 0.56));
        const escape = rawEscape * rawEscape * (3 - 2 * rawEscape); // smoothstep

        for (let i = 0; i < count; i++) {
          const n = nodes[i];
          if (!n) continue;
          const localEsc = Math.max(0, Math.min(1, (escape - n.delay * 0.55) / (1 - n.delay * 0.55)));
          const eased = 1 - Math.pow(1 - localEsc, 2.2); // drag damping

          // Subtle curl sway during fracture
          const curlX = Math.sin(t * 2.1 + n.id * 0.37) * 0.28 * eased;
          const curlY = Math.cos(t * 1.8 + n.id * 0.29) * 0.28 * eased;

          // Contour micro-jitter during spin-up
          const jitterAmp = (0.018 + spinT * 0.045) * (1 - eased * 0.7);
          const jx = Math.sin(t * 9 + n.id) * jitterAmp;
          const jy = Math.cos(t * 8 + n.id * 1.3) * jitterAmp;

          const px = n.x + n.groupVector[0] * eased + curlX + jx;
          const py = n.y + n.groupVector[1] * eased + curlY + jy;
          const pz = n.z + n.groupVector[2] * eased;

          const scaleFade = Math.max(0.18, 1 - eased * 0.45);
          dummy.position.set(px, py, pz);
          dummy.rotation.set(eased * 0.4 * (n.role === "ds-d" ? -1 : 1), t * (0.4 + spinT * 0.8), n.groupVector[0] * -0.05 * eased);
          dummy.scale.setScalar(scaleFade);
          dummy.updateMatrix();
          bodyMesh.setMatrixAt(i, dummy.matrix);

          const pulse = 0.85 + Math.sin(t * (4 + spinT * 6) + n.id * 0.6) * 0.22;
          ledDummy.position.set(px, py - 0.032, pz);
          ledDummy.scale.setScalar(pulse * scaleFade);
          ledDummy.updateMatrix();
          ledMesh.setMatrixAt(i, ledDummy.matrix);

          rotorDummy.position.set(px, py + 0.025, pz);
          rotorDummy.rotation.y = t * (10 + spinT * 26) + i;
          rotorDummy.scale.setScalar(scaleFade * (0.9 + spinT * 0.35));
          rotorDummy.updateMatrix();
          rotorMesh.setMatrixAt(i, rotorDummy.matrix);
        }

        bodyMesh.instanceMatrix.needsUpdate = true;
        ledMesh.instanceMatrix.needsUpdate = true;
        rotorMesh.instanceMatrix.needsUpdate = true;

        // Gentle camera parallax
        scene.rotation.y = Math.sin(t * 0.22) * 0.08 + p * 0.14;
        renderer?.render(scene, camera);

        if (!reduced) {
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      renderFrame();
      window.addEventListener("resize", onResize);
    }

    const gCtx = reduced
      ? null
      : gsap.context(() => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: "+=175%",
              scrub: true,
              pin: true,
              anticipatePin: 1,
              onUpdate: (self) => {
                progressRef.current = self.progress;
              },
            },
          });

          if (hintRef.current) {
            tl.to(hintRef.current, { opacity: 0, y: -12, duration: 0.18 }, 0);
          }
          if (frameRef.current) {
            tl.to(frameRef.current, { opacity: 0.3, scale: 1.04, duration: 0.55 }, 0.35);
          }
          if (handoffRef.current) {
            tl.fromTo(
              handoffRef.current,
              { opacity: 0, y: 38, scale: 0.96 },
              { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "power3.out" },
              0.62,
            );
          }
        }, section);

    if (reduced && handoffRef.current) {
      handoffRef.current.style.opacity = "1";
      handoffRef.current.style.transform = "none";
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      gCtx?.revert();
      bodyGeo?.dispose();
      ledGeo?.dispose();
      rotorGeo?.dispose();
      bodyMat?.dispose();
      ledMat?.dispose();
      rotorMat?.dispose();
      renderer?.dispose();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="top"
      data-cursor="canvas"
      data-cursor-label="3D DRONE"
      aria-label="3D DS Drone Constellation Scroll Entrance"
      className="relative h-screen w-full overflow-hidden border-b border-line bg-bg"
    >
      {/* Live InstancedMesh 3D Canvas */}
      <div ref={canvasHostRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

      {/* Precision HUD Reticle Frame */}
      <div ref={frameRef} className="pointer-events-none absolute inset-5 border border-line/70 sm:inset-9">
        <span aria-hidden="true" className="absolute -left-px -top-px h-4 w-4 border-l-2 border-t-2 border-volt" />
        <span aria-hidden="true" className="absolute -right-px -top-px h-4 w-4 border-r-2 border-t-2 border-volt" />
        <span aria-hidden="true" className="absolute -bottom-px -left-px h-4 w-4 border-b-2 border-l-2 border-volt" />
        <span aria-hidden="true" className="absolute -bottom-px -right-px h-4 w-4 border-b-2 border-r-2 border-volt" />

        <div className="flex items-center justify-between px-4 pt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-muted sm:px-6 sm:pt-4">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-coral" />
            CONSTELLATION // DS-3D
          </span>
          <span ref={phaseLabelRef} className="text-volt">
            PHASE 01 // ROTOR SPIN-UP
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-3 flex items-center justify-between px-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted sm:bottom-4 sm:px-6">
          <span>INSTANCED 3D SWARM</span>
          <span>MULTI-VECTOR ESCAPE</span>
        </div>
      </div>

      {/* Phase 3 Handoff Copy */}
      <div
        ref={handoffRef}
        className="pointer-events-auto absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center opacity-0"
      >
        <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.26em] text-volt">
          Drone Show Studio // 3D Strike Engine
        </p>
        <h1 className="max-w-4xl font-display text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.03em] text-ink sm:text-7xl">
          Sculpt the <span className="text-volt">3D Sky</span>
        </h1>
        <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Drop any photo up to 100 MB (crop optional), choose a multi-angle Attack / Lock-On strike or Indian festival formation, and watch 3D drones assemble it live.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a
            href="#templates"
            data-cursor="cta"
            data-cursor-label="3D DRONE"
            className="rounded-sm bg-volt px-6 py-3 font-mono text-xs font-semibold uppercase tracking-widest text-bg transition-transform hover:scale-[1.03]"
          >
            Inspect Attack Packs
          </a>
          <a
            href="#studio"
            data-cursor="cta"
            data-cursor-label="UPLOAD"
            className="rounded-sm border border-line bg-surface px-6 py-3 font-mono text-xs font-semibold uppercase tracking-widest text-ink transition-colors hover:border-volt hover:text-volt"
          >
            Upload Your Photo
          </a>
        </div>
      </div>

      {/* Scroll cue */}
      <div
        ref={hintRef}
        className="pointer-events-none absolute inset-x-0 bottom-12 z-20 flex flex-col items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-volt"
      >
        <span>Scroll to fracture DS swarm</span>
        <ArrowDown className="h-4 w-4 animate-bounce text-volt" />
      </div>
    </section>
  );
}
