import { useStudioStore } from '@/store/useStudioStore';
import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getCurrentProjectId, uploadProjectAsset } from '@/lib/api';
import { toast } from 'sonner';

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
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId') || getCurrentProjectId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!projectId) {
      toast.error('Generate a project first before uploading music.');
      e.target.value = '';
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadProjectAsset(projectId, file, 'music');
      update({
        category: 'Uploaded',
        trackName: file.name.replace(/\.[^.]+$/, '') || file.name,
        assetUrl: uploaded.url,
        enabled: true,
      });
      toast.success('Music uploaded');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Music upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-base font-semibold text-studio-text px-4 pt-4 pb-2">Music</h2>
      <div className="border-b border-studio-border mx-4 mb-4" />
      <div className="px-4 space-y-4">
        <input ref={fileRef} type="file" accept=".mp3,.wav,audio/*" className="hidden" onChange={handleUploadMusic} />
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
              <div className="flex items-center gap-2 mb-2">
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="px-3 py-1.5 text-xs rounded bg-studio-surface hover:bg-studio-surface-hover text-studio-text border border-studio-border transition-colors disabled:opacity-50"
                >
                  {uploading ? 'Uploading...' : 'Upload music'}
                </button>
                {music.assetUrl ? <span className="text-xs text-studio-text-muted truncate">Custom track linked</span> : null}
              </div>
              <select
                value={music.category}
                onChange={(e) => {
                  const cat = e.target.value;
                  update({ category: cat, trackName: TRACKS_BY_CAT[cat]?.[0] || '', assetUrl: undefined });
                }}
                className="w-full h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text appearance-none"
              >
                {[...CATEGORIES, ...(music.assetUrl ? ['Uploaded'] : [])].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-studio-text block mb-2">Track</label>
              {music.category === 'Uploaded' ? (
                <input
                  type="text"
                  value={music.trackName}
                  onChange={(e) => update({ trackName: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text"
                />
              ) : (
                <select
                  value={music.trackName}
                  onChange={(e) => update({ trackName: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text appearance-none"
                >
                  {tracks.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              )}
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
