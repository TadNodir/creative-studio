import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStudioStore } from '@/store/useStudioStore';
import { BusinessCandidate, generateBusinessCandidatesOrProject, generateCreativeFromBusinessPlaceId, generateCreativeFromUrl, suggestBusinessCandidates } from '@/lib/api';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { ProjectSpec } from '@/types/projectSpec';

export function AIInputPanel({ onGenerate }: { onGenerate?: () => void }) {
  const setSpec = useStudioStore((s) => s.setSpec);
  const [searchParams, setSearchParams] = useSearchParams();
  const [inputType, setInputType] = useState<'url' | 'business'>('url');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [businessCandidates, setBusinessCandidates] = useState<BusinessCandidate[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);

  const applyGeneratedProject = (result: { projectId: string; spec: ProjectSpec }) => {
    setSpec(result.spec);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('projectId', result.projectId);
      return next;
    });
    toast.success('Creative generated!');
    onGenerate?.();
  };

  useEffect(() => {
    if (inputType !== 'business') {
      setBusinessCandidates([]);
      setSelectedPlaceId(null);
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
  }, [inputType, value]);

  const handleGenerate = async () => {
    if (!value.trim()) { toast.error('Please enter a value'); return; }
    setLoading(true);
    try {
      if (inputType === 'url') {
        const result = await generateCreativeFromUrl(value);
        setBusinessCandidates([]);
        setSelectedPlaceId(null);
        applyGeneratedProject(result);
      } else {
        if (selectedPlaceId) {
          const resolved = await generateCreativeFromBusinessPlaceId(selectedPlaceId);
          setBusinessCandidates([]);
          setSelectedPlaceId(null);
          applyGeneratedProject(resolved);
        } else {
          const result = await generateBusinessCandidatesOrProject(value);
          if ('projectId' in result) {
            setBusinessCandidates([]);
            setSelectedPlaceId(null);
            applyGeneratedProject(result);
          } else {
            setBusinessCandidates(result.candidates);
            if (result.candidates.length === 0) {
              toast.error('No candidates found. Try a more specific query.');
            } else {
              toast.info('Select a business match');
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
    toast.success(`Selected ${candidate.name}`);
  };

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-base font-semibold text-studio-text px-4 pt-4 pb-2">AI Input Settings</h2>
      <div className="border-b border-studio-border mx-4 mb-4" />
      <div className="px-4 space-y-4">
        <div className="flex gap-2">
          {(['url', 'business'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setInputType(t)}
              className={`flex-1 py-2 text-xs rounded font-medium transition-colors ${
                inputType === t
                  ? 'bg-studio-accent text-studio-text'
                  : 'bg-studio-surface text-studio-text-muted hover:bg-studio-surface-hover'
              }`}
            >
              {t === 'url' ? 'Any website URL' : 'Business place'}
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder={inputType === 'url' ? 'Enter your URL...' : 'Enter business name...'}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSelectedPlaceId(null);
          }}
          className="w-full h-10 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text placeholder:text-studio-text-dim"
        />

        <button
          onClick={handleGenerate}
          disabled={loading}
          className="w-full py-2.5 text-sm rounded bg-studio-cta hover:bg-studio-cta-hover text-studio-text font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Generate a creative
        </button>

        {inputType === 'business' && businessCandidates.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-[11px] uppercase tracking-[0.15em] text-studio-text-dim">Business candidates</p>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {businessCandidates.map((candidate) => (
                <button
                  key={candidate.placeId}
                  onClick={() => handleSelectCandidate(candidate)}
                  disabled={loading}
                  className={`w-full text-left rounded border p-2 transition-colors disabled:opacity-50 ${
                    selectedPlaceId === candidate.placeId
                      ? 'border-studio-accent bg-studio-surface-active'
                      : 'border-studio-border bg-studio-surface hover:bg-studio-surface-hover'
                  }`}
                >
                  <div className="text-xs font-medium text-studio-text">{candidate.name}</div>
                  <div className="text-[11px] text-studio-text-muted">{candidate.address}</div>
                </button>
              ))}
            </div>
          </div>
        )}
        {inputType === 'business' && suggesting && (
          <p className="text-[11px] text-studio-text-muted">Searching businesses...</p>
        )}
      </div>
    </div>
  );
}
