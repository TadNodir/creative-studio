import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStudioStore } from '@/store/useStudioStore';
import { generateCreativeFromUrl, generateCreativeFromBusiness } from '@/lib/api';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

export function AIInputPanel({ onGenerate }: { onGenerate?: () => void }) {
  const setSpec = useStudioStore((s) => s.setSpec);
  const [searchParams, setSearchParams] = useSearchParams();
  const [inputType, setInputType] = useState<'url' | 'business'>('url');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (!value.trim()) { toast.error('Please enter a value'); return; }
    setLoading(true);
    try {
      const result = inputType === 'url'
        ? await generateCreativeFromUrl(value)
        : await generateCreativeFromBusiness(value);
      setSpec(result.spec);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('projectId', result.projectId);
        return next;
      });
      toast.success('Creative generated!');
      onGenerate?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to generate creative');
    } finally {
      setLoading(false);
    }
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
          onChange={(e) => setValue(e.target.value)}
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
      </div>
    </div>
  );
}
