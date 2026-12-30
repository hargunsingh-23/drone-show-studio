"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown } from "lucide-react";
import { DroneFleet3D } from "./DroneFleet3D";

gsap.registerPlugin(ScrollTrigger);

/**
 * GSAP ScrollTrigger pinned container tying scroll progress p (0.0 -> 1.0)
 * to the real 3D quadcopter "DS" monogram:
 *   0.00-0.20 : Lock & Arm (hover tightly, rotor spin-up, beacon pulse)
 *   0.20-0.78 : 3D Multi-Directional Scatter (pitch & roll banking into escape vectors)
 *   0.78-1.00 : Hand-Off (clears center cleanly to reveal Studio below)
 */
export function DsScatterHero() {
  const sectionRef = React.useRef<HTMLElement | null>(null);
  const progressRef = React.useRef<number>(0);
  const phaseRef = React.useRef<HTMLSpanElement | null>(null);
  const hintRef = React.useRef<HTMLDivElement | null>(null);
  const frameRef = React.useRef<HTMLDivElement | null>(null);
  const handoffRef = React.useRef<HTMLDivElement | null>(null);
  const [reducedMotion, setReducedMotion] = React.useState<boolean>(false);

  React.useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReducedMotion(prefersReduced);
    const section = sectionRef.current;
    if (!section) return;

    if (prefersReduced) {
      if (handoffRef.current) {
        handoffRef.current.style.opacity = "1";
        handoffRef.current.style.transform = "none";
      }
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=200%",
          scrub: 1,
          pin: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            const p = self.progress;
            progressRef.current = p;
            if (phaseRef.current) {
              if (p < 0.2) phaseRef.current.textContent = "0.00–0.20 // LOCK & ARM";
              else if (p < 0.78) phaseRef.current.textContent = "0.20–0.78 // 3D VECTOR SCATTER";
              else phaseRef.current.textContent = "0.78–1.00 // HAND-OFF";
            }
          },
        },
      });

      if (hintRef.current) {
        tl.to(hintRef.current, { opacity: 0, y: -14, duration: 0.16 }, 0);
      }
      if (frameRef.current) {
        tl.to(frameRef.current, { opacity: 0.28, scale: 1.04, duration: 0.5 }, 0.35);
      }
      if (handoffRef.current) {
        tl.fromTo(
          handoffRef.current,
          { opacity: 0, y: 40, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "power3.out" },
          0.7,
        );
      }
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="top"
      data-cursor="3D"
      data-cursor-label="3D DRONE"
      aria-label="3D Quadcopter DS Monogram Scatter Hero"
      className="relative h-screen w-full overflow-hidden border-b border-line bg-[#05070A]"
    >
      <DroneFleet3D progressRef={progressRef} reducedMotion={reducedMotion} className="absolute inset-0 h-full w-full" />

      {/* Precision HUD Reticle Frame */}
      <div ref={frameRef} className="pointer-events-none absolute inset-5 border border-line/70 sm:inset-9">
        <span aria-hidden="true" className="absolute -left-px -top-px h-4 w-4 border-l-2 border-t-2 border-volt" />
        <span aria-hidden="true" className="absolute -right-px -top-px h-4 w-4 border-r-2 border-t-2 border-volt" />
        <span aria-hidden="true" className="absolute -bottom-px -left-px h-4 w-4 border-b-2 border-l-2 border-volt" />
        <span aria-hidden="true" className="absolute -bottom-px -right-px h-4 w-4 border-b-2 border-r-2 border-volt" />

        <div className="flex items-center justify-between px-4 pt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-muted sm:px-6 sm:pt-4">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-coral" />
            FLEET // DS-QUADCOPTER
          </span>
          <span ref={phaseRef} className="text-volt">
            0.00–0.20 // LOCK & ARM
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-3 flex items-center justify-between px-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted sm:bottom-4 sm:px-6">
          <span>PITCH + ROLL BANKING</span>
          <span>60 FPS INSTANCED</span>
        </div>
      </div>

      {/* Phase 3 Seamless Hand-Off */}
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
          Drop any photo up to 100 MB (crop optional), choose a multi-angle Attack / Lock-On strike or Indian festival formation, and watch real 3D quadcopters assemble it live.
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

      {/* Scroll Cue */}
      <div
        ref={hintRef}
        className="pointer-events-none absolute inset-x-0 bottom-12 z-20 flex flex-col items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-volt"
      >
        <span>Scroll to arm &amp; scatter fleet</span>
        <ArrowDown className="h-4 w-4 animate-bounce text-volt" />
      </div>
    </section>
  );
}
