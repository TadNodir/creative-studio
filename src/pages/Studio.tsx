import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateCreativeFromUrl, generateCreativeFromBusiness } from '@/lib/api';
import { useStudioStore } from '@/store/useStudioStore';
import { toast } from 'sonner';
import { Search, CheckCircle, Loader2 } from 'lucide-react';

const StudioPage = () => {
  const navigate = useNavigate();
  const setSpec = useStudioStore((s) => s.setSpec);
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
      navigate(`/studio/editor?projectId=${encodeURIComponent(result.projectId)}`);
      toast.success('Creative generated!');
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
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
          placeholder={inputType === 'url' ? 'Enter your url or your business name (Google Maps)' : 'Enter your business name...'}
          className="w-full h-12 pl-10 pr-4 rounded-lg bg-white text-gray-900 text-sm placeholder:text-gray-400 shadow-lg border-0 focus:outline-none focus:ring-2 focus:ring-studio-accent"
        />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-0.5 bg-studio-accent rounded-full" />
      </div>

      <button
        onClick={handleGenerate}
        disabled={loading}
        className="px-8 py-3 rounded-lg bg-studio-cta hover:bg-studio-cta-hover text-white font-semibold transition-colors disabled:opacity-50 flex items-center gap-2 mb-10"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        Generate a creative
      </button>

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
