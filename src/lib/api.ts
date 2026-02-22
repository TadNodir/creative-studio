import { ProjectSpec } from '@/types/projectSpec';
import { createMockSpec } from '@/store/useStudioStore';

const delay = (ms: number) => new Promise(r => setTimeout(r, ms));

export async function generateCreativeFromUrl(url: string): Promise<ProjectSpec> {
  await delay(1200);
  return createMockSpec(url);
}

export async function generateCreativeFromBusiness(query: string): Promise<ProjectSpec> {
  await delay(1200);
  return createMockSpec(query);
}

export async function saveProjectSpec(_projectId: string, _spec: ProjectSpec): Promise<{ success: boolean }> {
  await delay(600);
  return { success: true };
}

export async function exportVideo(_projectId: string): Promise<string> {
  await delay(800);
  return 'https://example.com/export.mp4';
}
