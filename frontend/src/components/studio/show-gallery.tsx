"use client";

import * as React from "react";
import { Download, Eye, Pencil, Trash2 } from "lucide-react";
import type { ShowSummary } from "@/lib/types";
import { resolveApiUrl } from "@/lib/api";
import { getTemplateById } from "@/lib/templates";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

export interface ShowGalleryProps {
  items: ShowSummary[];
  activeId: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  onSelect: (showId: string) => void;
  onRename: (showId: string, nextName: string) => Promise<void>;
  onDelete: (showId: string) => Promise<void>;
}

export function ShowGallery({
  items,
  activeId,
  isLoading,
  errorMessage,
  onSelect,
  onRename,
  onDelete,
}: ShowGalleryProps) {
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draftName, setDraftName] = React.useState<string>("");

  const startEdit = (item: ShowSummary): void => {
    setEditingId(item.id);
    setDraftName(item.name);
  };

  const commitEdit = async (showId: string): Promise<void> => {
    await onRename(showId, draftName.trim());
    setEditingId(null);
  };

  if (errorMessage) {
    return (
      <div role="alert" className="rounded-sm border border-danger/40 bg-danger/10 p-5 font-mono text-xs text-danger">
        {errorMessage}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <Card key={idx} className="overflow-hidden">
            <Skeleton className="aspect-video w-full rounded-none border-x-0 border-t-0" />
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <p className="text-sm font-medium text-ink">No formations saved yet</p>
        <p className="mt-1 max-w-sm text-xs text-muted">
          Upload a photo in the studio above to generate a clean, downloadable drone formation.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const isActive = item.id === activeId;
        const isEditing = editingId === item.id;
        const tpl = getTemplateById(item.template_id);
        return (
          <Card
            key={item.id}
            className={`group overflow-hidden transition-colors ${isActive ? "border-ink" : "border-line hover:border-ink/60"}`}
          >
            <button
              type="button"
              onClick={() => onSelect(item.id)}
              className="relative block aspect-video w-full overflow-hidden border-b border-line bg-bg text-left"
              aria-label={`Load ${item.title} into live canvas`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveApiUrl(item.image_url)}
                alt={`${item.title} drone preview`}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                {isActive && <Badge variant="default">LIVE</Badge>}
                <Badge>{tpl.shortLabel}</Badge>
              </div>
            </button>

            <div className="flex flex-col gap-3 p-4">
              {isEditing ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={draftName}
                    maxLength={24}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Caption (optional)"
                    className="h-8 text-xs"
                  />
                  <Button size="sm" variant="primary" onClick={() => void commitEdit(item.id)}>
                    Save
                  </Button>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {item.name || item.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {item.drone_count.toLocaleString()} dots · {item.density} · {formatDate(item.created_at)}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                <Button size="sm" variant="secondary" onClick={() => onSelect(item.id)}>
                  <Eye className="h-3.5 w-3.5" />
                  Load
                </Button>
                <div className="flex items-center gap-1.5">
                  <Button size="icon" variant="ghost" aria-label="Edit custom name" onClick={() => startEdit(item)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <a
                    href={resolveApiUrl(item.download_html_url)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-muted transition-colors hover:bg-elevated hover:text-ink"
                    aria-label="Download standalone HTML file"
                    title="Download shareable HTML"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  <Button
                    size="icon"
                    variant="danger"
                    aria-label="Delete formation"
                    onClick={() => void onDelete(item.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
