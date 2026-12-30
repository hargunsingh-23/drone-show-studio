"use client";

import * as React from "react";
import { Check } from "lucide-react";
import type { TemplateCategory, TemplateDefinition, TemplateId } from "@/lib/types";
import { DRONE_TEMPLATES } from "@/lib/templates";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const CATEGORIES: ReadonlyArray<{ id: TemplateCategory; label: string }> = [
  { id: "all", label: "All Templates" },
  { id: "signature", label: "Signature" },
  { id: "festival", label: "Indian Festivals" },
  { id: "event", label: "Minimal" },
];

export interface TemplatePickerProps {
  selectedId: TemplateId;
  onSelect: (tpl: TemplateDefinition) => void;
}

export function TemplatePicker({ selectedId, onSelect }: TemplatePickerProps) {
  const [category, setCategory] = React.useState<TemplateCategory>("all");

  const filtered =
    category === "all"
      ? DRONE_TEMPLATES
      : DRONE_TEMPLATES.filter((t) => t.category === category);

  return (
    <div className="flex flex-col gap-6">
      {/* Category filter row */}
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
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Template grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((tpl) => {
          const active = tpl.id === selectedId;
          return (
            <button
              key={tpl.id}
              type="button"
              data-cursor="cta"
              data-cursor-label="VIEW"
              onClick={() => onSelect(tpl)}
              aria-pressed={active}
              className="template-card text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-volt"
            >
              <Card
                className={`flex h-full flex-col overflow-hidden transition-colors ${
                  active ? "border-volt bg-elevated" : "border-line bg-surface hover:border-volt/60"
                }`}
              >
                {/* Crisp mini drone swatch visual (no fake AI gradients, just clean colour bands) */}
                <div
                  className="relative flex h-24 w-full items-center justify-center border-b border-line"
                  style={{ backgroundColor: tpl.swatches[0] }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full border border-white/20"
                      style={{ backgroundColor: tpl.swatches[1] }}
                    />
                    <span
                      className="h-5 w-5 rounded-full border border-white/25"
                      style={{ backgroundColor: tpl.swatches[2] }}
                    />
                    <span
                      className="h-3 w-3 rounded-full border border-white/20"
                      style={{ backgroundColor: tpl.swatches[1] }}
                    />
                  </div>
                  <div className="absolute right-2.5 top-2.5">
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
    </div>
  );
}
