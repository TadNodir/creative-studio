import { useStudioStore, SCENE_GRADIENTS } from '@/store/useStudioStore';
import { Play, Pause } from 'lucide-react';
import { useEffect, useRef, useCallback } from 'react';
import { SectionId } from '@/types/projectSpec';

const SCENE_SLOT_SEC = 4;

const TRACK_SECTION_MAP: { label: string; trackKey: 'bottomBanner' | 'qrCode' | 'music' | 'voice'; color: string; sectionId: SectionId }[] = [
  { label: 'BOTTOM BANNER', trackKey: 'bottomBanner', color: 'bg-track-banner', sectionId: 'banner' },
  { label: 'QR CODE', trackKey: 'qrCode', color: 'bg-track-qr', sectionId: 'qr' },
  { label: 'MUSIC', trackKey: 'music', color: 'bg-track-music', sectionId: 'music' },
  { label: 'VOICE & SCRIPT', trackKey: 'voice', color: 'bg-track-voice', sectionId: 'voice' },
];

export function Timeline() {
  const scenes = useStudioStore((s) => s.spec.scenes);
  const formatDurationSec = useStudioStore((s) => s.spec.format.durationSec);
  const endScreen = useStudioStore((s) => s.spec.tracks.endScreen);
  const selectedSceneId = useStudioStore((s) => s.ui.selectedSceneId);
  const selectedSection = useStudioStore((s) => s.ui.selectedSection);
  const currentTimeSec = useStudioStore((s) => s.ui.currentTimeSec);
  const isPlaying = useStudioStore((s) => s.ui.isPlaying);
  const setSelectedScene = useStudioStore((s) => s.setSelectedScene);
  const setSection = useStudioStore((s) => s.setSection);
  const setCurrentTime = useStudioStore((s) => s.setCurrentTime);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const tracks = useStudioStore((s) => s.spec.tracks);

  const totalDuration = Math.max(1, formatDurationSec || 30);
  const timelineRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const scenesTimelineDuration = tracks.endScreen.enabled
    ? Math.min(totalDuration, scenes.length * SCENE_SLOT_SEC)
    : totalDuration;
  const endStartSec = scenesTimelineDuration;

  const sceneByTime = useCallback((time: number) => {
    if (scenes.length === 0) return undefined;
    const clamped = Math.max(0, Math.min(time, Math.max(0, endStartSec - 0.0001)));
    const idx = Math.min(scenes.length - 1, Math.floor(clamped / SCENE_SLOT_SEC));
    return scenes[idx];
  }, [endStartSec, scenes]);

  // Playback logic
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      const store = useStudioStore.getState();
      const next = store.ui.currentTimeSec + 0.1;
      const total = Math.max(1, store.spec.format.durationSec || 30);
      if (next >= total) {
        store.setCurrentTime(0);
        store.setIsPlaying(false);
      } else {
        store.setCurrentTime(next);
        // Update selected scene based on time
        const endStart = store.spec.tracks.endScreen.enabled
          ? Math.min(total, store.spec.scenes.length * SCENE_SLOT_SEC)
          : total;
        const clamped = Math.max(0, Math.min(next, Math.max(0, endStart - 0.0001)));
        const idx = Math.min(store.spec.scenes.length - 1, Math.floor(clamped / SCENE_SLOT_SEC));
        const scene = store.spec.scenes[idx];
        if (scene && scene.id !== store.ui.selectedSceneId) {
          store.setSelectedScene(scene.id);
        }
      }
    }, 100);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentTimeSec >= totalDuration) {
        setCurrentTime(0);
      }
      setIsPlaying(true);
    }
  };

  // Draggable playhead
  const getTimeFromX = useCallback((clientX: number) => {
    if (!timelineRef.current) return 0;
    const rect = timelineRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * totalDuration;
  }, [totalDuration]);

  const handleTimelineMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true;
    const t = getTimeFromX(e.clientX);
    setCurrentTime(t);
    setIsPlaying(false);
    const scene = sceneByTime(t) || scenes[scenes.length - 1];
    if (scene) setSelectedScene(scene.id);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const t = getTimeFromX(e.clientX);
      setCurrentTime(t);
      const store = useStudioStore.getState();
      const total = Math.max(1, store.spec.format.durationSec || 30);
      const endStart = store.spec.tracks.endScreen.enabled
        ? Math.min(total, store.spec.scenes.length * SCENE_SLOT_SEC)
        : total;
      const clamped = Math.max(0, Math.min(t, Math.max(0, endStart - 0.0001)));
      const idx = Math.min(store.spec.scenes.length - 1, Math.floor(clamped / SCENE_SLOT_SEC));
      const scene = store.spec.scenes[idx] || store.spec.scenes[store.spec.scenes.length - 1];
      if (scene) setSelectedScene(scene.id);
    };
    const handleMouseUp = () => {
      isDragging.current = false;
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [getTimeFromX, setCurrentTime, setSelectedScene]);

  const playheadPercent = totalDuration > 0 ? (currentTimeSec / totalDuration) * 100 : 0;
  const isEndWindow = tracks.endScreen.enabled && currentTimeSec >= endStartSec;
  const sceneThumbWidthPercent = scenes.length > 0
    ? ((scenesTimelineDuration / totalDuration) * 100) / scenes.length
    : 0;
  const endThumbWidthPercent = tracks.endScreen.enabled ? ((totalDuration - scenesTimelineDuration) / totalDuration) * 100 : 0;
  const activeSceneAtTime = sceneByTime(currentTimeSec);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="border-t border-studio-border bg-studio-bg px-2 md:px-4 py-2 md:py-3">
      <div className="flex items-start gap-2 md:gap-3">
        {/* Play + time */}
        <div className="flex flex-col items-center gap-0.5 md:gap-1 pt-1 min-w-[40px] md:min-w-[50px]">
          <button
            onClick={handlePlayToggle}
            className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-studio-surface hover:bg-studio-surface-hover flex items-center justify-center transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 md:w-5 md:h-5 text-studio-text" fill="currentColor" />
            ) : (
              <Play className="w-4 h-4 md:w-5 md:h-5 text-studio-text ml-0.5" fill="currentColor" />
            )}
          </button>
          <span className="text-[10px] md:text-xs text-studio-text-muted font-mono">{formatTime(currentTimeSec)}</span>
        </div>

        {/* Timeline content */}
        <div className="flex-1 min-w-0 overflow-x-auto">
          {/* Scene thumbnails + playhead */}
          <div
            ref={timelineRef}
            className="flex relative mb-2 cursor-pointer select-none"
            onMouseDown={handleTimelineMouseDown}
          >
            {/* Playhead */}
            <div
              className="absolute top-0 bottom-0 w-1.5 bg-white border-x border-black/55 z-20 pointer-events-none"
              style={{ left: `${playheadPercent}%` }}
            >
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-1.5 rounded-full bg-white border border-black/55" />
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3.5 h-1.5 rounded-full bg-white border border-black/55" />
            </div>

            {scenes.map((scene, i) => {
              const active = !isEndWindow && ((isPlaying ? activeSceneAtTime?.id : selectedSceneId) === scene.id);
              return (
                <div
                  key={scene.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedScene(scene.id);
                  }}
                  className={`h-10 md:h-[52px] rounded cursor-pointer overflow-hidden border-2 transition-colors ${
                    active ? 'border-studio-border-active' : 'border-transparent hover:border-studio-border'
                  }`}
                  style={{ width: `${sceneThumbWidthPercent}%` }}
                >
                  {scene.imageUrl ? (
                    <img src={scene.imageUrl} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full" style={{ background: SCENE_GRADIENTS[i % SCENE_GRADIENTS.length] }} />
                  )}
                </div>
              );
            })}

            {/* End screen thumbnail (last slide) */}
            {tracks.endScreen.enabled && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setSection('end');
                  setIsPlaying(false);
                  setCurrentTime(endStartSec);
                }}
                className={`h-10 md:h-[52px] rounded cursor-pointer overflow-hidden border-2 transition-colors ${
                  isEndWindow || selectedSection === 'end'
                    ? 'border-studio-border-active'
                    : 'border-transparent hover:border-studio-border'
                }`}
                style={{ width: `${endThumbWidthPercent}%` }}
              >
                {endScreen.logoUrl ? (
                  <img src={endScreen.logoUrl} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-studio-surface flex items-center justify-center">
                    <span className="text-[9px] md:text-[10px] font-semibold text-studio-text-muted uppercase tracking-wide">End</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Track bars */}
          <div className="space-y-0.5">
            {TRACK_SECTION_MAP.map((track) => {
              const enabled = tracks[track.trackKey].enabled;
              const activeDurationSec =
                track.trackKey === 'bottomBanner' && tracks.endScreen.enabled
                  ? endStartSec
                  : totalDuration;
              const trackWidthPct = totalDuration > 0 ? (activeDurationSec / totalDuration) * 100 : 100;
              return (
                <div
                  key={track.label}
                  onClick={() => setSection(track.sectionId)}
                  className="flex items-center gap-0 cursor-pointer"
                >
                  <div
                    className={`h-4 md:h-5 rounded-sm flex items-center px-1.5 md:px-2 transition-colors hover:opacity-80 ${
                      enabled ? track.color : 'bg-studio-surface'
                    }`}
                    style={{ width: `${trackWidthPct}%` }}
                  >
                    <span className="text-[9px] md:text-[10px] font-bold text-white truncate">{track.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
