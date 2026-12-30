"use client";

import * as React from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { Check, RotateCw, X, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ImageCropModalProps {
  imageSrc: string;
  fileName: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File, croppedDataUrl: string) => void;
}

interface AspectPreset {
  id: string;
  label: string;
  sub: string;
  aspect: number | undefined;
}

const ASPECT_PRESETS: ReadonlyArray<AspectPreset> = [
  { id: "16:9", label: "16:9", sub: "Wide Sky", aspect: 16 / 9 },
  { id: "1:1", label: "1:1", sub: "Badge / Portrait", aspect: 1 },
  { id: "4:5", label: "4:5", sub: "Vertical Mobile", aspect: 4 / 5 },
  { id: "free", label: "FREE", sub: "Custom", aspect: undefined },
];

function createImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

async function getCroppedPng(
  imageSrc: string,
  pixelCrop: Area,
  rotationDeg: number,
  fileName: string,
): Promise<{ file: File; dataUrl: string }> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  const rotRad = (rotationDeg * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rotRad));
  const cos = Math.abs(Math.cos(rotRad));
  const bboxW = Math.max(1, Math.round(image.width * cos + image.height * sin));
  const bboxH = Math.max(1, Math.round(image.width * sin + image.height * cos));

  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = bboxW;
  tempCanvas.height = bboxH;
  const tctx = tempCanvas.getContext("2d");
  if (!tctx) throw new Error("Offscreen canvas unavailable.");

  tctx.translate(bboxW / 2, bboxH / 2);
  tctx.rotate(rotRad);
  tctx.drawImage(image, -image.width / 2, -image.height / 2);

  canvas.width = Math.max(1, Math.round(pixelCrop.width));
  canvas.height = Math.max(1, Math.round(pixelCrop.height));
  ctx.drawImage(
    tempCanvas,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Failed to encode cropped PNG."));
      },
      "image/png",
      1,
    );
  });
  const baseName = fileName.replace(/\.[^.]+$/, "") || "formation";
  const file = new File([blob], `${baseName}-crop.png`, { type: "image/png" });
  const dataUrl = canvas.toDataURL("image/png");
  return { file, dataUrl };
}

/**
 * Interactive crop modal using react-easy-crop with sky-formation aspect presets,
 * pan/zoom/rotate controls, rule-of-thirds + safe-margin sky overlay, and exact PNG export.
 */
export function ImageCropModal({ imageSrc, fileName, onCancel, onConfirm }: ImageCropModalProps) {
  const [crop, setCrop] = React.useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState<number>(1);
  const [rotation, setRotation] = React.useState<number>(0);
  const [aspectId, setAspectId] = React.useState<string>("4:5");
  const [croppedAreaPixels, setCroppedAreaPixels] = React.useState<Area | null>(null);
  const [isExporting, setIsExporting] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const activePreset = ASPECT_PRESETS.find((p) => p.id === aspectId) ?? ASPECT_PRESETS[2];

  const handleComplete = React.useCallback((_area: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleApply = async (): Promise<void> => {
    if (!croppedAreaPixels) return;
    setIsExporting(true);
    setError(null);
    try {
      const { file, dataUrl } = await getCroppedPng(imageSrc, croppedAreaPixels, rotation, fileName);
      onConfirm(file, dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not crop image.");
    } finally {
      setIsExporting(false);
    }
  };

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop photo for sky formation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg/90 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-sm border border-line bg-surface">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-volt">
              Step 01 · Sky Frame Cropper
            </p>
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">
              Frame Your Subject
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            data-cursor="cta"
            data-cursor-label="CLOSE"
            aria-label="Cancel crop"
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:border-volt hover:text-volt"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Crop Canvas */}
        <div
          data-cursor="canvas"
          data-cursor-label="DRAG"
          className="relative h-[50vh] min-h-[300px] w-full bg-[#060708]"
        >
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={activePreset.aspect}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onRotationChange={setRotation}
            onCropComplete={handleComplete}
            showGrid
            style={{
              cropAreaStyle: {
                border: "2px solid #D2FF00",
                boxShadow: "0 0 0 9999px rgba(11, 13, 14, 0.72)",
              },
            }}
          />
          {/* Subtle safe-margin sky overlay */}
          <div className="pointer-events-none absolute inset-4 rounded-sm border border-dashed border-ink/15">
            <span className="absolute left-2 top-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-ink/40">
              Sky Safe Margin
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-4 border-t border-line bg-surface p-4 sm:p-5">
          {/* Aspect Ratio Presets */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {ASPECT_PRESETS.map((preset) => {
                const active = preset.id === aspectId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-cursor="cta"
                    onClick={() => setAspectId(preset.id)}
                    aria-pressed={active}
                    className={`flex flex-col items-start rounded-sm border px-3 py-1.5 text-left transition-colors ${
                      active
                        ? "border-volt bg-volt text-bg"
                        : "border-line bg-bg text-ink hover:border-volt/60"
                    }`}
                  >
                    <span className="font-mono text-[11px] font-semibold">{preset.label}</span>
                    <span className={`font-mono text-[9px] uppercase ${active ? "text-bg/80" : "text-muted"}`}>
                      {preset.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-cursor="cta"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="flex items-center gap-1.5 rounded-sm border border-line bg-bg px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-ink transition-colors hover:border-volt hover:text-volt"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Rotate 90° ({rotation}°)
            </button>
          </div>

          {/* Zoom & Fine Rotation Sliders */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
                <span className="flex items-center gap-1.5">
                  <ZoomIn className="h-3 w-3 text-volt" /> Zoom
                </span>
                <span className="text-ink">{zoom.toFixed(2)}×</span>
              </div>
              <div className="flex items-center gap-2">
                <ZoomOut className="h-3.5 w-3.5 text-muted" />
                <input
                  type="range"
                  min={1}
                  max={3.5}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="volt-slider w-full"
                />
                <ZoomIn className="h-3.5 w-3.5 text-muted" />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
                <span>Fine Tilt</span>
                <span className="text-ink">{rotation}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={rotation > 180 ? rotation - 360 : rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                className="volt-slider w-full"
              />
            </label>
          </div>

          {error ? (
            <p className="rounded-sm border border-danger/40 bg-danger/10 px-3 py-2 font-mono text-[11px] text-danger">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 border-t border-line pt-3">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleApply}
              disabled={isExporting || !croppedAreaPixels}
              data-cursor="cta"
              data-cursor-label="CROP"
              className="bg-volt text-bg hover:bg-volt/90"
            >
              <Check className="mr-1.5 h-3.5 w-3.5" />
              {isExporting ? "Exporting PNG..." : "Use Cropped Photo"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
