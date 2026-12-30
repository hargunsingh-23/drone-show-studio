"use client";

import * as React from "react";
import { Check, Crosshair, Sparkles } from "lucide-react";
import type { AttackPatternId } from "@/drone/formationMath";
import type { TemplateCategory, TemplateDefinition, TemplateId } from "@/lib/types";
import { ATTACK_PATTERNS, DRONE_TEMPLATES } from "@/lib/templates";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DroneSwarm3D } from "./DroneSwarm3D";

const CATEGORIES: ReadonlyArray<{ id: TemplateCategory; label: string }> = [
  { id: "attack-lockon", label: "Attack / Lock-On" },
  { id: "all", label: "All Templates" },
  { id: "festival", label: "Indian Festivals" },
  { id: "celebration", label: "Celebrations" },
  { id: "signature", label: "Signature" },
  { id: "event", label: "Minimal" },
];

export interface TemplateGallery3DProps {
  selectedId: TemplateId;
  selectedAttackPattern: AttackPatternId;
  onSelect: (tpl: TemplateDefinition) => void;
  onSelectAttack: (pattern: AttackPatternId, baseTemplateId: TemplateId) => void;
}

/**
 * Hover-activated 3D Drone Template Library with dedicated Attack / Lock-On pack.
 */
export function TemplateGallery3D({
  selectedId,
  selectedAttackPattern,
  onSelect,
  onSelectAttack,
}: TemplateGallery3DProps) {
  const [category, setCategory] = React.useState<TemplateCategory>("attack-lockon");
  const [hoveredKey, setHoveredKey] = React.useState<string | null>(null);

  const filtered =
    category === "all"
      ? DRONE_TEMPLATES
      : DRONE_TEMPLATES.filter((t) => t.category === category);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              data-cursor="cta"
              onClick={() => setCategory(cat.id)}
              aria-pressed={active}
              className={`rounded-sm border px-3.5 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors ${
                active
                  ? "border-volt bg-volt text-bg font-semibold"
                  : "border-line bg-surface text-muted hover:border-volt/50 hover:text-ink"
              }`}
            >
              {cat.id === "attack-lockon" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Crosshair className="h-3 w-3" /> {cat.label}
                </span>
              ) : (
                cat.label
              )}
            </button>
          );
        })}
      </div>

      {category === "attack-lockon" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ATTACK_PATTERNS.map((atk) => {
            const active = atk.id === selectedAttackPattern;
            const showLive3d = hoveredKey === atk.id || active;
            return (
              <button
                key={atk.id}
                type="button"
                data-cursor="cta"
                data-cursor-label="3D DRONE"
                onMouseEnter={() => setHoveredKey(atk.id)}
                onMouseLeave={() => setHoveredKey((prev) => (prev === atk.id ? null : prev))}
                onFocus={() => setHoveredKey(atk.id)}
                onClick={() => onSelectAttack(atk.id, atk.baseTemplateId)}
                aria-pressed={active}
                className="template-card text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-volt"
              >
                <Card
                  className={`flex h-full flex-col overflow-hidden transition-colors ${
                    active ? "border-volt bg-elevated" : "border-line bg-surface hover:border-volt/60"
                  }`}
                >
                  <div
                    className="relative h-28 w-full overflow-hidden border-b border-line"
                    style={{ backgroundColor: atk.swatches[0] }}
                  >
                    {showLive3d ? (
                      <DroneSwarm3D
                        templateId={atk.baseTemplateId}
                        attackPattern={atk.id}
                        compact
                        stage="ready"
                        active
                        className="h-28 w-full"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: atk.swatches[1] }} />
                          <Crosshair className="h-4 w-4 text-ink/70" />
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: atk.swatches[2] }} />
                        </div>
                        <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-ink/50">
                          Hover to preview strike
                        </span>
                      </div>
                    )}
                    <div className="pointer-events-none absolute right-2 top-2">
                      {active ? (
                        <Badge className="border-volt bg-volt text-bg font-semibold">
                          <Check className="h-3 w-3" />
                          LOCKED
                        </Badge>
                      ) : (
                        <Badge className="border-coral/40 bg-coral/15 text-coral">{atk.tag}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className={`font-display text-sm font-bold uppercase tracking-tight ${active ? "text-volt" : "text-ink"}`}>
                      {atk.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{atk.description}</p>
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((tpl) => {
            const active = tpl.id === selectedId;
            const showLive3d = hoveredKey === tpl.id || active;
            return (
              <button
                key={tpl.id}
                type="button"
                data-cursor="cta"
                data-cursor-label="3D DRONE"
                onMouseEnter={() => setHoveredKey(tpl.id)}
                onMouseLeave={() => setHoveredKey((prev) => (prev === tpl.id ? null : prev))}
                onFocus={() => setHoveredKey(tpl.id)}
                onClick={() => onSelect(tpl)}
                aria-pressed={active}
                className="template-card text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-volt"
              >
                <Card
                  className={`flex h-full flex-col overflow-hidden transition-colors ${
                    active ? "border-volt bg-elevated" : "border-line bg-surface hover:border-volt/60"
                  }`}
                >
                  <div
                    className="relative h-28 w-full overflow-hidden border-b border-line"
                    style={{ backgroundColor: tpl.swatches[0] }}
                  >
                    {showLive3d ? (
                      <DroneSwarm3D templateId={tpl.id} compact stage="ready" active className="h-28 w-full" />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tpl.swatches[1] }} />
                          <span className="h-4 w-4 rounded-full border border-white/25" style={{ backgroundColor: tpl.swatches[2] }} />
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tpl.swatches[1] }} />
                        </div>
                        <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.2em] text-ink/50">
                          <Sparkles className="h-2.5 w-2.5" /> Hover for 3D
                        </span>
                      </div>
                    )}

                    <div className="pointer-events-none absolute right-2 top-2">
                      {active ? (
                        <Badge className="border-volt bg-volt text-bg font-semibold">
                          <Check className="h-3 w-3" />
                          ACTIVE
                        </Badge>
                      ) : (
                        <Badge>{tpl.tag}</Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <h3 className={`font-display text-sm font-bold uppercase tracking-tight ${active ? "text-volt" : "text-ink"}`}>
                      {tpl.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{tpl.description}</p>
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
