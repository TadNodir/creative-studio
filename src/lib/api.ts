import { ProjectSpec } from '@/types/projectSpec';

type GenerateUrlResponse = {
  projectId: string;
  spec: ProjectSpec;
};
type UrlPreflightResponse = {
  normalizedUrl: string;
  reachable: boolean;
  statusCode: number;
  contentType: string;
  finalUrl: string;
};

type GenerateBusinessResponse =
  | { projectId: string; spec: ProjectSpec; candidates?: never }
  | { candidates: Array<{ name: string; address: string; placeId: string }>; projectId?: never; spec?: never };
export type BusinessCandidate = { name: string; address: string; placeId: string };

type ProjectResponse = {
  projectId: string;
  spec: ProjectSpec;
  assets: Array<{
    id: string;
    projectId: string;
    type: string;
    source: string;
    mimeType: string;
    createdAt: string;
    originalUrl: string | null;
    url: string;
  }>;
  renders: Array<{
    id: string;
    projectId: string;
    kind: 'preview' | 'final';
    status: 'queued' | 'running' | 'done' | 'failed';
    outputAssetId: string | null;
    error?: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
};

type ExportResponse = { renderJobId: string };
export type RenderKind = 'preview' | 'final';
export type RenderStatusResponse = { status: 'queued' | 'running' | 'done' | 'failed'; outputUrl?: string; error?: string };
export type ProjectGenerationStatusResponse = {
  generationStatus: 'draft' | 'enriching' | 'ready' | 'ready_with_placeholders' | 'insufficient_assets' | 'failed';
  lastUpdatedAt: string;
  voiceReady?: boolean;
  imagesReady?: boolean;
  realImageCount?: number;
  placeholderCount?: number;
  selectedAssetIds?: string[];
  fallbackUsed?: boolean;
};
export type ProjectAsset = ProjectResponse['assets'][number];
export type ProjectRender = ProjectResponse['renders'][number];
export type RegenerateVoiceoverResponse = {
  ok: true;
  assetId: string;
  voiceId: string;
  scriptText: string;
  ttsAssetUrl?: string;
};

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  'https://vibeapi-production.up.railway.app'
).replace(/\/$/, '');

const PROJECT_ID_STORAGE_KEY = 'vibe-studio:last-project-id';

export function setCurrentProjectId(projectId: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PROJECT_ID_STORAGE_KEY, projectId);
}

export function getCurrentProjectId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(PROJECT_ID_STORAGE_KEY);
}

export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function isValidWebsiteUrl(raw: string): boolean {
  try {
    const normalized = normalizeUrlInput(raw);
    const parsed = new URL(normalized);
    if (!(parsed.protocol === 'http:' || parsed.protocol === 'https:')) return false;
    if (!parsed.hostname) return false;
    if (/\s/.test(parsed.hostname)) return false;
    // Keep input strict for public websites.
    if (!parsed.hostname.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

export async function preflightWebsiteUrl(url: string): Promise<UrlPreflightResponse> {
  return apiFetch<UrlPreflightResponse>('/api/url/preflight', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

export function canBypassUrlPreflight(error: unknown): boolean {
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    message.includes('timeout') ||
    message.includes('status 401') ||
    message.includes('status 403') ||
    message.includes('status 405') ||
    message.includes('status 429') ||
    message.includes('status 500') ||
    message.includes('status 502') ||
    message.includes('status 503') ||
    message.includes('status 504')
  );
}

export async function generateCreativeFromUrl(url: string): Promise<{ projectId: string; spec: ProjectSpec }> {
  const data = await apiFetch<GenerateUrlResponse>('/api/projects/generate/url', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
  setCurrentProjectId(data.projectId);
  return data;
}

export async function generateCreativeFromBusiness(query: string): Promise<{ projectId: string; spec: ProjectSpec }> {
  const initial = await generateBusinessCandidatesOrProject(query);
  if ('projectId' in initial) return initial;
  const firstCandidate = initial.candidates?.[0];
  if (!firstCandidate) throw new Error('No business candidates found');
  return generateCreativeFromBusinessPlaceId(firstCandidate.placeId);
}

export async function generateBusinessCandidatesOrProject(
  query: string,
): Promise<{ projectId: string; spec: ProjectSpec } | { candidates: BusinessCandidate[] }> {
  const initial = await apiFetch<GenerateBusinessResponse>('/api/projects/generate/business', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
  if ('projectId' in initial && initial.projectId && initial.spec) {
    setCurrentProjectId(initial.projectId);
    return { projectId: initial.projectId, spec: initial.spec };
  }
  return { candidates: initial.candidates ?? [] };
}

export async function generateCreativeFromBusinessPlaceId(placeId: string): Promise<{ projectId: string; spec: ProjectSpec }> {
  const resolved = await apiFetch<GenerateBusinessResponse>('/api/projects/generate/business', {
    method: 'POST',
    body: JSON.stringify({ placeId }),
  });

  if (!('projectId' in resolved) || !resolved.projectId || !resolved.spec) {
    throw new Error('Business generation did not return a project');
  }

  setCurrentProjectId(resolved.projectId);
  return { projectId: resolved.projectId, spec: resolved.spec };
}

export async function suggestBusinessCandidates(query: string): Promise<BusinessCandidate[]> {
  if (!query.trim()) return [];
  const data = await apiFetch<{ candidates: BusinessCandidate[] }>(
    `/api/places/suggest?query=${encodeURIComponent(query.trim())}`,
  );
  return data.candidates ?? [];
}

export async function getProject(projectId: string): Promise<ProjectResponse> {
  return apiFetch<ProjectResponse>(`/api/projects/${encodeURIComponent(projectId)}`);
}

export async function getProjectGenerationStatus(projectId: string): Promise<ProjectGenerationStatusResponse> {
  return apiFetch<ProjectGenerationStatusResponse>(`/api/projects/${encodeURIComponent(projectId)}/status`);
}

export async function uploadProjectAsset(
  projectId: string,
  file: File,
  type: 'logo' | 'image' | 'music',
): Promise<{ assetId: string; url: string }> {
  const form = new FormData();
  form.append('type', type);
  form.append('file', file);

  const response = await fetch(`${API_BASE_URL}/api/projects/${encodeURIComponent(projectId)}/assets/upload`, {
    method: 'POST',
    body: form,
  });
  if (!response.ok) {
    let message = `Upload failed (${response.status})`;
    try {
      const data = await response.json() as { message?: string; error?: string };
      message = data.message || data.error || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return response.json() as Promise<{ assetId: string; url: string }>;
}

export async function saveProjectSpec(projectId: string, spec: ProjectSpec): Promise<{ success: boolean }> {
  await apiFetch<{ ok: true }>(`/api/projects/${encodeURIComponent(projectId)}/spec`, {
    method: 'PUT',
    body: JSON.stringify({ spec }),
  });
  return { success: true };
}

export async function getStockMusicUrls(): Promise<Record<string, string>> {
  const res = await apiFetch<{ urls: Record<string, string> }>('/api/music/stock');
  return res.urls;
}

export async function queueExport(projectId: string, kind: RenderKind = 'preview'): Promise<ExportResponse> {
  return apiFetch<ExportResponse>(`/api/projects/${encodeURIComponent(projectId)}/export`, {
    method: 'POST',
    body: JSON.stringify({ kind }),
  });
}

export async function getRenderStatus(renderJobId: string): Promise<RenderStatusResponse> {
  return apiFetch<RenderStatusResponse>(`/api/renders/${encodeURIComponent(renderJobId)}`);
}

export function getRenderDownloadUrl(renderJobId: string): string {
  return `${API_BASE_URL}/api/renders/${encodeURIComponent(renderJobId)}/download`;
}

export async function regenerateProjectVoiceover(
  projectId: string,
  input: { scriptText?: string; voiceId?: string; generateScript?: boolean },
): Promise<RegenerateVoiceoverResponse> {
  return apiFetch<RegenerateVoiceoverResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/voiceover/regenerate`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export async function waitForRender(renderJobId: string, timeoutMs = 180_000): Promise<string> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const render = await getRenderStatus(renderJobId);
    if (render.status === 'done' && render.outputUrl) {
      return render.outputUrl;
    }
    if (render.status === 'failed') {
      throw new Error(render.error || 'Render failed');
    }
    await delay(2500);
  }

  throw new Error('Render timed out while waiting for completion');
}

export async function exportVideo(projectId: string, kind: RenderKind = 'preview'): Promise<string> {
  const { renderJobId } = await queueExport(projectId, kind);

  return waitForRender(renderJobId);
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json() as { message?: string; error?: string };
      message = data.message || data.error || message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
