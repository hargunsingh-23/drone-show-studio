"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Crop, FileImage, Loader2, Upload, X } from "lucide-react";
import type { BgRemovalMode, DensityPreset, IntroMode, TemplateId } from "@/lib/types";
import { getTemplateById } from "@/lib/templates";
import { formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ImageCropModal } from "./ImageCropModal";

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif|avif)$/i;
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
]);

export interface UploadStudioProps {
  maxUploadMb: number;
  selectedTemplateId: TemplateId;
  bgRemoval: BgRemovalMode;
  tightness: number;
  selectedPersonIds: number[];
  isSubmitting: boolean;
  uploadProgress: number;
  errorMessage: string | null;
  onClearError: () => void;
  onCroppedFileChange: (file: File | null, previewDataUrl: string | null) => void;
  onSubmit: (params: {
    file: File;
    name: string;
    density: DensityPreset;
    introMode: IntroMode;
    templateId: TemplateId;
    bgRemoval: BgRemovalMode;
    tightness: number;
    selectedPersonIds: number[];
  }) => Promise<void>;
}

const DENSITY_OPTIONS: ReadonlyArray<{ id: DensityPreset; label: string; detail: string }> = [
  { id: "minimal", label: "Distinct", detail: "~3.4k dots" },
  { id: "balanced", label: "Balanced", detail: "~7.5k dots" },
  { id: "high", label: "Portrait HD", detail: "~14k+ dots" },
];

/**
 * High-limit photo upload studio (up to 100 MB+, JPEG/PNG/WEBP/HEIC/AVIF)
 * with strictly OPTIONAL crop ("Use Original Dimensions / Skip Crop" toggle + direct-drop bypass)
 * and real upload progress reporting.
 */
export function UploadStudio({
  maxUploadMb,
  selectedTemplateId,
  bgRemoval,
  tightness,
  selectedPersonIds,
  isSubmitting,
  uploadProgress,
  errorMessage,
  onClearError,
  onCroppedFileChange,
  onSubmit,
}: UploadStudioProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [skipCrop, setSkipCrop] = React.useState<boolean>(true);
  const [rawImageSrc, setRawImageSrc] = React.useState<string | null>(null);
  const [rawFileName, setRawFileName] = React.useState<string>("photo.png");
  const [isCropOpen, setIsCropOpen] = React.useState<boolean>(false);

  const [activeFile, setActiveFile] = React.useState<File | null>(null);
  const [previewThumb, setPreviewThumb] = React.useState<string | null>(null);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [isDragging, setIsDragging] = React.useState<boolean>(false);
  const [name, setName] = React.useState<string>("");
  const [density, setDensity] = React.useState<DensityPreset>("balanced");
  const [introMode, setIntroMode] = React.useState<IntroMode>("hacked");

  const activeTemplate = getTemplateById(selectedTemplateId);

  const acceptFile = (file: File | undefined): void => {
    setLocalError(null);
    onClearError();
    if (!file) return;

    const validType = ALLOWED_MIME.has(file.type.toLowerCase()) || ALLOWED_EXTENSIONS.test(file.name);
    if (!validType) {
      setLocalError("Unsupported format. Use JPEG, PNG, WebP, HEIC, or AVIF.");
      return;
    }
    if (file.size === 0) {
      setLocalError("The selected file is empty.");
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setLocalError(`File exceeds the ${maxUploadMb} MB limit (${formatBytes(file.size)}).`);
      return;
    }

    setRawFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (dataUrl) setRawImageSrc(dataUrl);

      if (skipCrop) {
        // Direct bypass: keep original dimensions immediately
        setActiveFile(file);
        setPreviewThumb(dataUrl);
        onCroppedFileChange(file, dataUrl);
      } else if (dataUrl) {
        setIsCropOpen(true);
      }
    };
    reader.onerror = () => {
      // Even for large files/HEIC where FileReader preview fails, still accept original file
      setActiveFile(file);
      onCroppedFileChange(file, null);
    };
    // Memory-safe preview: skip huge base64 strings above 18 MB
    if (file.size > 18 * 1024 * 1024 && skipCrop) {
      const objUrl = URL.createObjectURL(file);
      setActiveFile(file);
      setPreviewThumb(objUrl);
      setRawImageSrc(objUrl);
      onCroppedFileChange(file, objUrl);
      return;
    }
    reader.readAsDataURL(file);
  };

  const handleCropConfirm = (file: File, dataUrl: string): void => {
    setActiveFile(file);
    setPreviewThumb(dataUrl);
    setIsCropOpen(false);
    setLocalError(null);
    onCroppedFileChange(file, dataUrl);
  };

  const handleClear = (e: React.MouseEvent<HTMLButtonElement>): void => {
    e.stopPropagation();
    setActiveFile(null);
    setPreviewThumb(null);
    setRawImageSrc(null);
    onCroppedFileChange(null, null);
  };

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!activeFile) {
      setLocalError("Select or drop an image first.");
      return;
    }
    setLocalError(null);
    await onSubmit({
      file: activeFile,
      name: name.trim(),
      density,
      introMode,
      templateId: selectedTemplateId,
      bgRemoval,
      tightness,
      selectedPersonIds,
    });
  };

  const visibleError = localError ?? errorMessage;

  return (
    <>
      <Card className="h-full border-line bg-surface">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="font-display text-lg uppercase tracking-tight">Upload Studio</CardTitle>
            <CardDescription>
              Template: <span className="text-volt">{activeTemplate.name}</span>
            </CardDescription>
          </div>
          <Badge className="border-coral/40 bg-coral/10 text-coral">MAX {maxUploadMb} MB</Badge>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleFormSubmit} className="flex flex-col gap-4" noValidate>
            {/* Optional Crop Toggle */}
            <div className="flex items-center justify-between gap-2 rounded-sm border border-line bg-bg px-3 py-2">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                  {skipCrop ? "Original Dimensions (Skip Crop)" : "Open Crop Drawer on Select"}
                </p>
                <p className="font-mono text-[9px] text-muted">
                  {skipCrop ? "Direct bypass enabled · crop stays optional" : "Frame manually before generating"}
                </p>
              </div>
              <button
                type="button"
                data-cursor="cta"
                data-cursor-label="SKIP CROP"
                aria-pressed={skipCrop}
                onClick={() => setSkipCrop((v) => !v)}
                className={`rounded-sm border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors whitespace-nowrap ${
                  skipCrop
                    ? "border-volt bg-volt text-bg font-semibold"
                    : "border-line bg-surface text-muted hover:text-ink"
                }`}
              >
                {skipCrop ? "Skip ON" : "Skip OFF"}
              </button>
            </div>

            {/* Dropzone */}
            <div
              data-cursor="cta"
              data-cursor-label={activeFile ? "VIEW" : "UPLOAD"}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                acceptFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              aria-label="Upload photo dropzone"
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed px-4 py-5 text-center transition-colors ${
                isDragging
                  ? "border-volt bg-volt/10"
                  : activeFile
                    ? "border-volt/60 bg-bg"
                    : "border-line bg-bg hover:border-volt/60"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif,.heic,.avif"
                className="hidden"
                onChange={(e) => {
                  acceptFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />

              {activeFile ? (
                <div className="flex w-full items-center justify-between gap-3 text-left">
                  <div className="flex min-w-0 items-center gap-3">
                    {previewThumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={previewThumb}
                        alt="Selected preview"
                        className="h-11 w-11 shrink-0 rounded-sm border border-volt/50 object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-line bg-elevated">
                        <FileImage className="h-4 w-4 text-volt" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs text-ink">{activeFile.name}</p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-volt">
                        {formatBytes(activeFile.size)} · Ready
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {rawImageSrc ? (
                      <button
                        type="button"
                        data-cursor="cta"
                        data-cursor-label="CROP"
                        aria-label="Open optional crop drawer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsCropOpen(true);
                        }}
                        className="flex items-center gap-1 rounded-sm border border-line px-2 py-1.5 font-mono text-[10px] uppercase text-ink transition-colors hover:border-volt hover:text-volt"
                      >
                        <Crop className="h-3 w-3" />
                        Crop
                      </button>
                    ) : null}
                    <button
                      type="button"
                      aria-label="Remove selected file"
                      onClick={handleClear}
                      className="rounded-sm border border-line p-1.5 text-muted transition-colors hover:border-danger hover:text-danger"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-sm border border-line bg-elevated text-volt transition-colors group-hover:border-volt">
                    <Upload className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-medium text-ink">Drop any photo — no forced crop</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                    JPEG, PNG, WebP, HEIC, AVIF · Up to {maxUploadMb} MB
                  </p>
                </>
              )}
            </div>

            {/* Optional Custom Name */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="drone-name-input" className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted">
                  Custom Name (Optional)
                </label>
                <span className="font-mono text-[10px] text-muted">{name.length}/24</span>
              </div>
              <Input
                id="drone-name-input"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="HARGUN / HAPPY DIWALI"
                autoComplete="off"
                className="border-line bg-bg focus-visible:border-volt"
              />
            </div>

            {/* Density Preset */}
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted">Drone Density</span>
              <div className="grid grid-cols-3 gap-2">
                {DENSITY_OPTIONS.map((opt) => {
                  const active = density === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-cursor="cta"
                      onClick={() => setDensity(opt.id)}
                      aria-pressed={active}
                      className={`flex flex-col items-start rounded-sm border px-3 py-2 text-left transition-colors ${
                        active
                          ? "border-volt bg-volt/10 text-ink"
                          : "border-line bg-bg text-muted hover:border-ink/40 hover:text-ink"
                      }`}
                    >
                      <span className={`font-mono text-[11px] font-semibold ${active ? "text-volt" : ""}`}>
                        {opt.label}
                      </span>
                      <span className="font-mono text-[9px] text-muted">{opt.detail}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Intro Sequence */}
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted">Opening Sequence</span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "hacked", label: "Code Breach Intro" },
                    { id: "instant", label: "Instant Formation" },
                  ] as const
                ).map((mode) => {
                  const active = introMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      data-cursor="cta"
                      onClick={() => setIntroMode(mode.id)}
                      aria-pressed={active}
                      className={`rounded-sm border px-2.5 py-2 font-mono text-[11px] transition-colors ${
                        active
                          ? "border-volt bg-volt text-bg font-semibold"
                          : "border-line bg-bg text-muted hover:border-ink/40 hover:text-ink"
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Upload / Processing Progress Bar */}
            {isSubmitting ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-volt">
                  <span>Swarm converging...</span>
                  <span>{Math.round(uploadProgress)}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
                  <div
                    className="h-full bg-volt transition-all duration-200"
                    style={{ width: `${Math.max(4, Math.min(100, uploadProgress))}%` }}
                  />
                </div>
              </div>
            ) : null}

            {visibleError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-sm border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{visibleError}</span>
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting || !activeFile}
              data-cursor="cta"
              data-cursor-label="3D DRONE"
              className="w-full bg-volt text-bg font-semibold hover:bg-volt/90 disabled:opacity-45"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Launching 3D Swarm...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Launch Drone Show
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {isCropOpen && rawImageSrc ? (
        <ImageCropModal
          imageSrc={rawImageSrc}
          fileName={rawFileName}
          onCancel={() => setIsCropOpen(false)}
          onConfirm={handleCropConfirm}
        />
      ) : null}
    </>
  );
}
