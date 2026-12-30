export type DensityPreset = "minimal" | "balanced" | "high";
export type IntroMode = "hacked" | "instant";
export type BgRemovalMode = "off" | "auto" | "strong";
export type TemplateCategory = "all" | "attack-lockon" | "signature" | "festival" | "celebration" | "event";

export type TemplateId =
  | "terminal_breach"
  | "classic_fireworks"
  | "diwali_lights"
  | "holi_rangotsav"
  | "tiranga_pride"
  | "pongal_kite"
  | "eid_lantern"
  | "navratri_garba"
  | "lohri_bonfire"
  | "birthday_spark"
  | "anniversary_rings"
  | "blueprint_minimal";

export interface TemplateDefinition {
  id: TemplateId;
  name: string;
  shortLabel: string;
  category: Exclude<TemplateCategory, "all">;
  description: string;
  swatches: readonly [string, string, string];
  defaultIntro: IntroMode;
  tag: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  field?: string | null;
}

export interface ApiErrorEnvelope {
  error: ApiErrorDetail;
}

export interface HealthInfo {
  status: "ok";
  storage_backend: "postgresql" | "json";
  max_upload_mb: number;
  total_shows: number;
}

export interface ShowSummary {
  id: string;
  title: string;
  name: string;
  density: DensityPreset;
  intro_mode: IntroMode;
  template_id: TemplateId;
  bg_removal: BgRemovalMode;
  drone_count: number;
  width: number;
  height: number;
  is_group: boolean;
  sequence_enabled: boolean;
  source_sha256: string;
  image_url: string;
  source_url: string;
  download_html_url: string;
  file_size_bytes: number;
  created_at: string;
}

export interface ShowDetail extends ShowSummary {
  cutout_data_url: string;
}

export interface ShowListResponse {
  items: ShowSummary[];
  total: number;
}

export interface ShowUpdatePayload {
  name?: string;
  density?: DensityPreset;
  intro_mode?: IntroMode;
  template_id?: TemplateId;
}

export interface DetectedPerson {
  id: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  area_ratio: number;
}

export interface SegmentPreviewResponse {
  mask_data_url: string;
  engine: string;
  foreground_ratio: number;
  dropped_islands: number;
  low_contrast: boolean;
  width: number;
  height: number;
  persons: DetectedPerson[];
}

export interface SignedUploadResponse {
  upload_id: string;
  mode: "gcs_signed" | "local_direct";
  upload_url: string;
  object_path: string;
  expires_in_seconds: number;
  max_upload_bytes: number;
  required_headers: Record<string, string>;
}

export type GenerationStage = "idle" | "uploading" | "isolating" | "sampling" | "locking" | "ready";
export type FormationViewMode = "crop" | "mask" | "formation" | "swarm3d";
