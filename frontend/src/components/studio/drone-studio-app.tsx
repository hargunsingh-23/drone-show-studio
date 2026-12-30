"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Download, Layers, MonitorPlay } from "lucide-react";
import type { AttackPatternId } from "@/drone/formationMath";
import type {
  BgRemovalMode,
  DensityPreset,
  DetectedPerson,
  FormationViewMode,
  GenerationStage,
  IntroMode,
  ShowDetail,
  ShowSummary,
  TemplateDefinition,
  TemplateId,
} from "@/lib/types";
import {
  ApiClientError,
  createShow,
  deleteShow,
  fetchHealth,
  getShow,
  listShows,
  previewSegmentation,
  resolveApiUrl,
  updateShow,
} from "@/lib/api";
import { getTemplateById } from "@/lib/templates";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { Skeleton } from "@/components/ui/skeleton";
import { DsScatterHero } from "./DsScatterHero";
import { TemplateGallery3D } from "./TemplateGallery3D";
import { FormationCanvas } from "./FormationCanvas";
import { DroneVisionControls } from "./DroneVisionControls";
import { UploadStudio } from "./UploadStudio";
import { ShowGallery } from "./show-gallery";

gsap.registerPlugin(ScrollTrigger);

const PIPELINE_STEPS: ReadonlyArray<{
  index: string;
  title: string;
  description: string;
}> = [
  {
    index: "01",
    title: "Upload Direct",
    description: "Drop JPEG, PNG, WebP, HEIC, or AVIF up to 100 MB+. Skip cropping entirely or open the optional frame drawer.",
  },
  {
    index: "02",
    title: "Isolate Subject",
    description: "Connected-component filtering strips stray background islands under 1.5%, cleans halos, and preserves hairlines.",
  },
  {
    index: "03",
    title: "3D Swarm Build",
    description: "Watch real 3D quadcopters launch from pads, orbit in formation, and physically converge into target coordinates.",
  },
  {
    index: "04",
    title: "Export & Share",
    description: "Inspect Original, Mask, 3D Drones, or Live Show, then download PNG or standalone shareable HTML.",
  },
];

export function DroneStudioApp() {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const progressRef = React.useRef<HTMLDivElement | null>(null);

  const [maxUploadMb, setMaxUploadMb] = React.useState<number>(100);
  const [shows, setShows] = React.useState<ShowSummary[]>([]);
  const [activeShow, setActiveShow] = React.useState<ShowDetail | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = React.useState<TemplateId>("terminal_breach");
  const [isLoadingList, setIsLoadingList] = React.useState<boolean>(true);
  const [isLoadingActive, setIsLoadingActive] = React.useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = React.useState<number>(0);
  const [generationStage, setGenerationStage] = React.useState<GenerationStage>("ready");
  const [galleryError, setGalleryError] = React.useState<string | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const [bgRemoval, setBgRemoval] = React.useState<BgRemovalMode>("auto");
  const [tightness, setTightness] = React.useState<number>(0.55);
  const [activeFile, setActiveFile] = React.useState<File | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = React.useState<string | null>(null);
  const [maskPreviewUrl, setMaskPreviewUrl] = React.useState<string | null>(null);
  const [detectedPersons, setDetectedPersons] = React.useState<DetectedPerson[]>([]);
  const [selectedPersonIds, setSelectedPersonIds] = React.useState<number[]>([]);
  const [engineLabel, setEngineLabel] = React.useState<string | null>(null);
  const [droppedIslands, setDroppedIslands] = React.useState<number>(0);
  const [lowContrast, setLowContrast] = React.useState<boolean>(false);
  const [isPreviewLoading, setIsPreviewLoading] = React.useState<boolean>(false);
  const [stageMode, setStageMode] = React.useState<FormationViewMode>("swarm3d");
  const [showPngExport, setShowPngExport] = React.useState<boolean>(false);
  const [attackPattern, setAttackPattern] = React.useState<AttackPatternId>("pincer_strike");
  const [approachSpeed, setApproachSpeed] = React.useState<number>(1.0);
  const [scatterSpread, setScatterSpread] = React.useState<number>(1.0);
  const [impactHold, setImpactHold] = React.useState<number>(2.6);
  const [replayKey, setReplayKey] = React.useState<number>(0);

  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const updateLenis = (time: number): void => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(updateLenis);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(updateLenis);
      lenis.destroy();
    };
  }, []);

  const loadInitial = React.useCallback(async (): Promise<void> => {
    setIsLoadingList(true);
    setGalleryError(null);
    try {
      const [health, list] = await Promise.all([fetchHealth(), listShows(24, 0)]);
      setMaxUploadMb(health.max_upload_mb);
      setShows(list.items);
      const first = list.items[0];
      if (first) {
        const detail = await getShow(first.id);
        setActiveShow(detail);
        setSelectedTemplateId(detail.template_id);
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Unable to load formations.";
      setGalleryError(msg);
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  React.useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  React.useEffect(() => {
    if (!activeFile || activeFile.size > 20 * 1024 * 1024) {
      if (!activeFile) {
        setMaskPreviewUrl(null);
        setDetectedPersons([]);
        setSelectedPersonIds([]);
        setEngineLabel(null);
        setDroppedIslands(0);
        setLowContrast(false);
      }
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsPreviewLoading(true);
      try {
        const res = await previewSegmentation({
          file: activeFile,
          bgRemoval,
          tightness,
          selectedPersonIds: selectedPersonIds.length > 0 ? selectedPersonIds : undefined,
        });
        if (cancelled) return;
        setMaskPreviewUrl(res.mask_data_url);
        setEngineLabel(res.engine);
        setDroppedIslands(res.dropped_islands);
        setLowContrast(res.low_contrast);
        setDetectedPersons(res.persons);
        if (selectedPersonIds.length === 0 && res.persons.length > 1) {
          setSelectedPersonIds(res.persons.map((p) => p.id));
        }
      } catch {
        if (!cancelled) setEngineLabel("preview-fallback");
      } finally {
        if (!cancelled) setIsPreviewLoading(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeFile, bgRemoval, tightness, selectedPersonIds]);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      if (progressRef.current) {
        gsap.to(progressRef.current, {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
          },
        });
      }

      gsap.from(".pipeline-card", {
        y: 26,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: "#pipeline",
          start: "top 82%",
          once: true,
        },
      });

      gsap.from(".studio-reveal", {
        y: 24,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: "power2.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: "#studio",
          start: "top 82%",
          once: true,
        },
      });
    }, root);

    return () => ctx.revert();
  }, []);

  const handleTemplateSelect = (tpl: TemplateDefinition): void => {
    setSelectedTemplateId(tpl.id);
    setShowPngExport(false);
    setStageMode("swarm3d");
    document.getElementById("studio")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleTogglePerson = (id: number): void => {
    setSelectedPersonIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id].sort((a, b) => a - b);
    });
  };

  const handleSelectShow = async (showId: string): Promise<void> => {
    setIsLoadingActive(true);
    setGalleryError(null);
    try {
      const detail = await getShow(showId);
      setActiveShow(detail);
      setSelectedTemplateId(detail.template_id);
      setShowPngExport(false);
      setStageMode("formation");
      document.getElementById("studio")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      setGalleryError(err instanceof ApiClientError ? err.message : "Failed to load selected formation.");
    } finally {
      setIsLoadingActive(false);
    }
  };

  const handleCreateShow = async (params: {
    file: File;
    name: string;
    density: DensityPreset;
    introMode: IntroMode;
    templateId: TemplateId;
    bgRemoval: BgRemovalMode;
    tightness: number;
    selectedPersonIds: number[];
  }): Promise<void> => {
    setIsSubmitting(true);
    setUploadError(null);
    setShowPngExport(false);
    setStageMode("swarm3d");
    setGenerationStage("uploading");
    setUploadProgress(15);

    const t1 = window.setTimeout(() => {
      setGenerationStage("isolating");
      setUploadProgress(45);
    }, 320);
    const t2 = window.setTimeout(() => {
      setGenerationStage("sampling");
      setUploadProgress(75);
    }, 780);

    try {
      const created = await createShow(params);
      setGenerationStage("locking");
      setUploadProgress(94);
      setActiveShow(created);
      setSelectedTemplateId(created.template_id);
      const list = await listShows(24, 0);
      setShows(list.items);
      window.setTimeout(() => {
        setGenerationStage("ready");
        setUploadProgress(100);
        setStageMode("formation");
      }, 420);
    } catch (err) {
      setGenerationStage("ready");
      setUploadProgress(0);
      setUploadError(err instanceof ApiClientError ? err.message : "Upload failed. Please try again.");
    } finally {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      setIsSubmitting(false);
    }
  };

  const handleRenameShow = async (showId: string, nextName: string): Promise<void> => {
    try {
      const updated = await updateShow(showId, { name: nextName });
      setShows((prev) => prev.map((item) => (item.id === showId ? updated : item)));
      if (activeShow?.id === showId) setActiveShow(updated);
    } catch (err) {
      setGalleryError(err instanceof ApiClientError ? err.message : "Failed to update name.");
    }
  };

  const handleDeleteShow = async (showId: string): Promise<void> => {
    try {
      await deleteShow(showId);
      const remaining = shows.filter((item) => item.id !== showId);
      setShows(remaining);
      if (activeShow?.id === showId) {
        if (remaining[0]) {
          const next = await getShow(remaining[0].id);
          setActiveShow(next);
          setSelectedTemplateId(next.template_id);
        } else {
          setActiveShow(null);
        }
      }
    } catch (err) {
      setGalleryError(err instanceof ApiClientError ? err.message : "Failed to delete formation.");
    }
  };

  const activeTemplate = getTemplateById(selectedTemplateId);
  const liveStageSrc = maskPreviewUrl || activeShow?.cutout_data_url || null;

  return (
    <div ref={rootRef} className="min-h-screen bg-bg text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a
            href="#top"
            data-cursor="cta"
            className="flex items-center gap-2.5 font-mono text-xs font-semibold tracking-[0.2em] text-ink"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-sm border border-volt bg-volt/10 font-display text-[11px] font-extrabold text-volt">
              DS
            </span>
            <span>DRONE//STUDIO</span>
          </a>
          <nav className="hidden items-center gap-6 font-mono text-[11px] uppercase tracking-[0.18em] text-muted sm:flex">
            <a href="#templates" data-cursor="cta" className="transition-colors hover:text-volt">
              3D Templates
            </a>
            <a href="#pipeline" data-cursor="cta" className="transition-colors hover:text-volt">
              Pipeline
            </a>
            <a href="#studio" data-cursor="cta" className="transition-colors hover:text-volt">
              Studio
            </a>
            <a href="#archive" data-cursor="cta" className="transition-colors hover:text-volt">
              Archive
            </a>
          </nav>
          <a href="#studio" data-cursor="cta" data-cursor-label="UPLOAD">
            <Button size="sm" className="bg-volt text-bg font-semibold hover:bg-volt/90">
              Launch Studio
            </Button>
          </a>
        </div>
        <div ref={progressRef} className="h-[2px] w-full origin-left scale-x-0 bg-volt" aria-hidden="true" />
      </header>

      <main>
        <DsScatterHero />

        <section id="templates" className="border-b border-line py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-volt">01 // 3D Choreography</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-[-0.03em] text-ink sm:text-5xl">
                  12 Live Drone Templates
                </h2>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-muted">
                Hover any card to watch live 3D quadcopters assemble Diwali diya, Holi burst, Tiranga chakra, Sankranti kite, Eid lantern, birthdays, or monochrome portraits.
              </p>
            </div>
            <TemplateGallery3D
              selectedId={selectedTemplateId}
              selectedAttackPattern={attackPattern}
              onSelect={handleTemplateSelect}
              onSelectAttack={(pattern, baseTpl) => {
                setAttackPattern(pattern);
                setSelectedTemplateId(baseTpl);
                setShowPngExport(false);
                setStageMode("swarm3d");
                setReplayKey((k) => k + 1);
                document.getElementById("studio")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            />
          </div>
        </section>

        <section id="pipeline" className="border-b border-line py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-coral">02 // Architecture</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-[-0.03em] text-ink sm:text-5xl">
                  High-Limit. Zero Friction.
                </h2>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-muted">
                Direct upload bypass up to {maxUploadMb} MB, strictly optional cropping, edge-aware subject masking, and live 3D drone swarm telemetry.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PIPELINE_STEPS.map((step) => (
                <Card key={step.index} className="pipeline-card flex flex-col justify-between border-line bg-surface p-5 transition-colors hover:border-volt/50">
                  <div>
                    <div className="mb-6 flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-volt">{step.index}</span>
                      <Layers className="h-4 w-4 text-muted" />
                    </div>
                    <h3 className="font-display text-lg font-bold uppercase tracking-tight text-ink">{step.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{step.description}</p>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="studio" className="border-b border-line py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-volt">
                  03 // Studio · {activeTemplate.name}
                </p>
                <h2 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-[-0.03em] text-ink sm:text-5xl">
                  Upload & Fly
                </h2>
              </div>
              {activeShow && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    data-cursor="cta"
                    variant={showPngExport ? "secondary" : "primary"}
                    className={!showPngExport ? "bg-volt text-bg font-semibold hover:bg-volt/90" : ""}
                    onClick={() => setShowPngExport(false)}
                  >
                    Interactive Stage
                  </Button>
                  <Button
                    size="sm"
                    data-cursor="cta"
                    variant={showPngExport ? "primary" : "secondary"}
                    className={showPngExport ? "bg-volt text-bg font-semibold hover:bg-volt/90" : ""}
                    onClick={() => setShowPngExport(true)}
                  >
                    Rendered PNG
                  </Button>
                  <a href={resolveApiUrl(activeShow.download_html_url)} data-cursor="cta" data-cursor-label="SAVE">
                    <Button size="sm" variant="secondary">
                      <Download className="h-3.5 w-3.5" />
                      Share HTML
                    </Button>
                  </a>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="studio-reveal lg:col-span-5">
                <UploadStudio
                  maxUploadMb={maxUploadMb}
                  selectedTemplateId={selectedTemplateId}
                  bgRemoval={bgRemoval}
                  tightness={tightness}
                  selectedPersonIds={selectedPersonIds}
                  isSubmitting={isSubmitting}
                  uploadProgress={uploadProgress}
                  errorMessage={uploadError}
                  onClearError={() => setUploadError(null)}
                  onCroppedFileChange={(file, dataUrl) => {
                    setActiveFile(file);
                    setOriginalPreviewUrl(dataUrl);
                    setSelectedPersonIds([]);
                    if (file) setStageMode("mask");
                  }}
                  onSubmit={handleCreateShow}
                />
              </div>

              <div className="studio-reveal flex flex-col gap-3 lg:col-span-7">
                <DroneVisionControls
                  bgRemoval={bgRemoval}
                  onBgRemovalChange={setBgRemoval}
                  tightness={tightness}
                  onTightnessChange={setTightness}
                  viewMode={stageMode}
                  onViewModeChange={(mode) => {
                    setShowPngExport(false);
                    setStageMode(mode);
                  }}
                  persons={detectedPersons}
                  selectedPersonIds={selectedPersonIds}
                  onTogglePerson={handleTogglePerson}
                  attackPattern={attackPattern}
                  onAttackPatternChange={(p) => {
                    setAttackPattern(p);
                    setReplayKey((k) => k + 1);
                  }}
                  approachSpeed={approachSpeed}
                  onApproachSpeedChange={setApproachSpeed}
                  scatterSpread={scatterSpread}
                  onScatterSpreadChange={setScatterSpread}
                  impactHold={impactHold}
                  onImpactHoldChange={setImpactHold}
                  onReplayStrike={() => setReplayKey((k) => k + 1)}
                  engineLabel={engineLabel}
                  droppedIslands={droppedIslands}
                  lowContrast={lowContrast}
                  isPreviewLoading={isPreviewLoading}
                />

                <Card className="relative flex flex-1 min-h-[460px] flex-col overflow-hidden border-line bg-surface">
                  <ErrorBoundary label="Live formation viewer error">
                    {isLoadingActive ? (
                      <Skeleton className="h-full min-h-[460px] w-full rounded-none border-0" />
                    ) : !liveStageSrc && stageMode !== "swarm3d" ? (
                      <div className="flex h-full min-h-[460px] flex-col items-center justify-center p-8 text-center">
                        <MonitorPlay className="mb-3 h-7 w-7 text-volt" />
                        <p className="font-display text-lg font-bold uppercase text-ink">Stage Standby</p>
                        <p className="mt-1 max-w-xs text-xs text-muted">
                          Drop a photo on the left or switch to 3D Drones to preview {activeTemplate.name}.
                        </p>
                      </div>
                    ) : showPngExport && activeShow ? (
                      <div className="flex h-full min-h-[460px] flex-col justify-between bg-bg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolveApiUrl(activeShow.image_url)}
                          alt={activeShow.title}
                          className="my-auto max-h-[500px] w-full object-contain"
                        />
                        <div className="flex items-center justify-between border-t border-line bg-surface px-4 py-2.5">
                          <span className="font-mono text-[11px] uppercase text-muted">
                            {activeShow.drone_count.toLocaleString()} dots · {activeShow.width}×{activeShow.height}
                          </span>
                          <a
                            href={resolveApiUrl(activeShow.image_url)}
                            download={`${activeShow.id}-drone-preview.png`}
                            data-cursor="cta"
                          >
                            <Button size="sm" className="bg-volt text-bg font-semibold hover:bg-volt/90">
                              <Download className="h-3.5 w-3.5" />
                              Download PNG
                            </Button>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <FormationCanvas
                        src={liveStageSrc ?? ""}
                        originalCropSrc={originalPreviewUrl}
                        maskPreviewSrc={maskPreviewUrl}
                        viewMode={stageMode}
                        generationStage={generationStage}
                        attackPattern={attackPattern}
                        approachSpeed={approachSpeed}
                        scatterSpread={scatterSpread}
                        impactHold={impactHold}
                        replayKey={replayKey}
                        name={activeShow?.name ?? ""}
                        density={activeShow?.density ?? "balanced"}
                        introMode={activeShow?.intro_mode ?? "hacked"}
                        templateId={selectedTemplateId}
                        sequenceEnabled={activeShow?.sequence_enabled ?? false}
                        className="relative h-full min-h-[460px] w-full"
                      />
                    )}
                  </ErrorBoundary>
                </Card>
              </div>
            </div>
          </div>
        </section>

        <section id="archive" className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 flex items-end justify-between border-b border-line pb-5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">04 // Archive</p>
                <h2 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-[-0.03em] text-ink sm:text-4xl">
                  Saved Formations
                </h2>
              </div>
              <span className="font-mono text-xs text-volt">{shows.length} total</span>
            </div>

            <ErrorBoundary label="Archive failed to render">
              <ShowGallery
                items={shows}
                activeId={activeShow?.id ?? null}
                isLoading={isLoadingList}
                errorMessage={galleryError}
                onSelect={(id) => void handleSelectShow(id)}
                onRename={handleRenameShow}
                onDelete={handleDeleteShow}
              />
            </ErrorBoundary>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 font-mono text-[11px] text-muted sm:flex-row sm:items-center sm:px-6">
          <span className="text-ink">DS // DRONE STUDIO V2</span>
          <span>High-limit uploads up to {maxUploadMb} MB · Optional Crop · Live 3D Quadcopter Engine</span>
        </div>
      </footer>
    </div>
  );
}
