"use client";

import * as React from "react";
import type { AttackPatternId } from "@/drone/formationMath";
import type { FormationViewMode, GenerationStage, TemplateId } from "@/lib/types";
import { DroneCanvas } from "./drone-canvas";
import { DroneSwarm3D } from "./DroneSwarm3D";

export interface FormationCanvasProps {
  src: string;
  originalCropSrc?: string | null;
  maskPreviewSrc?: string | null;
  viewMode: FormationViewMode;
  generationStage?: GenerationStage;
  attackPattern?: AttackPatternId;
  approachSpeed?: number;
  scatterSpread?: number;
  impactHold?: number;
  replayKey?: number;
  name: string;
  density: "minimal" | "balanced" | "high";
  introMode: "hacked" | "instant";
  templateId: TemplateId;
  sequenceEnabled: boolean;
  className?: string;
}

export function FormationCanvas({
  src,
  originalCropSrc,
  maskPreviewSrc,
  viewMode,
  generationStage = "ready",
  attackPattern,
  approachSpeed = 1.0,
  scatterSpread = 1.0,
  impactHold = 2.6,
  replayKey = 0,
  name,
  density,
  introMode,
  templateId,
  sequenceEnabled,
  className,
}: FormationCanvasProps) {
  const show3dSwarm =
    viewMode === "swarm3d" ||
    generationStage === "uploading" ||
    generationStage === "isolating" ||
    generationStage === "sampling" ||
    generationStage === "locking";

  return (
    <div
      data-cursor="canvas"
      data-cursor-label={show3dSwarm ? "3D DRONE" : viewMode === "formation" ? "PLAY" : "VIEW"}
      className={`relative overflow-hidden bg-[#060708] ${className ?? "h-full min-h-[460px] w-full"}`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 z-20 h-3.5 w-3.5 border-l-2 border-t-2 border-volt/90" />
      <span aria-hidden="true" className="pointer-events-none absolute right-2 top-2 z-20 h-3.5 w-3.5 border-r-2 border-t-2 border-volt/90" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 z-20 h-3.5 w-3.5 border-b-2 border-l-2 border-volt/90" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 z-20 h-3.5 w-3.5 border-b-2 border-r-2 border-volt/90" />

      {show3dSwarm ? (
        <DroneSwarm3D
          templateId={templateId}
          attackPattern={attackPattern}
          imageSrc={maskPreviewSrc || src || originalCropSrc}
          stage={viewMode === "swarm3d" && generationStage === "ready" ? "ready" : generationStage}
          approachSpeed={approachSpeed}
          scatterSpread={scatterSpread}
          impactHold={impactHold}
          replayKey={replayKey}
          active
          className="h-full min-h-[460px] w-full"
        />
      ) : viewMode === "crop" ? (
        <div className="flex h-full min-h-[460px] w-full items-center justify-center bg-[#060708] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={originalCropSrc || src}
            alt="Original input"
            className="max-h-[460px] max-w-full rounded-sm border border-line object-contain"
          />
          <span className="absolute left-5 top-4 rounded-sm border border-line bg-bg/90 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-ink">
            Original Image
          </span>
        </div>
      ) : viewMode === "mask" ? (
        <div
          className="relative flex h-full min-h-[460px] w-full items-center justify-center p-4"
          style={{
            backgroundImage:
              "linear-gradient(45deg, #14181b 25%, transparent 25%), linear-gradient(-45deg, #14181b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #14181b 75%), linear-gradient(-45deg, transparent 75%, #14181b 75%)",
            backgroundSize: "20px 20px",
            backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={maskPreviewSrc || src}
            alt="Isolated foreground subject mask"
            className="max-h-[460px] max-w-full object-contain drop-shadow-[0_0_24px_rgba(210,255,0,0.22)]"
          />
          <span className="absolute left-5 top-4 rounded-sm border border-volt/60 bg-bg/90 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-volt">
            Isolated Subject Mask
          </span>
        </div>
      ) : (
        <DroneCanvas
          src={src}
          name={name}
          density={density}
          introMode={introMode}
          templateId={templateId}
          sequenceEnabled={sequenceEnabled}
          className="relative h-full min-h-[460px] w-full"
        />
      )}
    </div>
  );
}
