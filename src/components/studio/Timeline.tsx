import { useStudioStore, SCENE_GRADIENTS } from '@/store/useStudioStore';
import { Play } from 'lucide-react';

export function Timeline() {
  const scenes = useStudioStore((s) => s.spec.scenes);
  const selectedSceneId = useStudioStore((s) => s.ui.selectedSceneId);
  const setSelectedScene = useStudioStore((s) => s.setSelectedScene);
  const { bottomBanner, qrCode, music, voice } = useStudioStore((s) => s.spec.tracks);

  const tracks = [
    { label: 'BOTTOM BANNER', enabled: bottomBanner.enabled, color: 'bg-track-banner' },
    { label: 'QR CODE', enabled: qrCode.enabled, color: 'bg-track-qr' },
    { label: 'MUSIC', enabled: music.enabled, color: 'bg-track-music' },
    { label: 'VOICE & SCRIPT', enabled: voice.enabled, color: 'bg-track-voice' },
  ];

  return (
    <div className="border-t border-studio-border bg-studio-bg px-4 py-3">
      <div className="flex items-start gap-3">
        {/* Play + time */}
        <div className="flex flex-col items-center gap-1 pt-1 min-w-[50px]">
          <button className="w-10 h-10 rounded-full bg-studio-surface hover:bg-studio-surface-hover flex items-center justify-center transition-colors">
            <Play className="w-5 h-5 text-studio-text ml-0.5" fill="currentColor" />
          </button>
          <span className="text-xs text-studio-text-muted font-mono">00:08</span>
        </div>

        {/* Timeline content */}
        <div className="flex-1 min-w-0 overflow-x-auto">
          {/* Scene thumbnails */}
          <div className="flex gap-1 relative mb-2">
            {/* Playhead */}
            <div className="absolute top-0 bottom-0 left-[18%] w-0.5 bg-red-500 z-10">
              <div className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent border-t-red-500 absolute -top-0 -left-[4.5px]" />
            </div>

            {scenes.map((scene, i) => {
              const active = scene.id === selectedSceneId;
              return (
                <div
                  key={scene.id}
                  onClick={() => setSelectedScene(scene.id)}
                  className={`flex-1 h-[52px] rounded cursor-pointer overflow-hidden border-2 transition-colors ${
                    active ? 'border-studio-border-active' : 'border-transparent hover:border-studio-border'
                  }`}
                >
                  {scene.imageUrl ? (
                    <img src={scene.imageUrl} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full" style={{ background: SCENE_GRADIENTS[i % SCENE_GRADIENTS.length] }} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Track bars */}
          <div className="space-y-0.5">
            {tracks.map((track) => (
              <div key={track.label} className="flex items-center gap-0">
                <div
                  className={`h-5 flex-1 rounded-sm flex items-center px-2 ${
                    track.enabled ? track.color : 'bg-studio-surface'
                  }`}
                >
                  <span className="text-[10px] font-bold text-white truncate">{track.label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
