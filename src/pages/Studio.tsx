import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BusinessCandidate,
  generateBusinessCandidatesOrProject,
  isValidWebsiteUrl,
  normalizeUrlInput,
  suggestBusinessCandidates,
} from '@/lib/api';
import { useStudioStore } from '@/store/useStudioStore';
import { ProjectSpec } from '@/types/projectSpec';
import { toast } from 'sonner';
import { ArrowRight, Loader2, Zap, Sliders, TvMinimalPlay } from 'lucide-react';

const FEATURES = [
  { icon: Zap,            label: 'Ad-ready in under 60 seconds' },
  { icon: TvMinimalPlay,  label: 'Broadcast-quality output' },
  { icon: Sliders,        label: 'Fully customisable — free' },
];

const StudioPage = () => {
  const navigate = useNavigate();
  const setSpec = useStudioStore((s) => s.setSpec);
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [businessCandidates, setBusinessCandidates] = useState<BusinessCandidate[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const urlInput = value.trim();
  const isUrlInput = urlInput.length > 0 && isValidWebsiteUrl(urlInput);
  const generateDisabled = loading || value.trim().length === 0;

  const completeGeneratedProject = (result: { projectId: string; spec: ProjectSpec }) => {
    setSpec(result.spec);
    navigate(`/studio/processing?projectId=${encodeURIComponent(result.projectId)}`);
    toast.success('Creative generated. Processing started...');
  };

  useEffect(() => {
    if (loading) {
      setBusinessCandidates([]);
      setSuggesting(false);
      return;
    }
    const query = value.trim();
    if (query.length < 2 || isValidWebsiteUrl(query)) {
      setBusinessCandidates([]);
      setSelectedPlaceId(null);
      setSuggesting(false);
      return;
    }

    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      try {
        setSuggesting(true);
        const candidates = await suggestBusinessCandidates(query);
        if (!cancelled) setBusinessCandidates(candidates);
      } catch {
        if (!cancelled) setBusinessCandidates([]);
      } finally {
        if (!cancelled) setSuggesting(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [value, loading]);

  const handleGenerate = async () => {
    if (!value.trim()) { toast.error('Please enter a value'); return; }

    if (isValidWebsiteUrl(value)) {
      // Navigate immediately — the processing page owns the API call for URL inputs.
      // This hides the 2-5 s server response behind the processing page's existing
      // spinner and rotating messages instead of blocking the landing page.
      const normalized = normalizeUrlInput(value);
      setBusinessCandidates([]);
      setSelectedPlaceId(null);
      navigate(`/studio/processing?url=${encodeURIComponent(normalized)}`);
      return;
    }

    setLoading(true);
    try {
      if (selectedPlaceId) {
        // placeId already resolved — navigate immediately, processing page calls the API.
        const id = selectedPlaceId;
        setBusinessCandidates([]);
        setSelectedPlaceId(null);
        navigate(`/studio/processing?placeId=${encodeURIComponent(id)}`);
      } else {
        // Business query: must await to know whether we get candidates or a direct project.
        const result = await generateBusinessCandidatesOrProject(value);
        if ('projectId' in result) {
          setBusinessCandidates([]);
          setSelectedPlaceId(null);
          completeGeneratedProject(result);
        } else {
          setBusinessCandidates(result.candidates);
          if (result.candidates.length === 0) {
            toast.error('No candidates found. Try a more specific business query.');
          } else {
            toast.info('Select a business match below');
          }
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to generate creative');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCandidate = (candidate: BusinessCandidate) => {
    // Navigate immediately — processing page resolves the placeId.
    setValue(candidate.name);
    setBusinessCandidates([]);
    setSuggesting(false);
    navigate(`/studio/processing?placeId=${encodeURIComponent(candidate.placeId)}`);
  };

  return (
    <div className="dark min-h-screen bg-studio-bg flex flex-col items-center justify-center px-4 overflow-hidden relative">

      {/* Animated background blobs */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full opacity-20 blur-3xl animate-blob-a"
        style={{ background: 'radial-gradient(circle, hsl(263 80% 60%), transparent 70%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full opacity-15 blur-3xl animate-blob-b"
        style={{ background: 'radial-gradient(circle, hsl(220 80% 55%), transparent 70%)' }}
      />

      {/* Logo */}
      <div className="animate-fade-up delay-75 mb-8">
        <img src="/logo.svg" alt="tADnar Creative Studio" className="h-9" />
      </div>

      {/* Eyebrow */}
      <p className="animate-fade-up delay-150 text-[11px] font-bold tracking-[0.3em] uppercase text-studio-accent mb-5">
        Ad generation, reimagined
      </p>

      {/* Pulsing glow bar */}
      <div className="animate-glow-pulse w-32 h-[3px] bg-studio-accent rounded-full mb-8" />

      {/* Headline */}
      <h1 className="animate-fade-up delay-250 text-4xl sm:text-5xl md:text-[68px] font-extrabold text-studio-text text-center leading-[1.08] tracking-tight mb-4 max-w-3xl">
        Turn any business<br />
        <span className="text-studio-text-muted font-bold">into a broadcast ad.</span>
      </h1>

      {/* Subline */}
      <p className="animate-fade-up delay-350 text-sm sm:text-base text-studio-text-muted text-center mb-10 max-w-md leading-relaxed">
        Paste your website URL or business name. We scrape your brand, select the visuals,
        write the voiceover, and deliver a polished video — ready to air.
      </p>

      {/* Search input */}
      <div className="animate-fade-up delay-450 relative w-full max-w-xl mb-5 z-10">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSelectedPlaceId(null);
          }}
          onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
          placeholder="yourwebsite.com or business name"
          className="w-full h-14 pl-5 pr-14 rounded-xl bg-white text-gray-900 text-sm placeholder:text-gray-400 shadow-xl border-0 focus:outline-none focus:ring-2 focus:ring-studio-accent"
        />
        <button
          onClick={handleGenerate}
          disabled={generateDisabled}
          aria-label="Generate"
          className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-studio-accent hover:bg-studio-accent-hover disabled:opacity-40 flex items-center justify-center transition-colors"
        >
          {loading
            ? <Loader2 className="w-4 h-4 text-white animate-spin" />
            : <ArrowRight className="w-4 h-4 text-white" />
          }
        </button>

        {!isUrlInput && urlInput.length > 0 && /\.(com|net|org|io|co|de|ai|app|dev|shop|store)(\/|$)/i.test(urlInput) && (
          <p className="mt-2 text-xs text-studio-text-muted">Tip: use the full URL like `https://example.com` to switch to website mode.</p>
        )}

        {/* Suggestions dropdown */}
        {!isUrlInput && (suggesting || businessCandidates.length > 0) && (
          <div className="absolute top-[calc(100%+8px)] left-0 right-0 z-50 rounded-xl border border-studio-border bg-studio-bg shadow-2xl max-h-64 overflow-y-auto">
            <div className="px-3 py-2 text-[11px] uppercase tracking-[0.15em] text-studio-text-dim border-b border-studio-border">
              {suggesting ? 'Searching places...' : `${businessCandidates.length} suggestion${businessCandidates.length === 1 ? '' : 's'}`}
            </div>
            {businessCandidates.map((candidate, idx) => (
              <button
                key={`${candidate.placeId || 'candidate'}-${idx}`}
                onClick={() => handleSelectCandidate(candidate)}
                disabled={loading}
                className={`w-full text-left px-3 py-2 transition-colors disabled:opacity-50 ${
                  selectedPlaceId === candidate.placeId
                    ? 'bg-studio-surface-active border-l-2 border-studio-accent'
                    : 'hover:bg-studio-surface'
                }`}
              >
                <div className="text-sm font-medium text-studio-text">{candidate.name || 'Unknown place'}</div>
                <div className="text-xs text-studio-text-muted">{candidate.address || 'No address'}</div>
              </button>
            ))}
            {!suggesting && businessCandidates.length === 0 && (
              <div className="px-3 py-3 text-xs text-studio-text-muted">No matches yet. Keep typing.</div>
            )}
          </div>
        )}
      </div>

      {/* Main CTA button */}
      <div className="animate-fade-up delay-550 mb-12">
        <button
          onClick={handleGenerate}
          disabled={generateDisabled}
          className="btn-shimmer px-10 py-3.5 rounded-xl text-white font-semibold text-sm shadow-lg disabled:opacity-40 flex items-center gap-2 transition-opacity"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Generate my ad
          {!loading && <ArrowRight className="w-4 h-4" />}
        </button>
        {!isUrlInput && selectedPlaceId && (
          <p className="text-xs text-studio-text-muted mt-3 text-center">Generating from selected business…</p>
        )}
      </div>

      {/* Feature badges */}
      <div className="flex flex-wrap justify-center gap-4 md:gap-8">
        {FEATURES.map(({ icon: Icon, label }, i) => (
          <div
            key={label}
            className={`animate-fade-up flex items-center gap-2 text-xs sm:text-sm text-studio-text-muted`}
            style={{ animationDelay: `${650 + i * 100}ms` }}
          >
            <Icon className="w-4 h-4 text-studio-accent shrink-0" />
            {label}
          </div>
        ))}
      </div>
    </div>
  );
};

export default StudioPage;
