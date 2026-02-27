import { X, Download, ChevronDown, ExternalLink, Info } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStudioStore } from '@/store/useStudioStore';
import { getCurrentProjectId, getProject, getRenderDownloadUrl, getRenderStatus, queueExport, saveProjectSpec, type ProjectRender, type RenderKind } from '@/lib/api';
import { toast } from 'sonner';
import { useEffect, useRef, useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

type ExportUiState =
  | { phase: 'idle' }
  | { phase: 'queued' | 'running'; kind: RenderKind; renderJobId: string }
  | { phase: 'done'; kind: RenderKind; renderJobId: string; outputUrl: string }
  | { phase: 'failed'; kind: RenderKind; renderJobId: string; error: string };

export function TopBar() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const spec = useStudioStore((s) => s.spec);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportState, setExportState] = useState<ExportUiState>({ phase: 'idle' });
  const [renderHistory, setRenderHistory] = useState<ProjectRender[]>([]);
  const projectId = searchParams.get('projectId') || getCurrentProjectId();
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!projectId) {
      setRenderHistory([]);
      return;
    }
    void refreshRenderHistory(projectId);
  }, [projectId]);

  const handleSave = async () => {
    if (!projectId) {
      toast.error('No project selected yet. Generate a creative first.');
      return;
    }
    setSaving(true);
    try {
      await saveProjectSpec(projectId, spec);
      toast.success('Project saved successfully!');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save project');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (kind: RenderKind) => {
    if (!projectId) {
      toast.error('No project selected yet. Generate a creative first.');
      return;
    }
    setExporting(true);
    try {
      const { renderJobId } = await queueExport(projectId, kind);
      setExportState({ phase: 'queued', kind, renderJobId });
      await refreshRenderHistory(projectId);
      toast.success(`${kind === 'preview' ? 'Preview' : 'Final'} export queued`);
      void pollRenderUntilComplete(renderJobId, kind);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const pollRenderUntilComplete = async (renderJobId: string, kind: RenderKind) => {
    const start = Date.now();
    const poll = async () => {
      try {
        const status = await getRenderStatus(renderJobId);
        if (status.status === 'queued' || status.status === 'running') {
          setExportState({ phase: status.status, kind, renderJobId });
          if ((Date.now() - start) % 10_000 < 2600 && projectId) {
            void refreshRenderHistory(projectId);
          }
          if (Date.now() - start > 5 * 60_000) {
            setExportState({ phase: 'failed', kind, renderJobId, error: 'Export timed out while waiting' });
            return;
          }
          pollTimerRef.current = window.setTimeout(() => { void poll(); }, 2500);
          return;
        }
        if (status.status === 'done' && status.outputUrl) {
          setExportState({ phase: 'done', kind, renderJobId, outputUrl: status.outputUrl });
          if (projectId) {
            void refreshRenderHistory(projectId);
          }
          toast.success(
            <div className="flex items-center gap-2">
              <span>{kind === 'preview' ? 'Preview' : 'Final'} export ready!</span>
              <button
                onClick={() => { navigator.clipboard.writeText(status.outputUrl!); toast.info('URL copied!'); }}
                className="text-xs underline"
              >
                Copy URL
              </button>
            </div>
          );
          return;
        }
        setExportState({ phase: 'failed', kind, renderJobId, error: status.error || 'Export failed' });
        if (projectId) {
          void refreshRenderHistory(projectId);
        }
        toast.error(status.error || 'Export failed');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to check render status';
        setExportState({ phase: 'failed', kind, renderJobId, error: message });
        toast.error(message);
      }
    };
    await poll();
  };

  const exportStatusLabel = (() => {
    if (exportState.phase === 'idle') return null;
    if (exportState.phase === 'queued') return `${exportState.kind === 'preview' ? 'Preview' : 'Final'} queued`;
    if (exportState.phase === 'running') return `${exportState.kind === 'preview' ? 'Preview' : 'Final'} rendering`;
    if (exportState.phase === 'done') return `${exportState.kind === 'preview' ? 'Preview' : 'Final'} ready`;
    return `${exportState.kind === 'preview' ? 'Preview' : 'Final'} failed`;
  })();

  const refreshRenderHistory = async (activeProjectId: string) => {
    try {
      const project = await getProject(activeProjectId);
      setRenderHistory(project.renders.slice(0, 8));
    } catch {
      // Keep UI usable even if history fetch fails.
    }
  };

  const downloadRender = (renderJobId: string) => {
    const url = getRenderDownloadUrl(renderJobId);
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="h-12 flex items-center justify-between px-2 md:px-4 border-b border-studio-border bg-studio-bg">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded bg-studio-accent flex items-center justify-center">
          <span className="text-xs font-bold text-white">V</span>
        </div>
        <span className="text-sm font-semibold text-studio-text hidden sm:inline">Studio</span>
      </div>

      <div className="flex items-center gap-1.5 md:gap-2">
        {exportStatusLabel ? (
          <div className="hidden md:flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-studio-border bg-studio-surface text-studio-text-muted">
            <span className={`inline-block w-1.5 h-1.5 rounded-full ${
              exportState.phase === 'done'
                ? 'bg-green-500'
                : exportState.phase === 'failed'
                  ? 'bg-red-500'
                  : 'bg-amber-500 animate-pulse'
            }`} />
            <span>{exportStatusLabel}</span>
            {exportState.phase === 'done' ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => downloadRender(exportState.renderJobId)}
                  className="inline-flex items-center gap-1 underline"
                >
                  Download
                </button>
                <button
                  onClick={() => window.open(exportState.outputUrl, '_blank', 'noopener,noreferrer')}
                  className="inline-flex items-center gap-1 underline"
                >
                  Open <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              disabled={exporting}
              className="px-2.5 md:px-4 py-1.5 text-xs rounded bg-studio-cta hover:bg-studio-cta-hover text-white font-medium border border-studio-cta transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{exporting ? 'Queueing export...' : 'Export Video'}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuLabel className="text-[10px] leading-4 text-studio-text-muted font-normal">
              Preview = quick check
              <br />
              Final = production quality
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={exporting} onClick={() => handleExport('preview')}>
              Export Preview (Fast)
            </DropdownMenuItem>
            <DropdownMenuItem disabled={exporting} onClick={() => handleExport('final')}>
              Export Final (HD)
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs">Recent renders</DropdownMenuLabel>
            {renderHistory.length === 0 ? (
              <div className="px-2 py-1.5 text-xs text-studio-text-muted">No renders yet</div>
            ) : (
              renderHistory.map((render) => (
                <DropdownMenuItem
                  key={render.id}
                  onClick={async () => {
                    if (render.status !== 'done') return;
                    try {
                      downloadRender(render.id);
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : 'Failed to download render');
                    }
                  }}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-xs">
                    {render.kind === 'preview' ? 'Preview' : 'Final'}
                  </span>
                  <span className={`text-[10px] ${
                    render.status === 'done'
                      ? 'text-green-500'
                      : render.status === 'failed'
                        ? 'text-red-500'
                        : 'text-amber-500'
                  }`}>
                    {render.status}
                  </span>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-2.5 md:px-4 py-1.5 text-xs rounded bg-studio-surface hover:bg-studio-surface-hover text-studio-text font-medium border border-studio-border transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Project'}
        </button>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label="Action info"
              className="p-1.5 rounded border border-studio-border bg-studio-surface hover:bg-studio-surface-hover text-studio-text-muted transition-colors"
            >
              <Info className="w-4 h-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="end" className="max-w-xs text-xs leading-5">
            <div>
              Save Project stores your latest timeline edits.
              <br />
              Export Preview (Fast) renders quickly for review.
              <br />
              Export Final (HD) renders the high-quality delivery file.
            </div>
          </TooltipContent>
        </Tooltip>
        <button
          onClick={() => navigate('/studio')}
          className="p-1.5 rounded hover:bg-studio-surface-hover text-studio-text-muted transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
