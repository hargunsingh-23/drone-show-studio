"use client";

import * as React from "react";
import { AlertTriangle, Crosshair, Loader2, RotateCcw, SlidersHorizontal, Users } from "lucide-react";
import type { AttackPatternId } from "@/drone/formationMath";
import { ATTACK_PATTERNS } from "@/lib/templates";
import type { BgRemovalMode, DetectedPerson, FormationViewMode } from "@/lib/types";

export interface DroneVisionControlsProps {
  bgRemoval: BgRemovalMode;
  onBgRemovalChange: (mode: BgRemovalMode) => void;
  tightness: number;
  onTightnessChange: (value: number) => void;
  viewMode: FormationViewMode;
  onViewModeChange: (mode: FormationViewMode) => void;
  persons: DetectedPerson[];
  selectedPersonIds: number[];
  onTogglePerson: (id: number) => void;
  attackPattern: AttackPatternId;
  onAttackPatternChange: (pattern: AttackPatternId) => void;
  approachSpeed: number;
  onApproachSpeedChange: (speed: number) => void;
  scatterSpread: number;
  onScatterSpreadChange: (spread: number) => void;
  impactHold: number;
  onImpactHoldChange: (hold: number) => void;
  onReplayStrike: () => void;
  engineLabel?: string | null;
  droppedIslands?: number;
  lowContrast?: boolean;
  isPreviewLoading?: boolean;
}

const BG_MODES: ReadonlyArray<{ id: BgRemovalMode; label: string }> = [
  { id: "off", label: "Original" },
  { id: "auto", label: "Auto Clean" },
  { id: "strong", label: "Strict" },
];

const VIEW_MODES: ReadonlyArray<{ id: FormationViewMode; label: string }> = [
  { id: "crop", label: "Original" },
  { id: "mask", label: "Mask" },
  { id: "swarm3d", label: "3D Drones" },
  { id: "formation", label: "Live Show" },
];

export function DroneVisionControls({
  bgRemoval,
  onBgRemovalChange,
  tightness,
  onTightnessChange,
  viewMode,
  onViewModeChange,
  persons,
  selectedPersonIds,
  onTogglePerson,
  attackPattern,
  onAttackPatternChange,
  approachSpeed,
  onApproachSpeedChange,
  scatterSpread,
  onScatterSpreadChange,
  impactHold,
  onImpactHoldChange,
  onReplayStrike,
  engineLabel,
  droppedIslands = 0,
  lowContrast = false,
  isPreviewLoading = false,
}: DroneVisionControlsProps) {
  return (
    <div className="flex flex-col gap-3 rounded-sm border border-line bg-bg/80 p-3.5">
      {/* View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid w-full grid-cols-4 gap-1 rounded-sm border border-line bg-surface p-1 sm:w-auto">
          {VIEW_MODES.map((m) => {
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                data-cursor="cta"
                onClick={() => onViewModeChange(m.id)}
                aria-pressed={active}
                className={`rounded-sm px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors whitespace-nowrap ${
                  active ? "bg-volt text-bg font-semibold" : "text-muted hover:text-ink"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] text-muted">
          {isPreviewLoading ? (
            <span className="flex items-center gap-1.5 text-volt">
              <Loader2 className="h-3 w-3 animate-spin" /> Cleaning...
            </span>
          ) : engineLabel ? (
            <span className="rounded-sm border border-line bg-surface px-2 py-0.5 uppercase tracking-wider text-ink/80">
              {engineLabel}
              {droppedIslands > 0 ? ` · -${droppedIslands} specks` : ""}
            </span>
          ) : null}
        </div>
      </div>

      {/* 3D Attack / Lock-On Choreography Controls */}
      <div className="flex flex-col gap-2.5 border-t border-line pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crosshair className="h-3.5 w-3.5 text-coral" />
            <label htmlFor="attack-pattern-select" className="font-mono text-[10px] uppercase tracking-widest text-muted">
              Attack Pattern
            </label>
            <select
              id="attack-pattern-select"
              value={attackPattern}
              onChange={(e) => {
                onAttackPatternChange(e.target.value as AttackPatternId);
                onViewModeChange("swarm3d");
              }}
              className="rounded-sm border border-line bg-surface px-2 py-1 font-mono text-[10px] uppercase text-ink focus:border-volt focus:outline-none"
            >
              {ATTACK_PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            data-cursor="cta"
            data-cursor-label="3D DRONE"
            onClick={() => {
              onViewModeChange("swarm3d");
              onReplayStrike();
            }}
            className="inline-flex items-center gap-1.5 rounded-sm border border-volt/60 bg-volt/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-volt transition-colors hover:bg-volt hover:text-bg"
          >
            <RotateCcw className="h-3 w-3" />
            Replay Strike
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="flex justify-between font-mono text-[9px] uppercase tracking-wider text-muted">
              <span>Approach Speed</span>
              <span className="text-ink">{approachSpeed.toFixed(1)}×</span>
            </span>
            <input
              type="range"
              min={0.5}
              max={2.2}
              step={0.1}
              value={approachSpeed}
              onChange={(e) => onApproachSpeedChange(Number(e.target.value))}
              className="volt-slider w-full"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="flex justify-between font-mono text-[9px] uppercase tracking-wider text-muted">
              <span>Scatter Spread</span>
              <span className="text-ink">{scatterSpread.toFixed(1)}×</span>
            </span>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={scatterSpread}
              onChange={(e) => onScatterSpreadChange(Number(e.target.value))}
              className="volt-slider w-full"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="flex justify-between font-mono text-[9px] uppercase tracking-wider text-muted">
              <span>Impact Hold</span>
              <span className="text-ink">{impactHold.toFixed(1)}s</span>
            </span>
            <input
              type="range"
              min={1.0}
              max={5.0}
              step={0.2}
              value={impactHold}
              onChange={(e) => onImpactHoldChange(Number(e.target.value))}
              className="volt-slider w-full"
            />
          </label>
        </div>
      </div>

      {/* Mode & Cleanup/Detail Slider */}
      <div className="grid grid-cols-1 gap-3 border-t border-line pt-3 sm:grid-cols-2 sm:items-center">
        <div className="grid grid-cols-3 gap-1.5">
          {BG_MODES.map((opt) => {
            const active = bgRemoval === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-cursor="cta"
                onClick={() => onBgRemovalChange(opt.id)}
                aria-pressed={active}
                className={`rounded-sm border px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  active
                    ? "border-volt bg-volt/15 text-volt"
                    : "border-line bg-surface text-muted hover:border-ink/40 hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
            <span className="flex items-center gap-1.5">
              <SlidersHorizontal className="h-3 w-3 text-volt" /> Cleanup / Detail
            </span>
            <span className="text-ink">
              {tightness < 0.35 ? "Soft" : tightness > 0.72 ? "Strict" : "Balanced"} ({Math.round(tightness * 100)}%)
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={tightness}
            disabled={bgRemoval === "off"}
            onChange={(e) => onTightnessChange(Number(e.target.value))}
            aria-label="Cleanup and detail threshold"
            className="volt-slider w-full disabled:opacity-40"
          />
        </div>
      </div>

      {persons.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
            <Users className="h-3 w-3 text-volt" /> People:
          </span>
          {persons.map((person) => {
            const active = selectedPersonIds.includes(person.id);
            return (
              <button
                key={person.id}
                type="button"
                data-cursor="cta"
                onClick={() => onTogglePerson(person.id)}
                aria-pressed={active}
                className={`rounded-sm border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                  active
                    ? "border-volt bg-volt text-bg font-semibold"
                    : "border-line bg-surface text-muted hover:text-ink"
                }`}
              >
                {person.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {lowContrast ? (
        <div className="flex items-start gap-2 rounded-sm border border-coral/40 bg-coral/10 px-2.5 py-2 font-mono text-[10px] text-coral">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Low-contrast photo detected. Try adjusting the Cleanup slider or optional Crop frame.</span>
        </div>
      ) : null}
    </div>
  );
}
