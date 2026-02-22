import { useStudioStore } from '@/store/useStudioStore';

const CATEGORIES = ['Acoustic', 'Afrobeat', 'Chill', 'Christmas', 'Corporate', 'Electro', 'Latin', 'Rock'];
const TRACKS_BY_CAT: Record<string, string[]> = {
  Acoustic: ['Gentle Morning', 'Campfire Tales', 'Sunny Stroll'],
  Afrobeat: ['Lagos Nights', 'Savanna Groove', 'Rhythmic Pulse'],
  Chill: ['Ocean Breeze', 'Lo-Fi Dreams', 'Midnight Rain'],
  Christmas: ['Jingle Vibes', 'Holiday Spirit', 'Winter Wonderland'],
  Corporate: ['Uplifting Dreams', 'Success Story', 'Innovation'],
  Electro: ['Neon Drive', 'Synth Wave', 'Digital Pulse'],
  Latin: ['Salsa Heat', 'Tropical Flow', 'Fiesta'],
  Rock: ['Power Riff', 'Highway Run', 'Thunder Roll'],
};

export function MusicPanel() {
  const music = useStudioStore((s) => s.spec.tracks.music);
  const update = useStudioStore((s) => s.updateMusic);
  const tracks = TRACKS_BY_CAT[music.category] || [];

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-base font-semibold text-studio-text px-4 pt-4 pb-2">Music</h2>
      <div className="border-b border-studio-border mx-4 mb-4" />
      <div className="px-4 space-y-4">
        <label className="flex items-center gap-3 cursor-pointer">
          <button
            onClick={() => update({ enabled: !music.enabled })}
            className={`relative w-10 h-5 rounded-full transition-colors ${music.enabled ? 'bg-studio-accent' : 'bg-studio-surface'}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-studio-text transition-transform ${music.enabled ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
          <span className="text-sm text-studio-text">Enable music</span>
        </label>

        {music.enabled && (
          <>
            <div>
              <label className="text-sm font-medium text-studio-text block mb-2">Music Selected</label>
              <select
                value={music.category}
                onChange={(e) => {
                  const cat = e.target.value;
                  update({ category: cat, trackName: TRACKS_BY_CAT[cat]?.[0] || '' });
                }}
                className="w-full h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text appearance-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-studio-text block mb-2">Track</label>
              <select
                value={music.trackName}
                onChange={(e) => update({ trackName: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text appearance-none"
              >
                {tracks.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-studio-text block mb-2">Volume: {music.volume}%</label>
              <input
                type="range"
                min={0}
                max={100}
                value={music.volume}
                onChange={(e) => update({ volume: parseInt(e.target.value) })}
                className="w-full accent-studio-accent"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
