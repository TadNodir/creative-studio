import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  canBypassUrlPreflight,
  BusinessCandidate,
  generateBusinessCandidatesOrProject,
  generateCreativeFromBusinessPlaceId,
  generateCreativeFromUrl,
  isValidWebsiteUrl,
  normalizeUrlInput,
  preflightWebsiteUrl,
  suggestBusinessCandidates,
} from '@/lib/api';
import { useStudioStore } from '@/store/useStudioStore';
import { ProjectSpec } from '@/types/projectSpec';
import { toast } from 'sonner';
import { Search, CheckCircle, Loader2 } from 'lucide-react';

const StudioPage = () => {
  const navigate = useNavigate();
  const setSpec = useStudioStore((s) => s.setSpec);
  const [inputType, setInputType] = useState<'url' | 'business'>('url');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [businessCandidates, setBusinessCandidates] = useState<BusinessCandidate[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const urlInput = value.trim();
  const isUrlMode = inputType === 'url';
  const urlInvalid = isUrlMode && urlInput.length > 0 && !isValidWebsiteUrl(urlInput);
  const generateDisabled = loading || (isUrlMode ? urlInput.length === 0 || urlInvalid : value.trim().length === 0);

  const completeGeneratedProject = (result: { projectId: string; spec: ProjectSpec }) => {
    setSpec(result.spec);
    navigate(`/studio/processing?projectId=${encodeURIComponent(result.projectId)}`);
    toast.success('Creative generated. Processing started...');
  };

  useEffect(() => {
    if (inputType !== 'business') {
      setBusinessCandidates([]);
      setSelectedPlaceId(null);
      setSuggesting(false);
      return;
    }
    if (loading) {
      setBusinessCandidates([]);
      setSuggesting(false);
      return;
    }
    const query = value.trim();
    if (query.length < 2) {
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
        if (!cancelled) {
          setBusinessCandidates(candidates);
        }
      } catch {
        if (!cancelled) {
          setBusinessCandidates([]);
        }
      } finally {
        if (!cancelled) {
          setSuggesting(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [inputType, value, loading]);

  const handleGenerate = async () => {
    if (!value.trim()) { toast.error('Please enter a value'); return; }
    setLoading(true);
    try {
      if (inputType === 'url') {
        if (!isValidWebsiteUrl(value)) {
          throw new Error('Please enter a valid website URL (example: https://example.com)');
        }
        const normalized = normalizeUrlInput(value);
        let generationUrl = normalized;
        try {
          const preflight = await preflightWebsiteUrl(normalized);
          generationUrl = preflight.normalizedUrl || normalized;
          if (!preflight.reachable) {
            toast.warning(`Website preflight returned ${preflight.statusCode}. Proceeding anyway...`);
          }
        } catch (preflightError) {
          if (!canBypassUrlPreflight(preflightError)) {
            throw preflightError;
          }
          toast.warning('Website preflight was inconclusive. Proceeding with generation...');
        }
        const result = await generateCreativeFromUrl(generationUrl);
        setBusinessCandidates([]);
        setSelectedPlaceId(null);
        completeGeneratedProject(result);
      } else {
        if (selectedPlaceId) {
          const resolved = await generateCreativeFromBusinessPlaceId(selectedPlaceId);
          setBusinessCandidates([]);
          setSelectedPlaceId(null);
          completeGeneratedProject(resolved);
        } else {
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
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to generate creative');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCandidate = async (candidate: BusinessCandidate) => {
    setSelectedPlaceId(candidate.placeId);
    setValue(candidate.name);
    setBusinessCandidates([]);
    setSuggesting(false);
    setLoading(true);
    try {
      const result = await generateCreativeFromBusinessPlaceId(candidate.placeId);
      setSelectedPlaceId(null);
      completeGeneratedProject(result);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to generate creative');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dark min-h-screen bg-studio-bg flex flex-col items-center justify-center px-4">
      {/* Glow effect */}
      <div className="w-48 h-1 bg-studio-accent rounded-full mb-2 shadow-[0_0_60px_20px_hsl(var(--studio-glow)/0.4)]" />

      <p className="text-xs font-bold tracking-[0.3em] uppercase text-studio-accent mb-4">Vibe Studio</p>

      <h1 className="text-3xl sm:text-4xl md:text-6xl font-bold text-studio-text text-center leading-tight mb-2">
        No Creative? No Problem.
      </h1>
      <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold text-studio-text-muted text-center leading-tight mb-6 md:mb-8">
        We've got you covered.
      </h2>

      <p className="text-xs sm:text-sm text-studio-text-muted text-center mb-6 md:mb-8 max-w-lg px-2">
        Type your business name or URL, and we'll turn it into a TV ad—instantly.
      </p>

      {/* Input type toggle */}
      <div className="flex gap-2 mb-4">
        {(['url', 'business'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setInputType(t)}
            className={`px-4 py-1.5 text-xs rounded-full font-medium transition-colors ${
              inputType === t
                ? 'bg-studio-accent text-white'
                : 'bg-studio-surface text-studio-text-muted hover:bg-studio-surface-hover'
            }`}
          >
            {t === 'url' ? 'Any website URL' : 'Business place'}
          </button>
        ))}
      </div>

      {/* Search input */}
      <div className="relative w-full max-w-xl mb-8">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-studio-text-dim" />
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSelectedPlaceId(null);
          }}
          onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
          placeholder={inputType === 'url' ? 'Enter your url or your business name (Google Maps)' : 'Enter your business name...'}
          className="w-full h-12 pl-10 pr-4 rounded-lg bg-white text-gray-900 text-sm placeholder:text-gray-400 shadow-lg border-0 focus:outline-none focus:ring-2 focus:ring-studio-accent"
        />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-0.5 bg-studio-accent rounded-full" />
        {isUrlMode && urlInvalid && (
          <p className="mt-2 text-xs text-red-400">Enter a valid URL, for example `https://example.com`.</p>
        )}

        {inputType === 'business' && (suggesting || businessCandidates.length > 0) && (
          <div className="absolute top-[calc(100%+8px)] left-0 right-0 z-20 rounded-xl border border-studio-border bg-studio-bg shadow-xl max-h-64 overflow-y-auto">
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

      <button
        onClick={handleGenerate}
        disabled={generateDisabled}
        className="px-8 py-3 rounded-lg bg-studio-cta hover:bg-studio-cta-hover text-white font-semibold transition-colors disabled:opacity-50 flex items-center gap-2 mb-10"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        Generate a creative
      </button>

      {inputType === 'business' && selectedPlaceId && (
        <p className="text-xs text-studio-text-muted mb-8">Generating timeline from selected business...</p>
      )}

      {/* Feature badges */}
      <div className="flex flex-wrap justify-center gap-3 md:gap-6 text-xs sm:text-sm text-studio-text-muted px-2">
        <span className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-500" /> Video ready in less than 30 seconds</span>
        <span className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-500" /> 100% free</span>
        <span className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-500" /> Based on your business & customizable</span>
      </div>
    </div>
  );
};

export default StudioPage;
