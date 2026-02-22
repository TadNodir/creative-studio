import { useStudioStore } from '@/store/useStudioStore';
import { toast } from 'sonner';

const VOICES = [
  { id: 'female-warm', label: 'Female, American, Warm, Middle-Aged' },
  { id: 'male-energetic', label: 'Male, American, Energetic, Young' },
  { id: 'female-british', label: 'Female, British, Calm' },
];

export function VoicePanel() {
  const voice = useStudioStore((s) => s.spec.tracks.voice);
  const update = useStudioStore((s) => s.updateVoice);

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-base font-semibold text-studio-text px-4 pt-4 pb-2">Voice & Script</h2>
      <div className="border-b border-studio-border mx-4 mb-4" />
      <div className="px-4 space-y-4">
        <label className="flex items-center gap-3 cursor-pointer">
          <button
            onClick={() => update({ enabled: !voice.enabled })}
            className={`relative w-10 h-5 rounded-full transition-colors ${voice.enabled ? 'bg-studio-accent' : 'bg-studio-surface'}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-studio-text transition-transform ${voice.enabled ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
          <span className="text-sm text-studio-text">Enable voice</span>
        </label>

        {voice.enabled && (
          <>
            <div>
              <label className="text-sm font-medium text-studio-text block mb-2">Script</label>
              <textarea
                value={voice.scriptText}
                onChange={(e) => update({ scriptText: e.target.value })}
                rows={6}
                className="w-full px-3 py-2 text-sm rounded bg-studio-surface border border-studio-border text-studio-text resize-none"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-studio-text block mb-2">Voice selected</label>
              <select
                value={voice.voiceId}
                onChange={(e) => update({ voiceId: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text appearance-none"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => toast.success('Voice regenerated')}
              className="px-4 py-2 text-sm rounded bg-studio-accent hover:bg-studio-accent-hover text-studio-text font-medium transition-colors"
            >
              Regenerate voice
            </button>
          </>
        )}
      </div>
    </div>
  );
}
