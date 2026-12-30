import type {
  ApiErrorEnvelope,
  BgRemovalMode,
  DensityPreset,
  HealthInfo,
  IntroMode,
  SegmentPreviewResponse,
  ShowDetail,
  ShowListResponse,
  ShowUpdatePayload,
  TemplateId,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly field: string | null;

  constructor(status: number, code: string, message: string, field: string | null = null) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

async function parseError(res: Response): Promise<ApiClientError> {
  try {
    const body = (await res.json()) as Partial<ApiErrorEnvelope> & { detail?: string };
    if (body.error && typeof body.error.message === "string") {
      return new ApiClientError(
        res.status,
        body.error.code || "API_ERROR",
        body.error.message,
        body.error.field ?? null,
      );
    }
    if (typeof body.detail === "string") {
      return new ApiClientError(res.status, "VALIDATION_ERROR", body.detail);
    }
  } catch {
    // Non-JSON error body
  }
  return new ApiClientError(res.status, "HTTP_ERROR", `Request failed with status ${res.status}.`);
}

export async function fetchHealth(): Promise<HealthInfo> {
  const res = await fetch(`${API_BASE}/api/health`, { cache: "no-store" });
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as HealthInfo;
}

export async function listShows(limit = 24, offset = 0): Promise<ShowListResponse> {
  const res = await fetch(`${API_BASE}/api/shows?limit=${limit}&offset=${offset}`, {
    cache: "no-store",
  });
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as ShowListResponse;
}

export async function getShow(showId: string): Promise<ShowDetail> {
  const res = await fetch(`${API_BASE}/api/shows/${encodeURIComponent(showId)}`, {
    cache: "no-store",
  });
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as ShowDetail;
}

export async function previewSegmentation(params: {
  file: File;
  bgRemoval: BgRemovalMode;
  tightness: number;
  selectedPersonIds?: number[];
}): Promise<SegmentPreviewResponse> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("bg_removal", params.bgRemoval);
  form.append("tightness", params.tightness.toFixed(2));
  if (params.selectedPersonIds && params.selectedPersonIds.length > 0) {
    form.append("selected_person_ids", params.selectedPersonIds.join(","));
  }
  const res = await fetch(`${API_BASE}/api/vision/segment`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as SegmentPreviewResponse;
}

export async function createShow(params: {
  file: File;
  name: string;
  density: DensityPreset;
  introMode: IntroMode;
  templateId: TemplateId;
  bgRemoval: BgRemovalMode;
  tightness?: number;
  selectedPersonIds?: number[];
}): Promise<ShowDetail> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("name", params.name);
  form.append("density", params.density);
  form.append("intro_mode", params.introMode);
  form.append("template_id", params.templateId);
  form.append("bg_removal", params.bgRemoval);
  form.append("tightness", (params.tightness ?? 0.55).toFixed(2));
  if (params.selectedPersonIds && params.selectedPersonIds.length > 0) {
    form.append("selected_person_ids", params.selectedPersonIds.join(","));
  }

  const res = await fetch(`${API_BASE}/api/shows`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as ShowDetail;
}

export async function updateShow(showId: string, payload: ShowUpdatePayload): Promise<ShowDetail> {
  const res = await fetch(`${API_BASE}/api/shows/${encodeURIComponent(showId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as ShowDetail;
}

export async function deleteShow(showId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/shows/${encodeURIComponent(showId)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw await parseError(res);
}

export function resolveApiUrl(path: string): string {
  return `${API_BASE}${path}`;
}
