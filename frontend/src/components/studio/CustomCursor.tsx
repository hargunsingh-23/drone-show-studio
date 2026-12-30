"use client";

import * as React from "react";

type CursorMode = "default" | "cta" | "canvas";

const GHOST_COUNT = 5;

/**
 * GPU-accelerated motion-reactive custom cursor (helmet/visor style).
 * Uses pure refs + requestAnimationFrame lerp smoothing with zero React state re-renders per mouse move.
 * Automatically disabled on coarse/touch pointers and when prefers-reduced-motion: reduce is active.
 */
export function CustomCursor() {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const dotRef = React.useRef<HTMLDivElement | null>(null);
  const ringRef = React.useRef<HTMLDivElement | null>(null);
  const labelRef = React.useRef<HTMLSpanElement | null>(null);
  const ghostRefs = React.useRef<Array<HTMLDivElement | null>>([]);

  React.useEffect(() => {
    const pointerQuery = window.matchMedia("(pointer: fine)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!pointerQuery.matches || motionQuery.matches) return;

    const rootHtml = document.documentElement;
    rootHtml.classList.add("has-custom-cursor");

    const container = containerRef.current;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const labelEl = labelRef.current;
    if (!container || !dot || !ring || !labelEl) return;

    let rafId = 0;
    let isVisible = false;
    let isPressed = false;
    let mode: CursorMode = "default";
    let labelText = "";

    let targetX = -200;
    let targetY = -200;
    let dotX = -200;
    let dotY = -200;
    let ringX = -200;
    let ringY = -200;
    let ringScale = 1;
    let currentScale = 1;

    const ghosts = Array.from({ length: GHOST_COUNT }, () => ({ x: -200, y: -200 }));
    let magneticEl: HTMLElement | null = null;

    const resolveInteractiveState = (el: Element | null): void => {
      if (!el) {
        mode = "default";
        labelText = "";
        magneticEl = null;
        return;
      }
      const cursorTarget = el.closest("[data-cursor]");
      if (cursorTarget instanceof HTMLElement) {
        const rawMode = cursorTarget.dataset.cursor;
        const customLabel = (cursorTarget.dataset.cursorLabel ?? "").trim().toUpperCase();
        if (rawMode === "canvas" || rawMode === "3D" || rawMode === "3d") {
          mode = "canvas";
          labelText = customLabel || (rawMode.toLowerCase() === "3d" ? "3D DRONE" : "DRONE");
          magneticEl = null;
          return;
        }
        if (rawMode === "cta") {
          mode = "cta";
          labelText = customLabel;
          magneticEl = cursorTarget;
          return;
        }
      }
      const interactive = el.closest("a, button, [role='button']");
      if (interactive instanceof HTMLElement) {
        mode = "cta";
        labelText = "";
        magneticEl = interactive;
        return;
      }
      mode = "default";
      labelText = "";
      magneticEl = null;
    };

    const setVisibility = (visible: boolean): void => {
      isVisible = visible;
      container.style.opacity = visible ? "1" : "0";
    };

    const onMouseMove = (e: MouseEvent): void => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!isVisible) setVisibility(true);
      resolveInteractiveState(document.elementFromPoint(e.clientX, e.clientY));
    };

    const onMouseDown = (): void => {
      isPressed = true;
    };

    const onMouseUp = (): void => {
      isPressed = false;
    };

    const onMouseLeave = (): void => {
      setVisibility(false);
    };

    const onVisibilityChange = (): void => {
      if (document.hidden) setVisibility(false);
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mousedown", onMouseDown, { passive: true });
    window.addEventListener("mouseup", onMouseUp, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);
    document.addEventListener("visibilitychange", onVisibilityChange);

    const tick = (): void => {
      let desiredX = targetX;
      let desiredY = targetY;

      // Magnetic pull toward center of CTA/interactive button
      if (mode === "cta" && magneticEl) {
        const rect = magneticEl.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        desiredX = targetX + (cx - targetX) * 0.24;
        desiredY = targetY + (cy - targetY) * 0.24;
      }

      // Fast inner dot, smooth lagged outer visor ring
      dotX += (targetX - dotX) * 0.42;
      dotY += (targetY - dotY) * 0.42;

      const prevRingX = ringX;
      const prevRingY = ringY;
      ringX += (desiredX - ringX) * 0.14;
      ringY += (desiredY - ringY) * 0.14;

      const vx = ringX - prevRingX;
      const vy = ringY - prevRingY;
      const speed = Math.hypot(vx, vy);

      // Gentle aerodynamic stretch along velocity vector
      const stretch = mode === "canvas" ? 0 : Math.min(0.28, speed * 0.015);
      const angle = speed > 0.4 ? (Math.atan2(vy, vx) * 180) / Math.PI : 0;

      // Ring target scale by mode & press state
      const baseScale = mode === "canvas" ? 2.45 : mode === "cta" ? 1.55 : 1.0;
      ringScale = isPressed ? baseScale * 0.85 : baseScale;
      currentScale += (ringScale - currentScale) * 0.22;

      // Update dot
      const dotScale = isPressed ? 0.7 : mode === "canvas" ? 0.6 : 1;
      dot.style.transform = `translate3d(${dotX}px, ${dotY}px, 0) translate(-50%, -50%) scale(${dotScale})`;
      dot.style.backgroundColor = mode === "cta" ? "#D2FF00" : "#F5F7F8";

      // Update outer visor ring
      const scaleX = currentScale * (1 + stretch);
      const scaleY = currentScale * (1 - stretch * 0.45);
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) rotate(${angle.toFixed(1)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      if (mode === "cta") {
        ring.style.borderColor = "#D2FF00";
        ring.style.backgroundColor = "rgba(210,255,0,0.08)";
        ring.style.mixBlendMode = "normal";
      } else if (mode === "canvas") {
        ring.style.borderColor = "rgba(210,255,0,0.85)";
        ring.style.backgroundColor = "rgba(210,255,0,0.06)";
        ring.style.mixBlendMode = "normal";
      } else {
        ring.style.borderColor = "rgba(245,247,248,0.65)";
        ring.style.backgroundColor = "transparent";
        ring.style.mixBlendMode = "difference";
      }

      // Micro-label only appears while moving over canvas or hovering labeled CTAs
      const showLabel = Boolean(labelText) && (mode === "cta" || (mode === "canvas" && speed > 0.25));
      if (showLabel) {
        labelEl.textContent = labelText;
        labelEl.style.opacity = "1";
        labelEl.style.transform = `translate3d(${ringX}px, ${ringY + (mode === "canvas" ? 56 : 36)}px, 0) translate(-50%, -50%)`;
      } else {
        labelEl.style.opacity = "0";
      }

      // Fading velocity-gated ghost trail ticks behind ring
      let gx = ringX;
      let gy = ringY;
      const trailAlphaBase = speed > 3.5 ? Math.min(0.45, (speed - 3.5) * 0.03) : 0;
      for (let i = 0; i < GHOST_COUNT; i++) {
        const g = ghosts[i];
        const el = ghostRefs.current[i];
        if (!g || !el) continue;
        g.x += (gx - g.x) * 0.36;
        g.y += (gy - g.y) * 0.36;
        gx = g.x;
        gy = g.y;
        const fade = trailAlphaBase * (1 - i / GHOST_COUNT);
        el.style.opacity = fade.toFixed(3);
        el.style.transform = `translate3d(${g.x}px, ${g.y}px, 0) translate(-50%, -50%) scale(${(1 - i * 0.14).toFixed(2)})`;
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      rootHtml.classList.remove("has-custom-cursor");
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] hidden opacity-0 transition-opacity duration-200 [@media(pointer:fine)]:block"
    >
      {/* Fading velocity trail ticks */}
      {Array.from({ length: GHOST_COUNT }, (_, i) => (
        <div
          key={i}
          ref={(el) => {
            ghostRefs.current[i] = el;
          }}
          className="fixed left-0 top-0 h-1.5 w-1.5 rounded-full bg-volt opacity-0 will-change-transform"
        />
      ))}

      {/* Outer visor ring */}
      <div
        ref={ringRef}
        className="fixed left-0 top-0 h-9 w-9 rounded-full border border-ink/70 will-change-transform transition-[border-color,background-color] duration-150"
      />

      {/* Inner sharp reticle dot */}
      <div
        ref={dotRef}
        className="fixed left-0 top-0 h-1.5 w-1.5 rounded-full bg-ink will-change-transform"
      />

      {/* Micro monospace label */}
      <span
        ref={labelRef}
        className="fixed left-0 top-0 rounded-sm border border-volt/60 bg-bg/90 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.18em] text-volt opacity-0 will-change-transform transition-opacity duration-150"
      />
    </div>
  );
}
