import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { generateCreativeFromBusinessPlaceId, generateCreativeFromUrl, getProject, getProjectGenerationStatus, queueExport } from '@/lib/api';
import { useStudioStore } from '@/store/useStudioStore';
import { Loader2, ChevronLeft, ChevronRight } from 'lucide-react';

const STATUS_TEXTS = [
  'Fetching business information...',
  'Selecting best photos for your timeline...',
  'Generating professional script and voiceover...',
  'Preparing preview render in background...',
  'Applying brand details and layout polish...',
  'Finalizing your project...',
];

const TUTORIAL_STEPS = [
  {
    src: '/Part1.mp4',
    label: 'Step 1',
    title: 'Generate Your Video',
    description: 'Enter your business URL or name and let the studio scrape your content, pick photos, and draft a voiceover script automatically.',
  },
  {
    src: '/Part2.mp4',
    label: 'Step 2',
    title: 'Edit & Export',
    description: 'Customise scenes, swap images, tweak the voiceover script, adjust branding colours, and export your finished video in one click.',
  },
];

// Auto-advance interval in ms — long enough to watch a GIF loop once
const SLIDE_INTERVAL_MS = 10_000;

export default function StudioProcessing() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const pendingUrl = searchParams.get('url');
  const pendingPlaceId = searchParams.get('placeId');
  const setSpec = useStudioStore((s) => s.setSpec);

  const [status, setStatus] = useState('Preparing generation pipeline...');
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const hasStartedRef = useRef(false);

  // Tutorial carousel state
  const [slideIndex, setSlideIndex] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState<Set<number>>(new Set([0]));
  const slideTimerRef = useRef<number | null>(null);

  const totalSlides = TUTORIAL_STEPS.length;

  const goTo = (idx: number) => {
    const next = (idx + totalSlides) % totalSlides;
    setSlideIndex(next);
    setLoadedSlides((prev) => new Set([...prev, next]));
    resetSlideTimer(next);
  };

  const resetSlideTimer = (currentIdx: number) => {
    if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
    slideTimerRef.current = window.setTimeout(() => {
      const next = (currentIdx + 1) % totalSlides;
      setSlideIndex(next);
      setLoadedSlides((prev) => new Set([...prev, next]));
      resetSlideTimer(next);
    }, SLIDE_INTERVAL_MS);
  };

  useEffect(() => {
    resetSlideTimer(0);
    return () => {
      if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rotating status messages
  useEffect(() => {
    const timer = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % STATUS_TEXTS.length);
    }, 2300);
    return () => window.clearInterval(timer);
  }, []);

  const rotatingText = useMemo(() => STATUS_TEXTS[messageIndex] || STATUS_TEXTS[0], [messageIndex]);

  // Generation polling
  useEffect(() => {
    if (!projectId && !pendingUrl && !pendingPlaceId) {
      navigate('/studio', { replace: true });
      return;
    }
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;
    setRunning(true);
    setError(null);

    const run = async () => {
      try {
        // ── Phase 1: resolve projectId if we arrived via immediate navigation ──
        let resolvedProjectId = projectId;

        if (!resolvedProjectId && pendingUrl) {
          setStatus('Connecting to your website...');
          const result = await generateCreativeFromUrl(pendingUrl);
          setSpec(result.spec);
          resolvedProjectId = result.projectId;
          // Replace URL so a page refresh re-polls instead of re-generating.
          navigate(`/studio/processing?projectId=${encodeURIComponent(resolvedProjectId)}`, { replace: true });
        } else if (!resolvedProjectId && pendingPlaceId) {
          setStatus('Looking up business details...');
          const result = await generateCreativeFromBusinessPlaceId(pendingPlaceId);
          setSpec(result.spec);
          resolvedProjectId = result.projectId;
          navigate(`/studio/processing?projectId=${encodeURIComponent(resolvedProjectId)}`, { replace: true });
        }

        if (!resolvedProjectId) throw new Error('No project ID resolved');

        // ── Phase 2: load initial spec & kick off preview render ──
        setStatus('Loading generated project...');
        const initial = await getProject(resolvedProjectId);
        setSpec(initial.spec);

        setStatus('Queueing preview render...');
        queueExport(resolvedProjectId, 'preview').catch(() => undefined);

        // ── Phase 3: poll until enrichment + voice are ready ──
        setStatus('Optimising scenes, images, and voiceover...');
        const enrichStartedAt = Date.now();
        const enrichTimeoutMs = 120_000;
        let metStrictReady = false;
        let metFallbackReady = false;
        while (Date.now() - enrichStartedAt < enrichTimeoutMs) {
          const generation = await getProjectGenerationStatus(resolvedProjectId);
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
        const refreshed = await getProject(resolvedProjectId);
        setSpec(refreshed.spec);
        navigate(`/studio/editor?projectId=${encodeURIComponent(resolvedProjectId)}`, { replace: true });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Generation failed');
      } finally {
        setRunning(false);
      }
    };

    void run();
  }, [navigate, projectId, pendingUrl, pendingPlaceId, retryNonce, setSpec]);

  const currentStep = TUTORIAL_STEPS[slideIndex]!;

  return (
    <div className="dark min-h-screen bg-studio-bg flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl flex flex-col gap-6">

        {/* Header status card */}
        <div className="border border-studio-border rounded-2xl bg-studio-surface/40 px-6 py-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1 min-w-0">
            <img src="/logo.svg" alt="tADnar Creative Studio" className="h-8 mb-2" />
            <h1 className="text-xl md:text-2xl font-bold text-studio-text truncate">Building your creative...</h1>
            <p className="text-sm text-studio-text-muted mt-0.5 truncate">{status}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Loader2 className="w-4 h-4 animate-spin text-studio-accent" />
            <span className="text-sm text-studio-text-muted">{rotatingText}</span>
          </div>
        </div>

        {/* Tutorial GIF carousel */}
        <div className="border border-studio-border rounded-2xl bg-studio-surface/40 overflow-hidden">
          {/* Section label */}
          <div className="px-6 pt-5 pb-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold tracking-[0.25em] uppercase text-studio-accent">While you wait</p>
              <h2 className="text-base font-semibold text-studio-text mt-0.5">How to use the platform</h2>
            </div>
            {/* Dot indicators */}
            <div className="flex items-center gap-2">
              {TUTORIAL_STEPS.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i)}
                  aria-label={`Go to step ${i + 1}`}
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${
                    i === slideIndex
                      ? 'bg-studio-accent w-5'
                      : 'bg-studio-border hover:bg-studio-text-muted'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Video display */}
          <div className="relative mx-6 mb-3 rounded-xl overflow-hidden bg-black aspect-video">
            {TUTORIAL_STEPS.map((step, i) => (
              <div
                key={i}
                className={`absolute inset-0 transition-opacity duration-500 ${
                  i === slideIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                {loadedSlides.has(i) && (
                  <video
                    src={step.src}
                    className="w-full h-full object-contain"
                    autoPlay
                    loop
                    muted
                    playsInline
                  />
                )}
              </div>
            ))}

            {/* Prev / Next arrows */}
            <button
              onClick={() => goTo(slideIndex - 1)}
              aria-label="Previous step"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 hover:bg-black/70 text-white transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={() => goTo(slideIndex + 1)}
              aria-label="Next step"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 hover:bg-black/70 text-white transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Step badge */}
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-studio-accent/90 text-white text-xs font-semibold">
              {currentStep.label} of {totalSlides}
            </div>
          </div>

          {/* Caption */}
          <div className="px-6 pb-5">
            <p className="text-sm font-semibold text-studio-text">{currentStep.title}</p>
            <p className="text-xs text-studio-text-muted mt-1 leading-relaxed">{currentStep.description}</p>
          </div>
        </div>

        {/* Error card */}
        {error ? (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-5 py-4 flex items-start gap-4">
            <div className="flex-1">
              <p className="text-sm text-red-300">{error}</p>
            </div>
            <button
              onClick={() => {
                hasStartedRef.current = false;
                setError(null);
                setRetryNonce((n) => n + 1);
              }}
              className="shrink-0 px-4 py-1.5 text-sm rounded bg-studio-accent hover:bg-studio-accent-hover text-white"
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
