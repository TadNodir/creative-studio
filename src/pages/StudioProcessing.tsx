import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getProject, getProjectGenerationStatus, queueExport } from '@/lib/api';
import { useStudioStore } from '@/store/useStudioStore';
import { Loader2 } from 'lucide-react';

const STATUS_TEXTS = [
  'Fetching business information...',
  'Selecting best photos for your timeline...',
  'Generating professional script and voiceover...',
  'Preparing preview render in background...',
  'Applying brand details and layout polish...',
  'Finalizing your project...',
];

export default function StudioProcessing() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const setSpec = useStudioStore((s) => s.setSpec);
  const [status, setStatus] = useState('Preparing generation pipeline...');
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const hasStartedRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % STATUS_TEXTS.length);
    }, 2300);
    return () => window.clearInterval(timer);
  }, []);

  const rotatingText = useMemo(() => STATUS_TEXTS[messageIndex] || STATUS_TEXTS[0], [messageIndex]);

  useEffect(() => {
    if (!projectId) {
      navigate('/studio', { replace: true });
      return;
    }
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;
    setRunning(true);
    setError(null);

    const run = async () => {
      try {
        setStatus('Loading generated project...');
        const initial = await getProject(projectId);
        setSpec(initial.spec);

        setStatus('Queueing preview render...');
        queueExport(projectId, 'preview').catch(() => undefined);

        setStatus('Optimizing scenes, images, and voiceover...');
        const enrichStartedAt = Date.now();
        const enrichTimeoutMs = 120_000;
        let metStrictReady = false;
        let metFallbackReady = false;
        while (Date.now() - enrichStartedAt < enrichTimeoutMs) {
          const generation = await getProjectGenerationStatus(projectId);
          const voiceReady = generation.voiceReady ?? false;
          const imagesReady = generation.imagesReady ?? false;
          if (generation.generationStatus === 'ready' && voiceReady && imagesReady) {
            metStrictReady = true;
            break;
          }
          if (generation.generationStatus === 'ready_with_placeholders' && voiceReady && imagesReady) {
            metFallbackReady = true;
            break;
          }
          // URL sources can end as insufficient_assets when upstream image providers block/limit.
          // In this case we still continue to editor with the current timeline (including placeholders).
          if (generation.generationStatus === 'insufficient_assets' && voiceReady) {
            metFallbackReady = true;
            break;
          }
          await delay(1200);
        }

        if (!metStrictReady && !metFallbackReady) {
          throw new Error('Generation is taking longer than expected. Please retry in a moment.');
        }

        setStatus('Syncing final project state...');
        const refreshed = await getProject(projectId);
        setSpec(refreshed.spec);
        navigate(`/studio/editor?projectId=${encodeURIComponent(projectId)}`, { replace: true });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Generation failed');
      } finally {
        setRunning(false);
      }
    };

    void run();
  }, [navigate, projectId, retryNonce, setSpec]);

  return (
    <div className="dark min-h-screen bg-studio-bg flex items-center justify-center px-4">
      <div className="w-full max-w-2xl border border-studio-border rounded-2xl bg-studio-surface/40 p-8 md:p-10">
        <p className="text-xs font-bold tracking-[0.3em] uppercase text-studio-accent mb-4">TADNAR creative studio</p>
        <h1 className="text-2xl md:text-4xl font-bold text-studio-text mb-4">Building your creative...</h1>
        <p className="text-sm md:text-base text-studio-text-muted mb-6">{status}</p>
        <div className="flex items-center gap-3 mb-6">
          <Loader2 className="w-5 h-5 animate-spin text-studio-accent" />
          <span className="text-sm text-studio-text-muted">{rotatingText}</span>
        </div>

        {error ? (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4">
            <p className="text-sm text-red-300 mb-3">{error}</p>
            <button
              onClick={() => {
                hasStartedRef.current = false;
                setError(null);
                setRetryNonce((n) => n + 1);
              }}
              className="px-4 py-2 text-sm rounded bg-studio-accent hover:bg-studio-accent-hover text-white"
            >
              Retry
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
