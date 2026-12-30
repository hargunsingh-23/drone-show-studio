"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

gsap.registerPlugin(ScrollTrigger);

interface SwarmNode {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
  phase: number;
}

/**
 * Full-screen GSAP ScrollTrigger pinned drone logo entrance:
 * On load, glowing monochrome drones hold the crisp "DRONE SHOW" wordmark inside a reticle frame.
 * As the user scrolls, the logo expands, scatters outward with depth, and unveils the Studio CTA.
 */
export function LogoScrollHero() {
  const sectionRef = React.useRef<HTMLElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const progressRef = React.useRef<number>(0);
  const copyRef = React.useRef<HTMLDivElement | null>(null);
  const hintRef = React.useRef<HTMLDivElement | null>(null);
  const frameRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nodes: SwarmNode[] = [];
    let raf = 0;
    let time = 0;

    const sampleLogoNodes = (): void => {
      const rect = section.getBoundingClientRect();
      w = Math.max(320, Math.round(rect.width || window.innerWidth));
      h = Math.max(480, Math.round(window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const octx = off.getContext("2d");
      if (!octx) return;

      const fontSize = Math.max(58, Math.min(182, Math.round(w * 0.145)));
      const computedSans = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
      octx.fillStyle = "#ffffff";
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      octx.font = `800 ${fontSize}px ${computedSans}`;
      octx.fillText("DRONE", w / 2, h / 2 - fontSize * 0.48);
      octx.fillText("SHOW", w / 2, h / 2 + fontSize * 0.48);

      const data = octx.getImageData(0, 0, w, h).data;
      const step = Math.max(5, Math.min(7, Math.round(w / 195)));
      const next: SwarmNode[] = [];

      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const alpha = data[(y * w + x) * 4 + 3] ?? 0;
          if (alpha > 120) {
            const dx = x - w / 2;
            const dy = y - h / 2;
            const dist = Math.hypot(dx, dy) || 1;
            const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.55;
            const burst = Math.max(w, h) * (0.45 + Math.random() * 0.72);
            next.push({
              tx: x,
              ty: y,
              sx: w / 2 + (Math.random() - 0.5) * w * 1.15,
              sy: h / 2 + (Math.random() - 0.5) * h * 1.1,
              vx: Math.cos(angle) * burst + (dx / dist) * 120,
              vy: Math.sin(angle) * burst + (dy / dist) * 120,
              r: Math.max(1.2, Math.min(2.1, step * 0.27)),
              a: 0.72 + Math.random() * 0.28,
              phase: Math.random() * Math.PI * 2,
            });
          }
        }
      }
      nodes = next;
    };

    sampleLogoNodes();
    window.addEventListener("resize", sampleLogoNodes);

    const draw = (): void => {
      time += 0.016;
      const p = progressRef.current; // 0 = locked logo, 1 = scattered & revealed

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#0B0D0E";
      ctx.fillRect(0, 0, w, h);

      // Subtle Acid Volt coordinate grid fading smoothly on scroll
      const gridAlpha = Math.max(0.02, 0.08 * (1 - p * 0.7));
      ctx.strokeStyle = `rgba(210,255,0,${(gridAlpha * 0.65).toFixed(3)})`;
      ctx.lineWidth = 1;
      const gridStep = Math.max(48, Math.round(w / 18));
      for (let gx = (w / 2) % gridStep; gx < w; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = (h / 2) % gridStep; gy < h; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Drone logo points: hold razor-sharp at p=0..0.18, then expand & shift crisp white -> Acid Volt
      const scatterT = Math.max(0, Math.min(1, (p - 0.14) / 0.72));
      const easeScatter = scatterT * scatterT * (3 - 2 * scatterT);
      const zoom = 1 + easeScatter * 1.15;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n) continue;
        const driftX = Math.sin(time * 1.3 + n.phase) * (1.2 + easeScatter * 6);
        const driftY = Math.cos(time * 1.1 + n.phase) * (1.2 + easeScatter * 6);
        const lx = w / 2 + (n.tx - w / 2) * zoom;
        const ly = h / 2 + (n.ty - h / 2) * zoom;
        const px = lx + n.vx * easeScatter + driftX;
        const py = ly + n.vy * easeScatter + driftY;
        const alpha = n.a * (1 - easeScatter * 0.86);
        if (alpha <= 0.02 || px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = i % 7 === 0 || easeScatter > 0.25 ? "#D2FF00" : "#F5F7F8";
        ctx.beginPath();
        ctx.arc(px, py, n.r * (1 + easeScatter * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const gCtx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "+=145%",
          scrub: 0.65,
          pin: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            progressRef.current = self.progress;
          },
        },
      });

      if (hintRef.current) {
        tl.to(hintRef.current, { opacity: 0, y: -12, duration: 0.2 }, 0);
      }
      if (frameRef.current) {
        tl.to(frameRef.current, { scale: 1.35, opacity: 0, duration: 0.45, ease: "power2.in" }, 0.12);
      }
      if (copyRef.current) {
        tl.fromTo(
          copyRef.current,
          { opacity: 0, y: 36, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out" },
          0.42,
        );
      }
    }, section);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", sampleLogoNodes);
      gCtx.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="top"
      data-cursor="canvas"
      data-cursor-label="DRONE"
      className="relative h-screen w-full overflow-hidden border-b border-line bg-bg"
      aria-label="Drone Show scroll entrance"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

      {/* Precision visor reticle frame around the opening drone wordmark */}
      <div
        ref={frameRef}
        className="pointer-events-none absolute inset-6 flex flex-col justify-between border border-line p-4 sm:inset-10 sm:p-6"
      >
        <span aria-hidden="true" className="absolute -left-px -top-px h-4 w-4 border-l-2 border-t-2 border-volt" />
        <span aria-hidden="true" className="absolute -right-px -top-px h-4 w-4 border-r-2 border-t-2 border-volt" />
        <span aria-hidden="true" className="absolute -bottom-px -left-px h-4 w-4 border-b-2 border-l-2 border-volt" />
        <span aria-hidden="true" className="absolute -bottom-px -right-px h-4 w-4 border-b-2 border-r-2 border-volt" />

        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-muted sm:text-[11px]">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-coral" />
            SYS_LOCK // 0x7FFE4A1C
          </span>
          <span className="text-volt">ALT 120M · LIVE SWARM</span>
        </div>
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-muted sm:text-[11px]">
          <span>VECTOR_GRID ACTIVE</span>
          <span>DRONE_STUDIO V2</span>
        </div>
      </div>

      {/* Scroll cue at initial load */}
      <div
        ref={hintRef}
        className="pointer-events-none absolute inset-x-0 bottom-10 flex flex-col items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-volt"
      >
        <span>Scroll to break formation</span>
        <ArrowDown className="h-4 w-4 animate-bounce text-volt" />
      </div>

      {/* Revealed hero headline & CTAs after scrolling past the drone wordmark */}
      <div
        ref={copyRef}
        className="pointer-events-auto relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center opacity-0"
      >
        <div className="mb-5 inline-flex items-center gap-2 rounded-sm border border-coral/40 bg-coral/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-coral">
          <Sparkles className="h-3 w-3" />
          08 Templates · Precision Crop & Mask
        </div>
        <h1 className="max-w-4xl font-display text-4xl font-extrabold uppercase leading-[0.98] tracking-[-0.03em] text-ink sm:text-7xl">
          Own the <span className="text-volt">Night Sky</span>
        </h1>
        <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Crop your frame, strip background clutter down to clean silhouettes, pick a festival or breach choreography, and launch your drone formation in seconds.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a href="#templates" data-cursor="cta" data-cursor-label="VIEW">
            <Button size="lg" className="bg-volt text-bg font-semibold hover:bg-volt/90">
              Browse Templates
            </Button>
          </a>
          <a href="#studio" data-cursor="cta" data-cursor-label="UPLOAD">
            <Button size="lg" variant="secondary" className="border-line bg-surface hover:border-volt hover:text-volt">
              Upload Your Photo
            </Button>
          </a>
        </div>
      </div>
    </section>
  );
}
